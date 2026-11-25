import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, Crown, Users } from 'lucide-react';

export function TopPerformersSection({ performers = [] }) {
  const safePerformers = Array.isArray(performers) ? performers : [];

  return (
    <section aria-labelledby="dashboard-top-performers-heading" className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-slate-500" aria-hidden="true" />
          <h2
            id="dashboard-top-performers-heading"
            className="text-xs font-bold uppercase tracking-wider text-slate-600"
          >
            XẾP HẠNG NĂNG SUẤT (TOP 5)
          </h2>
        </div>

        <Link
          to="/productivity"
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline"
        >
          <span>Xem bảng xếp hạng PPI</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      {safePerformers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
          <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
            <Users className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-slate-700">
            Chưa có dữ liệu công việc hoàn thành
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {safePerformers.map((item, idx) => {
            const isTopOne = (item?.rank ?? idx + 1) === 1;
            const completedCount = Math.max(0, Number(item?.completedCount) || 0);
            const avatarLabel = item?.avatarLabel || item?.firstName || '?';

            return (
              <Link
                to="/productivity"
                key={item.userId || idx}
                className="relative bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col items-center text-center hover:border-blue-300 hover:shadow-md transition-all"
              >
                {isTopOne && (
                  <div
                    aria-label="Hạng 1"
                    title="Hạng 1"
                    className="absolute top-3 right-3 text-amber-400"
                  >
                    <Crown className="w-5 h-5 fill-amber-400" aria-hidden="true" />
                  </div>
                )}

                <div className="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-sm font-bold text-slate-600 px-2 truncate max-w-full">
                  {avatarLabel}
                </div>

                <h3
                  className="mt-3 text-sm font-bold text-slate-900 truncate max-w-full"
                  title={item.name}
                >
                  {item.name}
                </h3>

                <p className="mt-1 text-xs font-medium text-slate-500 tabular-nums">
                  {`${completedCount} hoàn thành`}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default TopPerformersSection;
