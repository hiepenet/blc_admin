import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../../app/AuthContext.jsx';
import { SearchableSelect } from '../../../components/ui/SearchableSelect.jsx';
import {
  CUSTOMER_TYPE_FILTER_OPTIONS,
  FALLBACK_VIETQR_BANKS,
} from '../constants/customerOptions.js';
import {
  getCustomersApi,
  getCustomerSalesOptionsApi,
  getVietQRBanksApi,
} from '../api/customersApi.js';
import { CustomersTable } from '../components/CustomersTable.jsx';
import { CustomerFormModal } from '../components/CustomerFormModal.jsx';

export default function CustomersPage() {
  const { user: currentUser } = useAuth();

  // Filter & pagination state
  const [searchInput, setSearchInput] = useState('');
  const [tableSearch, setTableSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [bankFilter, setBankFilter] = useState('');
  const [corporateFilter, setCorporateFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [refreshKey, setRefreshKey] = useState(0);

  // Server data state
  const [customers, setCustomers] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Options state
  const [banks, setBanks] = useState(FALLBACK_VIETQR_BANKS);
  const [salesEmployees, setSalesEmployees] = useState([]);

  // Modal state (strictly for viewing/editing existing customers — create modal deferred)
  const [modalState, setModalState] = useState({
    isOpen: false,
    mode: 'view',
    customer: null,
  });

  const combinedRawSearch = (tableSearch || searchInput).trim();

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(combinedRawSearch);
      setPage(1);
    }, 150);
    return () => clearTimeout(timer);
  }, [combinedRawSearch]);

  useEffect(() => {
    let cancelled = false;

    Promise.allSettled([getVietQRBanksApi(), getCustomerSalesOptionsApi()]).then(
      ([banksRes, salesRes]) => {
        if (cancelled) return;
        if (
          banksRes.status === 'fulfilled' &&
          Array.isArray(banksRes.value) &&
          banksRes.value.length > 0
        ) {
          setBanks(banksRes.value);
        }
        if (salesRes.status === 'fulfilled' && Array.isArray(salesRes.value)) {
          setSalesEmployees(salesRes.value);
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError('');

    const params = {
      page,
      limit,
    };
    if (debouncedSearch) {
      params.search = debouncedSearch;
    }
    if (bankFilter) {
      params.bankName = bankFilter;
    }
    if (corporateFilter) {
      params.corporate = corporateFilter;
    }

    getCustomersApi(params)
      .then((result) => {
        if (cancelled) return;
        setCustomers(result?.items || []);
        setMeta(
          result?.meta || {
            page,
            limit,
            total: result?.items?.length || 0,
            totalPages: 1,
          }
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err.message || 'Không thể tải danh sách khách hàng.');
        setCustomers([]);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page, limit, debouncedSearch, bankFilter, corporateFilter, refreshKey]);

  const triggerRefresh = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
  }, []);

  const bankFilterOptions = useMemo(() => {
    const source =
      Array.isArray(banks) && banks.length > 0 ? banks : FALLBACK_VIETQR_BANKS;
    return source.map((b) => {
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
  }, [banks]);

  const handleBankFilterChange = (nextBank) => {
    setBankFilter(nextBank);
    setPage(1);
  };

  const handleCorporateFilterChange = (nextCorporate) => {
    setCorporateFilter(nextCorporate);
    setPage(1);
  };

  const handleLimitChange = (newLimit) => {
    setLimit(newLimit);
    setPage(1);
  };

  const handleModalSuccess = (savedCustomer) => {
    toast.success(
      `Đã cập nhật khách hàng ${savedCustomer?.userBankName || ''} (${savedCustomer?.bankAccount || ''}) thành công.`
    );
    triggerRefresh();
  };

  const handleCreateClick = () => {
    toast.info('Tính năng thêm mới khách hàng đang được phát triển.');
  };

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
            Quản lý Khách hàng
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Quản lý thông tin khách hàng và theo dõi dịch vụ triển khai
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateClick}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Tạo mới</span>
        </button>
      </div>

      {/* Filter Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Số tài khoản, số điện thoại, tên..."
            aria-label="Tìm kiếm khách hàng"
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 whitespace-nowrap">
              NGÂN HÀNG:
            </span>
            <SearchableSelect
              ariaLabel="Lọc theo ngân hàng"
              options={bankFilterOptions}
              value={bankFilter}
              onChange={handleBankFilterChange}
              placeholder="Tất cả"
              searchPlaceholder="Tìm nhanh ngân hàng..."
              allowClear={true}
              clearLabel="Tất cả"
              className="w-48"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 whitespace-nowrap">
              LOẠI:
            </span>
            <SearchableSelect
              ariaLabel="Lọc theo loại khách hàng"
              options={CUSTOMER_TYPE_FILTER_OPTIONS}
              value={corporateFilter}
              onChange={handleCorporateFilterChange}
              placeholder="Tất cả"
              searchPlaceholder="Tìm nhanh loại khách hàng..."
              allowClear={true}
              clearLabel="Tất cả"
              className="w-44"
            />
          </div>
        </div>
      </div>

      {/* Customers Table */}
      <CustomersTable
        customers={customers}
        meta={meta}
        tableSearch={tableSearch}
        onTableSearchChange={setTableSearch}
        isLoading={isLoading}
        error={loadError}
        onRetry={triggerRefresh}
        onPageChange={setPage}
        onLimitChange={handleLimitChange}
        onViewCustomer={(item) =>
          setModalState({ isOpen: true, mode: 'view', customer: item })
        }
        onEditCustomer={(item) =>
          setModalState({ isOpen: true, mode: 'edit', customer: item })
        }
      />

      {/* Customer Detail / Update Modal */}
      <CustomerFormModal
        isOpen={modalState.isOpen && Boolean(modalState.customer)}
        mode={modalState.mode}
        customer={modalState.customer}
        banks={banks}
        salesEmployees={salesEmployees}
        currentUser={currentUser}
        onClose={() =>
          setModalState({ isOpen: false, mode: 'view', customer: null })
        }
        onSuccess={handleModalSuccess}
      />
    </div>
  );
}
