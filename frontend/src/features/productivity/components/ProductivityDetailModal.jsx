import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  X,
  ExternalLink,
  Award,
  CheckCircle2,
  Clock,
  AlertTriangle,
  CalendarDays,
} from 'lucide-react';
import { formatOffDays } from './ProductivityTable.jsx';

export function ProductivityDetailModal({ isOpen, employee, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !employee) {
    return null;
  }

  const ppiScoreFormatted = Number(employee.ppiScore || 0).toFixed(2);
  const completedPoints = Number(employee.breakdown?.completedPoints || 0).toFixed(2);
  const inProgressPoints = Number(employee.breakdown?.inProgressPoints || 0).toFixed(2);
  const onTimeBonusNum = Number(employee.breakdown?.onTimeBonus || 0);
  const onTimeBonusFormatted = `${onTimeBonusNum >= 0 ? '+' : ''}${onTimeBonusNum.toFixed(2)}`;
  const aiBonus = Number(employee.breakdown?.aiBonus || 0).toFixed(2);
  const overduePenalty = Number(employee.breakdown?.overduePenalty || 0).toFixed(2);
  const leavePenalty = Number(employee.breakdown?.leavePenalty || 0).toFixed(2);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose?.();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="productivity-detail-modal-title"
        className="w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-400 text-slate-900">
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                {`Hạng #${employee.rank}`}
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-blue-500/20 text-blue-200 border border-blue-400/30">
                {`PPI SCORE: ${ppiScoreFormatted}`}
              </span>
            </div>

            <h2 id="productivity-detail-modal-title" className="text-lg font-bold text-white">
              {employee.name}
            </h2>

            <p className="text-xs text-slate-300 font-medium">
              {`Mã NV: ${employee.userId} • Bộ phận: ${employee.dept} • Vai trò: ${employee.role || 'Staff'}`}
            </p>
          </div>

          <button
            type="button"
            aria-label="Đóng cửa sổ chi tiết"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Section 1: Task & Leave Stats */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Thống kê Công việc &amp; Nghỉ phép (30 ngày gần nhất)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                <div className="flex items-center justify-between text-emerald-700 mb-1">
                  <span className="text-xs font-semibold">Đã hoàn thành</span>
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                </div>
                <p className="text-lg font-extrabold text-emerald-900 tabular-nums">
                  {`${employee.stats?.completedTasks ?? 0} việc`}
                </p>
                <p className="text-[11px] text-emerald-700 mt-0.5">
                  {`30 ngày qua: ${employee.stats?.completedLast30Days ?? 0} việc`}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80">
                <div className="flex items-center justify-between text-blue-700 mb-1">
                  <span className="text-xs font-semibold">Đang thực hiện</span>
                  <Clock className="w-4 h-4" aria-hidden="true" />
                </div>
                <p className="text-lg font-extrabold text-blue-900 tabular-nums">
                  {`${employee.stats?.inProgressTasks ?? 0} việc`}
                </p>
                <p className="text-[11px] text-blue-700 mt-0.5">
                  {`Chờ duyệt: ${employee.stats?.todoTasks ?? 0} việc`}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-red-50/70 border border-red-200/80">
                <div className="flex items-center justify-between text-red-700 mb-1">
                  <span className="text-xs font-semibold">Quá hạn (Overdue)</span>
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                </div>
                <p className="text-lg font-extrabold text-red-900 tabular-nums">
                  {`${employee.stats?.overdueTasks ?? 0} việc`}
                </p>
                <p className="text-[11px] text-red-700 mt-0.5">
                  {`Tỉ lệ HT: ${Number(employee.completionRate || 0).toFixed(1)}%`}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80">
                <div className="flex items-center justify-between text-amber-700 mb-1">
                  <span className="text-xs font-semibold">Ngày nghỉ phép (30 ngày)</span>
                  <CalendarDays className="w-4 h-4" aria-hidden="true" />
                </div>
                <p className="text-lg font-extrabold text-amber-900 tabular-nums">
                  {`${formatOffDays(employee.offDays)} ngày`}
                </p>
                <p className="text-[11px] text-amber-700 mt-0.5">Đã duyệt trong kỳ</p>
              </div>
            </div>
          </div>

          {/* Section 2: PPI Score Breakdown */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Chi tiết điểm thành phần PPI (PPI Score Breakdown)
            </h3>

            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden text-sm">
              <div className="px-4 py-2.5 flex items-center justify-between bg-white">
                <span className="text-slate-600">Điểm hoàn thành công việc</span>
                <span className="font-mono font-bold text-emerald-600 tabular-nums">
                  {`+${completedPoints}`}
                </span>
              </div>

              <div className="px-4 py-2.5 flex items-center justify-between bg-white">
                <span className="text-slate-600">Điểm tiến độ công việc đang làm</span>
                <span className="font-mono font-bold text-blue-600 tabular-nums">
                  {`+${inProgressPoints}`}
                </span>
              </div>

              <div className="px-4 py-2.5 flex items-center justify-between bg-white">
                <span className="text-slate-600">Thưởng hoàn thành đúng hạn</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    onTimeBonusNum >= 0 ? 'text-emerald-600' : 'text-red-600'
                  }`}
                >
                  {onTimeBonusFormatted}
                </span>
              </div>

              <div className="px-4 py-2.5 flex items-center justify-between bg-white">
                <span className="text-slate-600">Thưởng AI Smart Scores</span>
                <span className="font-mono font-bold text-indigo-600 tabular-nums">
                  {`+${aiBonus}`}
                </span>
              </div>

              <div className="px-4 py-2.5 flex items-center justify-between bg-white">
                <span className="text-slate-600">Điểm trừ công việc quá hạn</span>
                <span className="font-mono font-bold text-red-600 tabular-nums">
                  {`-${overduePenalty}`}
                </span>
              </div>

              <div className="px-4 py-2.5 flex items-center justify-between bg-white">
                <span className="text-slate-600">Điểm trừ ngày nghỉ phép</span>
                <span className="font-mono font-bold text-amber-600 tabular-nums">
                  {`-${leavePenalty}`}
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between bg-slate-50 font-bold text-slate-900">
                <span>Tổng điểm PPI</span>
                <span className="font-mono text-base text-blue-600 tabular-nums">
                  {ppiScoreFormatted}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Đóng
          </button>

          <Link
            to={`/tasks?assignee=${encodeURIComponent(employee.userId)}`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-sm"
          >
            <span>Xem danh sách công việc</span>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}

export default ProductivityDetailModal;
