import React from 'react';
import {
  Check,
  X,
  Ban,
  Search,
  AlertCircle,
  Loader2,
  Calendar,
  Clock,
} from 'lucide-react';
import {
  OFF_STATUS_BADGE_MAP,
  formatCreatedAtVN,
  formatOffDateRangeLabel,
  getOffDurationBadgeLabel,
} from '../constants/offRequestOptions.js';

const PAGE_SIZE_OPTIONS = [10, 20, 50];

export function OffRequestsTable({
  items = [],
  meta = { page: 1, limit: 10, total: 0, totalPages: 1 },
  searchInput = '',
  onSearchChange,
  onLimitChange,
  onPageChange,
  onApprove,
  onReject,
  onCancel,
  actingId = null,
  isLoading = false,
  error = '',
  onRetry,
}) {
  const page = Math.max(1, Number(meta?.page) || 1);
  const limit = Math.max(1, Number(meta?.limit) || 10);
  const total = Math.max(0, Number(meta?.total) ?? items.length);
  const totalPages = Math.max(1, Number(meta?.totalPages) || 1);

  const pageNumbers = [];
  for (let i = 1; i <= totalPages; i += 1) {
    pageNumbers.push(i);
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Card Header */}
      <div className="px-6 py-4 border-b border-slate-100">
        <h2 className="text-base font-bold text-slate-900">Danh sách yêu cầu</h2>
      </div>

      {/* Top Controls Bar */}
      <div className="px-6 py-3.5 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <span>Hiển thị</span>
          <select
            aria-label="Số dòng hiển thị"
            value={limit}
            onChange={(e) => onLimitChange?.(Number(e.target.value))}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-800 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
          <span>dòng</span>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="off-requests-search" className="text-sm text-slate-600 shrink-0">
            Tìm kiếm:
          </label>
          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="off-requests-search"
              type="text"
              value={searchInput}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder="Tìm kiếm..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="m-6 p-4 rounded-xl border border-red-200 bg-red-50 text-red-800 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-sm">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              Thử lại
            </button>
          )}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="table-fixed w-full min-w-[920px] text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="w-14 px-4 py-3.5 text-center">STT</th>
              <th className="w-36 px-4 py-3.5">NGÀY TẠO</th>
              <th className="w-48 px-4 py-3.5">NGƯỜI YÊU CẦU</th>
              <th className="px-4 py-3.5">NGÀY NGHỈ</th>
              <th className="w-52 px-4 py-3.5">TRẠNG THÁI</th>
              <th className="w-48 px-4 py-3.5 text-center">TÁC VỤ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {isLoading && items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                  <div className="inline-flex items-center gap-2 text-sm font-medium">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600" aria-hidden="true" />
                    <span>Đang tải danh sách yêu cầu...</span>
                  </div>
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                  Không có dữ liệu
                </td>
              </tr>
            ) : (
              items.map((item, idx) => {
                const rowNumber = (page - 1) * limit + idx + 1;
                const requesterName = item.requesterUser?.name || item.userId || '—';
                const deptLabel = item.deptId || item.requesterUser?.dept || '—';
                const dateRangeLabel = formatOffDateRangeLabel(item);
                const durationBadgeLabel = getOffDurationBadgeLabel(item);
                const statusInfo = OFF_STATUS_BADGE_MAP[item.status] || {
                  label: item.status || '—',
                  className: 'bg-slate-100 text-slate-600 border-slate-200',
                };
                const approverName = item.approverUser?.name || item.approvedBy || '';
                const isActing = actingId === item.offId;

                return (
                  <tr
                    key={item.offId || idx}
                    className="hover:bg-slate-50/80 transition-colors align-top"
                  >
                    {/* 1. STT */}
                    <td className="px-4 py-4 text-center font-semibold text-slate-600 tabular-nums">
                      {rowNumber}
                    </td>

                    {/* 2. NGÀY TẠO */}
                    <td className="px-4 py-4 text-xs font-medium text-slate-600 tabular-nums">
                      {formatCreatedAtVN(item.createdAt)}
                    </td>

                    {/* 3. NGƯỜI YÊU CẦU */}
                    <td className="px-4 py-4">
                      <div className="font-bold text-slate-900 break-words">
                        {requesterName}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          {deptLabel}
                        </span>
                        {item.userId && (
                          <span className="text-xs font-mono text-slate-400">
                            {item.userId}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* 4. NGÀY NGHỈ */}
                    <td className="px-4 py-4 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                          <span>{dateRangeLabel}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                          <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{durationBadgeLabel}</span>
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 break-words">
                        {`Lý do: ${item.reason || '—'}`}
                      </p>
                    </td>

                    {/* 5. TRẠNG THÁI */}
                    <td className="px-4 py-4 space-y-1">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${statusInfo.className}`}
                      >
                        {statusInfo.label}
                      </span>
                      {approverName && (
                        <p className="text-[11px] text-slate-500">
                          {`Người duyệt: ${approverName}`}
                        </p>
                      )}
                      {item.status === 'Waiting' && item.requiresBoDApproval && (
                        <p className="text-[11px] font-semibold text-amber-700">
                          Cần BoD duyệt (&gt;= 2 ngày)
                        </p>
                      )}
                    </td>

                    {/* 6. TÁC VỤ */}
                    <td className="px-4 py-4 text-center">
                      {item.status === 'Waiting' ? (
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          {item.canApprove && (
                            <>
                              <button
                                type="button"
                                disabled={isActing}
                                onClick={() => onApprove?.(item)}
                                aria-label={`Phê duyệt yêu cầu của ${requesterName}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Duyệt</span>
                              </button>
                              <button
                                type="button"
                                disabled={isActing}
                                onClick={() => onReject?.(item)}
                                aria-label={`Từ chối yêu cầu của ${requesterName}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Từ chối</span>
                              </button>
                            </>
                          )}

                          {item.canCancel && (
                            <button
                              type="button"
                              disabled={isActing}
                              onClick={() => onCancel?.(item)}
                              aria-label="Huỷ yêu cầu nghỉ phép"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Ban className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                              <span>Huỷ</span>
                            </button>
                          )}

                          {!item.canApprove && !item.canCancel && (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                              {item.requiresBoDApproval ? 'Chờ BoD duyệt' : 'Chờ Manager duyệt'}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 font-medium">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-600">
        <div>
          {total > 0
            ? `Hiển thị ${(page - 1) * limit + 1} đến ${Math.min(page * limit, total)} trong tổng số ${total} dòng`
            : 'Hiển thị 0 dòng'}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange?.(page - 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Trước
          </button>
          {pageNumbers.map((num) => (
            <button
              key={num}
              type="button"
              onClick={() => onPageChange?.(num)}
              className={`min-w-[32px] px-2.5 py-1.5 rounded-lg font-semibold border transition-colors cursor-pointer ${
                num === page
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {num}
            </button>
          ))}
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange?.(page + 1)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Tiếp
          </button>
        </div>
      </div>
    </div>
  );
}

export default OffRequestsTable;
