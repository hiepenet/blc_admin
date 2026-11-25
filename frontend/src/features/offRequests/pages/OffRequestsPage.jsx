import React, { useState, useEffect, useCallback } from 'react';
import { MemoryRouter, useInRouterContext, useSearchParams } from 'react-router-dom';
import { Plus, RefreshCw, Calendar, CalendarCog } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../../app/AuthContext.jsx';
import {
  getOffRequestsApi,
  createOffRequestApi,
  approveOffRequestApi,
  rejectOffRequestApi,
  cancelOffRequestApi,
  getHolidaysApi,
  createHolidayApi,
  deleteHolidayApi,
} from '../api/offRequestsApi.js';
import {
  OFF_STATUS_FILTER_OPTIONS,
  formatOffDays,
} from '../constants/offRequestOptions.js';
import { OffRequestsTable } from '../components/OffRequestsTable.jsx';
import { CreateOffRequestModal } from '../components/CreateOffRequestModal.jsx';
import { HolidaySettingsModal } from '../components/HolidaySettingsModal.jsx';

const VALID_STATUS_VALUES = ['all', 'Waiting', 'Approved', 'Reject', 'Delete'];

function parseStatusParam(searchParams) {
  const raw = searchParams.get('status');
  return VALID_STATUS_VALUES.includes(raw) ? raw : 'all';
}

