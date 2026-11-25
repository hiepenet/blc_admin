import { isValidYmd, formatYmdToDMY, parseDMYToYmd } from '../../../utils/dateVN.js';

export { isValidYmd, formatYmdToDMY, parseDMYToYmd };

export const TASK_PRIORITY_OPTIONS = [
  { value: 'Low', label: 'Thấp', tableLabel: 'Low' },
  { value: 'Medium', label: 'Trung bình', tableLabel: 'Medium' },
  { value: 'High', label: 'Cao', tableLabel: 'High' },
  { value: 'Urgent', label: 'Khẩn cấp', tableLabel: 'Urgent' },
];

export const TASK_STATUS_OPTIONS = [
  { value: 'Draft', label: 'Draft (Nháp)', tableLabel: 'Draft' },
  { value: 'To_Do', label: 'To Do (Chờ duyệt)', tableLabel: 'To Do' },
  { value: 'In_Progress', label: 'In Progress (Đang làm)', tableLabel: 'In Progress' },
  { value: 'Completed', label: 'Completed (Hoàn thành)', tableLabel: 'Completed' },
];

export const TASK_TABS = [
  { key: 'all', label: 'Toàn bộ', countKey: 'all' },
  { key: 'urgentDue', label: 'Gấp - Đến hạn', countKey: 'urgentDue' },
  { key: 'inProgress', label: 'Đang làm', countKey: 'inProgress' },
  { key: 'pending', label: 'Chờ xử lý', countKey: 'pending' },
  { key: 'completed', label: 'Hoàn thành', countKey: 'completed' },
];

export const TASK_DEPT_OPTIONS = [
  { value: '', label: 'Tất cả Bộ phận' },
  { value: 'IT', label: 'Bộ phận IT' },
  { value: 'Sale', label: 'Bộ phận Sale' },
  { value: 'Finance', label: 'Bộ phận Finance' },
  { value: 'BoD', label: 'Ban Giám Đốc (BoD)' },
];

export function isTopWorkloadBoDUser(user) {
  if (!user || user.role !== 'BoD') return false;
  return String(user.id || '').trim() === 'BLC-001';
}

const STATUS_TABLE_LABEL_MAP = TASK_STATUS_OPTIONS.reduce((acc, opt) => {
  acc[opt.value] = opt.tableLabel;
  return acc;
}, {});

const PRIORITY_TABLE_LABEL_MAP = TASK_PRIORITY_OPTIONS.reduce((acc, opt) => {
  acc[opt.value] = opt.tableLabel;
  return acc;
}, {});

const PRIORITY_LABEL_MAP = TASK_PRIORITY_OPTIONS.reduce((acc, opt) => {
  acc[opt.value] = opt.label;
  return acc;
}, {});

export function getStatusLabel(status) {
  if (!status) return '';
  return STATUS_TABLE_LABEL_MAP[status] || status;
}

export function getStatusBadgeClass(status) {
  switch (status) {
    case 'Draft':
      return 'bg-slate-100 text-slate-600 border border-slate-200';
    case 'To_Do':
      return 'bg-sky-50 text-sky-700 border border-sky-200';
    case 'In_Progress':
      return 'bg-amber-50 text-amber-700 border border-amber-200';
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    default:
      return 'bg-slate-100 text-slate-600 border border-slate-200';
  }
}

export function getPriorityLabel(priority) {
  if (!priority) return '';
  return PRIORITY_LABEL_MAP[priority] || priority;
}

export function getPriorityTableLabel(priority) {
  if (!priority) return '';
  return PRIORITY_TABLE_LABEL_MAP[priority] || priority;
}

export function getPriorityBadgeClass(priority) {
  switch (priority) {
    case 'Low':
      return 'bg-slate-100 text-slate-600 border border-slate-200';
    case 'Medium':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    case 'High':
      return 'bg-amber-50 text-amber-700 border border-amber-200';
    case 'Urgent':
      return 'bg-red-50 text-red-700 border border-red-200';
    default:
      return 'bg-slate-100 text-slate-600 border border-slate-200';
  }
}

