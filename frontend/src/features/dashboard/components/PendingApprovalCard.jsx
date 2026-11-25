import React from 'react';
import { FileText, CheckCircle2, Loader2 } from 'lucide-react';
import { formatApprovalTimestamp } from '../constants/dashboardOptions.js';

export function PendingApprovalCard({
  pendingApprovals = { total: 0, items: [] },
  approvingId = null,
  onApproveTask,
  onInspectTask,
}) {
  const items = Array.isArray(pendingApprovals?.items) ? pendingApprovals.items : [];
  const total = Math.max(items.length, Number(pendingApprovals?.total) || 0);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <h3 className="text-base font-bold text-slate-900">Chờ phê duyệt</h3>
        {total > 0 && (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 tabular-nums">
            {total}
          </span>
        )}
      </div>

      {/* Content */}
      {items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-10 px-4 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60">
          <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2.5">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-slate-700">
            Không có công việc nào đang chờ phê duyệt
          </p>
          <p className="text-xs text-slate-400 mt-0.5">
            Tất cả yêu cầu công việc đã được xử lý.
          </p>
        </div>
      ) : (
        <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
          {items.map((item) => {
            const creatorName = item?.creatorUser?.name || 'Không rõ';
            const timeLabel = formatApprovalTimestamp(item?.createdAt);
            const isApproving = approvingId === item.id;

            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center shrink-0 mt-0.5">
                    <FileText className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onInspectTask?.(item)}
                      title={item.title}
                      className="text-left text-sm font-semibold text-slate-900 hover:text-blue-600 transition-colors line-clamp-1 break-all cursor-pointer focus:outline-none focus-visible:underline"
                    >
                      {item.title}
                    </button>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {`Yêu cầu bởi: ${creatorName} - ${timeLabel}`}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {item.canApprove ? (
                    <button
                      type="button"
                      disabled={Boolean(approvingId)}
                      onClick={() => onApproveTask?.(item)}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                    >
                      {isApproving && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      )}
                      <span>Duyệt</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                      Chờ duyệt
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default PendingApprovalCard;
