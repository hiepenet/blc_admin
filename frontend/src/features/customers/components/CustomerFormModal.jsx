import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  User,
  UserCircle,
  Landmark,
  Box,
  Contact,
  FileText,
  Receipt,
  Loader2,
  AlertCircle,
  Pencil,
} from 'lucide-react';
import { SearchableSelect } from '../../../components/ui/SearchableSelect.jsx';
import {
  CUSTOMER_TYPE_OPTIONS,
  CUSTOMER_SERVICE_OPTIONS,
  FALLBACK_VIETQR_BANKS,
} from '../constants/customerOptions.js';
import { updateCustomerApi } from '../api/customersApi.js';

export function CustomerFormModal({
  isOpen,
  mode = 'edit',
  customer = null,
  banks = [],
  salesEmployees = [],
  currentUser = null,
  onClose,
  onSuccess,
}) {
  const [effectiveMode, setEffectiveMode] = useState(mode);
  const [activeTab, setActiveTab] = useState('info');

  // Form fields
  const [userBankName, setUserBankName] = useState('');
  const [vso, setVso] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [corporate, setCorporate] = useState('No');
  const [sales, setSales] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [services, setServices] = useState([]);
  const [note, setNote] = useState('');

  // Corporate contact person fields
  const [isRepresentative, setIsRepresentative] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactRole, setContactRole] = useState('');

  // Corporate tax / invoice fields
  const [taxCode, setTaxCode] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [invoiceAddress, setInvoiceAddress] = useState('');
  const [invoiceEmail, setInvoiceEmail] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen || !customer) return;
    setEffectiveMode(mode === 'view' ? 'view' : 'edit');
    setActiveTab('info');
    setFormError('');
    setIsSubmitting(false);

    setUserBankName(customer.userBankName || '');
    setVso(customer.vso || '');
    setPhoneNumber(customer.phoneNumber || '');
    setEmail(customer.email || '');
    setCorporate(customer.corporate === 'Yes' ? 'Yes' : 'No');
    setSales(customer.salesUser?.id || customer.sales || '');
    setBankName(customer.bankName || '');
    setBankAccount(customer.bankAccount || '');
    setServices(Array.isArray(customer.services) ? customer.services : []);
    setNote(customer.note || '');

    const cp = customer.contactPerson || {};
    setIsRepresentative(Boolean(cp.isRepresentative));
    setContactName(cp.name || '');
    setContactPhone(cp.phone || '');
    setContactEmail(cp.email || '');
    setContactRole(cp.role || '');

    const ti = customer.taxInfo || {};
    setTaxCode(ti.taxCode || '');
    setCompanyName(ti.companyName || '');
    setInvoiceAddress(ti.address || '');
    setInvoiceEmail(ti.invoiceEmail || '');
  }, [isOpen, mode, customer]);

  // Close on Escape when not submitting
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  const bankSelectOptions = useMemo(() => {
    const sourceBanks =
      Array.isArray(banks) && banks.length > 0 ? banks : FALLBACK_VIETQR_BANKS;
    const mapped = sourceBanks.map((b) => {
      const value = b.shortName || b.code || b.name;
      const label =
        b.code && b.shortName && b.code !== b.shortName
          ? `${b.shortName} (${b.code})`
          : b.shortName || b.code || b.name;
      return {
        value,
        label,
        sublabel: b.name || '',
        searchText: [b.shortName, b.code, b.name, b.bin].filter(Boolean).join(' '),
      };
    });

    if (
      bankName &&
      !mapped.some((opt) => String(opt.value).toLowerCase() === String(bankName).toLowerCase())
    ) {
      mapped.unshift({
        value: bankName,
        label: bankName,
        sublabel: '',
        searchText: bankName,
      });
    }
    return mapped;
  }, [banks, bankName]);

  const saleSelectOptions = useMemo(() => {
    const list = Array.isArray(salesEmployees) ? [...salesEmployees] : [];
    if (
      currentUser?.id &&
      !list.some((emp) => String(emp.id) === String(currentUser.id))
    ) {
      list.unshift({
        id: currentUser.id,
        name: currentUser.name || currentUser.id,
        dept: currentUser.dept || 'Sale',
        role: currentUser.role || 'Sale',
      });
    }
    const mapped = list.map((emp) => ({
      value: emp.id,
      label: emp.name ? `${emp.name} (${emp.id})` : emp.id,
      sublabel: emp.dept || emp.role || '',
      searchText: [emp.id, emp.name, emp.firstName, emp.dept, emp.role]
        .filter(Boolean)
        .join(' '),
    }));

    if (sales && !mapped.some((opt) => String(opt.value) === String(sales))) {
      mapped.unshift({
        value: sales,
        label: sales,
        sublabel: '',
        searchText: sales,
      });
    }
    return mapped;
  }, [salesEmployees, currentUser, sales]);

  if (!isOpen || !customer) return null;

  const isViewOnly = effectiveMode === 'view';

  const handleToggleService = (serviceName) => {
    if (isViewOnly || isSubmitting) return;
    setServices((prev) =>
      prev.includes(serviceName)
        ? prev.filter((s) => s !== serviceName)
        : [...prev, serviceName]
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isViewOnly || isSubmitting) return;

    setFormError('');

    const trimmedUserBankName = userBankName.trim();
    const trimmedBankName = String(bankName || '').trim();
    const trimmedBankAccount = bankAccount.trim();

    if (!trimmedUserBankName) {
      setFormError('Vui lòng nhập Tên chủ tài khoản.');
      return;
    }
    if (!trimmedBankName) {
      setFormError('Vui lòng chọn Ngân hàng.');
      return;
    }
    if (!trimmedBankAccount) {
      setFormError('Vui lòng nhập Số tài khoản.');
      return;
    }

    if (corporate === 'Yes') {
      if (!contactName.trim()) {
        setFormError('Họ và tên người liên hệ là bắt buộc đối với khách hàng Tổ chức.');
        return;
      }
      if (!taxCode.trim()) {
        setFormError('Mã số thuế là bắt buộc đối với khách hàng Tổ chức.');
        return;
      }
    }

    const hasContactInput = Boolean(
      contactName.trim() ||
        contactPhone.trim() ||
        contactEmail.trim() ||
        contactRole.trim() ||
        isRepresentative
    );

    const contactPersonPayload =
      corporate === 'Yes' || hasContactInput
        ? {
            name: contactName.trim(),
            phone: contactPhone.trim(),
            email: contactEmail.trim(),
            role: contactRole.trim(),
            isRepresentative: Boolean(isRepresentative),
          }
        : null;

    const representativePayload =
      (corporate === 'Yes' || hasContactInput) && isRepresentative
        ? {
            name: contactName.trim(),
            phone: contactPhone.trim(),
            email: contactEmail.trim(),
            role: contactRole.trim(),
          }
        : null;

    const hasTaxInput = Boolean(
      taxCode.trim() ||
        companyName.trim() ||
        invoiceAddress.trim() ||
        invoiceEmail.trim()
    );

    const taxInfoPayload =
      corporate === 'Yes' || hasTaxInput
        ? {
            taxCode: taxCode.trim(),
            companyName: companyName.trim(),
            address: invoiceAddress.trim(),
            invoiceEmail: invoiceEmail.trim(),
          }
        : null;

    const payload = {
      bankAccount: trimmedBankAccount,
      userBankName: trimmedUserBankName,
      bankName: trimmedBankName,
      vso: vso.trim() || null,
      phoneNumber: phoneNumber.trim() || null,
      email: email.trim() || null,
      corporate,
      sales: sales || null,
      services,
      contactPerson: contactPersonPayload,
      representative: representativePayload,
      taxInfo: taxInfoPayload,
      note: note.trim() || null,
    };

    setIsSubmitting(true);
    try {
      const targetBankAccount = customer?.bankAccount || trimmedBankAccount;
      const result = await updateCustomerApi(targetBankAccount, payload);
      onSuccess?.(result?.customer || result, 'edit');
      onClose?.();
    } catch (err) {
      setFormError(err.message || 'Không thể lưu thông tin khách hàng.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose?.();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-modal-title"
        className="w-full max-w-3xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div>
            <h2 id="customer-modal-title" className="text-lg font-bold text-slate-900">
              Chi tiết Khách hàng
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">Xem và cập nhật thông tin</p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2 Tabs Bar */}
        <div className="px-6 pt-3 border-b border-slate-200 bg-slate-50/60 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'info'
                ? 'border-blue-600 text-blue-600 bg-white rounded-t-xl'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Thông tin KH</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fees')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'fees'
                ? 'border-blue-600 text-blue-600 bg-white rounded-t-xl'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>Phí - Thu phí</span>
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {formError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-700 text-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <span>{formError}</span>
            </div>
          )}

          {activeTab === 'fees' ? (
            <div className="py-14 px-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 text-center space-y-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Receipt className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Tính năng Phí - Thu phí đang được phát triển và sẽ cập nhật trong phiên bản tiếp theo.
              </p>
            </div>
          ) : (
            <>
              {/* Section 1: THÔNG TIN KHÁCH HÀNG */}
              <div className="space-y-4">
                <h3 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600">
                  <UserCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>THÔNG TIN KHÁCH HÀNG</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Tên chủ tài khoản <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      aria-label="Tên chủ tài khoản"
                      disabled={isViewOnly || isSubmitting}
                      value={userBankName}
                      onChange={(e) => setUserBankName(e.target.value)}
                      placeholder="Nhập tên chủ tài khoản"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Mã tổ chức (VSO)
                    </label>
                    <input
                      type="text"
                      aria-label="Mã tổ chức (VSO)"
                      disabled={isViewOnly || isSubmitting}
                      value={vso}
                      onChange={(e) => setVso(e.target.value)}
                      placeholder="Nhập mã VSO (nếu có)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Số điện thoại
                    </label>
                    <input
                      type="text"
                      aria-label="Số điện thoại"
                      disabled={isViewOnly || isSubmitting}
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="Nhập số điện thoại"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Email
                    </label>
                    <input
                      type="email"
                      aria-label="Email"
                      disabled={isViewOnly || isSubmitting}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Nhập địa chỉ email"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Loại khách hàng <span className="text-red-500">*</span>
                    </label>
                    <SearchableSelect
                      ariaLabel="Loại khách hàng"
                      options={CUSTOMER_TYPE_OPTIONS}
                      value={corporate}
                      onChange={setCorporate}
                      searchPlaceholder="Tìm nhanh loại khách hàng..."
                      disabled={isViewOnly || isSubmitting}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Nhân viên Sale
                    </label>
                    <SearchableSelect
                      ariaLabel="Nhân viên Sale"
                      options={saleSelectOptions}
                      value={sales}
                      onChange={setSales}
                      placeholder="Chọn nhân viên Sale..."
                      searchPlaceholder="Tìm nhanh nhân viên Sale..."
                      allowClear={true}
                      clearLabel="Chưa gán Sale"
                      disabled={isViewOnly || isSubmitting}
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: TÀI KHOẢN NGÂN HÀNG */}
              <div className="space-y-4 pt-3 border-t border-slate-100">
                <h3 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600">
                  <Landmark className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>TÀI KHOẢN NGÂN HÀNG</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Ngân hàng <span className="text-red-500">*</span>
                    </label>
                    <SearchableSelect
                      ariaLabel="Ngân hàng"
                      options={bankSelectOptions}
                      value={bankName}
                      onChange={setBankName}
                      placeholder="Chọn ngân hàng..."
                      searchPlaceholder="Tìm nhanh ngân hàng..."
                      disabled={isViewOnly || isSubmitting}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Số tài khoản <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      aria-label="Số tài khoản"
                      disabled={isViewOnly || isSubmitting}
                      value={bankAccount}
                      onChange={(e) => setBankAccount(e.target.value)}
                      placeholder="Nhập số tài khoản ngân hàng"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm font-mono text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: DỊCH VỤ ĐANG SỬ DỤNG */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <h3 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600">
                  <Box className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>DỊCH VỤ ĐANG SỬ DỤNG</span>
                </h3>
                <div className="flex flex-wrap gap-2.5">
                  {CUSTOMER_SERVICE_OPTIONS.map((serviceItem) => {
                    const checked = services.includes(serviceItem);
                    return (
                      <label
                        key={serviceItem}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors select-none ${
                          checked
                            ? 'bg-blue-50 border-blue-200 text-blue-700'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        } ${isViewOnly || isSubmitting ? 'opacity-75 cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        <input
                          type="checkbox"
                          aria-label={serviceItem}
                          checked={checked}
                          disabled={isViewOnly || isSubmitting}
                          onChange={() => handleToggleService(serviceItem)}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span>{serviceItem}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Section 4: THÔNG TIN NGƯỜI LIÊN HỆ (BẮT BUỘC CHO TỔ CHỨC) — Always visible in unified form */}
              <div className="space-y-4 pt-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="inline-flex flex-wrap items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                    <Contact className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                    <span className="text-blue-600">THÔNG TIN NGƯỜI LIÊN HỆ</span>
                    <span className="text-red-500 text-[11px] font-bold">
                      (BẮT BUỘC CHO TỔ CHỨC)
                    </span>
                  </h3>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      aria-label="Đồng thời là người đại diện"
                      checked={isRepresentative}
                      disabled={isViewOnly || isSubmitting}
                      onChange={(e) => setIsRepresentative(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Đồng thời là người đại diện</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Họ và tên <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      aria-label="Họ và tên người liên hệ"
                      disabled={isViewOnly || isSubmitting}
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Nhập họ và tên"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Điện thoại
                    </label>
                    <input
                      type="text"
                      aria-label="Điện thoại người liên hệ"
                      disabled={isViewOnly || isSubmitting}
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="Số điện thoại"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Email
                    </label>
                    <input
                      type="email"
                      aria-label="Email người liên hệ"
                      disabled={isViewOnly || isSubmitting}
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="Email"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Chức danh / Vai trò
                    </label>
                    <input
                      type="text"
                      aria-label="Chức danh / Vai trò"
                      disabled={isViewOnly || isSubmitting}
                      value={contactRole}
                      onChange={(e) => setContactRole(e.target.value)}
                      placeholder="VD: Kế toán, IT..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Section 5: THÔNG TIN XUẤT HOÁ ĐƠN (BẮT BUỘC CHO TỔ CHỨC) — Always visible in unified form */}
              <div className="space-y-4 pt-3 border-t border-slate-100">
                <h3 className="inline-flex flex-wrap items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                  <FileText className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                  <span className="text-blue-600">THÔNG TIN XUẤT HOÁ ĐƠN</span>
                  <span className="text-red-500 text-[11px] font-bold">
                    (BẮT BUỘC CHO TỔ CHỨC)
                  </span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Mã số thuế <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      aria-label="Mã số thuế"
                      disabled={isViewOnly || isSubmitting}
                      value={taxCode}
                      onChange={(e) => setTaxCode(e.target.value)}
                      placeholder="Nhập mã số thuế"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Tên công ty
                    </label>
                    <input
                      type="text"
                      aria-label="Tên công ty"
                      disabled={isViewOnly || isSubmitting}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Tên trên hoá đơn"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Địa chỉ
                    </label>
                    <input
                      type="text"
                      aria-label="Địa chỉ xuất hoá đơn"
                      disabled={isViewOnly || isSubmitting}
                      value={invoiceAddress}
                      onChange={(e) => setInvoiceAddress(e.target.value)}
                      placeholder="Địa chỉ xuất hoá đơn"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Email nhận hoá đơn
                    </label>
                    <input
                      type="email"
                      aria-label="Email nhận hoá đơn"
                      disabled={isViewOnly || isSubmitting}
                      value={invoiceEmail}
                      onChange={(e) => setInvoiceEmail(e.target.value)}
                      placeholder="Email nhận hoá đơn"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Section 6: GHI CHÚ */}
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <h3 className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600">
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>GHI CHÚ</span>
                </h3>
                <textarea
                  rows={3}
                  aria-label="Ghi chú"
                  disabled={isViewOnly || isSubmitting}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ghi chú thêm về khách hàng..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
            </>
          )}

          {/* Footer Buttons */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              Đóng
            </button>

            {isViewOnly ? (
              <button
                type="button"
                onClick={() => setEffectiveMode('edit')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
                Chỉnh sửa
              </button>
            ) : (
              activeTab === 'info' && (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang lưu...
                    </>
                  ) : (
                    'Cập nhật'
                  )}
                </button>
              )
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default CustomerFormModal;
