import { isValidYmd, formatYmdToDMY } from '../../../utils/dateVN.js';

const UTC_PLUS_7_MS = 7 * 60 * 60 * 1000;

export const OFF_DATETIME_OPTIONS = [
  { value: 'Full', label: 'Cả ngày', shortLabel: 'Cả ngày (1 ngày)' },
  { value: 'Morning', label: 'Sáng', shortLabel: 'Buổi sáng (0.5 ngày)' },
  { value: 'Afternoon', label: 'Chiều', shortLabel: 'Buổi chiều (0.5 ngày)' },
  { value: 'Multi', label: 'Nhiều ngày', shortLabel: 'Nhiều ngày' },
];

export const OFF_REASON_OPTIONS = [
  'Ốm đau',
  'Việc cá nhân/gia đình',
  'Khám chữa bệnh',
  'Du lịch',
  'Khác',
];

export const OFF_STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'Waiting', label: 'Waiting (Chờ duyệt)' },
  { value: 'Approved', label: 'Approved (Đã duyệt)' },
  { value: 'Reject', label: 'Reject (Từ chối)' },
  { value: 'Delete', label: 'Delete (Đã Huỷ)' },
];

export const OFF_STATUS_BADGE_MAP = {
  Waiting: {
    label: 'Waiting (Chờ duyệt)',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  Approved: {
    label: 'Approved (Đã duyệt)',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  Reject: {
    label: 'Reject (Từ chối)',
    className: 'bg-red-50 text-red-700 border-red-200',
  },
  Delete: {
    label: 'Delete (Đã Huỷ)',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export function formatOffDays(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return '0';
  const rounded = Math.round(num * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export const formatOffDaysCount = formatOffDays;

export function getTodayVnYmd(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  const vnTime = new Date(date.getTime() + UTC_PLUS_7_MS);
  const yyyy = vnTime.getUTCFullYear();
  const mm = String(vnTime.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vnTime.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function extractVnYmd(value) {
  if (!value) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const vnTime = new Date(date.getTime() + UTC_PLUS_7_MS);
  const yyyy = vnTime.getUTCFullYear();
  const mm = String(vnTime.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vnTime.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatCreatedAtVN(isoStr) {
  if (!isoStr) return '—';
  const date = isoStr instanceof Date ? isoStr : new Date(isoStr);
  if (Number.isNaN(date.getTime())) return '—';
  const vnDate = new Date(date.getTime() + UTC_PLUS_7_MS);
  const dd = String(vnDate.getUTCDate()).padStart(2, '0');
  const mm = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = vnDate.getUTCFullYear();
  const hh = String(vnDate.getUTCHours()).padStart(2, '0');
  const min = String(vnDate.getUTCMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

function normalizeHolidays(holidays = []) {
  if (!Array.isArray(holidays)) return [];
  return holidays
    .map((h) => {
      const fromYmd = extractVnYmd(h?.fromDate || h?.from_date);
      const toYmd = extractVnYmd(h?.toDate || h?.to_date || fromYmd);
      if (!isValidYmd(fromYmd) || !isValidYmd(toYmd)) return null;
      return {
        fromDate: fromYmd <= toYmd ? fromYmd : toYmd,
        toDate: fromYmd <= toYmd ? toYmd : fromYmd,
      };
    })
    .filter(Boolean);
}

function isWeekendYmd(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  return day === 0 || day === 6;
}

function isHolidayYmd(ymd, normalizedHolidays) {
  return normalizedHolidays.some((h) => ymd >= h.fromDate && ymd <= h.toDate);
}

export function calculateClientEffectiveOffDays(
  { offDatetime = 'Full', fromDate = '', toDate = '' } = {},
  holidays = []
) {
  if (!isValidYmd(fromDate)) return 0;
  const normalizedHolidays = normalizeHolidays(holidays);

  if (offDatetime === 'Morning' || offDatetime === 'Afternoon') {
    if (isWeekendYmd(fromDate) || isHolidayYmd(fromDate, normalizedHolidays)) {
      return 0;
    }
    return 0.5;
  }

  if (offDatetime === 'Full') {
    if (isWeekendYmd(fromDate) || isHolidayYmd(fromDate, normalizedHolidays)) {
      return 0;
    }
    return 1;
  }

  if (offDatetime === 'Multi') {
    const targetToDate = toDate || fromDate;
    if (!isValidYmd(targetToDate) || targetToDate < fromDate) {
      return 0;
    }

    const [startY, startM, startD] = fromDate.split('-').map(Number);
    const [endY, endM, endD] = targetToDate.split('-').map(Number);
    const startMs = Date.UTC(startY, startM - 1, startD);
    const endMs = Date.UTC(endY, endM - 1, endD);
    const dayMs = 24 * 60 * 60 * 1000;
    const totalCalendarDays = Math.floor((endMs - startMs) / dayMs) + 1;

    if (totalCalendarDays <= 0 || totalCalendarDays > 366) {
      return 0;
    }

    let workingDays = 0;
    for (let i = 0; i < totalCalendarDays; i += 1) {
      const cur = new Date(startMs + i * dayMs);
      const dayOfWeek = cur.getUTCDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        continue;
      }
      const yyyy = cur.getUTCFullYear();
      const mm = String(cur.getUTCMonth() + 1).padStart(2, '0');
      const dd = String(cur.getUTCDate()).padStart(2, '0');
      const ymd = `${yyyy}-${mm}-${dd}`;
      if (isHolidayYmd(ymd, normalizedHolidays)) {
        continue;
      }
      workingDays += 1;
    }

    return workingDays;
  }

  return 0;
}

export function formatOffDateRangeLabel(item = {}) {
  const fromYmd = extractVnYmd(item.fromDate || item.offFromDatetime || item.off_from_datetime);
  const toYmd = extractVnYmd(item.toDate || item.offToDatetime || item.off_to_datetime || fromYmd);
  const fromDMY = formatYmdToDMY(fromYmd) || '—';
  const toDMY = formatYmdToDMY(toYmd) || fromDMY;

  if (item.offDatetime === 'Multi' || (fromYmd && toYmd && fromYmd !== toYmd)) {
    return `${fromDMY} → ${toDMY}`;
  }
  return fromDMY;
}

export function getOffDurationBadgeLabel(item = {}) {
  const type = item.offDatetime || item.off_datetime || 'Full';
  if (type === 'Morning') return 'Buổi sáng (0.5 ngày)';
  if (type === 'Afternoon') return 'Buổi chiều (0.5 ngày)';
  if (type === 'Full') return 'Cả ngày (1 ngày)';
  const days = formatOffDays(item.effectiveDays ?? 0);
  return `Nhiều ngày (${days} ngày)`;
}
