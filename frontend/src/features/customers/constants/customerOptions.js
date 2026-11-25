export function canAccessCustomersPage(user) {
  return Boolean(
    user &&
      (user.role === 'BoD' ||
        user.role === 'Finance' ||
        user.dept === 'Finance' ||
        user.role === 'Sale' ||
        user.dept === 'Sale')
  );
}

export const CUSTOMER_TYPE_FILTER_OPTIONS = [
  { value: 'No', label: 'Cá nhân' },
  { value: 'Yes', label: 'Tổ chức' },
];

export const CUSTOMER_TYPE_OPTIONS = [
  { value: 'No', label: 'Cá nhân' },
  { value: 'Yes', label: 'Tổ chức' },
];

export const CUSTOMER_SERVICE_OPTIONS = [
  'API',
  'Plus',
  'Pro',
  'Fix',
  'IoT - Pay Box',
  'IoT Sound box',
  'Khác',
];

export const FALLBACK_VIETQR_BANKS = [
  { code: 'MB', shortName: 'MBBank', name: 'Ngân hàng TMCP Quân đội', bin: '970422' },
  { code: 'BIDV', shortName: 'BIDV', name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam', bin: '970418' },
  { code: 'VCB', shortName: 'Vietcombank', name: 'Ngân hàng TMCP Ngoại thương Việt Nam', bin: '970436' },
  { code: 'ICB', shortName: 'VietinBank', name: 'Ngân hàng TMCP Công thương Việt Nam', bin: '970415' },
  { code: 'ACB', shortName: 'ACB', name: 'Ngân hàng TMCP Á Châu', bin: '970416' },
  { code: 'TCB', shortName: 'Techcombank', name: 'Ngân hàng TMCP Kỹ thương Việt Nam', bin: '970407' },
  { code: 'VPB', shortName: 'VPBank', name: 'Ngân hàng TMCP Việt Nam Thịnh Vượng', bin: '970432' },
  { code: 'VBA', shortName: 'Agribank', name: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam', bin: '970405' },
  { code: 'TPB', shortName: 'TPBank', name: 'Ngân hàng TMCP Tiên Phong', bin: '970423' },
  { code: 'STB', shortName: 'Sacombank', name: 'Ngân hàng TMCP Sài Gòn Thương Tín', bin: '970403' },
  { code: 'VIB', shortName: 'VIB', name: 'Ngân hàng TMCP Quốc tế Việt Nam', bin: '970441' },
  { code: 'MSB', shortName: 'MSB', name: 'Ngân hàng TMCP Hàng Hải', bin: '970426' },
  { code: 'OCB', shortName: 'OCB', name: 'Ngân hàng TMCP Phương Đông', bin: '970448' },
  { code: 'SHB', shortName: 'SHB', name: 'Ngân hàng TMCP Sài Gòn - Hà Nội', bin: '970443' },
  { code: 'HDB', shortName: 'HDBank', name: 'Ngân hàng TMCP Phát triển TP. Hồ Chí Minh', bin: '970437' },
  { code: 'SEAB', shortName: 'SeABank', name: 'Ngân hàng TMCP Đông Nam Á', bin: '970440' },
  { code: 'EIB', shortName: 'Eximbank', name: 'Ngân hàng TMCP Xuất Nhập khẩu Việt Nam', bin: '970431' },
  { code: 'LPB', shortName: 'LPBank', name: 'Ngân hàng TMCP Lộc Phát Việt Nam', bin: '970449' },
];

export function getCustomerTypeLabel(corporate) {
  return corporate === 'Yes' ? 'Tổ chức' : 'Cá nhân';
}

export function getCustomerTypeBadgeClass(corporate) {
  if (corporate === 'Yes') {
    return 'bg-purple-50 text-purple-700 border border-purple-200';
  }
  return 'bg-slate-100 text-slate-700 border border-slate-200';
}

export function getBankBadgeClass(bankName) {
  const normalized = String(bankName || '').trim().toUpperCase();
  if (normalized === 'BIDV') {
    return 'bg-cyan-50 text-cyan-700 border border-cyan-200';
  }
  if (normalized === 'MBBANK' || normalized === 'MB') {
    return 'bg-indigo-50 text-indigo-700 border border-indigo-200';
  }
  if (normalized === 'VIETCOMBANK' || normalized === 'VCB') {
    return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  }
  if (normalized === 'VIETINBANK' || normalized === 'ICB' || normalized === 'CTG') {
    return 'bg-sky-50 text-sky-700 border border-sky-200';
  }
  if (normalized === 'ACB') {
    return 'bg-blue-50 text-blue-700 border border-blue-200';
  }
  if (normalized === 'TECHCOMBANK' || normalized === 'TCB') {
    return 'bg-rose-50 text-rose-700 border border-rose-200';
  }
  return 'bg-slate-100 text-slate-700 border border-slate-200';
}

export function getCustomerStatusBadgeClass(status) {
  const normalized = String(status || 'Active').trim().toUpperCase();
  if (normalized === 'ACTIVE') {
    return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  }
  return 'bg-slate-100 text-slate-600 border border-slate-200';
}