function OffRequestsPageContent() {
  const { user: currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [statusFilter, setStatusFilter] = useState(() => parseStatusParam(searchParams));
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [refreshKey, setRefreshKey] = useState(0);

  const [items, setItems] = useState([]);
  const [leaveSummary, setLeaveSummary] = useState({
    usedThisYear: 0,
    maxOffDays: 12,
    usedThisMonth: 0,
    pendingThisYear: 0,
  });
  const [holidays, setHolidays] = useState([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actingId, setActingId] = useState(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);

  const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);
  const [isSavingHoliday, setIsSavingHoliday] = useState(false);
  const [deletingHolidayId, setDeletingHolidayId] = useState(null);

  const isBoD = currentUser?.role === 'BoD';

  useEffect(() => {
    const nextStatus = parseStatusParam(searchParams);
    setStatusFilter((prev) => (prev !== nextStatus ? nextStatus : prev));
  }, [searchParams]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return undefined;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError('');

    const params = {
      status: statusFilter,
      page,
      limit,
    };
    if (debouncedSearch) {
      params.search = debouncedSearch;
    }

    getOffRequestsApi(params)
      .then((res) => {
        if (cancelled) return;
        const data = res?.data || res || {};
        const resMeta = res?.meta || {};
        setItems(Array.isArray(data.items) ? data.items : []);
        if (data.leaveSummary) {
          setLeaveSummary((prev) => ({ ...prev, ...data.leaveSummary }));
        }
        if (Array.isArray(data.holidays)) {
          setHolidays(data.holidays);
        }
        setMeta({
          page: resMeta.page ?? page,
          limit: resMeta.limit ?? limit,
          total: resMeta.total ?? (Array.isArray(data.items) ? data.items.length : 0),
          totalPages: resMeta.totalPages ?? 1,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err?.message || 'Không thể tải danh sách yêu cầu nghỉ phép.');
        setItems([]);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [statusFilter, debouncedSearch, page, limit, refreshKey]);

  const triggerRefresh = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
  }, []);

  const handleStatusChange = (event) => {
    const nextStatus = event.target.value;
    setStatusFilter(nextStatus);
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (nextStatus && nextStatus !== 'all') {
      nextParams.set('status', nextStatus);
    } else {
      nextParams.delete('status');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const handleCreateSubmit = async (payload) => {
    setIsSubmittingCreate(true);
    try {
      const res = await createOffRequestApi(payload);
      if (res?.leaveSummary) {
        setLeaveSummary((prev) => ({ ...prev, ...res.leaveSummary }));
      }
      toast.success('Đã gửi yêu cầu xin nghỉ phép thành công.');
      setIsCreateModalOpen(false);
      triggerRefresh();
    } catch (err) {
      toast.error(err?.message || 'Không thể gửi yêu cầu nghỉ phép.');
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  const handleApprove = async (item) => {
    if (!item?.offId || actingId) return;
    setActingId(item.offId);
    try {
      const res = await approveOffRequestApi(item.offId);
      if (res?.leaveSummary) {
        setLeaveSummary((prev) => ({ ...prev, ...res.leaveSummary }));
      }
      toast.success('Đã phê duyệt yêu cầu nghỉ phép.');
      triggerRefresh();
    } catch (err) {
      toast.error(err?.message || 'Không thể phê duyệt yêu cầu.');
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async (item) => {
    if (!item?.offId || actingId) return;
    setActingId(item.offId);
    try {
      const res = await rejectOffRequestApi(item.offId);
      if (res?.leaveSummary) {
        setLeaveSummary((prev) => ({ ...prev, ...res.leaveSummary }));
      }
      toast.success('Đã từ chối yêu cầu nghỉ phép.');
      triggerRefresh();
    } catch (err) {
      toast.error(err?.message || 'Không thể từ chối yêu cầu.');
    } finally {
      setActingId(null);
    }
  };

  const handleCancel = async (item) => {
    if (!item?.offId || actingId) return;
    setActingId(item.offId);
    try {
      const res = await cancelOffRequestApi(item.offId);
      if (res?.leaveSummary) {
        setLeaveSummary((prev) => ({ ...prev, ...res.leaveSummary }));
      }
      toast.success('Đã huỷ yêu cầu nghỉ phép.');
      triggerRefresh();
    } catch (err) {
      toast.error(err?.message || 'Không thể huỷ yêu cầu.');
    } finally {
      setActingId(null);
    }
  };

  const handleOpenHolidayModal = async () => {
    setIsHolidayModalOpen(true);
    try {
      const list = await getHolidaysApi();
      if (Array.isArray(list)) {
        setHolidays(list);
      }
    } catch {
      // Keep existing holidays from list payload
    }
  };

  const handleCreateHoliday = async (payload) => {
    setIsSavingHoliday(true);
    try {
      const res = await createHolidayApi(payload);
      if (res?.holiday) {
        setHolidays((prev) => [res.holiday, ...prev]);
      } else {
        const list = await getHolidaysApi();
        if (Array.isArray(list)) setHolidays(list);
      }
      toast.success('Đã thêm kỳ nghỉ lễ thành công.');
      triggerRefresh();
      return true;
    } catch (err) {
      toast.error(err?.message || 'Không thể thêm kỳ nghỉ lễ.');
      return false;
    } finally {
      setIsSavingHoliday(false);
    }
  };

  const handleDeleteHoliday = async (id) => {
    if (!id || deletingHolidayId) return;
    setDeletingHolidayId(id);
    try {
      await deleteHolidayApi(id);
      setHolidays((prev) => prev.filter((h) => h.id !== id));
      toast.success('Đã xóa kỳ nghỉ lễ.');
      triggerRefresh();
    } catch (err) {
      toast.error(err?.message || 'Không thể xóa kỳ nghỉ lễ.');
    } finally {
      setDeletingHolidayId(null);
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
            Yêu cầu - Đề nghị
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Quản lý và phê duyệt các yêu cầu xin nghỉ phép.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isBoD && (
            <button
              type="button"
              onClick={handleOpenHolidayModal}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <CalendarCog className="w-4 h-4 text-blue-600" aria-hidden="true" />
              <span>Lịch nghỉ lễ</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tạo yêu cầu</span>
          </button>

          <button
            type="button"
            onClick={triggerRefresh}
            aria-label="Làm mới danh sách"
            title="Làm mới danh sách"
            className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-blue-600 hover:bg-slate-50 shadow-sm transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* Top Row: Phép năm của tôi & Bộ lọc Trạng thái duyệt */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        {/* Card: Phép năm của tôi */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
            <Calendar className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-500">Phép năm của tôi</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
              {`${formatOffDays(leaveSummary?.usedThisYear)} / ${leaveSummary?.maxOffDays ?? 12} ngày`}
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-400 tabular-nums">
              {`Đã nghỉ trong tháng: ${formatOffDays(leaveSummary?.usedThisMonth)} ngày`}
            </p>
          </div>
        </div>

        {/* Card: Trạng thái duyệt filter */}
        <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-center">
          <label
            htmlFor="off-status-filter"
            className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2"
          >
            Trạng thái duyệt
          </label>
          <select
            id="off-status-filter"
            aria-label="Trạng thái duyệt"
            value={statusFilter}
            onChange={handleStatusChange}
            className="w-full sm:w-72 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            {OFF_STATUS_FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <OffRequestsTable
        items={items}
        meta={meta}
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        onLimitChange={(nextLimit) => {
          setLimit(nextLimit);
          setPage(1);
        }}
        onPageChange={setPage}
        onApprove={handleApprove}
        onReject={handleReject}
        onCancel={handleCancel}
        actingId={actingId}
        isLoading={isLoading}
        error={loadError}
        onRetry={triggerRefresh}
      />

      {/* Create Off Request Modal */}
      <CreateOffRequestModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreateSubmit}
        leaveSummary={leaveSummary}
        holidays={holidays}
        isSubmitting={isSubmittingCreate}
      />

      {/* BoD Holiday Settings Modal */}
      {isBoD && (
        <HolidaySettingsModal
          isOpen={isHolidayModalOpen}
          onClose={() => setIsHolidayModalOpen(false)}
          holidays={holidays}
          onCreateHoliday={handleCreateHoliday}
          onDeleteHoliday={handleDeleteHoliday}
          isSaving={isSavingHoliday}
          deletingId={deletingHolidayId}
        />
      )}
    </div>
  );
}

export default function OffRequestsPage(props) {
  const inRouter = useInRouterContext();
  if (!inRouter) {
    return (
      <MemoryRouter>
        <OffRequestsPageContent {...props} />
      </MemoryRouter>
    );
  }
  return <OffRequestsPageContent {...props} />;
}