export function toDateInputValue(value) {
  if (!value) return '';
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const UTC_PLUS_7_MS = 7 * 60 * 60 * 1000;

export function getTodayDateInput(offsetDays = 0) {
  const vnNow = new Date(Date.now() + UTC_PLUS_7_MS);
  const target = new Date(
    Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate() + offsetDays)
  );
  const yyyy = target.getUTCFullYear();
  const mm = String(target.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(target.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getTodayVNYmd() {
  return getTodayDateInput(0);
}

export function toVNDateYmd(value) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const vnDate = new Date(date.getTime() + UTC_PLUS_7_MS);
  const yyyy = vnDate.getUTCFullYear();
  const mm = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vnDate.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function addDaysToYmd(ymd, days = 0) {
  if (!isValidYmd(ymd)) return '';
  if (!Number.isFinite(Number(days))) return '';
  const [year, month, day] = ymd.trim().split('-').map(Number);

  const offset = Math.trunc(Number(days));
  const target = new Date(Date.UTC(year, month - 1, day + offset));
  if (Number.isNaN(target.getTime())) return '';
  const targetYear = target.getUTCFullYear();
  if (targetYear < 1900 || targetYear > 9999) return '';
  const yyyy = String(targetYear).padStart(4, '0');
  const mm = String(target.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(target.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function computeMinDeadlineYmd(baseYmd, durationHours) {
  if (!isValidYmd(baseYmd)) return '';
  const h = Number(durationHours);
  const daysOffset = Number.isFinite(h) && h > 0 ? Math.ceil(h / 8) : 0;
  return addDaysToYmd(baseYmd, daysOffset);
}

export function formatDateDMY(value) {
  const ymd = toDateInputValue(value);
  return formatYmdToDMY(ymd);
}

export function formatDateTimeHM_DMY(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const vnDate = new Date(date.getTime() + UTC_PLUS_7_MS);
  const hh = String(vnDate.getUTCHours()).padStart(2, '0');
  const min = String(vnDate.getUTCMinutes()).padStart(2, '0');
  const dd = String(vnDate.getUTCDate()).padStart(2, '0');
  const mm = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = vnDate.getUTCFullYear();
  return `${hh}:${min} - ${dd}/${mm}/${yyyy}`;
}

export function isDeadlineUrgent(task) {
  if (!task?.deadline || task.status === 'Completed' || task.status === 'Draft') return false;
  const deadlineYmd = toDateInputValue(task.deadline);
  if (!deadlineYmd) return false;
  const thresholdYmd = getTodayDateInput(2);
  return deadlineYmd <= thresholdYmd;
}

export function isPendingApprovalTask(task) {
  return Boolean(task && task.status === 'To_Do' && !task.accepted);
}

export function getAvailableTaskStatusOptions({
  isEdit = false,
  currentStatus = 'To_Do',
  isReadOnly = false,
} = {}) {
  if (isReadOnly) {
    return TASK_STATUS_OPTIONS;
  }
  if (!isEdit || currentStatus === 'Draft') {
    return TASK_STATUS_OPTIONS.filter((opt) => opt.value === 'Draft' || opt.value === 'To_Do');
  }
  if (currentStatus === 'In_Progress' || currentStatus === 'Completed') {
    return TASK_STATUS_OPTIONS.filter(
      (opt) => opt.value === 'In_Progress' || opt.value === 'Completed'
    );
  }
  return TASK_STATUS_OPTIONS;
}

/**
 * Pure 2-way sync helper: Progress (%) -> Status
 * - 100%: Completed
 * - 1..99%: In_Progress
 * - 0%: keep In_Progress if editing an approved task (In_Progress/Completed),
 *       keep Draft if Draft, otherwise To_Do
 */
export function getStatusForProgress(progress, currentStatus = 'To_Do') {
  const p = Math.max(0, Math.min(100, Number(progress) || 0));
  if (p >= 100) {
    return 'Completed';
  }
  if (p >= 1) {
    return 'In_Progress';
  }
  if (currentStatus === 'In_Progress' || currentStatus === 'Completed') {
    return 'In_Progress';
  }
  if (currentStatus === 'Draft') {
    return 'Draft';
  }
  return 'To_Do';
}

/**
 * Pure 2-way sync helper: Status -> Progress (%)
 * - Draft or To_Do -> 0
 * - In_Progress -> starts at 0% (if switching from Completed 100% -> 0%, preserves 0..99%)
 * - Completed -> 100
 */
export function getProgressForStatus(newStatus, currentProgress = 0) {
  const p = Math.max(0, Math.min(100, Number(currentProgress) || 0));
  if (newStatus === 'Draft' || newStatus === 'To_Do') {
    return 0;
  }
  if (newStatus === 'Completed') {
    return 100;
  }
  if (newStatus === 'In_Progress') {
    return p === 100 ? 0 : p;
  }
  return p;
}

export function isUserRelatedToTask(task, user) {
  if (!task || !user) return false;
  if (user.role === 'BoD') return true;
  const userId = user.id;
  if (!userId) return false;
  if (
    task.assignee === userId ||
    task.supervisor === userId ||
    task.createdBy === userId
  ) {
    return true;
  }
  if (Array.isArray(task.collaborators) && task.collaborators.includes(userId)) {
    return true;
  }
  if (
    Array.isArray(task.collaboratorUsers) &&
    task.collaboratorUsers.some((u) => u?.id === userId)
  ) {
    return true;
  }
  return false;
}
