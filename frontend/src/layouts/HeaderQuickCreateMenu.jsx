import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Plus, ChevronDown, ClipboardList, Bug } from 'lucide-react';
import { toast } from 'sonner';
import {
  getTaskTypesApi,
  getTaskEmployeesApi,
} from '../features/tasks/api/tasksApi.js';
import { TaskFormModal } from '../features/tasks/components/TaskFormModal.jsx';
import { IssueFormModal } from '../features/issues/components/IssueFormModal.jsx';

export function HeaderQuickCreateMenu({ user }) {
  const containerRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [activeModal, setActiveModal] = useState(null); // 'task' | 'issue' | null
  const [taskTypes, setTaskTypes] = useState([]);
  const [employees, setEmployees] = useState([]);
  const hasLoadedOptionsRef = useRef(false);

  const ensureDropdownOptions = useCallback(async () => {
    if (hasLoadedOptionsRef.current) return;
    hasLoadedOptionsRef.current = true;

    try {
      const [typesRes, empRes] = await Promise.allSettled([
        typeof getTaskTypesApi === 'function' ? getTaskTypesApi() : Promise.resolve([]),
        typeof getTaskEmployeesApi === 'function' ? getTaskEmployeesApi() : Promise.resolve([]),
      ]);

      if (typesRes.status === 'fulfilled' && Array.isArray(typesRes.value)) {
        setTaskTypes(typesRes.value);
      }
      if (empRes.status === 'fulfilled' && Array.isArray(empRes.value)) {
        setEmployees(empRes.value);
      }
    } catch {
      // Safe fallback to empty arrays
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleOpenTaskModal = () => {
    setIsOpen(false);
    ensureDropdownOptions();
    setActiveModal('task');
  };

  const handleOpenIssueModal = () => {
    setIsOpen(false);
    ensureDropdownOptions();
    setActiveModal('issue');
  };

  const handleCloseModal = () => {
    setActiveModal(null);
  };

  const handleTaskCreated = () => {
    toast.success('Tạo công việc mới thành công.');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('blc:entity-created', { detail: { type: 'task' } })
      );
    }
  };

  const handleIssueCreated = () => {
    toast.success('Tạo báo cáo lỗi mới thành công.');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('blc:entity-created', { detail: { type: 'issue' } })
      );
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Tạo mới nhanh"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
      >
        <Plus className="w-4 h-4" aria-hidden="true" />
        <span>Tạo mới</span>
        <ChevronDown className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Menu tạo mới nhanh"
          className="absolute right-0 mt-2.5 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-50 overflow-hidden"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleOpenTaskModal}
            className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-3 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0 mt-0.5">
              <ClipboardList className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900">Tạo công việc mới</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Giao hoặc tạo công việc mới
              </p>
            </div>
          </button>

          <div className="my-1 mx-3 border-t border-slate-100" />

          <button
            type="button"
            role="menuitem"
            onClick={handleOpenIssueModal}
            className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-3 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center shrink-0 mt-0.5">
              <Bug className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900">Báo cáo lỗi / Sự cố</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Ghi nhận lỗi hoặc sự cố hệ thống
              </p>
            </div>
          </button>
        </div>
      )}

      {activeModal === 'task' && (
        <TaskFormModal
          isOpen={true}
          mode="create"
          taskId={null}
          onlyMine={false}
          taskTypes={taskTypes}
          employees={employees}
          currentUser={user}
          onClose={handleCloseModal}
          onSuccess={handleTaskCreated}
        />
      )}

      {activeModal === 'issue' && (
        <IssueFormModal
          isOpen={true}
          mode="create"
          issueId={null}
          onlyMine={false}
          taskTypes={taskTypes}
          employees={employees}
          currentUser={user}
          onClose={handleCloseModal}
          onSuccess={handleIssueCreated}
        />
      )}
    </div>
  );
}

export default HeaderQuickCreateMenu;
