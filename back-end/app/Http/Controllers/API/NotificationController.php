<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class NotificationController extends Controller
{
    /**
     * Lấy danh sách thông báo của user hiện tại (phân trang)
     * GET /notifications?page=1&per_page=20&unread_only=false
     */
    public function index(Request $request)
    {
        $user = Auth::user();
        $userId = $user->user_id;

        $perPage    = (int) $request->query('per_page', 20);
        $unreadOnly = filter_var($request->query('unread_only', false), FILTER_VALIDATE_BOOLEAN);

        $query = AppNotification::forUser($userId)
            ->orderByDesc('created_at');

        if ($unreadOnly) {
            $query->unread();
        }

        $notifications = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data'    => $notifications->items(),
            'meta'    => [
                'current_page' => $notifications->currentPage(),
                'last_page'    => $notifications->lastPage(),
                'per_page'     => $notifications->perPage(),
                'total'        => $notifications->total(),
            ],
        ]);
    }

    /**
     * Số lượng thông báo chưa đọc
     * GET /notifications/unread-count
     */
    public function unreadCount()
    {
        $user   = Auth::user();
        $userId = $user->user_id;

        $count = AppNotification::forUser($userId)->unread()->count();

        return response()->json([
            'success' => true,
            'data'    => ['unread_count' => $count],
        ]);
    }

    /**
     * Đánh dấu một thông báo đã đọc
     * PATCH /notifications/{id}/read
     */
    public function markAsRead($id)
    {
        $user   = Auth::user();
        $userId = $user->user_id;

        $notification = AppNotification::forUser($userId)->find((int) $id);

        if (!$notification) {
            return response()->json([
                'success' => false,
                'message' => "Notification #{$id} not found for user {$userId}",
            ], 404);
        }

        $notification->markAsRead();

        return response()->json([
            'success' => true,
            'message' => 'Notification marked as read',
            'data'    => $notification,
        ]);
    }

    /**
     * Đánh dấu tất cả thông báo đã đọc
     * PATCH /notifications/read-all
     */
    public function markAllAsRead()
    {
        $user   = Auth::user();
        $userId = $user->user_id;

        $updated = AppNotification::forUser($userId)
            ->unread()
            ->update([
                'is_read' => true,
                'read_at' => now(),
            ]);

        return response()->json([
            'success' => true,
            'message' => "{$updated} notifications marked as read",
            'data'    => ['updated_count' => $updated],
        ]);
    }

    /**
     * Xóa một thông báo
     * DELETE /notifications/{id}
     */
    public function destroy($id)
    {
        $user   = Auth::user();
        $userId = $user->user_id;

        $notification = AppNotification::forUser($userId)->find((int) $id);

        if (!$notification) {
            return response()->json([
                'success' => false,
                'message' => "Notification #{$id} not found for user {$userId}",
            ], 404);
        }

        $notification->delete();

        return response()->json([
            'success' => true,
            'message' => 'Notification deleted',
        ]);
    }

    /**
     * Xóa tất cả thông báo đã đọc
     * DELETE /notifications/read
     */
    public function destroyRead()
    {
        $user   = Auth::user();
        $userId = $user->user_id;

        $deleted = AppNotification::forUser($userId)
            ->where('is_read', true)
            ->delete();

        return response()->json([
            'success' => true,
            'message' => "{$deleted} read notifications deleted",
            'data'    => ['deleted_count' => $deleted],
        ]);
    }
}
