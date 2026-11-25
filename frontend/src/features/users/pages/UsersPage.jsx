import React, { useState, useEffect, useCallback } from 'react';
import {
  UserPlus,
  Search,
  Filter,
  Lock,
  Unlock,
  AlertCircle,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../../app/AuthContext.jsx';
import { getUsersApi, updateUserStatusApi } from '../api/usersApi.js';
import { DEPT_OPTIONS } from '../constants/userOptions.js';
import { UsersTable } from '../components/UsersTable.jsx';
import { CreateUserModal } from '../components/CreateUserModal.jsx';
import { UpdateUserModal } from '../components/UpdateUserModal.jsx';
import { SearchableSelect } from '../../../components/ui/SearchableSelect.jsx';

export default function UsersPage() {
  const { user: currentUser } = useAuth();

  // Query state — default sorted by employee ID ascending
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sortBy, setSortBy] = useState('id');
  const [sortOrder, setSortOrder] = useState('asc');
  const [refreshKey, setRefreshKey] = useState(0);

  // Server data state
  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState('');

  // Debounce search input (250ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);

    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch users list
  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError('');

    const params = {
      page,
      limit,
      sortBy,
      sortOrder,
    };

    if (debouncedSearch) {
      params.search = debouncedSearch;
    }
    if (deptFilter) {
      params.dept = deptFilter;
    }

    getUsersApi(params)
      .then((result) => {
        if (cancelled) return;
        setUsers(result?.items || []);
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
        setLoadError(err.message || 'Không thể tải danh sách nhân viên.');
        setUsers([]);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page, limit, sortBy, sortOrder, debouncedSearch, deptFilter, refreshKey]);

  // Close confirm dialog on ESC
  useEffect(() => {
    if (!statusTarget) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isUpdatingStatus) {
        setStatusTarget(null);
        setStatusError('');
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [statusTarget, isUpdatingStatus]);

  const triggerRefresh = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
  }, []);

  const handleSort = (columnKey) => {
    if (sortBy === columnKey) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(columnKey);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const handleDeptChange = (eventOrValue) => {
    const nextDept =
      typeof eventOrValue === 'string'
        ? eventOrValue
        : eventOrValue?.target?.value ?? '';
    setDeptFilter(nextDept);
    setPage(1);
  };

  const handleLimitChange = (newLimit) => {
    setLimit(newLimit);
    setPage(1);
  };

  const handleCreateSuccess = (createdUser) => {
    toast.success(
      `Đã tạo tài khoản nhân viên ${createdUser?.name || ''} (${createdUser?.id || ''}) thành công.`
    );
    triggerRefresh();
  };

  const handleUpdateSuccess = (updatedUser) => {
    toast.success(
      `Đã cập nhật thông tin nhân viên ${updatedUser?.name || ''} (${updatedUser?.id || ''}) thành công.`
    );
    triggerRefresh();
  };

  const handleOpenStatusConfirm = (employee) => {
    if (currentUser?.id && employee.id === currentUser.id) return;
    setStatusError('');
    setStatusTarget(employee);
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;
    const nextStatus = statusTarget.status === 'Locked' ? 'Active' : 'Locked';
    setIsUpdatingStatus(true);
    setStatusError('');

    try {
      await updateUserStatusApi(statusTarget.id, nextStatus);
      toast.success(
        nextStatus === 'Locked'
          ? `Đã khóa tài khoản ${statusTarget.name} (${statusTarget.id}).`
          : `Đã mở khóa tài khoản ${statusTarget.name} (${statusTarget.id}).`
      );
      setStatusTarget(null);
      triggerRefresh();
    } catch (err) {
      const errMessage = err.message || 'Không thể cập nhật trạng thái tài khoản.';
      setStatusError(errMessage);
      toast.error(errMessage);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const isTargetLocked = statusTarget?.status === 'Locked';

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
            Quản lý Nhân viên
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Danh sách nhân sự và phân quyền hệ thống
          </p>
        </div>

        <div className="flex items-center gap-2.5">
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
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          >
            <UserPlus className="w-4 h-4" />
            Thêm nhân viên
          </button>
        </div>
      </div>

      {/* Search & Department Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo tên, email, SĐT hoặc ID..."
            aria-label="Tìm kiếm nhân viên"
            className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <label
            htmlFor="dept-filter"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 whitespace-nowrap"
          >
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            LỌC THEO BỘ PHẬN:
          </label>
          <SearchableSelect
            id="dept-filter"
            ariaLabel="Lọc theo bộ phận"
            options={DEPT_OPTIONS}
            value={deptFilter}
            onChange={handleDeptChange}
            placeholder="Tất cả Bộ phận"
            searchPlaceholder="Tìm nhanh bộ phận..."
            emptyText="Không tìm thấy bộ phận"
            allowClear
            clearLabel="Tất cả Bộ phận"
            className="w-48"
            placeholderClassName="text-slate-800 font-medium"
          />
        </div>
      </div>

      {/* Users Table */}
      <UsersTable
        users={users}
        meta={meta}
        sortBy={sortBy}
        sortOrder={sortOrder}
        currentUserId={currentUser?.id}
        isLoading={isLoading}
        error={loadError}
        onRetry={triggerRefresh}
        onSort={handleSort}
        onPageChange={setPage}
        onLimitChange={handleLimitChange}
        onEditUser={(employee) => setEditingUserId(employee.id)}
        onToggleStatus={handleOpenStatusConfirm}
      />

      {/* Create User Modal */}
      <CreateUserModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={handleCreateSuccess}
      />

      {/* Update User Modal */}
      <UpdateUserModal
        isOpen={Boolean(editingUserId)}
        userId={editingUserId}
        currentUserId={currentUser?.id}
        onClose={() => setEditingUserId(null)}
        onSuccess={handleUpdateSuccess}
      />

      {/* Confirm Lock / Unlock Modal */}
      {statusTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isUpdatingStatus) {
              setStatusTarget(null);
              setStatusError('');
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="status-confirm-title"
            className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden"
          >
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    isTargetLocked
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'bg-amber-50 text-amber-600'
                  }`}
                >
                  {isTargetLocked ? (
                    <Unlock className="w-5 h-5" />
                  ) : (
                    <Lock className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h2 id="status-confirm-title" className="text-base font-bold text-slate-900">
                    {isTargetLocked ? 'Xác nhận mở khóa tài khoản' : 'Xác nhận khóa tài khoản'}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1 leading-relaxed">
                    {isTargetLocked ? (
                      <>
                        Bạn có chắc chắn muốn mở khóa tài khoản của{' '}
                        <span className="font-semibold text-slate-800">{statusTarget.name}</span> (
                        <span className="font-mono">{statusTarget.id}</span>)? Nhân viên sẽ có thể
                        đăng nhập lại hệ thống.
                      </>
                    ) : (
                      <>
                        Bạn có chắc chắn muốn khóa tài khoản của{' '}
                        <span className="font-semibold text-slate-800">{statusTarget.name}</span> (
                        <span className="font-mono">{statusTarget.id}</span>)? Nhân viên sẽ không
                        thể đăng nhập cho đến khi được mở khóa.
                      </>
                    )}
                  </p>
                </div>
              </div>

              {statusError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-red-700 text-sm"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                  <span>{statusError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isUpdatingStatus}
                  onClick={() => {
                    setStatusTarget(null);
                    setStatusError('');
                  }}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isUpdatingStatus}
                  onClick={handleConfirmStatusChange}
                  className={`px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-60 ${
                    isTargetLocked
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  {isUpdatingStatus ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Đang xử lý...
                    </>
                  ) : isTargetLocked ? (
                    'Xác nhận mở khóa'
                  ) : (
                    'Xác nhận khóa'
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
