import React from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, Inbox } from 'lucide-react';
import { getProjectCardAccent } from '../constants/dashboardOptions.js';

export function ProjectStatsGrid({ projects = [] }) {
  const safeProjects = Array.isArray(projects) ? projects : [];

  return (
    <section aria-labelledby="dashboard-project-stats-heading" className="space-y-3.5">
      <div className="flex items-center gap-2">
        <FolderKanban className="w-4 h-4 text-slate-500" aria-hidden="true" />
        <h2
          id="dashboard-project-stats-heading"
          className="text-xs font-bold uppercase tracking-wider text-slate-600"
        >
          THỐNG KÊ THEO HẠNG MỤC - DỰ ÁN
        </h2>
      </div>

      {safeProjects.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center">
          <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2.5">
            <Inbox className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-slate-700">
            Chưa có hạng mục dự án trọng tâm (P1)
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {safeProjects.map((project, index) => {
            const accent = getProjectCardAccent(index);
            const total = Math.max(0, Number(project?.total) || 0);
            const inProgress = Math.max(0, Number(project?.inProgress) || 0);
            const pending = Math.max(0, Number(project?.pending) || 0);
            const completed = Math.max(0, Number(project?.completed) || 0);

            const inProgressPct = total > 0 ? Math.min(100, (inProgress / total) * 100) : 0;
            const pendingPct = total > 0 ? Math.min(100, (pending / total) * 100) : 0;
            const completedPct = total > 0 ? Math.min(100, (completed / total) * 100) : 0;

            return (
              <Link
                key={project.typeId || index}
                to={`/tasks?type=${encodeURIComponent(project.typeId)}`}
                className={`group bg-white rounded-2xl border border-slate-200 border-l-4 ${accent.borderClass} p-5 shadow-sm hover:shadow-md hover:border-slate-300 transition-all flex flex-col justify-between gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40`}
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <h3
                      className="text-sm font-bold text-slate-900 truncate"
                      title={project.typeName}
                    >
                      {project.typeName}
                    </h3>
                    <p
                      className="text-xs text-slate-400 mt-0.5 truncate"
                      title={project.typeDescription || project.typeName}
                    >
                      {project.typeDescription || project.typeName}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wide border shrink-0 tabular-nums ${accent.badgeClass}`}
                  >
                    {`${total} VIỆC`}
                  </span>
                </div>

                {/* 3 Counters */}
                <div className="grid grid-cols-3 divide-x divide-slate-100 text-center pt-1">
                  <div className="px-1">
                    <p className="text-lg font-extrabold text-blue-600 tabular-nums leading-tight">
                      {inProgress}
                    </p>
                    <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      ĐANG LÀM
                    </p>
                  </div>
                  <div className="px-1">
                    <p className="text-lg font-extrabold text-amber-500 tabular-nums leading-tight">
                      {pending}
                    </p>
                    <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      ĐANG CHỜ
                    </p>
                  </div>
                  <div className="px-1">
                    <p className="text-lg font-extrabold text-emerald-500 tabular-nums leading-tight">
                      {completed}
                    </p>
                    <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      HOÀN THÀNH
                    </p>
                  </div>
                </div>

                {/* Bottom Segmented Progress Bar */}
                <div
                  className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden flex"
                  aria-label={`Tiến độ ${project.typeName}`}
                >
                  {total > 0 && (
                    <>
                      <div
                        style={{ width: `${inProgressPct}%` }}
                        className="h-full bg-blue-500 transition-all"
                      />
                      <div
                        style={{ width: `${pendingPct}%` }}
                        className="h-full bg-amber-400 transition-all"
                      />
                      <div
                        style={{ width: `${completedPct}%` }}
                        className="h-full bg-emerald-500 transition-all"
                      />
                    </>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default ProjectStatsGrid;
