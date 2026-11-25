import React, { useState, useEffect, useCallback } from 'react';
import { MemoryRouter, useInRouterContext, useSearchParams } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  Plus,
  Trash2,
  AlertCircle,
  AlertTriangle,
  Loader2,
  Wrench,
  CheckCircle2,
  Server,
  FileText,
  CalendarCheck,
  Smartphone,
  Globe,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../../app/AuthContext.jsx';
import { getIssuesApi, deleteIssueApi } from '../api/issuesApi.js';
import { getTaskTypesApi, getTaskEmployeesApi } from '../../tasks/api/tasksApi.js';
import { ISSUE_KPI_CARDS, ISSUE_SYSTEM_CARDS } from '../constants/issueOptions.js';
import { IssuesTable } from '../components/IssuesTable.jsx';
import { IssueFormModal } from '../components/IssueFormModal.jsx';

const DEFAULT_STATUS_COUNTS = {
  all: 0,
  open: 0,
  inProgress: 0,
  resolved: 0,
};

const DEFAULT_MONTHLY_SYSTEM_COUNTS = {
  core: 0,
  eInvoice: 0,
  attendance: 0,
  mobileApp: 0,
  web: 0,
};

const KPI_STYLE_MAP = {
  red: {
    icon: AlertCircle,
    iconBg: 'bg-red-50 text-red-600',
    valueText: 'text-red-600',
    activeCard: 'border-red-400 ring-2 ring-red-500/25 bg-red-50/40',
    idleCard: 'border-slate-200 bg-white hover:border-red-200 hover:bg-red-50/20',
  },
  blue: {
    icon: Wrench,
    iconBg: 'bg-blue-50 text-blue-600',
    valueText: 'text-blue-600',
    activeCard: 'border-blue-400 ring-2 ring-blue-500/25 bg-blue-50/40',
    idleCard: 'border-slate-200 bg-white hover:border-blue-200 hover:bg-blue-50/20',
  },
  emerald: {
    icon: CheckCircle2,
    iconBg: 'bg-emerald-50 text-emerald-600',
    valueText: 'text-emerald-600',
    activeCard: 'border-emerald-400 ring-2 ring-emerald-500/25 bg-emerald-50/40',
    idleCard: 'border-slate-200 bg-white hover:border-emerald-200 hover:bg-emerald-50/20',
  },
};

const SYSTEM_ICON_MAP = {
  core: Server,
  eInvoice: FileText,
  attendance: CalendarCheck,
  mobileApp: Smartphone,
  web: Globe,
};

const VALID_ISSUE_STATUS_GROUPS = ['all', 'open', 'inProgress', 'unresolved', 'resolved'];
const VALID_ISSUE_SYSTEM_GROUPS = ['all', 'core', 'eInvoice', 'attendance', 'mobileApp', 'web'];

function parseIssueSearchParams(searchParams) {
  const rawStatus = searchParams.get('statusGroup');
  const statusGroup = VALID_ISSUE_STATUS_GROUPS.includes(rawStatus) ? rawStatus : 'all';
  const rawSystem = searchParams.get('systemGroup');
  const systemGroup = VALID_ISSUE_SYSTEM_GROUPS.includes(rawSystem) ? rawSystem : 'all';
  const rawMine = searchParams.get('mine');
  const onlyMine = rawMine === 'true' || rawMine === '1';
  return { statusGroup, systemGroup, onlyMine };
}

