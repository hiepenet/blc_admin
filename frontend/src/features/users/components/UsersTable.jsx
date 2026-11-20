import React from 'react';
import {
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Eye,
  Lock,
  Unlock,
  Loader2,
  AlertCircle,
  Users,
} from 'lucide-react';
import {
  getDeptLabel,
  getRoleLabel,
  getStatusBadgeClass,
} from '../constants/userOptions.js';

const SORTABLE_COLUMNS = [
  { key: 'id', label: 'ID' },
  { key: 'name', label: 'TÊN' },
  { key: 'email', label: 'EMAIL' },
  { key: 'dept', label: 'BỘ PHẬN' },
  { key: 'role', label: 'VAI TRÒ' },
  { key: 'status', label: 'TRẠNG THÁI' },
];

const LIMIT_OPTIONS = [10, 20, 50];

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const pages = [1];
  if (currentPage > 3) {
    pages.push('ellipsis-left');
  }

  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }

  if (currentPage < totalPages - 2) {
    pages.push('ellipsis-right');
  }
  pages.push(totalPages);
  return pages;
}

export function UsersTable({
  users = [],
  meta = { page: 1, limit: 10, total: 0, totalPages: 1 },
  sortBy = 'id',
  sortOrder = 'asc',
  currentUserId,
  isLoading = false,
  error = '',
  onRetry,
  onSort,
  onPageChange,
  onLimitChange,
  onEditUser,
  onToggleStatus,
}) {
  const { page = 1, limit = 10, total = 0, totalPages = 1 } = meta;
  const safeTotalPages = Math.max(1, totalPages || 1);
  const startItem = total === 0 ? 0 : (page - 1) * limit + 1;
  const endItem = total === 0 ? 0 : Math.min(page * limit, total);

  const renderSortIcon = (columnKey) => {
    if (sortBy !== columnKey) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-blue-600" />
    );
  };

  const pageNumbers = buildPageNumbers(page, safeTotalPages);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Top Bar: Limit selector */}
      <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <span>Hiển thị</span>
          <select
            aria-label="Số dòng hiển thị"
            value={limit}
            onChange={(e) => onLimitChange?.(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            {LIMIT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
          <span>dòng</span>
        </div>

        {total > 0 && (
          <span className="text-xs font-medium text-slate-500">
            Tổng cộng <span className="font-semibold text-slate-800">{total}</span> nhân viên
          </span>
        )}
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
              {SORTABLE_COLUMNS.map((column) => {
                const isActive = sortBy === column.key;
                const ariaSort = isActive
                  ? sortOrder === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : 'none';

                return (
                  <th key={column.key} scope="col" aria-sort={ariaSort} className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => onSort?.(column.key)}
                      className="inline-flex items-center gap-1.5 uppercase tracking-wider font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 rounded"
                    >
                      <span>{column.label}</span>
                      {renderSortIcon(column.key)}
                    </button>
                  </th>
                );
              })}
              <th scope="col" className="px-5 py-3.5 text-right">
                THAO TÁC
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-5 py-14 text-center">
                  <div className="inline-flex flex-col items-center gap-2.5 text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                    <span className="text-sm">Đang tải danh sách nhân viên...</span>
                  </div>
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={7} className="px-5 py-14 text-center">
                  <div className="inline-flex flex-col items-center gap-3 max-w-md mx-auto">
                    <div className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                      <AlertCircle className="w-5 h-5" />
                    </div>
                    <p className="text-sm text-red-700 font-medium">{error}</p>
                    {onRetry && (
                      <button
                        type="button"
                        onClick={onRetry}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer"
                      >
                        Thử lại
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-14 text-center">
                  <div className="inline-flex flex-col items-center gap-2 text-slate-500">
                    <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                      <Users className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-medium text-slate-700">
                      Không tìm thấy nhân viên nào
                    </p>
                    <p className="text-xs text-slate-400">
                      Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc bộ phận.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              users.map((employee) => {
                const initial = (employee.firstName || employee.name || 'U')
                  .trim()
                  .charAt(0)
                  .toUpperCase();
                const isLocked = employee.status === 'Locked';
                const isSelf = Boolean(currentUserId && employee.id === currentUserId);

                return (
                  <tr
                    key={employee.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    {/* ID */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <span className="font-mono text-xs font-semibold text-slate-600">
                        {employee.id}
                      </span>
                    </td>

                    {/* Name with initial avatar */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-full bg-blue-50 border border-blue-100 text-blue-600 font-semibold text-xs flex items-center justify-center shrink-0">
                          {initial}
                        </span>
                        <span className="text-sm font-semibold text-slate-900">
                          {employee.name}
                        </span>
                      </div>
                    </td>

                    {/* Email + Phone stacked */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="text-sm text-slate-800">{employee.email}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{employee.phone || '—'}</div>
                    </td>

                    {/* Department Badge */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-blue-50 text-blue-700 border border-blue-100">
                        {getDeptLabel(employee.dept)}
                      </span>
                    </td>

                    {/* Role Badge */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide bg-slate-100 text-slate-700 border border-slate-200">
                        {getRoleLabel(employee.role)}
                      </span>
                    </td>

                    {/* Status Badge */}
                    <td className="px-5 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide ${getStatusBadgeClass(
                          employee.status
                        )}`}
                      >
                        {isLocked ? 'LOCKED' : 'ACTIVE'}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditUser?.(employee)}
                          aria-label="Xem chi tiết và cập nhật"
                          title="Xem chi tiết và cập nhật"
                          className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleStatus?.(employee)}
                          disabled={isSelf}
                          aria-label={isLocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                          title={
                            isSelf
                              ? 'Không thể tự khóa tài khoản của chính mình'
                              : isLocked
                                ? 'Mở khóa tài khoản'
                                : 'Khóa tài khoản'
                          }
                          className={`p-2 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
                            isSelf
                              ? 'text-slate-300 cursor-not-allowed'
                              : isLocked
                                ? 'text-amber-600 hover:text-emerald-600 hover:bg-emerald-50 cursor-pointer'
                                : 'text-slate-500 hover:text-amber-600 hover:bg-amber-50 cursor-pointer'
                          }`}
                        >
                          {isLocked ? (
                            <Unlock className="w-4 h-4" />
                          ) : (
                            <Lock className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-5 py-3.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm text-slate-500">
          {`Hiển thị ${startItem} đến ${endItem} trong tổng số ${total} dòng`}
        </p>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1 || isLoading}
            onClick={() => onPageChange?.(page - 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Trước
          </button>

          {pageNumbers.map((item) =>
            typeof item === 'string' ? (
              <span key={item} className="px-2 text-sm text-slate-400 select-none">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                disabled={isLoading}
                onClick={() => onPageChange?.(item)}
                aria-current={item === page ? 'page' : undefined}
                className={`min-w-[34px] px-2.5 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  item === page
                    ? 'bg-blue-600 text-white border border-blue-600 shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            disabled={page >= safeTotalPages || isLoading}
            onClick={() => onPageChange?.(page + 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            Tiếp
          </button>
        </div>
      </div>
    </div>
  );
}

export default UsersTable;
