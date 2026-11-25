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
  Building2,
  Filter,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../../app/AuthContext.jsx';
import {
  getTasksApi,
  getTaskTypesApi,
  getTaskEmployeesApi,
  deleteTaskApi,
} from '../api/tasksApi.js';
import {
  TASK_TABS,
  TASK_DEPT_OPTIONS,
  isTopWorkloadBoDUser,
} from '../constants/taskOptions.js';
import { SearchableSelect } from '../../../components/ui/SearchableSelect.jsx';
import { TasksTable } from '../components/TasksTable.jsx';
import { TaskFormModal } from '../components/TaskFormModal.jsx';
import { BoDWorkloadCards } from '../components/BoDWorkloadCards.jsx';

const DEFAULT_COUNTS = {
  all: 0,
  urgentDue: 0,
  inProgress: 0,
  pending: 0,
  completed: 0,
};

const VALID_TASK_TABS = ['all', 'urgentDue', 'inProgress', 'pending', 'completed'];
const VALID_TASK_DEPTS = ['IT', 'Sale', 'Finance', 'BoD'];

function parseTaskSearchParams(searchParams, isBoD = false) {
  const rawTab = searchParams.get('tab');
  const activeTab = VALID_TASK_TABS.includes(rawTab) ? rawTab : 'all';
  const rawType = (searchParams.get('type') || '').trim();
  const typeFilter = rawType && rawType.toLowerCase() !== 'all' ? rawType : '';
  const rawPriority = searchParams.get('priorityGroup');
  const priorityGroup = rawPriority === 'high' ? 'high' : 'all';
  const rawMine = searchParams.get('mine');
  const onlyMine = rawMine === 'true' || rawMine === '1';
  const rawDept = (searchParams.get('dept') || '').trim();
  const deptFilter = isBoD && VALID_TASK_DEPTS.includes(rawDept) ? rawDept : '';
  const rawAssignee = (searchParams.get('assignee') || '').trim();
  const assigneeFilter =
    isBoD && rawAssignee && rawAssignee.toLowerCase() !== 'all' ? rawAssignee : '';
  return { activeTab, typeFilter, priorityGroup, onlyMine, deptFilter, assigneeFilter };
}

