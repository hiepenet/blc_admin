import React from 'react';
import { Flame, Coffee } from 'lucide-react';

export function BoDWorkloadCards({
  workloadSummary,
  selectedAssignee = '',
  onSelectEmployee,
}) {
  const overloadedItems = Array.isArray(workloadSummary?.overloaded)
    ? workloadSummary.overloaded.slice(0, 3)
    : [];
  const idleItems = Array.isArray(workloadSummary?.idle)
    ? workloadSummary.idle.slice(0, 3)
    : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Left Card: TOP 3 OVERLOADED (IT) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center gap-3.5 mb-4">
          <div className="w-10 h-10 rounded-xl bg-red-50 text-red-500 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-800 uppercase tracking-wide">
              TOP 3 OVERLOADED (IT)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Nhân sự IT nhiều việc đang làm nhất
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {overloadedItems.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              Chưa có dữ liệu nhân sự IT.
            </p>
          ) : (
            overloadedItems.map((emp, idx) => {
              const isSelected = selectedAssignee === emp.id;
              return (
                <button
                  key={emp.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectEmployee?.(emp.id)}
                  className={`w-full text-left px-4 py-3 rounded-xl transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-red-100/80 ring-2 ring-red-400'
                      : 'bg-red-50/40 hover:bg-red-50/80 border border-red-100/80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-full bg-red-100 text-red-600 text-xs font-extrabold flex items-center justify-center shrink-0">
                      {`#${idx + 1}`}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-red-950 truncate">
                        {emp.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {'Hoàn thành 7 ngày: '}
                        <span className="font-bold text-slate-700">
                          {`${emp.completedLast7DaysCount ?? 0} việc`}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-lg font-extrabold text-red-600 leading-none tabular-nums">
                      {emp.inProgressCount ?? 0}
                    </p>
                    <p className="text-[10px] font-bold text-red-400 uppercase tracking-wider mt-1">
                      ĐANG LÀM
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Card: TOP 3 IDLE (IT) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center gap-3.5 mb-4">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Coffee className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-slate-800 uppercase tracking-wide">
              TOP 3 IDLE (IT)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Nhân sự IT ít việc đang làm nhất
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {idleItems.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">
              Chưa có dữ liệu nhân sự IT.
            </p>
          ) : (
            idleItems.map((emp, idx) => {
              const isSelected = selectedAssignee === emp.id;
              return (
                <button
                  key={emp.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectEmployee?.(emp.id)}
                  className={`w-full text-left px-4 py-3 rounded-xl transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-100/80 ring-2 ring-emerald-500'
                      : 'bg-emerald-50/40 hover:bg-emerald-50/80 border border-emerald-100/80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-600 text-xs font-extrabold flex items-center justify-center shrink-0">
                      {`#${idx + 1}`}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-emerald-950 truncate">
                        {emp.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {'Hoàn thành 7 ngày: '}
                        <span className="font-bold text-slate-700">
                          {`${emp.completedLast7DaysCount ?? 0} việc`}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-lg font-extrabold text-emerald-600 leading-none tabular-nums">
                      {emp.inProgressCount ?? 0}
                    </p>
                    <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider mt-1">
                      ĐANG LÀM
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export default BoDWorkloadCards;
