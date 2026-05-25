export const getStatusFromCode = statusCode => {
  const code = statusCode?.toString();
  switch (code) {
    case '1':
      return 'ready';
    case '2':
      return 'assigned';
    case '3':
      return 'transporting';
    case '4':
      return 'unloading';
    case '5':
      return 'completed';
    case '6':
      return 'maintenance';
    case '7':
      return 'delivered';
    case '8':
      return 'awaiting_shipment';
    case '9':
      return 'in_transit';
    case '10':
      return 'delivery_failed';
    case '11':
      return 'closed';
    case '12':
      return 'closed_from_transit';
    case '13':
      return 'partially_delivered';
    case '14':
      return 'returning_branch';
    case '15':
      return 'returned_warehouse';
    case '16':
      return 're_delivery';
    default:
      return 'unknown';
  }
};

export const getStatusStyle = status => {
  switch (status) {
    case 'ready':
      return { bg: '#E3F2FD', text: '#1976D2', icon: 'flag' };

    case 'assigned':
      return { bg: '#E0F2F1', text: '#00796B', icon: 'assignment' };

    case 'transporting':
      return { bg: '#E8EAF6', text: '#303F9F', icon: 'local-shipping' };

    case 'unloading':
      return { bg: '#FFF3E0', text: '#F57C00', icon: 'inventory' };

    case 'completed':
      return { bg: '#E8F5E9', text: '#2E7D32', icon: 'check' };

    case 'maintenance':
      return { bg: '#FFEBEE', text: '#D32F2F', icon: 'build' };

    case 'delivered':
      return { bg: '#E8F5E9', text: '#2E7D32', icon: 'check-circle' };

    case 'awaiting_shipment':
      return { bg: '#FFF8E1', text: '#F9A825', icon: 'schedule' };

    case 'in_transit':
      return { bg: '#E3F2FD', text: '#1976D2', icon: 'local-shipping' };

    case 'delivery_failed':
      return { bg: '#FFEBEE', text: '#D32F2F', icon: 'error' };

    case 'closed':
      return { bg: '#ECEFF1', text: '#455A64', icon: 'check-circle' };

    case 'closed_from_transit':
      return { bg: '#ECEFF1', text: '#546E7A', icon: 'check' };

    case 'partially_delivered':
      return { bg: '#FFF3E0', text: '#EF6C00', icon: 'check-circle-outline' };

    case 'returning_branch':
      return { bg: '#E0F7FA', text: '#00838F', icon: 'repeat' };

    case 'returned_warehouse':
      return { bg: '#F3E5F5', text: '#6A1B9A', icon: 'home' };

    case 're_delivery':
      return { bg: '#E8EAF6', text: '#303F9F', icon: 'refresh' };

    default:
      return { bg: '#ECEFF1', text: '#607D8B', icon: 'help-outline' };
  }
};

export const getStatusText = status => {
  switch (status) {
    case 'ready':
      return 'Sẵn sàng';
    case 'assigned':
      return 'Đã giao việc';
    case 'transporting':
      return 'Đang vận chuyển';
    case 'unloading':
      return 'Đang dỡ hàng';
    case 'completed':
      return 'Hoàn thành';
    case 'maintenance':
      return 'Bảo trì';
    case 'delivered':
      return 'Thành công';
    case 'awaiting_shipment':
      return 'Chờ giao hàng';
    case 'in_transit':
      return 'Đang giao hàng';
    case 'delivery_failed':
      return 'Thất bại';
    case 'closed':
      return 'Kết thúc (giao xong)';
    case 'closed_from_transit':
      return 'Kết thúc (đang giao → xong)';
    case 'partially_delivered':
      return 'Một phần';
    case 'returning_branch':
      return 'Đang về chi nhánh';
    case 'returned_warehouse':
      return 'Hàng trả về kho';
    case 're_delivery':
      return 'Đang giao lại';
    default:
      return 'Không xác định';
  }
};