function TasksPageContent() {
  const { user: currentUser } = useAuth();
  const isBoD = currentUser?.role === 'BoD';
  const showTopWorkloadCards = isTopWorkloadBoDUser(currentUser);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialParams = parseTaskSearchParams(searchParams, isBoD);

  // Query state
  const [activeTab, setActiveTab] = useState(initialParams.activeTab);
  const [typeFilter, setTypeFilter] = useState(initialParams.typeFilter);
  const [priorityGroup, setPriorityGroup] = useState(initialParams.priorityGroup);
  const [onlyMine, setOnlyMine] = useState(initialParams.onlyMine);
  const [deptFilter, setDeptFilter] = useState(initialParams.deptFilter);
  const [assigneeFilter, setAssigneeFilter] = useState(initialParams.assigneeFilter);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [refreshKey, setRefreshKey] = useState(0);

  // Sync state when URL query params change externally
  useEffect(() => {
    const parsed = parseTaskSearchParams(searchParams, isBoD);
    setActiveTab((prev) => (prev !== parsed.activeTab ? parsed.activeTab : prev));
    setTypeFilter((prev) => (prev !== parsed.typeFilter ? parsed.typeFilter : prev));
    setPriorityGroup((prev) =>
      prev !== parsed.priorityGroup ? parsed.priorityGroup : prev
    );
    setOnlyMine((prev) => (prev !== parsed.onlyMine ? parsed.onlyMine : prev));
    setDeptFilter((prev) => (prev !== parsed.deptFilter ? parsed.deptFilter : prev));
    setAssigneeFilter((prev) =>
      prev !== parsed.assigneeFilter ? parsed.assigneeFilter : prev
    );
    const urlTaskId = (searchParams.get('taskId') || '').trim();
    if (urlTaskId) {
      setModalState((prev) =>
        prev.isOpen && prev.taskId === urlTaskId
          ? prev
          : { isOpen: true, mode: 'edit', taskId: urlTaskId }
      );
    }
  }, [searchParams, isBoD]);

  // Server data state
  const [tasks, setTasks] = useState([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
    counts: DEFAULT_COUNTS,
    workloadSummary: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Dropdown options state
  const [taskTypes, setTaskTypes] = useState([]);
  const [employees, setEmployees] = useState([]);

  // Modal state
  const [modalState, setModalState] = useState({ isOpen: false, mode: 'create', taskId: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [optionsError, setOptionsError] = useState('');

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
      setOptionsError('Không thể tải đầy đủ danh mục loại công việc hoặc nhân viên.');
    }
  }, []);

  // Fetch dropdown options (task types & active employees) on mount
  useEffect(() => {
    loadDropdownOptions();
  }, [loadDropdownOptions]);

  // Fetch tasks list
  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError('');

    const params = {
      tab: activeTab,
      mine: onlyMine,
      page,
      limit,
      sortBy,
      sortOrder,
    };

    if (debouncedSearch) {
      params.search = debouncedSearch;
    }
    if (typeFilter) {
      params.type = typeFilter;
    }
    if (priorityGroup === 'high') {
      params.priorityGroup = 'high';
    }
    if (isBoD && deptFilter) {
      params.dept = deptFilter;
    }
    if (isBoD && assigneeFilter) {
      params.assignee = assigneeFilter;
    }

    getTasksApi(params)
      .then((result) => {
        if (cancelled) return;
        setTasks(result?.items || []);
        setMeta({
          page: result?.meta?.page ?? page,
          limit: result?.meta?.limit ?? limit,
          total: result?.meta?.total ?? result?.items?.length ?? 0,
          totalPages: result?.meta?.totalPages ?? 1,
          counts: result?.meta?.counts || DEFAULT_COUNTS,
          workloadSummary: result?.meta?.workloadSummary || null,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err.message || 'Không thể tải danh sách công việc.');
        setTasks([]);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    typeFilter,
    priorityGroup,
    onlyMine,
    isBoD,
    deptFilter,
    assigneeFilter,
    debouncedSearch,
    page,
    limit,
    sortBy,
    sortOrder,
    refreshKey,
  ]);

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
      if (!event?.detail?.type || event.detail.type === 'task') {
        triggerRefresh();
      }
    };
    window.addEventListener('blc:entity-created', handleEntityCreated);
    return () => window.removeEventListener('blc:entity-created', handleEntityCreated);
  }, [triggerRefresh]);

  const syncUrlParams = useCallback(
    (
      nextTab,
      nextType,
      nextPriority,
      nextMine,
      nextDept = deptFilter,
      nextAssignee = assigneeFilter
    ) => {
      const next = new URLSearchParams(searchParams);
      if (nextTab && nextTab !== 'all') {
        next.set('tab', nextTab);
      } else {
        next.delete('tab');
      }
      if (nextType) {
        next.set('type', nextType);
      } else {
        next.delete('type');
      }
      if (nextPriority === 'high') {
        next.set('priorityGroup', 'high');
      } else {
        next.delete('priorityGroup');
      }
      if (nextMine) {
        next.set('mine', 'true');
      } else {
        next.delete('mine');
      }
      if (isBoD && nextDept) {
        next.set('dept', nextDept);
      } else {
        next.delete('dept');
      }
      if (isBoD && nextAssignee) {
        next.set('assignee', nextAssignee);
      } else {
        next.delete('assignee');
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, isBoD, deptFilter, assigneeFilter]
  );

  const handleDeptFilterChange = (eventOrValue) => {
    const nextDept =
      typeof eventOrValue === 'string'
        ? eventOrValue
        : eventOrValue?.target?.value ?? '';
    let nextAssignee = assigneeFilter;
    if (nextDept && assigneeFilter) {
      const selectedEmp = employees.find((emp) => emp.id === assigneeFilter);
      if (selectedEmp?.dept && selectedEmp.dept !== nextDept) {
        nextAssignee = '';
        setAssigneeFilter('');
      }
    }
    setDeptFilter(nextDept);
    setPage(1);
    syncUrlParams(activeTab, typeFilter, priorityGroup, onlyMine, nextDept, nextAssignee);
  };

  const handleAssigneeFilterChange = (eventOrValue) => {
    const nextAssignee =
      typeof eventOrValue === 'string'
        ? eventOrValue
        : eventOrValue?.target?.value ?? '';
    setAssigneeFilter(nextAssignee);
    setPage(1);
    syncUrlParams(activeTab, typeFilter, priorityGroup, onlyMine, deptFilter, nextAssignee);
  };

  const handleSelectWorkloadEmployee = (empId) => {
    if (!empId) return;
    const nextAssignee = assigneeFilter === empId ? '' : empId;
    let nextDept = deptFilter;
    if (nextAssignee && deptFilter && deptFilter !== 'IT') {
      nextDept = '';
      setDeptFilter('');
    }
    setAssigneeFilter(nextAssignee);
    setPage(1);
    syncUrlParams(activeTab, typeFilter, priorityGroup, onlyMine, nextDept, nextAssignee);
  };

  const handleTabChange = (tabKey) => {
    setActiveTab(tabKey);
    setPage(1);
    syncUrlParams(tabKey, typeFilter, priorityGroup, onlyMine);
  };

  const handleToggleOnlyMine = (event) => {
    const nextMine = event.target.checked;
    setOnlyMine(nextMine);
    setPage(1);
    syncUrlParams(activeTab, typeFilter, priorityGroup, nextMine);
  };

  const handleClearTypeFilter = () => {
    setTypeFilter('');
    setPage(1);
    syncUrlParams(activeTab, '', priorityGroup, onlyMine);
  };

  const handleClearPriorityGroup = () => {
    setPriorityGroup('all');
    setPage(1);
    syncUrlParams(activeTab, typeFilter, 'all', onlyMine);
  };

  const handleClearDrilldownFilters = () => {
    setTypeFilter('');
    setPriorityGroup('all');
    setPage(1);
    syncUrlParams(activeTab, '', 'all', onlyMine);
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
    setModalState({ isOpen: true, mode: 'create', taskId: null });
  };

  const handleSelectTask = (task) => {
    setModalState({ isOpen: true, mode: 'edit', taskId: task.id });
  };

  const handleCloseModal = () => {
    setModalState({ isOpen: false, mode: 'create', taskId: null });
    if (searchParams.has('taskId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('taskId');
      setSearchParams(next, { replace: true });
    }
  };

  const handleSaveSuccess = (result, mode) => {
    if (result?.counts) {
      setMeta((prev) => ({
        ...prev,
        counts: result.counts,
      }));
    }
    toast.success(
      mode === 'create'
        ? 'Tạo công việc mới thành công.'
        : 'Cập nhật công việc thành công.'
    );
    triggerRefresh();
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent('blc:notifications-refresh'));
    }
  };

  const handleRequestDelete = (task) => {
    setDeleteError('');
    setDeleteTarget(task);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError('');

    try {
      const res = await deleteTaskApi(deleteTarget.id, { mine: onlyMine });
      if (res?.counts) {
        setMeta((prev) => ({
          ...prev,
          counts: res.counts,
        }));
      }
      toast.success('Đã xóa công việc thành công.');
      setDeleteTarget(null);
      if (tasks.length <= 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      } else {
        triggerRefresh();
      }
    } catch (err) {
      const errMessage = err.message || 'Không thể xóa công việc. Vui lòng thử lại.';
      setDeleteError(errMessage);
      toast.error(errMessage);
    } finally {
      setIsDeleting(false);
    }
  };

  const counts = meta.counts || DEFAULT_COUNTS;
  const hasActiveDrilldownFilter = Boolean(typeFilter || priorityGroup === 'high');
  const matchedTypeName = typeFilter
    ? taskTypes.find((t) => String(t.typeId) === String(typeFilter))?.typeName || typeFilter
    : '';
  const filteredEmployeesForBoD = deptFilter
    ? employees.filter((emp) => !emp.dept || emp.dept === deptFilter)
    : employees;
  const boDEmployeeFilterOptions = filteredEmployeesForBoD.map((emp) => ({
    value: emp.id,
    label: emp.name,
    sublabel: emp.dept ? `${emp.id} • ${emp.dept}` : emp.id,
    searchText: `${emp.id} ${emp.name} ${emp.firstName || ''} ${emp.dept || ''}`,
  }));

  return (
    <div className="w-full max-w-full px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      {/* Page Header & Controls — single line on desktop */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between lg:flex-nowrap gap-3">
        <div className="shrink-0">
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight whitespace-nowrap">
            Danh sách công việc
          </h1>
          <p className="text-sm text-slate-500 mt-1 whitespace-nowrap">
            Quản lý và giám sát tất cả các Task công việc trong hệ thống.
          </p>
        </div>

        <div
          data-testid="tasks-header-controls"
          className="flex flex-wrap lg:flex-nowrap items-center gap-2 min-w-0"
        >
          {isBoD && (
            <>
              <div className="relative min-w-0">
                <SearchableSelect
                  ariaLabel="Lọc theo bộ phận"
                  options={TASK_DEPT_OPTIONS.filter((opt) => opt.value !== '')}
                  value={deptFilter}
                  onChange={handleDeptFilterChange}
                  placeholder="Tất cả Bộ phận"
                  searchPlaceholder="Tìm nhanh bộ phận..."
                  emptyText="Không tìm thấy bộ phận"
                  allowClear={true}
                  clearLabel="Tất cả Bộ phận"
                  leftIcon={<Building2 className="w-3.5 h-3.5 text-slate-400" />}
                  className="w-36 xl:w-40"
                  triggerClassName="!bg-white !py-2 !text-xs xl:!text-sm font-medium shadow-sm"
                  placeholderClassName="text-slate-700 font-medium"
                  dropdownClassName="min-w-[200px]"
                />
              </div>

              <div className="relative min-w-0">
                <SearchableSelect
                  ariaLabel="Lọc theo nhân viên"
                  options={boDEmployeeFilterOptions}
                  value={assigneeFilter}
                  onChange={handleAssigneeFilterChange}
                  placeholder="Tất cả nhân viên"
                  searchPlaceholder="Tìm nhanh nhân viên..."
                  emptyText="Không tìm thấy nhân viên"
                  allowClear={true}
                  clearLabel="Tất cả nhân viên"
                  leftIcon={<Filter className="w-3.5 h-3.5 text-slate-400" />}
                  className="w-40 xl:w-44"
                  triggerClassName="!bg-white !py-2 !text-xs xl:!text-sm font-medium shadow-sm"
                  placeholderClassName="text-slate-700 font-medium"
                  dropdownClassName="min-w-[240px]"
                />
              </div>
            </>
          )}

          <div className="relative flex-1 sm:flex-none sm:w-36 xl:w-48 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo ID, tên..."
              aria-label="Tìm kiếm công việc"
              className="w-full pl-8 pr-3 py-2 text-xs xl:text-sm rounded-xl border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <button
            type="button"
            onClick={triggerRefresh}
            aria-label="Làm mới danh sách"
            title="Làm mới danh sách"
            className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-blue-600 hover:bg-slate-50 shadow-sm transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs xl:text-sm font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Tạo công việc</span>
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
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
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

      {/* Exclusive Top 3 Overloaded & Idle Cards for BoD BLC-001 ONLY */}
      {showTopWorkloadCards && (
        <BoDWorkloadCards
          workloadSummary={meta.workloadSummary}
          selectedAssignee={assigneeFilter}
          onSelectEmployee={handleSelectWorkloadEmployee}
        />
      )}

      {/* 5 Tabs Bar + My Tasks Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div
          role="tablist"
          aria-label="Phân loại trạng thái công việc"
          className="flex flex-wrap items-center gap-2"
        >
          {TASK_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            const count = counts[tab.countKey] ?? 0;
            const isUrgentTab = tab.key === 'urgentDue';

            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(tab.key)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : isUrgentTab && count > 0
                        ? 'bg-red-50 text-red-600 border border-red-200'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <label
          htmlFor="filter-my-tasks"
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-semibold cursor-pointer select-none transition-colors shrink-0 ${
            onlyMine
              ? 'bg-blue-50 border-blue-300 text-blue-700'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <input
            id="filter-my-tasks"
            type="checkbox"
            checked={onlyMine}
            onChange={handleToggleOnlyMine}
            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-2 focus:ring-blue-500/30 cursor-pointer accent-blue-600"
          />
          <span>Công việc của tôi</span>
        </label>
      </div>

      {/* Active Drill-Down Filter Bar */}
      {hasActiveDrilldownFilter && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-xs font-medium text-slate-500">Đang lọc:</span>
          {typeFilter && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold">
              <span>{`Hạng mục: ${matchedTypeName}`}</span>
              <button
                type="button"
                onClick={handleClearTypeFilter}
                aria-label="Bỏ lọc hạng mục"
                className="hover:text-blue-900 cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </span>
          )}
          {priorityGroup === 'high' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold">
              <span>Độ ưu tiên cao (Cao &amp; Khẩn cấp)</span>
              <button
                type="button"
                onClick={handleClearPriorityGroup}
                aria-label="Bỏ lọc độ ưu tiên cao"
                className="hover:text-amber-900 cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={handleClearDrilldownFilters}
            className="text-xs font-semibold text-red-600 hover:text-red-700 hover:underline px-1.5 py-1 cursor-pointer"
          >
            Xóa bộ lọc
          </button>
        </div>
      )}

      {/* Tasks Table */}
      <TasksTable
        tasks={tasks}
        meta={meta}
        sortBy={sortBy}
        sortOrder={sortOrder}
        currentUser={currentUser}
        isLoading={isLoading}
        error={loadError}
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        onRetry={triggerRefresh}
        onSort={handleSort}
        onPageChange={setPage}
        onLimitChange={handleLimitChange}
        onSelectTask={handleSelectTask}
        onDeleteTask={handleRequestDelete}
      />

      {/* Create / Update Task Modal */}
      <TaskFormModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        taskId={modalState.taskId}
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
            aria-labelledby="delete-task-confirm-title"
            className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden"
          >
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 id="delete-task-confirm-title" className="text-base font-bold text-slate-900">
                    Xác nhận xóa công việc
                  </h2>
                  <p className="text-sm text-slate-500 mt-1 leading-relaxed">
                    Bạn có chắc chắn muốn xóa công việc{' '}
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
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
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
                      <Loader2 className="w-4 h-4 animate-spin" />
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

export default function TasksPage(props) {
  const inRouter = useInRouterContext();
  if (!inRouter) {
    return (
      <MemoryRouter>
        <TasksPageContent {...props} />
      </MemoryRouter>
    );
  }
  return <TasksPageContent {...props} />;
}
