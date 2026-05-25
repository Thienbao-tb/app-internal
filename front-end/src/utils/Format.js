// Định dạng tiền tệ (ví dụ: 10000 → "10.000đ")
// value: số hoặc chuỗi số
// options: { locale, currency, showCurrencySymbol }
// return: chuỗi tiền đã format
export const formatCurrency = (
  value,
  {
    locale = "vi-VN",
    currency = "VND",
    showCurrencySymbol = false,
  } = {}
) => {
  if (value === null || value === undefined) return "";

  const num = Number(value);
  if (Number.isNaN(num)) return "";

  if (showCurrencySymbol) {
    return num.toLocaleString(locale, {
      style: "currency",
      currency,
    });
  }

  return num.toLocaleString(locale) + "đ";
};


// Định dạng ngày giờ (ISO → dd/MM/yyyy HH:mm)
// isoStr: chuỗi ngày ISO hoặc Date
// return: chuỗi ngày giờ đã format
export const formatDateTime = (isoStr) => {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "";

  const pad = (n) => String(n).padStart(2, "0");

  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
};
