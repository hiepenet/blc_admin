import React from 'react';

export function DashboardSkeleton() {
  return (
    <div
      data-testid="dashboard-skeleton"
      className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl w-full mx-auto animate-pulse"
    >
      {/* 4 KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between"
          >
            <div className="space-y-2.5">
              <div className="h-3.5 w-24 bg-slate-200 rounded" />
              <div className="h-7 w-16 bg-slate-200 rounded" />
            </div>
            <div className="w-11 h-11 rounded-xl bg-slate-100" />
          </div>
        ))}
      </div>

      {/* Project stats section */}
      <div className="space-y-3">
        <div className="h-4 w-64 bg-slate-200 rounded" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
            >
              <div className="flex items-start justify-between">
                <div className="space-y-1.5">
                  <div className="h-4 w-32 bg-slate-200 rounded" />
                  <div className="h-3 w-44 bg-slate-100 rounded" />
                </div>
                <div className="h-5 w-14 bg-slate-100 rounded-md" />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2">
                <div className="h-10 bg-slate-100 rounded" />
                <div className="h-10 bg-slate-100 rounded" />
                <div className="h-10 bg-slate-100 rounded" />
              </div>
              <div className="h-1.5 w-full bg-slate-100 rounded-full" />
            </div>
          ))}
        </div>
      </div>

      {/* Weekly chart + Pending approvals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="h-5 w-44 bg-slate-200 rounded" />
          <div className="h-64 w-full bg-slate-100 rounded-xl" />
        </div>
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="h-5 w-36 bg-slate-200 rounded" />
          <div className="space-y-3">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="h-16 bg-slate-100 rounded-xl" />
            ))}
          </div>
        </div>
      </div>

      {/* Top performers */}
      <div className="space-y-3">
        <div className="h-4 w-56 bg-slate-200 rounded" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col items-center space-y-3"
            >
              <div className="w-14 h-14 rounded-full bg-slate-100" />
              <div className="h-4 w-24 bg-slate-200 rounded" />
              <div className="h-3 w-20 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      </div>

      {/* Leave stats */}
      <div className="space-y-3">
        <div className="h-4 w-44 bg-slate-200 rounded" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 h-24" />
        </div>
      </div>
    </div>
  );
}

export default DashboardSkeleton;
