import React from 'react';
import {
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Clock,
  Eye,
  Lock,
  Pencil,
  Trash2,
  Loader2,
  AlertCircle,
  ClipboardList,
} from 'lucide-react';
import {
  getStatusLabel,
  getStatusBadgeClass,
  getPriorityTableLabel,
  getPriorityBadgeClass,
  formatDateDMY,
  isDeadlineUrgent,
  isUserRelatedToTask,
  isPendingApprovalTask,
} from '../constants/taskOptions.js';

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

export function TasksTable({
  tasks = [],
  meta = { page: 1, limit: 10, total: 0, totalPages: 1 },
  sortBy = 'createdAt',
  sortOrder = 'desc',
  currentUser = null,
  isLoading = false,
  error = '',
  searchValue = '',
  onSearchChange,
  onRetry,
  onSort,
  onPageChange,
  onLimitChange,
  onSelectTask,
  onDeleteTask,
}) {
  const { page = 1, limit = 10, total = 0, totalPages = 1 } = meta;
  const safeTotalPages = Math.max(1, totalPages || 1);
  const startItem = total === 0 ? 0 : Math.min((page - 1) * limit + 1, total);
  const endItem = total === 0 ? 0 : Math.min(page * limit, total);

  const renderSortIcon = (columnKey) => {
    if (sortBy !== columnKey) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-blue-600 shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 text-blue-600 shrink-0" aria-hidden="true" />
    );
  };

  const renderSortableHeader = (key, label) => {
    const isActive = sortBy === key;
    const ariaSort = isActive
      ? sortOrder === 'asc'
        ? 'ascending'
        : 'descending'
      : 'none';

    return (
      <th scope="col" aria-sort={ariaSort} className="px-2 py-3 text-[11px] whitespace-nowrap align-middle">
        <button
          type="button"
          onClick={() => onSort?.(key)}
          className="inline-flex items-center gap-1 max-w-full text-left uppercase tracking-normal whitespace-nowrap font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 rounded"
        >
          <span>{label}</span>
          {renderSortIcon(key)}
        </button>
      </th>
    );
  };

  const pageNumbers = buildPageNumbers(page, safeTotalPages);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden w-full max-w-full">
      {/* Top Bar: Rows per page */}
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

        <div className="flex flex-wrap items-center gap-4">
          {total > 0 && (
            <span className="text-xs font-medium text-slate-500">
              Tổng cộng <span className="font-semibold text-slate-800">{total}</span> công việc
            </span>
          )}

          {onSearchChange && (
            <div className="flex items-center gap-2">
              <label htmlFor="tasks-table-quick-search" className="text-sm text-slate-600 shrink-0">
                Tìm kiếm:
              </label>
              <input
                id="tasks-table-quick-search"
                type="text"
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Tìm kiếm công việc..."
                aria-label="Tìm kiếm nhanh trong bảng công việc"
                className="w-48 sm:w-56 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          )}
        </div>
      </div>

      {/* Full-Width Fixed Table (width == max_width, zero overflow) */}
      <div className="w-full max-w-full overflow-hidden">
        <table className="w-full table-fixed text-left border-collapse">
          <colgroup>
            <col className="w-[12.5%]" />
            <col className="w-[19%]" />
            <col className="w-[12%]" />
            <col className="w-[11.5%]" />
            <col className="w-[9.5%]" />
            <col className="w-[9.5%]" />
            <col className="w-[9.5%]" />
            <col className="w-[8.5%]" />
            <col className="w-[8%]" />
          </colgroup>
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-normal text-slate-500">
              {renderSortableHeader('createdAt', 'ID')}
              {renderSortableHeader('title', 'CÔNG VIỆC')}
              <th scope="col" className="px-2 py-3 text-[11px] whitespace-nowrap align-middle">
                NGƯỜI THỰC HIỆN
              </th>
              <th scope="col" className="px-2 py-3 text-[11px] whitespace-nowrap align-middle">
                NGƯỜI PHỐI HỢP
              </th>
              <th scope="col" className="px-2 py-3 text-[11px] whitespace-nowrap align-middle">
                GIÁM SÁT
              </th>
              {renderSortableHeader('status', 'TRẠNG THÁI')}
              {renderSortableHeader('priority', 'ĐỘ ƯU TIÊN')}
              {renderSortableHeader('progress', 'TIẾN ĐỘ')}
              <th scope="col" className="px-2 py-3 text-[11px] text-right whitespace-nowrap align-middle">
                THAO TÁC
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="px-5 py-14 text-center">
                  <div className="inline-flex flex-col items-center gap-2.5 text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                    <span className="text-sm">Đang tải danh sách công việc...</span>
                  </div>
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={9} className="px-5 py-14 text-center">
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
            ) : tasks.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-5 py-14 text-center">
                  <div className="inline-flex flex-col items-center gap-2 text-slate-500">
                    <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                      <ClipboardList className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-medium text-slate-700">
                      Không tìm thấy công việc nào
                    </p>
                    <p className="text-xs text-slate-400">
                      Thử thay đổi bộ lọc tab, từ khóa tìm kiếm hoặc tạo công việc mới.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              tasks.map((task) => {
                const deadlineLabel = formatDateDMY(task.deadline);
                const urgentDeadline = isDeadlineUrgent(task);
                const assigneeName = task.assigneeUser?.name || task.assignee || '-';
                const supervisorName = task.supervisorUser?.name || task.supervisor || '-';
                const collaboratorsText =
                  Array.isArray(task.collaboratorUsers) && task.collaboratorUsers.length > 0
                    ? task.collaboratorUsers.map((u) => u.name).join(', ')
                    : '-';
                const progress = Math.max(0, Math.min(100, Number(task.progress) || 0));
                const isCompleted = task.status === 'Completed' || progress >= 100;
                const isPendingApproval = isPendingApprovalTask(task);
                const canEdit =
                  !isCompleted && !isPendingApproval && isUserRelatedToTask(task, currentUser);
                const canDelete =
                  !isCompleted &&
                  !isPendingApproval &&
                  (currentUser?.role === 'BoD' ||
                    Boolean(currentUser?.id && task.createdBy === currentUser.id));

                return (
                  <tr
                    key={task.id}
                    onClick={() => onSelectTask?.(task)}
                    className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                  >
                    {/* ID + Deadline badge */}
                    <td className="px-2.5 py-3 align-top">
                      <div
                        className="font-mono text-xs font-bold text-blue-600 truncate"
                        title={task.id}
                      >
                        {task.id}
                      </div>
                      {deadlineLabel && (
                        <div className="mt-1">
                          <span
                            className={`inline-flex items-center gap-1 max-w-full px-1.5 py-0.5 rounded-md text-[11px] font-medium border ${
                              urgentDeadline
                                ? 'bg-red-50 text-red-600 border-red-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{deadlineLabel}</span>
                          </span>
                        </div>
                      )}
                    </td>

                    {/* Công việc */}
                    <td className="px-2.5 py-3 align-top">
                      <div
                        className="text-sm font-semibold text-slate-900 line-clamp-2 break-words"
                        title={task.title}
                      >
                        {task.title}
                      </div>
                      {task.taskType?.typeName && (
                        <div
                          className="text-xs text-slate-400 mt-0.5 truncate"
                          title={task.taskType.typeName}
                        >
                          {task.taskType.typeName}
                        </div>
                      )}
                    </td>

                    {/* Người thực hiện */}
                    <td className="px-2.5 py-3 text-sm text-slate-700 align-top">
                      <div className="line-clamp-2 break-words" title={assigneeName}>
                        {assigneeName}
                      </div>
                    </td>

                    {/* Người phối hợp */}
                    <td className="px-2.5 py-3 text-sm text-slate-600 align-top">
                      <span className="line-clamp-2 break-words" title={collaboratorsText}>
                        {collaboratorsText}
                      </span>
                    </td>

                    {/* Giám sát */}
                    <td className="px-2.5 py-3 text-sm text-slate-700 align-top">
                      <div className="line-clamp-2 break-words" title={supervisorName}>
                        {supervisorName}
                      </div>
                    </td>

                    {/* Trạng thái */}
                    <td className="px-2.5 py-3 align-top">
                      <span
                        className={`inline-flex items-center max-w-full truncate px-2 py-0.5 rounded-full text-xs font-semibold ${getStatusBadgeClass(
                          task.status
                        )}`}
                        title={
                          isCompleted
                            ? `${getStatusLabel(task.status)} (Đã khóa)`
                            : getStatusLabel(task.status)
                        }
                      >
                        {isCompleted && (
                          <Lock className="w-3 h-3 mr-1 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{getStatusLabel(task.status)}</span>
                      </span>
                    </td>

                    {/* Độ ưu tiên */}
                    <td className="px-2.5 py-3 align-top">
                      <span
                        className={`inline-flex items-center max-w-full truncate px-2 py-0.5 rounded-full text-xs font-semibold ${getPriorityBadgeClass(
                          task.priority
                        )}`}
                        title={getPriorityTableLabel(task.priority)}
                      >
                        {getPriorityTableLabel(task.priority)}
                      </span>
                    </td>

                    {/* Tiến độ */}
                    <td className="px-2.5 py-3 align-top">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="flex-1 min-w-0 h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            style={{ width: `${progress}%` }}
                            className={`h-full rounded-full transition-all ${
                              progress >= 100 ? 'bg-emerald-500' : 'bg-blue-600'
                            }`}
                          />
                        </div>
                        <span className="text-xs font-semibold text-slate-700 tabular-nums shrink-0">
                          {progress}%
                        </span>
                      </div>
                    </td>

                    {/* Thao tác */}
                    <td className="px-1.5 py-3 text-right align-top">
                      <div className="inline-flex items-center justify-end gap-0.5">
                        {isCompleted || !canEdit ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectTask?.(task);
                            }}
                            aria-label={`Xem chi tiết công việc ${task.title}`}
                            title={
                              isCompleted
                                ? 'Xem chi tiết (Đã hoàn thành · Đã khóa)'
                                : isPendingApproval
                                  ? 'Xem chi tiết (Đang chờ phê duyệt · Chỉ xem)'
                                  : 'Xem chi tiết (Chỉ xem)'
                            }
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 ${
                              isCompleted
                                ? 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 focus-visible:ring-emerald-500/40'
                                : 'text-slate-500 hover:text-blue-600 hover:bg-blue-50 focus-visible:ring-blue-500/40'
                            }`}
                          >
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectTask?.(task);
                              }}
                              aria-label={`Chỉnh sửa công việc ${task.title}`}
                              title="Chỉnh sửa công việc"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>

                            {canDelete && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteTask?.(task);
                                }}
                                aria-label={`Xóa công việc ${task.title}`}
                                title="Xóa công việc"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            )}
                          </>
                        )}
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

export default TasksTable;
