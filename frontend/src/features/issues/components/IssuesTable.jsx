import React from 'react';
import {
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Eye,
  Lock,
  Pencil,
  Trash2,
  Loader2,
  AlertCircle,
  Bug,
} from 'lucide-react';
import {
  getSeverityLabel,
  getSeverityBadgeClass,
  getIssueStatusLabel,
  getIssueStatusBadgeClass,
  stripHtmlToPreview,
  formatVNDateDMY,
  isUserRelatedToIssue,
} from '../constants/issueOptions.js';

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

export function IssuesTable({
  issues = [],
  meta = { page: 1, limit: 10, total: 0, totalPages: 1 },
  sortBy = 'reportedAt',
  sortOrder = 'desc',
  currentUser = null,
  isLoading = false,
  error = '',
  onRetry,
  onSort,
  onPageChange,
  onLimitChange,
  onSelectIssue,
  onDeleteIssue,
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
      <th
        scope="col"
        aria-sort={ariaSort}
        className="px-2 py-3 text-[11px] whitespace-nowrap align-middle"
      >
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

        {total > 0 && (
          <span className="text-xs font-medium text-slate-500">
            Tổng cộng <span className="font-semibold text-slate-800">{total}</span> sự cố
          </span>
        )}
      </div>

      {/* Full-Width Fixed Table (width == max_width, zero overflow) */}
      <div className="w-full max-w-full overflow-hidden">
        <table className="w-full table-fixed text-left border-collapse">
          <colgroup>
            <col className="w-[12%]" />
            <col className="w-[13.5%]" />
            <col className="w-[13%]" />
            <col className="w-[9%]" />
            <col className="w-[10%]" />
            <col className="w-[9%]" />
            <col className="w-[8.5%]" />
            <col className="w-[8%]" />
            <col className="w-[9%]" />
            <col className="w-[8%]" />
          </colgroup>
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-normal text-slate-500">
              {renderSortableHeader('reportedAt', 'ID')}
              {renderSortableHeader('title', 'TIÊU ĐỀ')}
              <th scope="col" className="px-2 py-3 text-[11px] whitespace-nowrap align-middle">
                MÔ TẢ
              </th>
              {renderSortableHeader('system', 'HỆ THỐNG')}
              <th scope="col" className="px-2 py-3 text-[11px] whitespace-nowrap align-middle">
                NGƯỜI XỬ LÝ
              </th>
              <th scope="col" className="px-2 py-3 text-[11px] whitespace-nowrap align-middle">
                PHỐI HỢP
              </th>
              <th scope="col" className="px-2 py-3 text-[11px] whitespace-nowrap align-middle">
                GIÁM SÁT
              </th>
              {renderSortableHeader('severity', 'MỨC ĐỘ')}
              {renderSortableHeader('status', 'TRẠNG THÁI')}
              <th
                scope="col"
                className="px-2 py-3 text-[11px] text-right whitespace-nowrap align-middle"
              >
                THAO TÁC
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={10} className="px-5 py-14 text-center">
                  <div className="inline-flex flex-col items-center gap-2.5 text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" aria-hidden="true" />
                    <span className="text-sm">Đang tải danh sách sự cố...</span>
                  </div>
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={10} className="px-5 py-14 text-center">
                  <div className="inline-flex flex-col items-center gap-3 max-w-md mx-auto">
                    <div className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center">
                      <AlertCircle className="w-5 h-5" aria-hidden="true" />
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
            ) : issues.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-5 py-14 text-center">
                  <div className="inline-flex flex-col items-center gap-2 text-slate-500">
                    <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                      <Bug className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-medium text-slate-700">
                      Không tìm thấy sự cố nào
                    </p>
                    <p className="text-xs text-slate-400">
                      Thử thay đổi bộ lọc trạng thái, hệ thống, từ khóa tìm kiếm hoặc báo cáo lỗi
                      mới.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              issues.map((issue) => {
                const descPreview = stripHtmlToPreview(issue.description) || '-';
                const systemName = issue.systemType?.typeName || issue.system || '-';
                const assigneeName = issue.assigneeUser?.name || issue.assignee || '-';
                const supervisorName = issue.supervisorUser?.name || issue.supervisor || '-';
                const collaboratorsText =
                  Array.isArray(issue.collaboratorUsers) && issue.collaboratorUsers.length > 0
                    ? issue.collaboratorUsers.map((u) => u.name).join(', ')
                    : '-';
                const reportedDateLabel = formatVNDateDMY(issue.reportedAt);
                const isClosed = issue.status === 'Closed';
                const canEdit = !isClosed && isUserRelatedToIssue(issue, currentUser);
                const canDelete =
                  !isClosed &&
                  (currentUser?.role === 'BoD' ||
                    Boolean(currentUser?.id && issue.reporter === currentUser.id));

                return (
                  <tr
                    key={issue.id}
                    onClick={() => onSelectIssue?.(issue)}
                    className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                  >
                    {/* ID */}
                    <td className="px-2 py-3 align-top">
                      <div
                        className="font-mono text-xs font-bold text-blue-600 truncate"
                        title={issue.id}
                      >
                        {issue.id}
                      </div>
                      {reportedDateLabel && (
                        <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                          {reportedDateLabel}
                        </div>
                      )}
                    </td>

                    {/* Tiêu đề */}
                    <td className="px-2 py-3 align-top">
                      <div
                        className="text-sm font-semibold text-slate-900 line-clamp-2 break-words"
                        title={issue.title}
                      >
                        {issue.title}
                      </div>
                    </td>

                    {/* Mô tả */}
                    <td className="px-2 py-3 align-top">
                      <div
                        className="text-xs text-slate-600 line-clamp-2 break-words leading-relaxed"
                        title={descPreview}
                      >
                        {descPreview}
                      </div>
                    </td>

                    {/* Hệ thống */}
                    <td className="px-2 py-3 align-top">
                      <span
                        className="inline-block max-w-full px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-xs font-medium truncate"
                        title={systemName}
                      >
                        {systemName}
                      </span>
                    </td>

                    {/* Người xử lý */}
                    <td className="px-2 py-3 text-sm text-slate-700 align-top">
                      <div className="line-clamp-2 break-words" title={assigneeName}>
                        {assigneeName}
                      </div>
                    </td>

                    {/* Phối hợp */}
                    <td className="px-2 py-3 text-sm text-slate-600 align-top">
                      <span className="line-clamp-2 break-words" title={collaboratorsText}>
                        {collaboratorsText}
                      </span>
                    </td>

                    {/* Giám sát */}
                    <td className="px-2 py-3 text-sm text-slate-700 align-top">
                      <div className="line-clamp-2 break-words" title={supervisorName}>
                        {supervisorName}
                      </div>
                    </td>

                    {/* Mức độ */}
                    <td className="px-2 py-3 align-top">
                      <span
                        className={`inline-flex items-center max-w-full truncate px-2 py-0.5 rounded-full text-xs font-semibold ${getSeverityBadgeClass(
                          issue.severity
                        )}`}
                        title={getSeverityLabel(issue.severity)}
                      >
                        <span className="truncate">{getSeverityLabel(issue.severity)}</span>
                      </span>
                    </td>

                    {/* Trạng thái */}
                    <td className="px-2 py-3 align-top">
                      <span
                        className={`inline-flex items-center max-w-full truncate px-2 py-0.5 rounded-full text-xs font-semibold ${getIssueStatusBadgeClass(
                          issue.status
                        )}`}
                        title={
                          isClosed
                            ? `${getIssueStatusLabel(issue.status)} (Đã khóa)`
                            : getIssueStatusLabel(issue.status)
                        }
                      >
                        {isClosed && (
                          <Lock className="w-3 h-3 mr-1 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{getIssueStatusLabel(issue.status)}</span>
                      </span>
                    </td>

                    {/* Thao tác */}
                    <td className="px-1.5 py-3 text-right align-top">
                      <div className="inline-flex items-center justify-end gap-0.5">
                        {isClosed || !canEdit ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectIssue?.(issue);
                            }}
                            aria-label={`Xem chi tiết issue ${issue.title}`}
                            title={
                              isClosed
                                ? 'Xem chi tiết (Đã đóng · Đã khóa)'
                                : 'Xem chi tiết (Chỉ xem)'
                            }
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 ${
                              isClosed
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
                                onSelectIssue?.(issue);
                              }}
                              aria-label={`Chỉnh sửa issue ${issue.title}`}
                              title="Chỉnh sửa issue"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>

                            {canDelete && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteIssue?.(issue);
                                }}
                                aria-label={`Xóa issue ${issue.title}`}
                                title="Xóa issue"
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

export default IssuesTable;
