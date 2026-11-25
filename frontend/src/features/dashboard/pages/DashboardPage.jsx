import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../../app/AuthContext.jsx';
import {
  getDashboardSummaryApi,
  approveDashboardTaskApi,
} from '../api/dashboardApi.js';
import {
  getTaskTypesApi,
  getTaskEmployeesApi,
} from '../../tasks/api/tasksApi.js';
import { isTopWorkloadBoDUser } from '../../tasks/constants/taskOptions.js';
import { TaskFormModal } from '../../tasks/components/TaskFormModal.jsx';
import { DashboardSkeleton } from '../components/DashboardSkeleton.jsx';
import { DashboardKpiGrid } from '../components/DashboardKpiGrid.jsx';
import { ProjectStatsGrid } from '../components/ProjectStatsGrid.jsx';
import { WeeklyTaskChart } from '../components/WeeklyTaskChart.jsx';
import { PendingApprovalCard } from '../components/PendingApprovalCard.jsx';
import { TopPerformersSection } from '../components/TopPerformersSection.jsx';
import { LeaveStatsSection } from '../components/LeaveStatsSection.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [approvingId, setApprovingId] = useState(null);

  const [inspectTaskId, setInspectTaskId] = useState(null);
  const [taskTypes, setTaskTypes] = useState([]);
  const [employees, setEmployees] = useState([]);
  const optionsLoadedRef = useRef(false);

  const fetchSummary = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setIsLoading(true);
      setError('');
    }
    try {
      const data = await getDashboardSummaryApi();
      setSummary(data);
    } catch (err) {
      if (!silent) {
        setError(err?.message || 'Không thể tải dữ liệu Dashboard.');
      }
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const handleInspectTask = useCallback(async (item) => {
    if (!item?.id) return;
    setInspectTaskId(item.id);
    if (!optionsLoadedRef.current) {
      optionsLoadedRef.current = true;
      try {
        const [typesData, employeesData] = await Promise.all([
          getTaskTypesApi(),
          getTaskEmployeesApi(),
        ]);
        if (Array.isArray(typesData)) setTaskTypes(typesData);
        if (Array.isArray(employeesData)) setEmployees(employeesData);
      } catch {
        optionsLoadedRef.current = false;
      }
    }
  }, []);

  const handleApproveTask = useCallback(
    async (item) => {
      if (!item?.id || approvingId) return;
      setApprovingId(item.id);
      try {
        await approveDashboardTaskApi(item.id);
        toast.success('Đã phê duyệt và chuyển công việc sang đang thực hiện');

        setSummary((prev) => {
          if (!prev) return prev;
          const prevItems = Array.isArray(prev.pendingApprovals?.items)
            ? prev.pendingApprovals.items
            : [];
          const nextItems = prevItems.filter((t) => t.id !== item.id);
          const prevTotal = Number(prev.pendingApprovals?.total ?? prevItems.length);
          return {
            ...prev,
            kpis: {
              ...prev.kpis,
              inProgressTasks: Number(prev.kpis?.inProgressTasks ?? 0) + 1,
            },
            pendingApprovals: {
              total: Math.max(0, prevTotal - 1),
              items: nextItems,
            },
          };
        });

        fetchSummary({ silent: true });
      } catch (err) {
        toast.error(err?.message || 'Không thể phê duyệt công việc');
      } finally {
        setApprovingId(null);
      }
    },
    [approvingId, fetchSummary]
  );

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <div className="p-6 md:p-8 max-w-7xl w-full mx-auto">
        <div
          role="alert"
          className="bg-white rounded-2xl border border-red-200 p-8 text-center max-w-md mx-auto shadow-sm space-y-4"
        >
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">Không thể tải trang tổng quan</h2>
            <p className="text-sm text-red-600">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => fetchSummary()}
            className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
      {/* 1. Top 4 KPI Cards */}
      <DashboardKpiGrid kpis={summary?.kpis} />

      {/* 2. P1 Project Statistics Grid */}
      <ProjectStatsGrid projects={summary?.projectStats} />

      {/* 3. Weekly Task Chart & Pending Approvals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7">
          <WeeklyTaskChart weeks={summary?.weeklyStatus} />
        </div>
        <div className="lg:col-span-5">
          <PendingApprovalCard
            pendingApprovals={summary?.pendingApprovals}
            approvingId={approvingId}
            onApproveTask={handleApproveTask}
            onInspectTask={handleInspectTask}
          />
        </div>
      </div>

      {/* 4. Top 5 Productivity Ranking — exclusively visible to BoD BLC-001 */}
      {isTopWorkloadBoDUser(user) && (
        <TopPerformersSection performers={summary?.topPerformers} />
      )}

      {/* 5. Leave Statistics */}
      <LeaveStatsSection leaveSummary={summary?.leaveSummary} />

      {/* Footer */}
      <footer className="pt-6 pb-2 border-t border-slate-200/80 text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          CÔNG TY CỔ PHẦN BLUECOM VIỆT NAM © 2026
        </p>
      </footer>

      {/* Read-only Quick Detail Modal for Pending Approval Tasks */}
      {inspectTaskId && (
        <TaskFormModal
          isOpen={Boolean(inspectTaskId)}
          mode="edit"
          taskId={inspectTaskId}
          taskTypes={taskTypes}
          employees={employees}
          currentUser={user}
          onClose={() => setInspectTaskId(null)}
        />
      )}
    </div>
  );
}
