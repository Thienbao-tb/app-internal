import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Platform,
  UIManager,
  LayoutAnimation,
  Alert,
  FlatList,
  Modal,
  Dimensions,
  TouchableWithoutFeedback,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CustomHeader from '../../../components/CustomHeader';
import CustomModal from '../../../components/CustomModal';
import {
  API_THAU,
  API_ERP,
  API_URL,
  X_API_KEY,
} from '../../../constant/ApiConfig';
import * as DocumentPicker from '@react-native-documents/picker';
const { width, height } = Dimensions.get('window');
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';

const CACHE_KEY = 'create_order_draft';

const CreateOrderScreen = ({ navigation, route }) => {
  const [isEditMode, setIsEditMode] = useState(false);
  const [editDraftId, setEditDraftId] = useState(null);
  const [products, setProducts] = useState([]);
  const [searchProduct, setSearchProduct] = useState('');
  const [searchCustomer, setSearchCustomer] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [customer, setCustomer] = useState('');
  const [orderDate, setOrderDate] = useState(
    new Date().toLocaleString('vi-VN'),
  );
  // Thêm vào phần khai báo state (sau dòng 24):
  const [selectedWarehouseId, setSelectedWarehouseId] = useState('1'); // hoặc lấy từ user
  const [warehouses, setWarehouses] = useState([]); // ← THÊM
  const [showWarehouseDropdown, setShowWarehouseDropdown] = useState(false);
  const [orderCode, setOrderCode] = useState('');
  const [discount, setDiscount] = useState('0');
  const [notes, setNotes] = useState('');
  // Batch Modal State
  const [searchProductResults, setSearchProductResults] = useState([]);
  const [searchCustomerResults, setSearchCustomerResults] = useState([]);
  const [customerSearchLoading, setCustomerSearchLoading] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [customerId, setCustomerId] = useState('');
  const [customerExternalId, setCustomerExternalId] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);
  const [showContractModal, setShowContractModal] = useState(false);
  const [contractList, setContractList] = useState([]);
  const [selectedContract, setSelectedContract] = useState(null);
  const [contractSearchKey, setContractSearchKey] = useState('');
  const [showContractProductsModal, setShowContractProductsModal] = useState(false);
  const [contractProducts, setContractProducts] = useState([]);
  const [selectedContractProductIds, setSelectedContractProductIds] = useState(new Set());
  const [contractProductSearchKey, setContractProductSearchKey] = useState('');
  const [activeContractGid, setActiveContractGid] = useState(null);

  const showToast = useCallback((type, text1, text2 = '') => {
    setTimeout(() => {
      Toast.show({ type, text1, text2, position: 'top', duration: 3000 });
    }, 0);
  }, []);

  // Load draft from cache
  useEffect(() => {
    const loadDraft = async () => {
      try {
        const { draftData, isEditMode: editModeParam } = route.params || {};

        if (editModeParam && draftData) {
          console.log('🔍 RAW draft data:', JSON.stringify(draftData, null, 2));

          setIsEditMode(true);
          setEditDraftId(draftData.id);

          // ✅ FIXED: Mapping chính xác từ draft_order_items
          const normalizedProducts = (draftData.products || []).map(
            (p, index) => {
              // Debug log để kiểm tra
              console.log(`📦 Mapping item ${index}:`, {
                draft_item_id: p.id,
                product_id: p.product_id,
                product_code: p.product_code || p.code,
                product_name: p.product_name || p.name,
              });

              return {
                id: `${Date.now()}-${index}-${Math.random()}`, // ✅ Local UI id mới
                draft_item_id: p.id, // ✅ ID của draft_order_items (24, 25...)
                product_id: p.product_id, // ✅ Product ID thật (1, 2, 3...) - QUAN TRỌNG!
                code: p.product_code || p.code, // ✅ Ưu tiên product_code
                name: p.product_name || p.name, // ✅ Ưu tiên product_name
                price: parseFloat(p.unit_price || p.price || 0),
                quantity: parseFloat(p.quantity || 0),
                discount: parseFloat(p.discount_percent || p.discount || 0),
                unit: p.unit_name || p.unit || '',
                han_muc_con: p.han_muc_con || null,
                // ✅ Khôi phục thầu fields
                from_contract_id: p.from_contract_id || p.goi_thau_id || null,
                contract_type: p.contract_type || null,
                phan_bo_id: p.phan_bo_id || null,
                goi_thau_id: p.goi_thau_id || null,
                so_hop_dong: p.so_hop_dong || null,
              };
            },
          );

          console.log('✅ Normalized products:', normalizedProducts);

          setProducts(normalizedProducts);
          setCustomer(draftData.customer || '');
          setCustomerId(draftData.customerId || '');
          setCustomerExternalId(draftData.customerExternalId || '');
          setSearchCustomer(draftData.customer || '');
          setNotes(draftData.notes || '');
          setDiscount(draftData.discount?.toString() || '0');

          // ✅ Khôi phục trạng thái thầu nếu là đơn thầu
          if (draftData.order_type === 'don_thau' && draftData.selectedContract) {
            setSelectedContract(draftData.selectedContract);
            setActiveContractGid(draftData.selectedContract.goi_thau_id);
          }

          const warehouseExternalId =
            draftData.selectedWarehouseId || draftData.warehouse_id;
          if (warehouseExternalId && warehouses.length > 0) {
            const selectedWarehouse = warehouses.find(
              w => w.external_id == warehouseExternalId,
            );
            if (selectedWarehouse) {
              setSelectedWarehouseId(selectedWarehouse.id);
              console.log('✅ Set warehouse ID:', selectedWarehouse.id);
            }
          }
        } else {
          // Load from cache
          const cachedDraft = await AsyncStorage.getItem(CACHE_KEY);
          if (cachedDraft) {
            const draft = JSON.parse(cachedDraft);
            setProducts(draft.products || []);
            setCustomer(draft.customer || '');
            setCustomerId(draft.customerId || '');
            setCustomerExternalId(draft.customerExternalId || '');
            setSearchCustomer(draft.searchCustomer || '');
            setNotes(draft.notes || '');
            setDiscount(draft.discount || '0');
            console.log('✅ Load draft from cache:', draft);
          }
        }
      } catch (error) {
        console.log('❌ Lỗi load draft:', error);
      }
    };
    loadDraft();
  }, [route, warehouses]);
  // Auto-save draft to cache
  useEffect(() => {
    const saveDraft = async () => {
      try {
        const draft = {
          products,
          customer,
          customerId,
          customerExternalId,
          searchCustomer,
          notes,
          discount,
          timestamp: new Date().toISOString(),
        };
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(draft));
        console.log('💾 Saved draft');
      } catch (error) {
        console.log('❌ Lỗi save draft:', error);
      }
    };

    // Debounce để tránh save quá thường xuyên
    const timer = setTimeout(saveDraft, 1000);
    return () => clearTimeout(timer);
  }, [
    products,
    customer,
    customerId,
    customerExternalId,
    searchCustomer,
    notes,
    discount,
  ]);


  useEffect(() => {
    const loadUserData = async () => {
      try {
        const userData = await AsyncStorage.getItem('userData');
        if (userData) {
          const user = JSON.parse(userData);
          setCurrentUser(user);

          // Role 1 hoặc 2: Load danh sách kho để chọn
          if (user.group_id === 1 || user.group_id === 2) {
            fetchWarehouses();
            setSelectedWarehouseId(null); // ← Chưa chọn kho nào
          } else {
            // Role khác: Dùng warehouse_id của user
            setSelectedWarehouseId(user.warehouse_id);
          }

          console.log('✅ Load user data:', user);
        }
      } catch (error) {
        console.log('❌ Lỗi load user data:', error);
      }
    };
    loadUserData();
  }, [fetchWarehouses]);



  const fetchWarehouses = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/warehouses`);
      const result = await response.json();
      if (result.status === true && result.data) {
        setWarehouses(result.data);
      } else {
        setWarehouses([]);
      }
    } catch (error) {
      console.log('❌ Error fetching warehouses:', error);
      showToast('error', 'Lỗi', 'Không thể tải danh sách kho');
    }
  }, [showToast]);

  const fetchSearchProducts = useCallback(async key => {
    try {
      const response = await fetch(`${API_ERP}/products?search=${key}`, {
        headers: {
          'X-API-KEY': X_API_KEY,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
      });
      const result = await response.json();
      if (result.status === 'success' && result.data) {
        setSearchProductResults(result.data);
      } else {
        setSearchProductResults([]);
      }
    } catch (error) {
      console.log('Error fetching products:', error);
      setSearchProductResults([]);
    }
  }, []);

  const fetchSearchCustomers = useCallback(async key => {
    try {
      setCustomerSearchLoading(true);
      const url = `${API_ERP}/customers?search=${key}&limit=30`;
      const response = await fetch(url, {
        headers: {
          'X-API-KEY': X_API_KEY,
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
      });
      const result = await response.json();
      if (result.status === 'success' && result.data) {
        setSearchCustomerResults(result.data);
        console.log('✅ Found customers:', result.data.length);
      } else {
        setSearchCustomerResults([]);
      }
    } catch (error) {
      console.log('❌ Error fetching customers:', error);
      setSearchCustomerResults([]);
    } finally {
      setCustomerSearchLoading(false);
    }
  }, []);

  useEffect(() => {
    if (searchProduct.trim()) {
      fetchSearchProducts(searchProduct);
    } else {
      setSearchProductResults([]);
    }
  }, [searchProduct, fetchSearchProducts]);

  useEffect(() => {
    if (searchCustomer.trim()) {
      fetchSearchCustomers(searchCustomer);
    } else {
      setSearchCustomerResults([]);
    }
  }, [searchCustomer, fetchSearchCustomers]);

  const subTotal = useMemo(() => {
    return products.reduce((sum, p) => {
      const itemTotal = p.price * p.quantity;
      const itemDiscount = itemTotal * (p.discount / 100);
      return sum + (itemTotal - itemDiscount);
    }, 0);
  }, [products]);

  const fetchProductsThau = useCallback(async externalId => {
    try {
      const response = await fetch(
        `${API_THAU}/authentication/api_product_thau_by_customer/${externalId}/`,
      );
      const result = await response.json();

      if (result.status && result.products) {
        const mappedProducts = result.products.map(item => ({
          id: item.thuoc_id,
          product_id: item.thuoc_id,
          code: item.prd_code,
          name: item.prd_name,
          price: item.gia_trung_thau,
          unit: item.prd_unit_name,
          han_muc_con: item.is_unlimited === 1 ? null : (item.han_muc_con || null),
          external_id: item.external_id,
        }));

        // ✅ THÊM KIỂM TRA LENGTH
        if (mappedProducts.length === 0) {
          setSearchProductResults([]);
          showToast(
            'info',
            'Thông báo',
            'Khách hàng này không có sản phẩm thầu',
          );
        } else {
          setSearchProductResults(mappedProducts);
          showToast(
            'success',
            'Tìm thấy sản phẩm thầu',
            `${mappedProducts.length} sản phẩm`,
          );
        }
      } else {
        setSearchProductResults([]);
        showToast('info', 'Thông báo', 'Khách hàng này không có sản phẩm thầu');
      }
    } catch (error) {
      console.log('Error fetching products thau:', error);
      showToast('error', 'Lỗi', 'Không thể tải sản phẩm thầu');
    }
  }, [showToast]);

  const filteredContracts = useMemo(() => {
    if (!contractSearchKey.trim()) return contractList;

    const key = contractSearchKey.toLowerCase();
    return contractList.filter(
      contract =>
        contract.so_hop_dong?.toLowerCase().includes(key) ||
        contract.so_quyet_dinh_trung_thau?.toLowerCase().includes(key) ||
        contract.ten_goi_thau?.toLowerCase().includes(key),
    );
  }, [contractList, contractSearchKey]);

  const filteredContractProducts = useMemo(() => {
    if (!contractProductSearchKey.trim()) return contractProducts;
    const key = contractProductSearchKey.toLowerCase();
    return contractProducts.filter(
      item =>
        item.prd_code?.toLowerCase().includes(key) ||
        item.prd_name?.toLowerCase().includes(key),
    );
  }, [contractProducts, contractProductSearchKey]);

  // Set of product_ids already added to the order from the currently selected contract
  const alreadyAddedFromContract = useMemo(() => {
    if (!selectedContract) return new Set();
    return new Set(
      products
        .filter(p => p.from_contract_id === selectedContract.goi_thau_id)
        .map(p => p.product_id),
    );
  }, [products, selectedContract]);

  //Gọi API lấy hợp đồng thầu theo customer id
  const fetchContracts = useCallback(async customerId => {
    try {

      console.log('📡 Fetching contracts for customer id:', customerId);

      const response = await fetch(
        `${API_THAU}/authentication/api_hop_dong_by_customer/${customerId}`,
      );
      const result = await response.json();

      if (
        result.status &&
        result.hop_dong_list &&
        result.hop_dong_list.length > 0
      ) {
        setContractList(result.hop_dong_list);
        setShowContractModal(true);
      } else {
        showToast('info', 'Thông báo', 'Khách hàng này không có hợp đồng thầu');
      }
    } catch (error) {
      console.log('Error fetching contracts:', error);
      showToast('error', 'Lỗi', 'Không thể tải danh sách hợp đồng');
    }
  }, [showToast]);


  const handleSelectContract = useCallback(
    async contract => {
      const isSameContract = contract.goi_thau_id === activeContractGid;

      if (!isSameContract) {
        // Xóa toàn bộ sản phẩm của hợp đồng cũ
        setProducts(prev => prev.filter(p => p.from_contract_id !== activeContractGid));
      }

      setSelectedContract(contract);
      setShowContractModal(false);

      try {
        console.log('📡 Fetching contract products with URL:', `${API_THAU}/authentication/api_product_thau_by_customer/${customerId}/${contract.goi_thau_id}`);
        const response = await fetch(
          `${API_THAU}/authentication/api_product_thau_by_customer/${customerId}/${contract.goi_thau_id}`,
        );
        const result = await response.json();
        console.log('📦 Contract products result:', JSON.stringify(result, null, 2));

        if (result.status && result.products && result.products.length > 0) {
          setContractProducts(result.products);

          if (isSameContract) {
            // Pre-check các sản phẩm đã được thêm vào đơn từ hợp đồng này
            const alreadyIds = new Set(
              products
                .filter(p => p.from_contract_id === activeContractGid)
                .map(p => p.product_id),
            );
            setSelectedContractProductIds(alreadyIds);
          } else {
            setSelectedContractProductIds(new Set());
          }

          setShowContractProductsModal(true);
        } else {
          showToast('info', 'Thông báo', 'Hợp đồng này không có sản phẩm');
        }
      } catch (error) {
        console.log('Error loading contract products:', error);
        showToast('error', 'Lỗi', 'Không thể tải sản phẩm');
      }
    },
    [customerId, activeContractGid, products],
  );

  const handleToggleContractProduct = useCallback(thuocId => {
    setSelectedContractProductIds(prev => {
      const next = new Set(prev);
      if (next.has(thuocId)) {
        next.delete(thuocId);
      } else {
        next.add(thuocId);
      }
      return next;
    });
  }, []);

  const handleConfirmContractProducts = useCallback(() => {
    if (selectedContractProductIds.size === 0) {
      showToast('error', 'Thông báo', 'Vui lòng chọn ít nhất một sản phẩm');
      return;
    }

    const updatedProducts = [...products];
    let addedCount = 0;
    let updatedCount = 0;

    contractProducts
      .filter(item => selectedContractProductIds.has(item.thuoc_id))
      .forEach(item => {
        const existingIndex = updatedProducts.findIndex(
          p => p.product_id === item.thuoc_id,
        );
        if (existingIndex !== -1) {
          updatedProducts[existingIndex] = {
            ...updatedProducts[existingIndex],
            quantity: updatedProducts[existingIndex].quantity + 1,
          };
          updatedCount++;
        } else {
          updatedProducts.push({
            id: Date.now().toString() + item.thuoc_id + Math.random(),
            product_id: item.thuoc_id,
            code: item.prd_code,
            name: item.prd_name,
            price: item.gia_trung_thau,
            quantity: 1,
            discount: 0,
            unit: item.prd_unit_name,
            han_muc_con: item.is_unlimited === 1 ? null : (item.han_muc_con || null),
            from_contract_id: selectedContract?.goi_thau_id,
            contract_type: selectedContract?.loai_thau,
            phan_bo_id: item.phan_bo_id ?? null,
            goi_thau_id: selectedContract?.goi_thau_id ?? null,
            so_hop_dong: selectedContract?.so_hop_dong ?? null,
          });
          addedCount++;
        }
      });

    setProducts(updatedProducts);
    setActiveContractGid(selectedContract?.goi_thau_id);
    setShowContractProductsModal(false);
    setContractProducts([]);
    setSelectedContractProductIds(new Set());
    showToast(
      'success',
      'Thêm thành công',
      `${addedCount} mới, ${updatedCount} cập nhật số lượng`,
    );
  }, [contractProducts, selectedContractProductIds, products, selectedContract]);


  const selectCustomerFromSearch = useCallback(customerItem => {
    setCustomer(customerItem.name); // ← Tên khách hàng
    setCustomerId(customerItem.id); // ← ID khách hàng (số)
    setCustomerExternalId(customerItem.external_id);
    setSearchCustomer(customerItem.name);
    setShowCustomerDropdown(false);

    console.log('✅ Selected customer (full info):', JSON.stringify(customerItem, null, 2));
  }, []);

  const handleLoadProductsThau = useCallback(() => {
    if (!customerId) {
      setTimeout(() => {
        showToast('error', 'Thông báo', 'Vui lòng chọn khách hàng trước');
      }, 0);
      return;
    }

    // Nếu đang có sản phẩm thường, xóa trước khi load thầu
    const hasRegularProducts = products.some(p => !p.from_contract_id);
    if (hasRegularProducts) {
      setProducts(prev => prev.filter(p => p.from_contract_id));
      showToast('info', 'Đã xóa sản phẩm thường', 'Chuyển sang đơn hàng thầu');
    }

    fetchContracts(customerId);
  }, [customerId, fetchContracts, products, showToast]);

  const addProductFromSearch = useCallback(
    product => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

      // Nếu đang có sản phẩm thầu, xóa trước khi thêm sản phẩm thường
      const hasThauProducts = products.some(p => p.from_contract_id);
      const baseProducts = hasThauProducts
        ? products.filter(p => !p.from_contract_id)
        : [...products];

      if (hasThauProducts) {
        setActiveContractGid(null);
        setSelectedContract(null);
        showToast('info', 'Đã xóa sản phẩm thầu', 'Chuyển sang đơn hàng thường');
      }

      const existingProductIndex = baseProducts.findIndex(
        p => p.product_id === product.id,
      );

      if (existingProductIndex !== -1) {
        setProducts(
          baseProducts.map((p, i) =>
            i === existingProductIndex ? { ...p, quantity: p.quantity + 1 } : p,
          ),
        );
      } else {
        const newProduct = {
          id: Date.now().toString(),
          product_id: product.id,
          code: product.code,
          name: product.name,
          price: product.price,
          quantity: 1,
          discount: 10,
        };
        setProducts([...baseProducts, newProduct]);
      }

      setSearchProduct('');
      setShowSearchDropdown(false);
    },
    [products, showToast],
  );

  const removeProduct = useCallback(id => {
    setProductToDelete(id);
    setShowDeleteModal(true);
  }, []);
  const confirmDeleteProduct = useCallback(() => {
    if (productToDelete) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setProducts(prev => prev.filter(p => p.id !== productToDelete));
      setProductToDelete(null);
    }
    setShowDeleteModal(false);
  }, [productToDelete]);
  const updateProduct = useCallback((id, field, value) => {
    setProducts(prevProducts =>
      prevProducts.map(p => {
        if (p.id === id) {
          if (field === 'quantity') {
            const newQuantity = parseFloat(value) || 0;
            const maxLimit = parseFloat(p.han_muc_con) || 0;

            // ✅ CHỈ kiểm tra hạn mức nếu sản phẩm có han_muc_con
            if (p.han_muc_con && newQuantity > maxLimit) {
              showToast(
                'error',
                'Thông báo',
                `Không được vượt quá hạn mức: ${maxLimit}`,
              );
              return p;
            }
            return { ...p, quantity: newQuantity };
          }
          return {
            ...p,
            [field]:
              field === 'name' || field === 'batch'
                ? value
                : parseFloat(value) || 0,
          };
        }
        return p;
      }),
    );
  }, [showToast]);

  const total = useMemo(() => {
    return subTotal - (parseFloat(discount) || 0);
  }, [subTotal, discount]);

  const handleSaveOrder = useCallback(() => {
    // Debug log
    console.log('🔍 DEBUG handleSaveOrder:', {
      selectedWarehouseId,
      group_id: currentUser?.group_id,
      warehouses: warehouses.length,
    });

    // ✅ VALIDATE 1: Kiểm tra user info
    if (!currentUser) {
      showToast('error', 'Lỗi', 'Không tìm thấy thông tin người dùng');
      return;
    }

    // ✅ VALIDATE 2: Kiểm tra kho hàng (Admin/Manager bắt buộc chọn)
    if (currentUser.group_id === 1 || currentUser.group_id === 2) {
      console.log('👤 User là Admin/Manager, kiểm tra warehouse');

      // Check 1: selectedWarehouseId phải có giá trị
      if (
        !selectedWarehouseId ||
        selectedWarehouseId === '' ||
        selectedWarehouseId === null
      ) {
        console.log('❌ Warehouse không được chọn:', selectedWarehouseId);
        showToast('error', 'Cảnh báo', 'Vui lòng chọn kho hàng');
        return; // ← DỪNG ở đây
      }

      // Check 2: Warehouse phải tồn tại
      const selectedWarehouse = warehouses.find(
        w => w.id == selectedWarehouseId,
      );
      if (!selectedWarehouse) {
        console.log('❌ Warehouse không tìm thấy:', selectedWarehouseId);
        showToast('error', 'Cảnh báo', 'Kho được chọn không tồn tại');
        return; // ← DỪNG ở đây
      }

      // Check 3: Warehouse phải có external_id
      if (!selectedWarehouse.external_id) {
        console.log('❌ Warehouse không có external_id:', selectedWarehouse);
        showToast(
          'error',
          'Cảnh báo',
          'Kho được chọn không hợp lệ (thiếu external_id)',
        );
        return; // ← DỪNG ở đây
      }

      console.log('✅ Warehouse hợp lệ:', selectedWarehouse.name);
    } else {
      // ✅ Sales user: kiểm tra có warehouse_id không
      if (!currentUser.warehouse_id) {
        console.log('❌ Sales user không có warehouse_id');
        showToast(
          'error',
          'Cảnh báo',
          'Thông tin kho chưa được cấu hình cho tài khoản',
        );
        return; // ← DỪNG ở đây
      }
      console.log('✅ Sales user có warehouse_id:', currentUser.warehouse_id);
    }

    // ✅ VALIDATE 3: Kiểm tra khách hàng
    if (!customerId || customerId === '' || customerId === 0) {
      showToast('error', 'Cảnh báo', 'Vui lòng chọn khách hàng');
      return;
    }

    // ✅ VALIDATE 4: Kiểm tra sản phẩm
    if (products.length === 0) {
      showToast('error', 'Cảnh báo', 'Vui lòng thêm ít nhất một sản phẩm');
      return;
    }

    // ✅ VALIDATE 5: Kiểm tra ngày
    if (!orderDate || orderDate.trim() === '') {
      showToast('error', 'Cảnh báo', 'Vui lòng nhập ngày đơn hàng');
      return;
    }

    console.log('✅ Tất cả validate hợp lệ, hiển thị modal xác nhận');
    // ✅ Tất cả hợp lệ -> hiển thị modal xác nhận
    setShowSaveModal(true);
  }, [
    products,
    customerId,
    orderDate,
    currentUser,
    selectedWarehouseId,
    warehouses,
  ]);

  const confirmSaveOrder = useCallback(async () => {
    // ✅ VALIDATE trước khi gửi
    if (!currentUser) {
      showToast('error', 'Lỗi', 'Không tìm thấy thông tin người dùng');
      setShowSaveModal(false);
      return;
    }

    // Kiểm tra warehouse
    if (currentUser.group_id === 1 || currentUser.group_id === 2) {
      if (
        !selectedWarehouseId ||
        selectedWarehouseId === '' ||
        selectedWarehouseId === null
      ) {
        showToast('error', 'Cảnh báo', 'Vui lòng chọn kho hàng');
        setShowSaveModal(false);
        return;
      }
      const selectedWarehouse = warehouses.find(
        w => w.id == selectedWarehouseId,
      );
      if (!selectedWarehouse || !selectedWarehouse.external_id) {
        showToast('error', 'Cảnh báo', 'Kho được chọn không hợp lệ');
        setShowSaveModal(false);
        return;
      }
    } else {
      if (!currentUser.warehouse_id) {
        showToast('error', 'Cảnh báo', 'Thông tin kho chưa được cấu hình');
        setShowSaveModal(false);
        return;
      }
    }

    // Kiểm tra khách hàng
    if (!customerId || customerId === '' || customerId === 0) {
      showToast('error', 'Cảnh báo', 'Vui lòng chọn khách hàng');
      setShowSaveModal(false);
      return;
    }

    // Kiểm tra sản phẩm
    if (products.length === 0) {
      showToast('error', 'Cảnh báo', 'Vui lòng thêm ít nhất một sản phẩm');
      setShowSaveModal(false);
      return;
    }

    setShowSaveModal(false);
    setOrderDate(new Date().toLocaleString('vi-VN'));

    try {
      let warehouseIdToSend;

      if (currentUser.group_id === 1 || currentUser.group_id === 2) {
        const selectedWarehouse = warehouses.find(
          w => w.id == selectedWarehouseId,
        );
        warehouseIdToSend = selectedWarehouse?.external_id;

        if (!warehouseIdToSend) {
          console.log('❌ Lỗi: Không tìm thấy external_id của kho');
          showToast('error', 'Lỗi', 'Không tìm thấy external_id của kho');
          return;
        }

        console.log('✅ Admin/Manager gửi warehouse_id:', warehouseIdToSend);
      } else {
        warehouseIdToSend = currentUser.warehouse_id;

        if (!warehouseIdToSend) {
          console.log('❌ Lỗi: Sales user không có warehouse_id');
          showToast('error', 'Lỗi', 'Thông tin kho người dùng không hợp lệ');
          return;
        }

        console.log('✅ Sales gửi warehouse_id:', warehouseIdToSend);
      }

      // ✅ FIXED: Tạo payload với product_id chính xác
      const orderPayload = {
        user_id: currentUser.user_id,
        user_name: currentUser.first_name + ' ' + currentUser.last_name,
        warehouse_id: warehouseIdToSend,
        warehouse_name: '',
        warehouse_code: '',
        customer_id: customerId,
        customer_name: customer,
        discount: parseFloat(discount) || 0,
        notes: notes || '',
        order_type: products.some(p => p.from_contract_id) ? 'don_thau' : 'don_thuong',
        is_from_subcontractors: products.some(p => p.from_contract_id) ? 1 : 0,
        items: products.map((p, idx) => {
          // ✅ Debug log từng item trước khi gửi
          console.log(`📤 Sending item ${idx}:`, {
            product_id: p.product_id,
            type: typeof p.product_id,
            code: p.code,
            name: p.name,
          });

          // ✅ QUAN TRỌNG: Đảm bảo product_id là số thật
          const productId = parseInt(p.product_id);

          if (isNaN(productId) || productId <= 0) {
            console.error('❌ Invalid product_id:', p);
            throw new Error(`Sản phẩm "${p.name}" có product_id không hợp lệ`);
          }

          return {
            product_id: productId, // ✅ Phải là số (1, 2, 3...)
            product_code: p.code,
            product_name: p.name,
            quantity: parseFloat(p.quantity),
            unit_price: parseFloat(p.price),
            discount_percent: parseFloat(p.discount || 0),
            han_muc_con: p.han_muc_con,
            unit_name: p.unit,
            line_number: idx + 1,
            phan_bo_id: p.phan_bo_id ?? null,
            goi_thau_id: p.goi_thau_id ?? null,
            so_hop_dong: p.so_hop_dong ?? null,
          };
        }),
      };

      console.log('📦 Final payload:', JSON.stringify(orderPayload, null, 2));

      const url = isEditMode
        ? `${API_URL}/draft-orders/${editDraftId}/update` // ← Đổi endpoint
        : `${API_URL}/draft-orders`;

      const method = 'POST';

      console.log(`📡 Sending ${method} request to:`, url);

      const response = await fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
        timeout: 10000,
      });

      console.log('✅ Response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ HTTP Error:', response.status, errorText);
        showToast('error', 'Lỗi HTTP', `Server trả về lỗi ${response.status}`);
        return;
      }

      const responseText = await response.text();
      console.log('📝 Response text:', responseText);

      if (!responseText || responseText.trim() === '') {
        console.error('❌ Response trống');
        showToast('error', 'Lỗi', 'Server không trả về dữ liệu');
        return;
      }

      let result;
      try {
        result = JSON.parse(responseText);
      } catch (parseError) {
        console.error('❌ JSON Parse Error:', parseError);
        showToast('error', 'Lỗi', 'Server trả về dữ liệu không hợp lệ');
        return;
      }

      console.log('✅ Parsed result:', JSON.stringify(result, null, 2));

      if (result.status === true) {
        // Reset form
        setProducts([]);
        setSearchCustomer('');
        setCustomer('');
        setDiscount('0');
        setNotes('');
        setOrderCode('');
        setCustomerId('');
        setCustomerExternalId('');
        setIsEditMode(false);
        setEditDraftId(null);

        if (currentUser.group_id === 1 || currentUser.group_id === 2) {
          setSelectedWarehouseId(null);
        }

        await AsyncStorage.removeItem(CACHE_KEY);
        // ✅ Reset stack giống InboundConfirmScreen
        navigation.reset({
          index: 1, // ← Index 1 vì có 2 màn hình
          routes: [
            {
              name: 'MainTabs',
              params: { screen: 'Home' }, // ← Tab Home (ERPScreen)
            },
            {
              name: 'OrderDraftScreen',
              params: { refresh: true },
            },
          ],
        });

        if (isEditMode) {
          showToast('success', 'Thành công', 'Đơn hàng được lưu thành công');
        } else {
          showToast(
            'success',
            'Thành công',
            `Đơn hàng ${result.data?.reference_no || 'mới'} tạo thành công`,
          );
        }
      } else {
        const errorMessage = isEditMode
          ? 'Không thể lưu đơn hàng'
          : 'Không thể tạo đơn hàng';

        showToast(
          'error',
          'Lỗi',
          result.message || result.error || errorMessage,
        );
      }
    } catch (error) {
      console.error('❌ Lỗi gọi API:', error);
      showToast(
        'error',
        'Lỗi',
        error.message || 'Có lỗi xảy ra khi tạo đơn hàng',
      );
    }
  }, [
    products,
    currentUser,
    customerId,
    customer,
    notes,
    discount,
    selectedWarehouseId,
    warehouses,
    orderDate,
    isEditMode,
    editDraftId,
    navigation,
    selectedContract,
  ]);
  const handleReset = useCallback(() => {
    setShowResetModal(true);
  }, []);

  const confirmReset = useCallback(async () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);

    setProducts([]);
    setSearchCustomer('');
    setCustomer('');
    setCustomerId('');
    setDiscount('0');
    setNotes('');
    setOrderCode('');
    setCustomerExternalId('');

    // ← THÊM: Xóa cache khi reset
    try {
      await AsyncStorage.removeItem(CACHE_KEY);
    } catch (error) {
      console.log('❌ Lỗi xóa cache:', error);
    }

    setShowResetModal(false);
  }, []);
  const renderProductItem = useCallback(
    (product, index) => (
      <View key={product.id} style={styles.productCard}>
        <View style={styles.productHeader}>
          <View style={styles.productIconWrapper}>
            <Icon name="inventory-2" size={16} color="#D32F2F" />
          </View>

          <View style={styles.productInfo}>
            <Text style={styles.productCode}>{product.code}</Text>
            <Text style={styles.productNameInput}>{product.name}</Text>
          </View>

          <View style={styles.quantityWrapper}>
            <TextInput
              style={styles.quantityInput}
              value={product.quantity.toString()}
              keyboardType="numeric"
              onChangeText={val => updateProduct(product.id, 'quantity', val)}
            />
            {/* Nhãn bên dưới ô số lượng */}
            {product.contract_type === 'hop_dong_nguyen_tac' ? (
              <Text
                style={{
                  fontSize: 11,
                  color: '#1565C0',
                  marginTop: 4,
                  textAlign: 'center',
                  fontWeight: '600',
                }}
              >
                HĐNT
              </Text>
            ) : product.han_muc_con ? (
              <Text
                style={{
                  fontSize: 11,
                  color: '#999',
                  marginTop: 4,
                  textAlign: 'center',
                }}
              >
                Hạn mức: {product.han_muc_con}
              </Text>
            ) : null}
          </View>

          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => removeProduct(product.id)}
          >
            <Icon name="delete-outline" size={18} color="#D32F2F" />
          </TouchableOpacity>
        </View>
      </View>
    ),
    [removeProduct, updateProduct],
  );

  const renderSearchDropdownItem = useCallback(
    ({ item }) => (
      <TouchableOpacity
        style={styles.dropdownItem}
        onPress={() => addProductFromSearch(item)}
      >
        <View style={styles.dropdownItemContent}>
          <View>
            <Text style={styles.dropdownItemName}>{item.name}</Text>
          </View>
          {/* <Text style={styles.dropdownItemCode}>{item.code}</Text> */}
          {/* <Text style={styles.dropdownItemPrice}>{item.price.toLocaleString('vi-VN')} ₫</Text> */}
        </View>
      </TouchableOpacity>
    ),
    [addProductFromSearch],
  );

  return (
    <>
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />

        <CustomHeader
          title={isEditMode ? 'Chỉnh sửa đơn hàng' : 'Tạo đơn hàng'}
          subtitle={`${products.length} sản phẩm`}
          showBack={true}
          onBack={() => navigation.goBack()}
          rightIcon="refresh"
          onRightPress={handleReset}
        />

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.searchSection}>
            {/* <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, justifyContent: 'flex-end' }}>
                                  <TouchableOpacity style={{ backgroundColor: '#D32F2F', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 }}>
                                      <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 12 }}>Check Khuyến Mãi</Text>
                                  </TouchableOpacity>
                              </View> */}
            <View
              style={[
                styles.searchContainer,
                showSearchDropdown && styles.searchContainerActive,
              ]}
            >
              <Icon
                name="search"
                size={20}
                color="#999"
                style={styles.searchIcon}
              />
              <TextInput
                style={styles.searchInput}
                placeholder="Tìm kiếm sản phẩm..."
                placeholderTextColor="#999"
                value={searchProduct}
                onChangeText={text => {
                  setSearchProduct(text);
                  setShowSearchDropdown(text.trim().length > 0);
                }}
                onFocus={() =>
                  setShowSearchDropdown(searchProduct.trim().length > 0)
                }
              />
              <TouchableOpacity
                style={{
                  backgroundColor: '#fff',
                  padding: 6,
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: '#E0E0E0',
                }}
                onPress={handleLoadProductsThau} // ← THÊM dòng này
              >
                <Icon name="account-tree" size={20} color="#D32F2F" />
              </TouchableOpacity>
              {searchProduct.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    setSearchProduct('');
                    setShowSearchDropdown(false);
                  }}
                >
                  <Icon name="close" size={20} color="#999" />
                </TouchableOpacity>
              )}
            </View>

            {showSearchDropdown && searchProductResults.length > 0 && (
              <View style={styles.searchDropdown}>
                <FlatList
                  data={searchProductResults}
                  renderItem={renderSearchDropdownItem}
                  keyExtractor={item => item.id.toString()}
                  scrollEnabled={false}
                  ItemSeparatorComponent={() => (
                    <View style={styles.dropdownDivider} />
                  )}
                />
              </View>
            )}

            {showSearchDropdown &&
              searchProduct.trim() &&
              searchProductResults.length === 0 && (
                <View style={styles.searchDropdown}>
                  <View style={styles.noResultsContainer}>
                    <Icon name="search-off" size={32} color="#999" />
                    <Text style={styles.noResultsText}>
                      Không tìm thấy sản phẩm
                    </Text>
                  </View>
                </View>
              )}
          </View>

          {products.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconWrapper}>
                <Icon name="shopping-cart" size={48} color="#D32F2F" />
              </View>
              <Text style={styles.emptyTitle}>Chưa có sản phẩm</Text>
              <Text style={styles.emptyText}>
                Vui lòng tìm kiếm và thêm sản phẩm vào đơn hàng
              </Text>
            </View>
          ) : (
            <View style={styles.productsContainer}>
              <View style={styles.sectionHeader}>
                <Icon name="inventory" size={20} color="#D32F2F" />
                <Text style={styles.sectionTitle}>Danh sách sản phẩm</Text>
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>{products.length}</Text>
                </View>
              </View>

              {/* <ScrollView
                                  horizontal
                                  showsHorizontalScrollIndicator={true}
                                  style={{ borderRadius: 12 }}
                              >
                                  <View style={[styles.productTable, { width: TOTAL_TABLE_WIDTH }]}>
                                      <View style={styles.tableHeader}>
                                          <Text style={[styles.tableHeaderText, { width: dynamicWidths.name }]}>Sản phẩm (Mã - Tên)</Text>
                                          <Text style={[styles.tableHeaderText, { width: dynamicWidths.price }]}>Giá</Text>
                                          <Text style={[styles.tableHeaderText, { width: dynamicWidths.quantity }]}>SL</Text>
                                          <Text style={[styles.tableHeaderText, { width: dynamicWidths.batch }]}>Số lô</Text>
                                          <Text style={[styles.tableHeaderText, { width: dynamicWidths.discount }]}>Giảm</Text>
                                          <Text style={[styles.tableHeaderText, { width: dynamicWidths.total }]}>Thành tiền</Text>
                                          <View style={{ width: dynamicWidths.delete }} />
                                      </View>

                                      {products.map((product, index) => renderProductItem(product, index))}
                                  </View>
                              </ScrollView> */}
              <View>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {products.map((product, index) =>
                    renderProductItem(product, index),
                  )}
                </ScrollView>
              </View>
            </View>
          )}

          <View style={styles.orderInfoContainer}>
            <View style={styles.sectionHeader}>
              <Icon name="description" size={20} color="#D32F2F" />
              <Text style={styles.sectionTitle}>Thông tin đơn hàng</Text>
            </View>
            {/* THÊM: Chọn kho - chỉ hiện với role 1 và 2 */}
            {currentUser &&
              (currentUser.group_id === 1 || currentUser.group_id === 2) && (
                <View style={styles.infoCard}>
                  <Text style={styles.label}>Kho *</Text>
                  <TouchableOpacity
                    style={[
                      styles.searchContainer,
                      showWarehouseDropdown && styles.searchContainerActive,
                    ]}
                    onPress={() =>
                      setShowWarehouseDropdown(!showWarehouseDropdown)
                    }
                  >
                    <Icon
                      name="warehouse"
                      size={20}
                      color="#999"
                      style={styles.searchIcon}
                    />
                    <Text
                      style={[
                        styles.searchInput,
                        !selectedWarehouseId && styles.placeholder,
                      ]}
                    >
                      {selectedWarehouseId
                        ? warehouses.find(w => w.id == selectedWarehouseId)
                            ?.name || 'Chọn kho'
                        : 'Chọn kho'}
                    </Text>
                    <Icon
                      name={
                        showWarehouseDropdown
                          ? 'arrow-drop-up'
                          : 'arrow-drop-down'
                      }
                      size={24}
                      color="#999"
                    />
                  </TouchableOpacity>

                  {showWarehouseDropdown && warehouses.length > 0 && (
                    <View style={styles.searchDropdown}>
                      <FlatList
                        data={warehouses}
                        renderItem={({ item }) => (
                          <TouchableOpacity
                            style={styles.dropdownItem}
                            onPress={() => {
                              setSelectedWarehouseId(item.id);
                              setShowWarehouseDropdown(false);
                            }}
                          >
                            <View style={styles.dropdownItemContent}>
                              <Text style={styles.dropdownItemName}>
                                {item.name}
                              </Text>
                              {selectedWarehouseId == item.id && (
                                <Icon name="check" size={20} color="#D32F2F" />
                              )}
                            </View>
                          </TouchableOpacity>
                        )}
                        keyExtractor={item => item.id.toString()}
                        scrollEnabled={false}
                        ItemSeparatorComponent={() => (
                          <View style={styles.dropdownDivider} />
                        )}
                      />
                    </View>
                  )}
                </View>
              )}
            <View style={styles.infoCard}>
              <Text style={styles.label}>Khách hàng *</Text>
              <View
                style={[
                  styles.searchContainer,
                  showCustomerDropdown && styles.searchContainerActive,
                ]}
              >
                <Icon
                  name="search"
                  size={20}
                  color="#999"
                  style={styles.searchIcon}
                />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Tìm kiếm khách hàng..."
                  placeholderTextColor="#999"
                  value={searchCustomer}
                  onChangeText={text => {
                    setSearchCustomer(text);
                    setShowCustomerDropdown(text.trim().length > 0);
                    // Reset customer info khi user thay đổi text search
                    if (text !== customer) {
                      setCustomer('');
                      setCustomerId('');
                      setCustomerExternalId('');
                    }
                  }}
                  onFocus={() =>
                    setShowCustomerDropdown(searchCustomer.trim().length > 0)
                  }
                />
                {searchCustomer.length > 0 && (
                  <TouchableOpacity
                    onPress={() => {
                      setSearchCustomer('');
                      setCustomer('');
                      setCustomerId('');
                      setCustomerExternalId('');
                      setShowCustomerDropdown(false);
                    }}
                  >
                    <Icon name="close" size={20} color="#999" />
                  </TouchableOpacity>
                )}
              </View>

              {showCustomerDropdown && searchCustomerResults.length > 0 && (
                <View style={styles.searchDropdown}>
                  <ScrollView
                    nestedScrollEnabled={true}
                    keyboardShouldPersistTaps="handled"
                    style={{ maxHeight: 350 }}
                  >
                    {searchCustomerResults.map((item, index) => (
                      <View key={item.id.toString()}>
                        <TouchableOpacity
                          style={styles.dropdownItem}
                          onPress={() => selectCustomerFromSearch(item)}
                        >
                          <View style={{ flex: 1 }}>
                            {/* Tên khách hàng */}
                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 4 }}>
                              <Text style={{ fontSize: 13, color: '#212121', fontWeight: '600', marginRight: 4, minWidth: 56 }}>Tên KH:</Text>
                              <Text style={{ fontSize: 13, color: '#212121', fontWeight: '700', flex: 1, flexWrap: 'wrap' }}>
                                {item.name}
                              </Text>
                            </View>
                            {/* Địa chỉ mới */}
                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 2 }}>
                              <Text style={{ fontSize: 11, color: '#1565C0', fontWeight: '600', marginRight: 4, minWidth: 56 }}>ĐC mới:</Text>
                              <Text style={{ fontSize: 11, color: item.address_new ? '#1565C0' : '#BDBDBD', flex: 1, flexWrap: 'wrap', fontStyle: item.address_new ? 'normal' : 'italic' }}>
                                {item.address_new || 'Chưa cập nhật'}
                              </Text>
                            </View>
                            {/* Địa chỉ cũ */}
                            {item.address ? (
                              <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                                <Text style={{ fontSize: 11, color: '#757575', fontWeight: '600', marginRight: 4, minWidth: 56 }}>ĐC cũ:</Text>
                                <Text style={{ fontSize: 11, color: '#757575', flex: 1, flexWrap: 'wrap' }}>
                                  {item.address}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        </TouchableOpacity>
                        {index < searchCustomerResults.length - 1 && (
                          <View style={styles.dropdownDivider} />
                        )}
                      </View>
                    ))}
                  </ScrollView>
                </View>
              )}

              {showCustomerDropdown &&
                searchCustomer.trim() &&
                !customerSearchLoading &&
                searchCustomerResults.length === 0 && (
                  <View style={styles.searchDropdown}>
                    <View style={styles.noResultsContainer}>
                      <Icon name="search-off" size={32} color="#999" />
                      <Text style={styles.noResultsText}>
                        Không tìm thấy khách hàng
                      </Text>
                    </View>
                  </View>
                )}
            </View>

            {/* <View style={styles.infoCard}>
              <Text style={styles.label}>Ngày *</Text>
              <TextInput
                style={styles.input}
                value={orderDate}
                onChangeText={setOrderDate}
              />
            </View> */}

            <View style={styles.infoCard}>
              <Text style={styles.label}>Mã đơn hàng</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: '#F0F0F0', color: '#999' },
                ]}
                placeholder="Hệ thống tự động tạo"
                placeholderTextColor="#999"
                value={orderCode}
                editable={false} // ← THÊM dòng này
              />
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.label}>Ghi chú đơn hàng</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                multiline
                numberOfLines={4}
                value={notes}
                onChangeText={setNotes}
                placeholder="Nhập ghi chú..."
                placeholderTextColor="#999"
              />
            </View>
          </View>

          <View style={{ height: 60 }} />
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.footerContent}>
            {/* <View style={styles.totalRow}>
                <View style={styles.totalLeft}>
                  <Icon name="account-balance-wallet" size={20} color="#D32F2F" />
                  <Text style={styles.totalLabel}>Tổng cộng:</Text>
                </View>
                <Text style={styles.totalValue}>
                  {total.toLocaleString('vi-VN')} ₫
                </Text>
              </View> */}

            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleSaveOrder}
              activeOpacity={0.8}
            >
              <Icon name="check-circle" size={20} color="#fff" />
              <Text style={styles.saveButtonText}>
                {isEditMode ? 'Lưu lại' : 'Tạo đơn hàng'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Batch Selection Modal */}
      </View>

      {/* Modal Xác nhận xóa sản phẩm */}
      <CustomModal
        visible={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Xác nhận xóa"
        containerStyle={{
          width: width * 0.85,
          borderRadius: 16,
        }}
      >
        <View style={styles.confirmModalContent}>
          <Icon name="warning" size={48} color="#FF9800" />
          <Text style={styles.confirmModalText}>
            Bạn có chắc muốn xóa sản phẩm này?
          </Text>
          <View style={styles.confirmModalButtons}>
            <TouchableOpacity
              style={[styles.confirmButton, styles.cancelButton]}
              onPress={() => setShowDeleteModal(false)}
            >
              <Text style={styles.cancelButtonText}>Hủy</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmButton, styles.deleteConfirmButton]}
              onPress={confirmDeleteProduct}
            >
              <Text style={styles.confirmButtonText}>Xóa</Text>
            </TouchableOpacity>
          </View>
        </View>
      </CustomModal>

      {/* Modal Xác nhận làm lại */}
      <CustomModal
        visible={showResetModal}
        onClose={() => setShowResetModal(false)}
        title="Xác nhận làm lại"
        containerStyle={{
          width: width * 0.85,
          borderRadius: 16,
        }}
      >
        <View style={styles.confirmModalContent}>
          <Icon name="refresh" size={48} color="#FF9800" />
          <Text style={styles.confirmModalText}>
            Bạn có chắc muốn làm lại? Tất cả dữ liệu sẽ bị xóa.
          </Text>
          <View style={styles.confirmModalButtons}>
            <TouchableOpacity
              style={[styles.confirmButton, styles.cancelButton]}
              onPress={() => setShowResetModal(false)}
            >
              <Text style={styles.cancelButtonText}>Hủy</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmButton, styles.deleteConfirmButton]}
              onPress={confirmReset}
            >
              <Text style={styles.confirmButtonText}>Làm lại</Text>
            </TouchableOpacity>
          </View>
        </View>
      </CustomModal>

      {/* Modal Xác nhận tạo đơn */}
      <CustomModal
        visible={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        title="Xác nhận tạo đơn"
        containerStyle={{
          width: width * 0.85,
          borderRadius: 16,
        }}
      >
        <View style={styles.confirmModalContent}>
          <Icon name="check-circle" size={48} color="#4CAF50" />
          <Text style={styles.confirmModalText}>
            Bạn có chắc muốn {isEditMode ? 'lưu' : 'tạo'} đơn hàng này?
          </Text>
          <View style={styles.confirmModalButtons}>
            <TouchableOpacity
              style={[styles.confirmButton, styles.cancelButton]}
              onPress={() => setShowSaveModal(false)}
            >
              <Text style={styles.cancelButtonText}>Hủy</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmButton, styles.saveConfirmButton]}
              onPress={confirmSaveOrder}
            >
              <Text style={styles.confirmButtonText}>
                {isEditMode ? 'Lưu đơn' : 'Tạo đơn'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </CustomModal>
      {/* Modal Chọn Hợp Đồng */}
      <CustomModal
        visible={showContractModal}
        onClose={() => setShowContractModal(false)}
        title="Chọn hợp đồng thầu"
        containerStyle={{
          width: width * 0.9,
          borderRadius: 16,
        }}
      >
        <View >
          <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Tìm số hợp đồng, số QĐ..."
              placeholderTextColor="#999"
              value={contractSearchKey}
              onChangeText={setContractSearchKey}
            />
          </View>

          <ScrollView style={{ maxHeight: height * 0.6 }}>
            {filteredContracts.map(contract => (
              <TouchableOpacity
                key={contract.goi_thau_id}
                style={{
                  backgroundColor: '#fff',
                  borderRadius: 12,
                  padding: 16,
                  marginBottom: 12,
                  borderWidth: 1,
                  borderColor: '#E0E0E0',
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.05,
                  shadowRadius: 4,
                  elevation: 2,
                }}
                onPress={() => handleSelectContract(contract)}
              >
                {/* Badge loại hợp đồng */}
                <View style={{ flexDirection: 'row', marginBottom: 8 }}>
                  {contract.loai_thau === 'hop_dong_nguyen_tac' ? (
                    <View style={{
                      backgroundColor: '#E3F2FD',
                      borderRadius: 6,
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderWidth: 1,
                      borderColor: '#1565C0',
                    }}>
                      <Text style={{ fontSize: 11, color: '#1565C0', fontWeight: '700' }}>
                        📋 Hợp đồng nguyên tắc
                      </Text>
                    </View>
                  ) : (
                    <View style={{
                      backgroundColor: '#FFF3E0',
                      borderRadius: 6,
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderWidth: 1,
                      borderColor: '#E65100',
                    }}>
                      <Text style={{ fontSize: 11, color: '#E65100', fontWeight: '700' }}>
                        📄 Thầu thường
                      </Text>
                    </View>
                  )}
                </View>

                <Text style={{ fontSize: 13, marginBottom: 6 }}>
                  <Text style={{ color: '#666', fontWeight: '600' }}>Số hợp đồng: </Text>
                  <Text style={{ color: '#D32F2F', fontWeight: '700' }}>{contract.so_hop_dong || '---'}</Text>
                </Text>

                <Text style={{ fontSize: 13, marginBottom: 6 }}>
                  <Text style={{ color: '#666', fontWeight: '600' }}>Tên gói thầu: </Text>
                  <Text style={{ color: '#212121', fontWeight: '500' }}>{contract.ten_goi_thau || '---'}</Text>
                </Text>

                <Text style={{ fontSize: 13, marginBottom: 6 }}>
                  <Text style={{ color: '#666', fontWeight: '600' }}>Hiệu lực: </Text>
                  <Text style={{ color: '#212121' }}>
                    {contract.ngay_ap_dung ? new Date(contract.ngay_ap_dung).toLocaleDateString('vi-VN') : '---'}
                    {' → '}
                    {contract.ngay_het_hieu_luc ? new Date(contract.ngay_het_hieu_luc).toLocaleDateString('vi-VN') : '---'}
                  </Text>
                </Text>

                <Text style={{ fontSize: 13, marginBottom: 6 }}>
                  <Text style={{ color: '#666', fontWeight: '600' }}>Số HĐ đơn vị trúng thầu: </Text>
                  <Text style={{ color: '#212121' }}>{contract.so_hop_dong_don_vi || '---'}</Text>
                </Text>

                <Text style={{ fontSize: 13, marginBottom: 6 }}>
                  <Text style={{ color: '#666', fontWeight: '600' }}>Số QĐ trúng thầu: </Text>
                  <Text style={{ color: '#212121' }}>
                    {contract.so_quyet_dinh_trung_thau || '---'}
                    {contract.ngay_quyet_dinh_trung_thau
                      ? ` (${new Date(contract.ngay_quyet_dinh_trung_thau).toLocaleDateString('vi-VN')})`
                      : ''}
                  </Text>
                </Text>

                <Text style={{ fontSize: 13 }}>
                  <Text style={{ color: '#666', fontWeight: '600' }}>Mã gói thầu: </Text>
                  <Text style={{ color: '#212121' }}>{contract.ma_goi_thau || '---'}</Text>
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </CustomModal>

      {/* Modal Chọn Sản Phẩm Từ Hợp Đồng */}
      <CustomModal
        visible={showContractProductsModal}
        onClose={() => {
          setShowContractProductsModal(false);
          setContractProductSearchKey('');
        }}
        title={`Sản phẩm (${selectedContractProductIds.size}/${contractProducts.length})`}
        containerStyle={{ width: width * 0.95, borderRadius: 16 }}
      >
        <View>
          {/* Search */}
          <View style={[styles.searchContainer, { marginBottom: 10 }]}>
            <Icon name="search" size={18} color="#999" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Tìm theo mã hoặc tên sản phẩm..."
              placeholderTextColor="#999"
              value={contractProductSearchKey}
              onChangeText={setContractProductSearchKey}
            />
            {contractProductSearchKey.length > 0 && (
              <TouchableOpacity onPress={() => setContractProductSearchKey('')}>
                <Icon name="close" size={18} color="#999" />
              </TouchableOpacity>
            )}
          </View>

          {/* Chọn tất cả */}
          <TouchableOpacity
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 10,
              marginBottom: 8,
              gap: 10,
            }}
            onPress={() => {
              // Chỉ tính những sản phẩm chưa được thêm (không bị khóa)
              const selectableIds = contractProducts
                .filter(p => !alreadyAddedFromContract.has(p.thuoc_id))
                .map(p => p.thuoc_id);
              const allSelectableSelected = selectableIds.every(id =>
                selectedContractProductIds.has(id),
              );
              if (allSelectableSelected) {
                // Bỏ chọn tất cả những cái có thể bỏ chọn, giữ nguyên đã khóa
                setSelectedContractProductIds(new Set(alreadyAddedFromContract));
              } else {
                setSelectedContractProductIds(
                  new Set([...alreadyAddedFromContract, ...selectableIds]),
                );
              }
            }}
          >
            <Icon
              name={(() => {
                const selectableIds = contractProducts
                  .filter(p => !alreadyAddedFromContract.has(p.thuoc_id))
                  .map(p => p.thuoc_id);
                return selectableIds.length > 0 &&
                  selectableIds.every(id => selectedContractProductIds.has(id))
                  ? 'check-box'
                  : 'check-box-outline-blank';
              })()}
              size={22}
              color="#D32F2F"
            />
            <Text style={{ fontSize: 14, fontWeight: '600', color: '#212121' }}>Chọn tất cả</Text>
          </TouchableOpacity>

          <View style={{ height: 1, backgroundColor: '#F0F0F0', marginBottom: 8 }} />

          <ScrollView style={{ maxHeight: height * 0.5 }}>
            {filteredContractProducts.length === 0 ? (
              <View style={styles.noResultsContainer}>
                <Icon name="search-off" size={32} color="#999" />
                <Text style={styles.noResultsText}>Không tìm thấy sản phẩm</Text>
              </View>
            ) : null}
            {filteredContractProducts.map(item => {
              const isSelected = selectedContractProductIds.has(item.thuoc_id);
              const isLocked = alreadyAddedFromContract.has(item.thuoc_id);
              return (
                <TouchableOpacity
                  key={item.thuoc_id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingVertical: 12,
                    paddingHorizontal: 4,
                    borderBottomWidth: 1,
                    borderBottomColor: '#F5F5F5',
                    backgroundColor: isLocked ? '#F9F9F9' : isSelected ? '#FFF8F8' : '#fff',
                    gap: 12,
                    opacity: isLocked ? 0.7 : 1,
                  }}
                  onPress={() => !isLocked && handleToggleContractProduct(item.thuoc_id)}
                >
                  <Icon
                    name={isSelected ? 'check-box' : 'check-box-outline-blank'}
                    size={22}
                    color={isLocked ? '#9E9E9E' : isSelected ? '#D32F2F' : '#BDBDBD'}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, color: '#999', fontWeight: '600', marginBottom: 2 }}>
                      {item.prd_code}
                    </Text>
                    <Text style={{ fontSize: 13, color: '#212121', fontWeight: '500', lineHeight: 18 }}>
                      {item.prd_name}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
                      <Text style={{ fontSize: 12, color: '#D32F2F', fontWeight: '600' }}>
                        {parseFloat(item.gia_trung_thau || 0).toLocaleString('vi-VN')} ₫
                      </Text>
                      {item.prd_unit_name ? (
                        <Text style={{ fontSize: 12, color: '#666' }}>{item.prd_unit_name}</Text>
                      ) : null}
                      {item.is_unlimited === 1 ? (
                        <Text style={{ fontSize: 12, color: '#1565C0', fontWeight: '600' }}>Không giới hạn</Text>
                      ) : item.han_muc_con ? (
                        <Text style={{ fontSize: 12, color: '#FF9800' }}>Hạn mức: {item.han_muc_con}</Text>
                      ) : null}
                      {isLocked ? (
                        <View style={{ backgroundColor: '#E8F5E9', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 11, color: '#2E7D32', fontWeight: '700' }}>✓ Đã thêm</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <TouchableOpacity
            style={{
              backgroundColor: selectedContractProductIds.size > 0 ? '#D32F2F' : '#BDBDBD',
              paddingVertical: 14,
              borderRadius: 10,
              alignItems: 'center',
              marginTop: 16,
              flexDirection: 'row',
              justifyContent: 'center',
              gap: 8,
            }}
            onPress={handleConfirmContractProducts}
            disabled={selectedContractProductIds.size === 0}
          >
              <Icon name="add" size={20} color="#fff" />
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>
              Thêm {selectedContractProductIds.size} sản phẩm
            </Text>
          </TouchableOpacity>
        </View>
      </CustomModal>
    </>
  );
};

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end', // Đổi từ center
    backgroundColor: 'rgba(0,0,0,0.6)',
  },

  modalContainer: {
    width: width,
    maxHeight: height * 0.9, // Tăng từ 0.85
    backgroundColor: '#fff',
    borderTopLeftRadius: 24, // Chỉ bo góc trên
    borderTopRightRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
  },

  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212121',
    flex: 1,
  },

  subtitle: {
    fontSize: 13,
    color: '#666',
    marginTop: 4,
  },

  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  content: {
    flex: 1,
  },
  attachmentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#FAFAFA',
    gap: 8,
  },
  attachmentButtonText: {
    fontSize: 14,
    color: '#212121',
    fontWeight: '500',
    flex: 1,
  },
  attachmentPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  attachmentInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  attachmentName: {
    fontSize: 13,
    color: '#212121',
    fontWeight: '500',
  },
  attachmentSize: {
    fontSize: 11,
    color: '#999',
    marginTop: 2,
  },
  searchSection: {
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  searchContainerActive: {
    borderColor: '#D32F2F',
    backgroundColor: '#fff',
  },
  searchIcon: {
    marginRight: 4,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 14,
    color: '#333',
  },
  searchDropdown: {
    marginTop: 8,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    maxHeight: 350,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  dropdownItemContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  batchSubText: {
    fontSize: 11,
    color: '#666',
    marginTop: 2,
    fontStyle: 'italic',
  },
  dropdownItemCode: {
    fontSize: 12,
    color: '#999',
    fontWeight: '600',
    marginBottom: 4,
  },
  dropdownItemName: {
    fontSize: 14,
    color: '#212121',
    fontWeight: '500',
  },
  dropdownItemPrice: {
    fontSize: 14,
    color: '#D32F2F',
    fontWeight: '600',
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: '#F0F0F0',
  },
  noResultsContainer: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
  noResultsText: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyIconWrapper: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212121',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  productsContainer: {
    padding: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#212121',
    flex: 1,
  },
  countBadge: {
    backgroundColor: '#D32F2F',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    minWidth: 28,
    alignItems: 'center',
  },
  countBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },

  // ========== PRODUCT CARD STYLES (ĐÃ TỐI ƯU) ==========
  productCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },

  productHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  productIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
  },

  productInfo: {
    flex: 1,
  },

  productCode: {
    fontSize: 12,
    color: '#999',
    fontWeight: '600',
    marginBottom: 4,
  },

  productNameInput: {
    fontSize: 14,
    color: '#212121',
    fontWeight: '600',
    lineHeight: 20,
  },

  // Quantity input nằm cùng hàng
  quantityWrapper: {
    width: 80,
    marginRight: 8,
  },

  quantityInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    color: '#212121',
    backgroundColor: '#FAFAFA',
    fontWeight: '600',
    textAlign: 'center',
  },

  deleteButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FFF5F5',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ========== ORDER INFO STYLES ==========
  orderInfoContainer: {
    padding: 16,
    paddingBottom: 30,
  },

  infoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },

  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },

  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
    color: '#212121',
    backgroundColor: '#FAFAFA',
  },

  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },

  // ========== FOOTER STYLES ==========
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 10,
  },

  footerContent: {
    padding: 16,
  },

  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },

  totalLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  totalLabel: {
    fontSize: 16,
    color: '#212121',
    fontWeight: 'bold',
  },

  totalValue: {
    fontSize: 20,
    color: '#D32F2F',
    fontWeight: 'bold',
  },

  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D32F2F',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#D32F2F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },

  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },

  // ========== BATCH MODAL STYLES ==========
  modalContent: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
  },

  batchSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 2,
    gap: 8,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#E0E0E0',
  },

  batchSearchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 14,
    color: '#333',
  },

  batchCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },

  batchCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },

  batchCardCode: {
    fontSize: 14,
    fontWeight: '700',
    color: '#D32F2F',
  },

  batchQuantityBadge: {
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },

  batchQuantityText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1976D2',
  },

  batchCardName: {
    fontSize: 13,
    color: '#212121',
    marginBottom: 10,
    fontWeight: '500',
  },

  batchCardDates: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 8,
  },

  dateItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  dateLabel: {
    fontSize: 11,
    color: '#666',
    fontWeight: '600',
  },

  dateValue: {
    fontSize: 12,
    color: '#212121',
  },

  batchCardFooter: {
    position: 'absolute',
    right: 16,
    top: '100%',
    marginTop: -12,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
  },

  batchItemDivider: {
    height: 1,
    backgroundColor: '#F0F0F0',
  },

  noBatchContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },

  noBatchText: {
    fontSize: 14,
    color: '#999',
    marginTop: 12,
  },

  placeholder: {
    color: '#999',
  },
  confirmModalContent: {
    alignItems: 'center',
    paddingVertical: 20,
  },

  confirmModalText: {
    fontSize: 15,
    color: '#333',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 24,
    lineHeight: 22,
  },

  confirmModalButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },

  confirmButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  cancelButton: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },

  cancelButtonText: {
    color: '#666',
    fontSize: 15,
    fontWeight: '600',
  },

  deleteConfirmButton: {
    backgroundColor: '#D32F2F',
  },

  saveConfirmButton: {
    backgroundColor: '#4CAF50',
  },

  confirmButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
});

export default CreateOrderScreen;
