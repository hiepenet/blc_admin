import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, User } from 'lucide-react';
import { formatOffDays } from '../../offRequests/constants/offRequestOptions.js';

export function LeaveStatsSection({ leaveSummary = {} }) {
  const usedThisYear = formatOffDays(leaveSummary?.usedThisYear);
  const maxOffDays = Math.max(0, Number(leaveSummary?.maxOffDays ?? 12));
  const usedThisMonth = formatOffDays(leaveSummary?.usedThisMonth);

  return (
    <section aria-labelledby="dashboard-leave-stats-heading" className="space-y-3.5">
      <div className="flex items-center gap-2">
        <Calendar className="w-4 h-4 text-slate-500" aria-hidden="true" />
        <h2
          id="dashboard-leave-stats-heading"
          className="text-xs font-bold uppercase tracking-wider text-slate-600"
        >
          THỐNG KÊ NGHỈ PHÉP
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Link
          to="/off-requests"
          className="bg-white rounded-2xl border border-slate-200 hover:border-blue-300 hover:shadow-md p-5 shadow-sm flex items-center justify-between gap-4 transition-all group"
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 group-hover:text-blue-600 transition-colors">
              PHÉP NĂM CỦA TÔI
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums">
              {`${usedThisYear} / ${maxOffDays} ngày`}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-400 tabular-nums">
              {`Tháng này: ${usedThisMonth} ngày`}
            </p>
          </div>

          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
            <User className="w-5 h-5" aria-hidden="true" />
          </div>
        </Link>
      </div>
    </section>
  );
}

export default LeaveStatsSection;
