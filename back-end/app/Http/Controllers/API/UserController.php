<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\User;
use App\Models\Group;
use App\Models\Warehouse;
use App\Models\CustomerGroup;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class UserController extends Controller
{

    /**
     * Tạo password bcrypt
     */
    private function generatePassword($insertPassword = null)
    {
        $password = $insertPassword ?: "12345678";
        return bcrypt($password);
    }

    /**
     * Chuẩn hóa giá trị giới tính trước khi lưu DB.
     */
    private function normalizeGender(?string $gender): ?string
    {
        if ($gender === null) {
            return null;
        }

        $normalizedGender = mb_strtolower(trim($gender), 'UTF-8');

        return match ($normalizedGender) {
            'male', 'nam' => 'male',
            'female', 'nu', 'nữ' => 'female',
            default => null,
        };
    }

    /**
     * Sinh user_id riêng cho tài khoản đăng ký local.
     */
    private function generateLocalUserId(): int
    {
        do {
            $candidate = (int) ('9' . now()->format('ymdHis') . str_pad((string) random_int(0, 9999), 4, '0', STR_PAD_LEFT));
            $existingUser = DB::selectOne('SELECT user_id FROM users WHERE user_id = ? LIMIT 1', [$candidate]);
        } while ($existingUser !== null);

        return $candidate;
    }

    /**
     * Đồng bộ dữ liệu từ ERP
     */
    public function syncFromERP(Request $request)
    {
        set_time_limit(300);

        $syncStart = microtime(true);
        $data = null;

        // Cách 1: Thử lấy từ request->json() trước
        try {
            $data = $request->json()->all();
        } catch (\Exception $e) {
            // Nếu lỗi, continue sang cách 2
        }

        // Bỏ qua meta field nếu có
        if (!empty($data) && isset($data['meta'])) {
            unset($data['meta']);
        }

        // Cách 2: Nếu rỗng hoặc lỗi, parse manual từ content
        if (empty($data)) {
            $content = $request->getContent();

            if (empty($content)) {
                Log::warning('[ERP Sync] Rejected - no data received');
                return response()->json([
                    'status' => 'error',
                    'message' => 'No data received'
                ], 422);
            }

            // Loại bỏ các ký tự \r\n
            $content = str_replace(["\r\n", "\r"], "\n", $content);
            $content = trim($content);

            // Xóa meta block TRƯỚC khi parse
            $content = preg_replace('/"meta"\s*:\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}\s*,?\s*/', '', $content);
            $content = str_replace(',}', '}', $content);
            $content = str_replace(',]', ']', $content);

            // Fix double-escaped quotes
            $content = str_replace('\\"', '"', $content);

            // Parse JSON
            $data = @json_decode($content, true, 512, JSON_UNESCAPED_UNICODE);

            if ($data === null || json_last_error() !== JSON_ERROR_NONE) {
                $content = stripslashes($content);
                $data = @json_decode($content, true, 512, JSON_UNESCAPED_UNICODE);

                if ($data === null || json_last_error() !== JSON_ERROR_NONE) {
                    Log::error('[ERP Sync] Failed to parse JSON', [
                        'json_error' => json_last_error_msg(),
                        'content_length' => strlen($content),
                    ]);
                    return response()->json([
                        'status' => 'error',
                        'message' => 'Invalid JSON: ' . json_last_error_msg(),
                        'debug' => [
                            'error_code' => json_last_error(),
                            'content_length' => strlen($content),
                        ]
                    ], 422);
                }
            }
        }

        // Log tóm tắt payload nhận được
        Log::info('[ERP Sync] Payload received', [
            'warehouses'     => count($data['warehouses'] ?? []),
            'groups'         => count($data['groups'] ?? []),
            'customer_groups' => count($data['customer_groups'] ?? []),
            'users'          => count($data['users'] ?? []),
            'user_change'    => !empty($data['user_change']) ? count($data['user_change']) : (!empty($data['user_data_change']) ? 1 : 0),
        ]);

        DB::beginTransaction();

        try {
            $results = [];

            // 1. Sync Warehouses (nếu có)
            if (isset($data['warehouses']) && is_array($data['warehouses'])) {
                $results['warehouses'] = $this->syncWarehouses($data['warehouses']);
            }

            // 2. Sync Roles (nếu có)
            if (isset($data['groups']) && is_array($data['groups'])) {
                $results['groups'] = $this->syncRoles($data['groups']);
            }

            // 3. Sync Customer Types (nếu có)
            if (isset($data['customer_groups']) && is_array($data['customer_groups'])) {
                $results['customer_groups'] = $this->syncCustomerTypes($data['customer_groups']);
            }

            // 4. Sync Users (nếu có)
            if (isset($data['users']) && is_array($data['users'])) {
                $results['users'] = $this->syncUsers($data['users']);
            }

            // 5. Handle user_data_change (nếu có) - xử lý sau để override data từ users
            if (isset($data['user_data_change'])) {
                // Format mới: user_data_change là object với op, user_id ở root level
                if (isset($data['op']) && isset($data['user_id'])) {
                    $this->handleSingleUserChange($data);
                }
                // Format cũ: user_data_change là array
                elseif (is_array($data['user_data_change'])) {
                    $this->syncUserChanges($data['user_data_change']);
                }
            }
            // Fallback: user_change (format cũ hơn)
            elseif (isset($data['user_change']) && is_array($data['user_change'])) {
                $this->syncUserChanges($data['user_change']);
            }

            DB::commit();

            $elapsed = round(microtime(true) - $syncStart, 2);

            Log::info('[ERP Sync] Completed', array_merge($results, ['elapsed_sec' => $elapsed]));

            return response()->json([
                'status' => 'success',
                'message' => 'Sync completed successfully'
            ]);
        } catch (\Exception $e) {
            DB::rollBack();

            Log::error('[ERP Sync] Failed - transaction rolled back', [
                'error' => $e->getMessage(),
                'file'  => $e->getFile() . ':' . $e->getLine(),
            ]);

            return response()->json([
                'status' => 'error',
                'message' => 'Sync failed: ' . $e->getMessage(),
                'trace' => config('app.debug') ? $e->getTraceAsString() : null
            ], 500);
        }
    }

    /**
     * Sync Warehouses
     */
    private function syncWarehouses($warehouses): array
    {
        $synced = 0;
        $skipped = 0;

        foreach ($warehouses as $wh) {
            $warehouseId = !empty($wh['external_id']) ? (int)$wh['external_id'] : null;

            if (!$warehouseId) {
                Log::warning('[Warehouse] Skip - missing external_id', ['erp_id' => $wh['id'] ?? 'unknown']);
                $skipped++;
                continue;
            }

            DB::table('warehouses')->updateOrInsert(
                ['id' => $warehouseId],
                [
                    'code'        => $wh['code'] ?? '',
                    'name'        => $wh['name'] ?? '',
                    'external_id' => (int)$wh['id'],
                    'updated_at'  => now()
                ]
            );

            $synced++;
        }

        Log::info('[Warehouse] Sync done', ['synced' => $synced, 'skipped' => $skipped]);

        return ['synced' => $synced, 'skipped' => $skipped];
    }

    /**
     * Sync Roles (Groups)
     */
    private function syncRoles($groups): array
    {
        $synced = 0;

        foreach ($groups as $group) {
            $groupId = $group['id'] ?? null;
            if (!$groupId) continue;

            DB::table('groups')->updateOrInsert(
                ['group_id' => $groupId],
                [
                    'name'        => $group['name'] ?? '',
                    'description' => $group['description'] ?? '',
                    'updated_at'  => now()
                ]
            );

            $synced++;
        }

        Log::info('[Group] Sync done', ['synced' => $synced]);

        return ['synced' => $synced];
    }

    /**
     * Sync Customer Types
     */
    private function syncCustomerTypes($customerGroups)
    {
        $synced = 0;

        foreach ($customerGroups as $cg) {

            $customerGroupId = (int) ($cg['id'] ?? 0);

            if (!$customerGroupId) {
                Log::warning('[CustomerType] Skip - missing id in payload');
                continue;
            }

            DB::table('customer_groups')->updateOrInsert(
                [
                    'customer_group_id' => $customerGroupId
                ],
                [
                    'name'        => $cg['name'] ?? '',
                    'external_id' => $cg['external_id'] ?? null,
                    'updated_at'  => now(),
                    'created_at'  => now(),
                ]
            );

            $synced++;
        }

        Log::info("[Sync] Customer types synced: {$synced}");
    }

    /**
     * Sync Users
     */
    private function syncUsers($users): array
    {
        $synced = 0;
        $skipped = 0;

        foreach ($users as $userData) {
            if (!isset($userData['id']) || empty($userData['id'])) {
                Log::warning('[User] Skip - missing id', [
                    'username' => $userData['username'] ?? 'unknown',
                ]);
                $skipped++;
                continue;
            }

            $this->upsertUser($userData);
            $synced++;
        }

        Log::info('[User] Sync done', ['synced' => $synced, 'skipped' => $skipped]);

        return ['synced' => $synced, 'skipped' => $skipped];
    }

    /**
     * Handle single user change khi op, user_id nằm ở root level
     * Format: {"op": "update", "user_id": 65, "user_data_change": {...}, ...}
     */
    private function handleSingleUserChange($data)
    {
        $op     = strtolower($data['op'] ?? '');
        $userId = (int)($data['user_id'] ?? 0);
        $userData = $data['user_data_change'] ?? null;

        if (!$userId) {
            Log::error('[UserChange] Missing user_id');
            return;
        }

        if (!$userData || !is_array($userData)) {
            Log::error('[UserChange] Missing or invalid user_data_change', ['user_id' => $userId]);
            return;
        }

        try {
            switch ($op) {
                case 'insert':
                case 'update':
                    if (!isset($userData['id'])) {
                        throw new \Exception('Missing id in user_data_change');
                    }

                    if (!empty($data['insert_password'])) {
                        $userData['insert_password'] = $data['insert_password'];
                    }

                    $this->upsertUser($userData);
                    Log::info("[UserChange] {$op} user_id={$userId}");
                    break;

                case 'delete':
                    $user = User::where('user_id', $userId)->first();
                    if ($user) {
                        $user->delete();
                        Log::info("[UserChange] Deleted user_id={$userId}");
                    } else {
                        Log::warning("[UserChange] Delete skipped - user_id={$userId} not found");
                    }
                    break;

                default:
                    throw new \Exception("Unsupported operation: {$op}");
            }
        } catch (\Exception $e) {
            Log::error('[UserChange] Error', [
                'user_id' => $userId,
                'op'      => $op,
                'error'   => $e->getMessage(),
            ]);
        }
    }

    /**
     * Sync user changes (insert/update/delete)
     */
    private function syncUserChanges($userChanges)
    {
        $processed = 0;
        $failed    = 0;

        // Check nếu là indexed array (flat array of values)
        if (!empty($userChanges) && !isset($userChanges[0]['id']) && !isset($userChanges[0]['op'])) {
            // Format 3: ["76", "hoangson", "email@...", ...] - array 1 chiều
            try {
                $userData = $this->parseUserChangeArray($userChanges);
                if ($userData) {
                    $this->upsertUser($userData);
                    $processed++;
                } else {
                    Log::warning('[UserChange] Failed to parse flat array');
                    $failed++;
                }
            } catch (\Exception $e) {
                Log::error('[UserChange] Error parsing flat array', ['error' => $e->getMessage()]);
                $failed++;
            }
        } else {
            // Format 1 & 2: Array of objects
            foreach ($userChanges as $change) {
                try {
                    if (!is_array($change)) {
                        Log::warning('[UserChange] Skip - not an array', ['type' => gettype($change)]);
                        $failed++;
                        continue;
                    }

                    // Format 1: {"user_id": 76, "op": "update", "data": {...}}
                    if (isset($change['op']) && isset($change['user_id'])) {
                        $this->handleUserChange($change);
                        $processed++;
                    }
                    // Format 2: {"id": "76", "username": "...", ...} - direct user data
                    elseif (isset($change['id'])) {
                        $this->upsertUser($change);
                        $processed++;
                    } else {
                        Log::warning('[UserChange] Skip - unrecognized format');
                        $failed++;
                    }
                } catch (\Exception $e) {
                    Log::error('[UserChange] Error processing change', [
                        'user_id' => $change['user_id'] ?? $change['id'] ?? 'unknown',
                        'error'   => $e->getMessage(),
                    ]);
                    $failed++;
                }
            }
        }

        Log::info('[UserChange] Sync done', ['processed' => $processed, 'failed' => $failed]);
    }

    /**
     * Parse flat array thành user data object
     * Format: ["76", "hoangson", "email@...", "son", "dev1", "phone", "company", "male", "1", "owner", "1", ...]
     */
    private function parseUserChangeArray($arr)
    {
        if (count($arr) < 11) {
            Log::warning('[UserChange] Flat array too short', ['count' => count($arr), 'expected' => 11]);
            return null;
        }

        return [
            'id'                  => $arr[0]  ?? null,
            'username'            => $arr[1]  ?? null,
            'email'               => $arr[2]  ?? null,
            'first_name'          => $arr[3]  ?? null,
            'last_name'           => $arr[4]  ?? null,
            'phone'               => $arr[5]  ?? null,
            'company'             => $arr[6]  ?? null,
            'gender'              => $arr[7]  ?? null,
            'group_id'            => $arr[8]  ?? null,
            'group_name'          => $arr[9]  ?? null,
            'warehouse_id'        => $arr[10] ?? null,
            'warehouse_ids'       => $arr[11] ?? null,
            'manager_id'          => $arr[12] ?? null,
            'customer_groups_ids' => $arr[13] ?? null,
            'dieuphoi_truong'     => $arr[14] ?? null,
        ];
    }

    /**
     * Handle user change (insert/update/delete)
     */
    private function handleUserChange($change)
    {
        $op     = strtolower($change['op'] ?? '');
        $userId = (int)($change['user_id'] ?? 0);

        if (!$userId) {
            throw new \Exception('Missing user_id in user_change');
        }

        switch ($op) {
            case 'insert':
            case 'update':
                if (isset($change['data']) && is_array($change['data'])) {
                    if (!isset($change['data']['id'])) {
                        throw new \Exception('Missing id in user data');
                    }

                    if (!empty($change['insert_password'])) {
                        $change['data']['insert_password'] = $change['insert_password'];
                    }

                    $this->upsertUser($change['data']);
                    Log::info("[UserChange] {$op} user_id={$userId}");
                } elseif (!empty($change['insert_password'])) {
                    $this->updateUserPassword($userId, $change['insert_password']);
                    Log::info("[UserChange] Password updated user_id={$userId}");
                } else {
                    // user đã được sync trong mảng users[], bỏ qua
                }
                break;

            case 'delete':
                $user = User::where('user_id', $userId)->first();
                if ($user) {
                    $user->delete();
                    Log::info("[UserChange] Deleted user_id={$userId}");
                } else {
                    Log::warning("[UserChange] Delete skipped - user_id={$userId} not found");
                }
                break;

            default:
                throw new \Exception("Unsupported operation: {$op}");
        }
    }

    /**
     * Upsert user
     */
    private function upsertUser($userData)
    {
        if (!isset($userData['id']) || empty($userData['id'])) {
            Log::warning('[User] Skip upsert - missing id', [
                'username' => $userData['username'] ?? 'unknown',
            ]);
            return;
        }

        $userId = (int)$userData['id'];

        $userDataToSave = [
            'user_id'        => $userId,
            'username'       => $userData['username'] ?? null,
            'email'          => $userData['email'] ?? null,
            'first_name'     => $userData['first_name'] ?? null,
            'last_name'      => $userData['last_name'] ?? null,
            'phone'          => $userData['phone'] ?? null,
            'company'        => $userData['company'] ?? null,
            'gender'         => $this->normalizeGender($userData['gender'] ?? null),
            'group_id'       => $userData['group_id'] ?? null,
            'warehouse_id'   => $userData['warehouse_id'] ?? null,
            'manager_id'     => $userData['manager_id'] ?? null,
            'dieuphoi_truong' => $userData['dieuphoi_truong'] ?? null,
        ];

        // Handle warehouse_ids
        if (isset($userData['warehouse_ids'])) {
            $userDataToSave['warehouse_ids'] = is_array($userData['warehouse_ids'])
                ? json_encode($userData['warehouse_ids'])
                : $userData['warehouse_ids'];
        }

        // Handle customer_groups_ids
        if (isset($userData['customer_groups_ids'])) {
            $userDataToSave['customer_groups_ids'] = is_array($userData['customer_groups_ids'])
                ? json_encode($userData['customer_groups_ids'])
                : $userData['customer_groups_ids'];
        }

        // Chỉ hash password khi được gửi kèm
        if (!empty($userData['insert_password'])) {
            $userDataToSave['password'] = bcrypt($userData['insert_password']);
        }

        $existing = User::where('user_id', $userId)->first();

        if ($existing) {
            $existing->update($userDataToSave);
        } else {
            if (!isset($userDataToSave['password'])) {
                $userDataToSave['password'] = $this->generatePassword();
            }
            User::create($userDataToSave);
            Log::info("[User] Inserted new user_id={$userId}, username={$userDataToSave['username']}");
        }
    }

    /**
     * Update password cho user
     */
    private function updateUserPassword(int $userId, string $password): void
    {
        $user = User::where('user_id', $userId)->first();

        if (!$user) {
            Log::warning("[User] Password update skipped - user_id={$userId} not found");
            return;
        }

        $user->update(['password' => bcrypt($password)]);
    }

    /**
     * Map ERP warehouse ID sang local warehouse ID
     */
    private function getLocalWarehouseId(int $erpWarehouseId): ?int
    {
        $warehouse = Warehouse::where('external_id', $erpWarehouseId)->first();

        if (!$warehouse) {
            Log::warning("[Warehouse] ERP warehouse_id={$erpWarehouseId} not found in local DB");
            return null;
        }

        return (int)$warehouse->id;
    }

    /**
     * Map ERP group ID sang local role ID
     */
    private function getLocalRoleId(int $erpGroupId): ?int
    {
        $role = Group::where('external_id', $erpGroupId)->first();

        if (!$role) {
            Log::warning("[Role] ERP group_id={$erpGroupId} not found in local DB");
            return null;
        }

        return (int)$role->id;
    }

    public function register(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'first_name' => 'required|string|max:50',
            'last_name' => 'required|string|max:50',
            'phone' => 'required|string|max:20',
            'email' => 'required|string|email|max:100|unique:users,email',
            'username' => 'required|string|max:50|unique:users,username',
            'password' => 'required|string|min:8|max:255',
            'gender' => 'required|string',
        ], [
            'first_name.required' => 'Vui lòng nhập họ.',
            'last_name.required' => 'Vui lòng nhập tên.',
            'phone.required' => 'Vui lòng nhập số điện thoại.',
            'email.required' => 'Vui lòng nhập email.',
            'email.email' => 'Email không đúng định dạng.',
            'email.unique' => 'Email đã tồn tại.',
            'username.required' => 'Vui lòng nhập tên đăng nhập.',
            'username.unique' => 'Tên đăng nhập đã tồn tại.',
            'password.required' => 'Vui lòng nhập mật khẩu.',
            'password.min' => 'Mật khẩu phải có ít nhất 8 ký tự.',
            'gender.required' => 'Vui lòng chọn giới tính.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Dữ liệu đăng ký không hợp lệ',
                'errors' => $validator->errors(),
            ], 422);
        }

        $validatedData = $validator->validated();
        $gender = $this->normalizeGender($validatedData['gender']);

        if ($gender === null) {
            return response()->json([
                'status' => 'error',
                'message' => 'Giới tính không hợp lệ. Chỉ chấp nhận male, female, nam, nu, nữ.',
            ], 422);
        }

        $userId = $this->generateLocalUserId();
        $timestamp = now();

        try {
            DB::insert(
                'INSERT INTO users (user_id, username, email, password, first_name, last_name, phone, gender, created_via_app, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $userId,
                    $validatedData['username'],
                    $validatedData['email'],
                    bcrypt($validatedData['password']),
                    $validatedData['first_name'],
                    $validatedData['last_name'],
                    $validatedData['phone'],
                    $gender,
                    1,
                    $timestamp,
                    $timestamp,
                ]
            );
        } catch (\Illuminate\Database\QueryException $e) {
            Log::error('[Register] Failed', [
                'username' => $validatedData['username'],
                'email' => $validatedData['email'],
                'error' => $e->getMessage(),
            ]);

            if ((string) $e->getCode() === '23000') {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Tên đăng nhập hoặc email đã tồn tại.',
                ], 409);
            }

            return response()->json([
                'status' => 'error',
                'message' => 'Không thể đăng ký tài khoản lúc này.',
            ], 500);
        }

        Log::info('[Register] Success', [
            'username' => $validatedData['username'],
            'user_id' => $userId,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Đăng ký tài khoản thành công',
            'user' => [
                'user_id' => $userId,
                'username' => $validatedData['username'],
                'email' => $validatedData['email'],
                'first_name' => $validatedData['first_name'],
                'last_name' => $validatedData['last_name'],
                'phone' => $validatedData['phone'],
                'gender' => $gender,
            ],
        ], 201);
    }

    public function login(Request $request)
    {
        $request->validate([
            'username' => 'required',
            'password' => 'required'
        ]);

        $user = User::where('username', $request->username)
            ->with(['group', 'warehouse'])
            ->first();

        if (!$user) {
            return response()->json([
                'status'  => 'error',
                'message' => 'User không tồn tại'
            ], 404);
        }

        if (!password_verify($request->password, $user->password)) {
            Log::warning('[Login] Wrong password', ['username' => $request->username]);
            return response()->json([
                'status'  => 'error',
                'message' => 'Sai mật khẩu'
            ], 401);
        }

        $allowedGroupIds = [1, 2, 5, 6, 7, 8, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27]; // Trừ 3 (Customer) và 4 (Supplier)
        if (!in_array((int)$user->group_id, $allowedGroupIds)) {
            Log::warning('[Login] Access denied - group not allowed', [
                'username' => $request->username,
                'group_id' => $user->group_id,
            ]);
            return response()->json([
                'status'  => 'error',
                'message' => 'Tài khoản không có quyền truy cập ứng dụng'
            ], 403);
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        Log::info('[Login] Success', ['username' => $request->username, 'user_id' => $user->user_id]);

        return response()->json([
            'status'  => 'success',
            'message' => 'Đăng nhập thành công',
            'user'    => $user,
            'token'   => $token
        ]);
    }

    /**
     * Validate token hiện tại (dùng cho auto-login/remember me)
     */
    public function checkToken(Request $request)
    {
        try {
            $user = $request->user();

            if (!$user) {
                return response()->json([
                    'status'  => 'error',
                    'message' => 'Token không hợp lệ'
                ], 401);
            }

            $user->load(['group', 'warehouse']);

            return response()->json([
                'status'  => 'success',
                'message' => 'Token hợp lệ',
                'user'    => $user
            ]);
        } catch (\Exception $e) {
            Log::error('[CheckToken] Error', ['error' => $e->getMessage()]);

            return response()->json([
                'status'  => 'error',
                'message' => 'Lỗi xác thực token'
            ], 500);
        }
    }
}
