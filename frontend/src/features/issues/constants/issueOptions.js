import {
  formatDateDMY,
  formatDateTimeHM_DMY,
  formatYmdToDMY,
  toVNDateYmd,
} from '../../tasks/constants/taskOptions.js';

export { formatDateDMY, formatDateTimeHM_DMY };

export function formatVNDateDMY(value) {
  return formatYmdToDMY(toVNDateYmd(value));
}

export const ISSUE_SEVERITY_OPTIONS = [
  { value: 'Low', label: 'Thấp', tableLabel: 'Thấp' },
  { value: 'Medium', label: 'Trung bình', tableLabel: 'Trung bình' },
  { value: 'High', label: 'Cao', tableLabel: 'Cao' },
  { value: 'Critical', label: 'Nghiêm trọng', tableLabel: 'Nghiêm trọng' },
];

export const ISSUE_STATUS_OPTIONS = [
  { value: 'Open', label: 'Open (Chờ xử lý)', shortLabel: 'OPEN', tableLabel: 'Open' },
  {
    value: 'In_Progress',
    label: 'In Progress (Đang xử lý)',
    shortLabel: 'IN PROGRESS',
    tableLabel: 'In Progress',
  },
  {
    value: 'Review',
    label: 'Review (Đang kiểm tra)',
    shortLabel: 'REVIEW',
    tableLabel: 'Review',
  },
  { value: 'Fix', label: 'Fix (Đã sửa)', shortLabel: 'FIX', tableLabel: 'Fix' },
  { value: 'Closed', label: 'Closed (Đã đóng)', shortLabel: 'CLOSED', tableLabel: 'Closed' },
];

export const ISSUE_KPI_CARDS = [
  { key: 'open', countKey: 'open', label: 'CHỜ XỬ LÝ (OPEN)', theme: 'red' },
  { key: 'inProgress', countKey: 'inProgress', label: 'ĐANG XỬ LÝ (IN PROGRESS)', theme: 'blue' },
  { key: 'resolved', countKey: 'resolved', label: 'ĐÃ XỬ LÝ (FIX/CLOSED)', theme: 'emerald' },
];

export const ISSUE_SYSTEM_CARDS = [
  { key: 'core', countKey: 'core', label: 'CORE (1.0 & 2.0)' },
  { key: 'eInvoice', countKey: 'eInvoice', label: 'HOÁ ĐƠN' },
  { key: 'attendance', countKey: 'attendance', label: 'ĐIỂM DANH' },
  { key: 'mobileApp', countKey: 'mobileApp', label: 'MOBILE APP' },
  { key: 'web', countKey: 'web', label: 'WEB' },
];

const SEVERITY_LABEL_MAP = ISSUE_SEVERITY_OPTIONS.reduce((acc, opt) => {
  acc[opt.value] = opt.tableLabel;
  return acc;
}, {});

const STATUS_LABEL_MAP = ISSUE_STATUS_OPTIONS.reduce((acc, opt) => {
  acc[opt.value] = opt.tableLabel;
  return acc;
}, {});

export function normalizeIssueStatus(status) {
  if (status === 'In Progress') return 'In_Progress';
  return status || 'Open';
}

export function getSeverityLabel(severity) {
  if (!severity) return '';
  return SEVERITY_LABEL_MAP[severity] || severity;
}

export function getSeverityBadgeClass(severity) {
  switch (severity) {
    case 'Low':
      return 'bg-slate-100 text-slate-600 border border-slate-200';
    case 'Medium':
      return 'bg-blue-50 text-blue-700 border border-blue-200';
    case 'High':
      return 'bg-amber-50 text-amber-700 border border-amber-200';
    case 'Critical':
      return 'bg-red-50 text-red-700 border border-red-200';
    default:
      return 'bg-slate-100 text-slate-600 border border-slate-200';
  }
}

export function getIssueStatusLabel(status) {
  if (!status) return '';
  const normalized = normalizeIssueStatus(status);
  return STATUS_LABEL_MAP[normalized] || status;
}

export function getIssueStatusBadgeClass(status) {
  const normalized = normalizeIssueStatus(status);
  switch (normalized) {
    case 'Open':
      return 'bg-red-50 text-red-700 border border-red-200';
    case 'In_Progress':
      return 'bg-blue-50 text-blue-700 border border-blue-200';
    case 'Review':
      return 'bg-violet-50 text-violet-700 border border-violet-200';
    case 'Fix':
      return 'bg-teal-50 text-teal-700 border border-teal-200';
    case 'Closed':
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    default:
      return 'bg-slate-100 text-slate-600 border border-slate-200';
  }
}

const HTML_TAG_REGEX = /<\/?[a-z][a-z0-9:-]*(?:\s|\/|>|$)/i;
const HTML_ENTITY_MAP = {
  '&nbsp;': ' ',
  '&#160;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
};

export function stripHtmlToPreview(html) {
  if (!html || typeof html !== 'string') return '';
  if (!HTML_TAG_REGEX.test(html)) {
    return html.replace(/\s+/g, ' ').trim();
  }
  return html
    .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6]|\/tr)\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\u00a0|\u200b/g, ' ')
    .replace(/&(?:nbsp|#160|amp|lt|gt|quot|#39|apos);/gi, (match) => {
      return HTML_ENTITY_MAP[match.toLowerCase()] ?? match;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

export function isUserRelatedToIssue(issue, user) {
  if (!issue || !user) return false;
  if (user.role === 'BoD') return true;
  const userId = user.id;
  if (!userId) return false;
  if (
    issue.assignee === userId ||
    issue.supervisor === userId ||
    issue.reporter === userId
  ) {
    return true;
  }
  if (Array.isArray(issue.collaborators) && issue.collaborators.includes(userId)) {
    return true;
  }
  if (
    Array.isArray(issue.collaboratorUsers) &&
    issue.collaboratorUsers.some((u) => u?.id === userId)
  ) {
    return true;
  }
  return false;
}