function IssuesPageContent() {
  const { user: currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialParams = parseIssueSearchParams(searchParams);

  // Query state
  const [statusGroup, setStatusGroup] = useState(initialParams.statusGroup);
  const [systemGroup, setSystemGroup] = useState(initialParams.systemGroup);
  const [onlyMine, setOnlyMine] = useState(initialParams.onlyMine);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sortBy, setSortBy] = useState('reportedAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [refreshKey, setRefreshKey] = useState(0);

  // Sync state when URL query params change externally (e.g. clicking a notification link)
  useEffect(() => {
    const parsed = parseIssueSearchParams(searchParams);
    setStatusGroup((prev) => (prev !== parsed.statusGroup ? parsed.statusGroup : prev));
    setSystemGroup((prev) => (prev !== parsed.systemGroup ? parsed.systemGroup : prev));
    setOnlyMine((prev) => (prev !== parsed.onlyMine ? parsed.onlyMine : prev));
    const urlIssueId = (searchParams.get('issueId') || '').trim();
    if (urlIssueId) {
      setModalState((prev) =>
        prev.isOpen && prev.issueId === urlIssueId
          ? prev
          : { isOpen: true, mode: 'edit', issueId: urlIssueId }
      );
    }
  }, [searchParams]);

  // Server data state
  const [issues, setIssues] = useState([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
    statusCounts: DEFAULT_STATUS_COUNTS,
    monthlySystemCounts: DEFAULT_MONTHLY_SYSTEM_COUNTS,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Dropdown options state
  const [taskTypes, setTaskTypes] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [optionsError, setOptionsError] = useState('');

  // Modal state
  const [modalState, setModalState] = useState({ isOpen: false, mode: 'create', issueId: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Debounce search input (250ms)
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return undefined;

    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 250);

    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  const loadDropdownOptions = useCallback(async () => {
    setOptionsError('');
    const [typesRes, empRes] = await Promise.allSettled([
      getTaskTypesApi(),
      getTaskEmployeesApi(),
    ]);

    let hasFailure = false;
    if (typesRes.status === 'fulfilled' && Array.isArray(typesRes.value)) {
      setTaskTypes(typesRes.value);
    } else if (typesRes.status === 'rejected') {
      hasFailure = true;
    }

    if (empRes.status === 'fulfilled' && Array.isArray(empRes.value)) {
      setEmployees(empRes.value);
    } else if (empRes.status === 'rejected') {
      hasFailure = true;
    }

    if (hasFailure) {
      setOptionsError('Không thể tải đầy đủ danh mục hệ thống hoặc nhân viên.');
    }
  }, []);

  useEffect(() => {
    loadDropdownOptions();
  }, [loadDropdownOptions]);

  // Fetch issues list
  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError('');

    const params = {
      statusGroup,
      systemGroup,
      mine: onlyMine,
      page,
      limit,
      sortBy,
      sortOrder,
    };

    if (debouncedSearch) {
      params.search = debouncedSearch;
    }

    getIssuesApi(params)
      .then((result) => {
        if (cancelled) return;
        setIssues(result?.items || []);
        setMeta({
          page: result?.meta?.page ?? page,
          limit: result?.meta?.limit ?? limit,
          total: result?.meta?.total ?? result?.items?.length ?? 0,
          totalPages: result?.meta?.totalPages ?? 1,
          statusCounts: result?.meta?.statusCounts || DEFAULT_STATUS_COUNTS,
          monthlySystemCounts:
            result?.meta?.monthlySystemCounts || DEFAULT_MONTHLY_SYSTEM_COUNTS,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err.message || 'Không thể tải danh sách sự cố.');
        setIssues([]);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [statusGroup, systemGroup, onlyMine, debouncedSearch, page, limit, sortBy, sortOrder, refreshKey]);

  // Close delete confirm modal on ESC
  useEffect(() => {
    if (!deleteTarget) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isDeleting) {
        setDeleteTarget(null);
        setDeleteError('');
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [deleteTarget, isDeleting]);

  const triggerRefresh = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
    if (optionsError) {
      loadDropdownOptions();
    }
  }, [optionsError, loadDropdownOptions]);

  useEffect(() => {
    const handleEntityCreated = (event) => {
      if (!event?.detail?.type || event.detail.type === 'issue') {
        triggerRefresh();
      }
    };
    window.addEventListener('blc:entity-created', handleEntityCreated);
    return () => window.removeEventListener('blc:entity-created', handleEntityCreated);
  }, [triggerRefresh]);

  const syncUrlParams = useCallback(
    (nextStatus, nextSystem, nextMine) => {
      const next = new URLSearchParams(searchParams);
      if (nextStatus && nextStatus !== 'all') {
        next.set('statusGroup', nextStatus);
      } else {
        next.delete('statusGroup');
      }
      if (nextSystem && nextSystem !== 'all') {
        next.set('systemGroup', nextSystem);
      } else {
        next.delete('systemGroup');
      }
      if (nextMine) {
        next.set('mine', 'true');
      } else {
        next.delete('mine');
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const handleToggleStatusCard = (key) => {
    const nextStatus = statusGroup === key ? 'all' : key;
    setStatusGroup(nextStatus);
    setPage(1);
    syncUrlParams(nextStatus, systemGroup, onlyMine);
  };

  const handleToggleSystemCard = (key) => {
    const nextSystem = systemGroup === key ? 'all' : key;
    setSystemGroup(nextSystem);
    setPage(1);
    syncUrlParams(statusGroup, nextSystem, onlyMine);
  };

  const handleClearFilters = () => {
    setStatusGroup('all');
    setSystemGroup('all');
    setPage(1);
    syncUrlParams('all', 'all', onlyMine);
  };

  const handleToggleOnlyMine = (event) => {
    const nextMine = event.target.checked;
    setOnlyMine(nextMine);
    setPage(1);
    syncUrlParams(statusGroup, systemGroup, nextMine);
  };

  const handleSort = (columnKey) => {
    if (sortBy === columnKey) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(columnKey);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const handleLimitChange = (newLimit) => {
    setLimit(newLimit);
    setPage(1);
  };

  const handleOpenCreate = () => {
    setModalState({ isOpen: true, mode: 'create', issueId: null });
  };

  const handleSelectIssue = (issue) => {
    setModalState({ isOpen: true, mode: 'edit', issueId: issue.id });
  };

  const handleCloseModal = () => {
    setModalState({ isOpen: false, mode: 'create', issueId: null });
    if (searchParams.has('issueId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('issueId');
      setSearchParams(next, { replace: true });
    }
  };

  const handleSaveSuccess = (result, mode) => {
    if (result?.statusCounts || result?.monthlySystemCounts) {
      setMeta((prev) => ({
        ...prev,
        statusCounts: result.statusCounts || prev.statusCounts,
        monthlySystemCounts: result.monthlySystemCounts || prev.monthlySystemCounts,
      }));
    }
    toast.success(
      mode === 'create' ? 'Báo cáo lỗi mới thành công.' : 'Cập nhật issue thành công.'
    );
    triggerRefresh();
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('blc:notifications-refresh'));
    }
  };

  const handleRequestDelete = (issue) => {
    setDeleteError('');
    setDeleteTarget(issue);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError('');

    try {
      const res = await deleteIssueApi(deleteTarget.id, { mine: onlyMine });
      if (res?.statusCounts || res?.monthlySystemCounts) {
        setMeta((prev) => ({
          ...prev,
          statusCounts: res.statusCounts || prev.statusCounts,
          monthlySystemCounts: res.monthlySystemCounts || prev.monthlySystemCounts,
        }));
      }
      toast.success('Đã xóa issue thành công.');
      setDeleteTarget(null);
      if (issues.length <= 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        triggerRefresh();
      }
    } catch (err) {
      const errMessage = err.message || 'Không thể xóa issue. Vui lòng thử lại.';
      setDeleteError(errMessage);
      toast.error(errMessage);
    } finally {
      setIsDeleting(false);
    }
  };

  const statusCounts = meta.statusCounts || DEFAULT_STATUS_COUNTS;
  const monthlySystemCounts = meta.monthlySystemCounts || DEFAULT_MONTHLY_SYSTEM_COUNTS;
  const isUnresolvedFilter = statusGroup === 'unresolved';
  const activeStatusCard = ISSUE_KPI_CARDS.find((c) => c.key === statusGroup) || null;
  const activeSystemCard = ISSUE_SYSTEM_CARDS.find((c) => c.key === systemGroup) || null;
  const hasActiveFilter = Boolean(isUnresolvedFilter || activeStatusCard || activeSystemCard);

  return (
    <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Page Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
            Báo cáo lỗi &amp; Sự cố
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi các vấn đề kỹ thuật và tiến độ xử lý Bug.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-none sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo ID, hệ thống..."
              aria-label="Tìm kiếm sự cố"
              className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <button
            type="button"
            onClick={triggerRefresh}
            aria-label="Làm mới danh sách"
            title="Làm mới danh sách"
            className="p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-blue-600 hover:bg-slate-50 shadow-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          >
            <RefreshCw
              className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Báo cáo lỗi
          </button>
        </div>
      </div>

      {/* Dropdown Options Error Banner */}
      {optionsError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 text-amber-800 text-sm"
        >
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
            <span>{optionsError}</span>
          </div>
          <button
            type="button"
            onClick={loadDropdownOptions}
            className="px-3 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold text-xs transition-colors cursor-pointer shrink-0"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Row 1: 3 Clickable Status KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {ISSUE_KPI_CARDS.map((card) => {
          const isActive =
            statusGroup === card.key ||
            (isUnresolvedFilter && (card.key === 'open' || card.key === 'inProgress'));
          const style = KPI_STYLE_MAP[card.theme];
          const IconComponent = style.icon;
          const count = statusCounts[card.countKey] ?? 0;

          return (
            <button
              key={card.key}
              type="button"
              aria-pressed={isActive}
              onClick={() => handleToggleStatusCard(card.key)}
              className={`w-full text-left p-5 rounded-2xl border shadow-sm transition-all cursor-pointer flex items-center justify-between gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
                isActive ? style.activeCard : style.idleCard
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 truncate">
                  {card.label}
                </p>
                <p className={`text-3xl font-extrabold mt-1.5 tabular-nums ${style.valueText}`}>
                  {count}
                </p>
              </div>
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${style.iconBg}`}
              >
                <IconComponent className="w-6 h-6" aria-hidden="true" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Row 2: 5 Clickable Monthly System Cards */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          ISSUE PHÁT SINH THEO HỆ THỐNG (THÁNG NÀY)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {ISSUE_SYSTEM_CARDS.map((card) => {
            const isActive = systemGroup === card.key;
            const IconComponent = SYSTEM_ICON_MAP[card.key] || Server;
            const count = monthlySystemCounts[card.countKey] ?? 0;

            return (
              <button
                key={card.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleToggleSystemCard(card.key)}
                className={`w-full text-left p-4 rounded-xl border shadow-sm transition-all cursor-pointer flex items-center justify-between gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
                  isActive
                    ? 'border-blue-500 ring-2 ring-blue-500/25 bg-blue-50/50'
                    : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50/70'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 truncate">
                    {card.label}
                  </p>
                  <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
                    {count}
                  </p>
                </div>
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <IconComponent className="w-4 h-4" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter Bar above Table */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2 min-h-[36px]">
          {hasActiveFilter ? (
            <>
              <span className="text-xs font-medium text-slate-500">Đang lọc:</span>
              {isUnresolvedFilter && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-semibold">
                  <span>Lỗi chưa xử lý (Open &amp; In Progress)</span>
                  <button
                    type="button"
                    onClick={() => handleToggleStatusCard('unresolved')}
                    aria-label="Bỏ lọc Lỗi chưa xử lý"
                    className="hover:text-red-900 cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              )}
              {activeStatusCard && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold">
                  <span>{activeStatusCard.label}</span>
                  <button
                    type="button"
                    onClick={() => handleToggleStatusCard(activeStatusCard.key)}
                    aria-label={`Bỏ lọc ${activeStatusCard.label}`}
                    className="hover:text-blue-900 cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              )}
              {activeSystemCard && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold">
                  <span>{activeSystemCard.label}</span>
                  <button
                    type="button"
                    onClick={() => handleToggleSystemCard(activeSystemCard.key)}
                    aria-label={`Bỏ lọc ${activeSystemCard.label}`}
                    className="hover:text-indigo-900 cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-xs font-semibold text-red-600 hover:text-red-700 hover:underline px-1.5 py-1 cursor-pointer"
              >
                Xóa bộ lọc
              </button>
            </>
          ) : (
            <span className="text-xs font-medium text-slate-500">
              Hiển thị tất cả <span className="font-semibold text-slate-700">{statusCounts.all ?? 0}</span> issue
            </span>
          )}
        </div>

        <label
          htmlFor="filter-my-issues"
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-semibold cursor-pointer select-none transition-colors shrink-0 ${
            onlyMine
              ? 'bg-blue-50 border-blue-300 text-blue-700'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <input
            id="filter-my-issues"
            type="checkbox"
            checked={onlyMine}
            onChange={handleToggleOnlyMine}
            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-2 focus:ring-blue-500/30 cursor-pointer accent-blue-600"
          />
          <span>Issue của tôi</span>
        </label>
      </div>

      {/* Issues Table */}
      <IssuesTable
        issues={issues}
        meta={meta}
        sortBy={sortBy}
        sortOrder={sortOrder}
        currentUser={currentUser}
        isLoading={isLoading}
        error={loadError}
        onRetry={triggerRefresh}
        onSort={handleSort}
        onPageChange={setPage}
        onLimitChange={handleLimitChange}
        onSelectIssue={handleSelectIssue}
        onDeleteIssue={handleRequestDelete}
      />

      {/* Create / Update / View Issue Modal */}
      <IssueFormModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        issueId={modalState.issueId}
        onlyMine={onlyMine}
        taskTypes={taskTypes}
        employees={employees}
        currentUser={currentUser}
        onClose={handleCloseModal}
        onSuccess={handleSaveSuccess}
      />

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isDeleting) {
              setDeleteTarget(null);
              setDeleteError('');
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-issue-confirm-title"
            className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden"
          >
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="delete-issue-confirm-title"
                    className="text-base font-bold text-slate-900"
                  >
                    Xác nhận xóa sự cố
                  </h2>
                  <p className="text-sm text-slate-500 mt-1 leading-relaxed">
                    Bạn có chắc chắn muốn xóa sự cố{' '}
                    <span className="font-semibold text-slate-800">{deleteTarget.title}</span> (
                    <span className="font-mono text-xs">{deleteTarget.id}</span>)? Hành động này
                    không thể hoàn tác.
                  </p>
                </div>
              </div>

              {deleteError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-red-700 text-sm"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" aria-hidden="true" />
                  <span>{deleteError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => {
                    setDeleteTarget(null);
                    setDeleteError('');
                  }}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      Đang xóa...
                    </>
                  ) : (
                    'Xác nhận xóa'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function IssuesPage(props) {
  const inRouter = useInRouterContext();
  if (!inRouter) {
    return (
      <MemoryRouter>
        <IssuesPageContent {...props} />
      </MemoryRouter>
    );
  }
  return <IssuesPageContent {...props} />;
}
