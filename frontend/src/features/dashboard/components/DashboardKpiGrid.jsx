import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Clock, Zap, CheckCircle2 } from 'lucide-react';

export function DashboardKpiGrid({ kpis = {} }) {
  const cards = [
    {
      key: 'unresolvedIssues',
      label: 'Lỗi chưa xử lý',
      value: Number(kpis?.unresolvedIssues ?? 0),
      to: '/issues?statusGroup=unresolved',
      icon: AlertCircle,
      iconBoxClass: 'bg-red-50 text-red-500 border border-red-100',
    },
    {
      key: 'inProgressTasks',
      label: 'Task đang làm',
      value: Number(kpis?.inProgressTasks ?? 0),
      to: '/tasks?tab=inProgress',
      icon: Clock,
      iconBoxClass: 'bg-blue-50 text-blue-600 border border-blue-100',
    },
    {
      key: 'highPriorityTasks',
      label: 'Độ ưu tiên cao',
      value: Number(kpis?.highPriorityTasks ?? 0),
      to: '/tasks?priorityGroup=high',
      icon: Zap,
      iconBoxClass: 'bg-amber-50 text-amber-500 border border-amber-100',
    },
    {
      key: 'completedTasks',
      label: 'Đã hoàn thành',
      value: Number(kpis?.completedTasks ?? 0),
      to: '/tasks?tab=completed',
      icon: CheckCircle2,
      iconBoxClass: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
    },
  ];

  return (
    <section aria-label="Chỉ số tổng quan">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.key}
              to={card.to}
              className="group bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-slate-300 transition-all flex items-center justify-between gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-500 group-hover:text-slate-700 transition-colors truncate">
                  {card.label}
                </p>
                <p className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums tracking-tight">
                  {card.value}
                </p>
              </div>
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${card.iconBoxClass}`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default DashboardKpiGrid;
