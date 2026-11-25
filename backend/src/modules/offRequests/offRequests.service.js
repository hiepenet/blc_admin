import crypto from 'node:crypto';
import prisma from '../../database/prisma.js';
import { AppError } from '../../errors/AppError.js';
import {
  USER_MINI_SELECT,
  extractActorId,
  parseDateOnly,
  toVNDateYmd,
  addDaysToYmd,
  combineWhere,
} from '../tasks/tasks.service.js';

const UTC_PLUS_7_MS = 7 * 60 * 60 * 1000;
const ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export const OFF_REQUEST_INCLUDE = {
  requesterUser: { select: USER_MINI_SELECT },
  approverUser: { select: USER_MINI_SELECT },
};

function buildVNTimestamp14(now = new Date()) {
  const parsed = now instanceof Date ? now : new Date(now);
  const vnDate = new Date(parsed.getTime() + UTC_PLUS_7_MS);
  const yyyy = String(vnDate.getUTCFullYear()).padStart(4, '0');
  const mm = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vnDate.getUTCDate()).padStart(2, '0');
  const hh = String(vnDate.getUTCHours()).padStart(2, '0');
  const min = String(vnDate.getUTCMinutes()).padStart(2, '0');
  const ss = String(vnDate.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}${mm}${dd}${hh}${min}${ss}`;
}

function randomAlphanumeric3() {
  let rand3 = '';
  for (let i = 0; i < 3; i += 1) {
    rand3 += ID_ALPHABET[crypto.randomInt(0, ID_ALPHABET.length)];
  }
  return rand3;
}

export function generateOffRequestId(now = new Date()) {
  return `${buildVNTimestamp14(now)}${randomAlphanumeric3()}`;
}

export function generateHolidayId(now = new Date()) {
  return `OFF${buildVNTimestamp14(now)}${randomAlphanumeric3()}`;
}

export function isWeekendYmd(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(String(ymd))) return false;
  const [y, m, d] = String(ymd).split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 || day === 6;
}

export function isHolidayYmd(ymd, holidays = []) {
  if (!ymd || !Array.isArray(holidays) || holidays.length === 0) return false;
  for (const h of holidays) {
    if (!h) continue;
    const fromYmd = toVNDateYmd(h.fromDate ?? h.from_date);
    const toYmd = toVNDateYmd(h.toDate ?? h.to_date ?? h.fromDate ?? h.from_date);
    if (fromYmd && toYmd && ymd >= fromYmd && ymd <= toYmd) {
      return true;
    }
  }
  return false;
}

export function enumerateWorkingDays(fromYmd, toYmd, holidays = []) {
  const startYmd = toVNDateYmd(fromYmd);
  const endYmd = toVNDateYmd(toYmd || fromYmd);
  if (!startYmd || !endYmd || endYmd < startYmd) return [];

  const workingDays = [];
  let current = startYmd;
  let steps = 0;
  while (current && current <= endYmd && steps <= 366) {
    if (!isWeekendYmd(current) && !isHolidayYmd(current, holidays)) {
      workingDays.push(current);
    }
    current = addDaysToYmd(current, 1);
    steps += 1;
  }
  return workingDays;
}

export function calculateEffectiveOffDays(
  { offDatetime, fromDate, toDate, offFromDatetime, offToDatetime } = {},
  holidays = []
) {
  const rawFrom = fromDate ?? offFromDatetime;
  const rawTo = toDate ?? offToDatetime ?? rawFrom;
  const fromYmd = toVNDateYmd(rawFrom);
  if (!fromYmd) return 0;
  const toYmd = offDatetime === 'Multi' ? toVNDateYmd(rawTo || rawFrom) : fromYmd;
  if (!toYmd || toYmd < fromYmd) return 0;

  if (offDatetime === 'Morning' || offDatetime === 'Afternoon') {
    return isWeekendYmd(fromYmd) || isHolidayYmd(fromYmd, holidays) ? 0 : 0.5;
  }
  if (offDatetime === 'Full') {
    return isWeekendYmd(fromYmd) || isHolidayYmd(fromYmd, holidays) ? 0 : 1;
  }
  if (offDatetime === 'Multi') {
    return enumerateWorkingDays(fromYmd, toYmd, holidays).length;
  }
  return 0;
}

export async function computeUserLeaveSummary(
  userId,
  maxOffDays = 12,
  now = new Date(),
  preloaded = null
) {
  const resolvedMax = Number.isFinite(Number(maxOffDays)) ? Number(maxOffDays) : 12;
  const normalizedUserId = extractActorId(userId);
  if (!normalizedUserId) {
    return {
      usedThisYear: 0,
      maxOffDays: resolvedMax,
      usedThisMonth: 0,
      pendingThisYear: 0,
    };
  }

  if (!preloaded && typeof prisma.offRequest?.findMany !== 'function') {
    return {
      usedThisYear: 0,
      maxOffDays: resolvedMax,
      usedThisMonth: 0,
      pendingThisYear: 0,
    };
  }

  const parsedNow = now instanceof Date ? now : new Date(now);
  const vnNow = new Date(parsedNow.getTime() + UTC_PLUS_7_MS);
  const currentYearPrefix = String(vnNow.getUTCFullYear());
  const currentMonthPrefix = `${currentYearPrefix}-${String(vnNow.getUTCMonth() + 1).padStart(2, '0')}`;

  const [requests, holidays] = preloaded
    ? [preloaded.requests || [], preloaded.holidays || []]
    : await Promise.all([
        prisma.offRequest.findMany({
          where: {
            userId: normalizedUserId,
            status: { in: ['Approved', 'Waiting'] },
          },
        }),
        typeof prisma.settingsOffDate?.findMany === 'function'
          ? prisma.settingsOffDate.findMany({ orderBy: { fromDate: 'asc' } })
          : Promise.resolve([]),
      ]);

  let usedThisYear = 0;
  let usedThisMonth = 0;
  let pendingThisYear = 0;

  for (const req of requests || []) {
    if (!req) continue;
    const fromYmd = toVNDateYmd(req.offFromDatetime ?? req.fromDate);
    const toYmd =
      req.offDatetime === 'Multi'
        ? toVNDateYmd(req.offToDatetime ?? req.toDate ?? req.offFromDatetime ?? req.fromDate)
        : fromYmd;
    const workingDays = enumerateWorkingDays(fromYmd, toYmd, holidays || []);
    const dayWeight = req.offDatetime === 'Morning' || req.offDatetime === 'Afternoon' ? 0.5 : 1;

    for (const ymd of workingDays) {
      if (req.status === 'Approved') {
        if (ymd.startsWith(currentYearPrefix)) {
          usedThisYear += dayWeight;
        }
        if (ymd.startsWith(currentMonthPrefix)) {
          usedThisMonth += dayWeight;
        }
      } else if (req.status === 'Waiting') {
        if (ymd.startsWith(currentYearPrefix)) {
          pendingThisYear += dayWeight;
        }
      }
    }
  }

  return {
    usedThisYear,
    maxOffDays: resolvedMax,
    usedThisMonth,
    pendingThisYear,
  };
}

export function buildOffRequestsVisibilityWhere(actor) {
  if (actor?.role === 'BoD') {
    return {};
  }
  if (actor?.role === 'Manager' && actor?.dept) {
    return { deptId: actor.dept };
  }
  return { userId: extractActorId(actor) || '__none__' };
}

export function canApproveOffRequest(request, effectiveDays, actor) {
  if (!request || request.status !== 'Waiting' || !actor?.id) {
    return false;
  }
  if (Number(effectiveDays) >= 2) {
    return actor.role === 'BoD';
  }
  if (actor.role === 'BoD') {
    return true;
  }
  if (
    actor.role === 'Manager' &&
    actor.dept &&
    actor.dept === request.deptId &&
    String(actor.id).trim() !== String(request.userId).trim()
  ) {
    return true;
  }
  return false;
}

export function canCancelOffRequest(request, actor) {
  const actorId = extractActorId(actor);
  return Boolean(
    request &&
      request.status === 'Waiting' &&
      actorId &&
      (String(request.userId || '').trim() === actorId ||
        String(request.createdBy || '').trim() === actorId)
  );
}

export function serializeHoliday(row) {
  if (!row) return null;
  return {
    ...row,
    fromDate: toVNDateYmd(row.fromDate),
    toDate: toVNDateYmd(row.toDate),
  };
}

export function enrichOffRequest(row, holidays = [], actor = null) {
  if (!row) return null;
  const effectiveDays = calculateEffectiveOffDays(
    {
      offDatetime: row.offDatetime,
      fromDate: row.offFromDatetime,
      toDate: row.offToDatetime,
    },
    holidays
  );
  return {
    ...row,
    requesterUser: row.requesterUser ?? null,
    approverUser: row.approverUser ?? null,
    effectiveDays,
    requiresBoDApproval: effectiveDays >= 2,
    canApprove: canApproveOffRequest(row, effectiveDays, actor),
    canCancel: canCancelOffRequest(row, actor),
  };
}

export async function listOffRequests(
  { status = 'all', search, page = 1, limit = 10 } = {},
  actor = null,
  now = new Date()
) {
  const actorId = extractActorId(actor);
  const visibilityWhere = buildOffRequestsVisibilityWhere(actor);
  const statusWhere = status && status !== 'all' ? { status } : {};
  const searchWhere = search
    ? {
        OR: [
          { offId: { contains: search, mode: 'insensitive' } },
          { userId: { contains: search, mode: 'insensitive' } },
          { reason: { contains: search, mode: 'insensitive' } },
          { requesterUser: { name: { contains: search, mode: 'insensitive' } } },
        ],
      }
    : {};

  const combinedWhere = combineWhere(visibilityWhere, statusWhere, searchWhere);
  const skip = (page - 1) * limit;

  const [rows, total, rawHolidays, currentUser, myActiveRequests] = await Promise.all([
    prisma.offRequest.findMany({
      where: combinedWhere,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: OFF_REQUEST_INCLUDE,
    }),
    prisma.offRequest.count({ where: combinedWhere }),
    prisma.settingsOffDate.findMany({
      orderBy: [{ fromDate: 'desc' }, { createdAt: 'desc' }],
    }),
    actorId
      ? prisma.user.findUnique({
          where: { id: actorId },
          select: { id: true, maxOffDays: true },
        })
      : Promise.resolve(null),
    actorId
      ? prisma.offRequest.findMany({
          where: {
            userId: actorId,
            status: { in: ['Approved', 'Waiting'] },
          },
        })
      : Promise.resolve([]),
  ]);

  const holidays = (rawHolidays || []).map(serializeHoliday);
  const items = (rows || []).map((row) => enrichOffRequest(row, rawHolidays || [], actor));
  const leaveSummary = await computeUserLeaveSummary(
    actorId,
    currentUser?.maxOffDays ?? 12,
    now,
    {
      requests: myActiveRequests || [],
      holidays: rawHolidays || [],
    }
  );

  return {
    items,
    leaveSummary,
    holidays,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function createOffRequest(actor, payload, now = new Date()) {
  const actorId = extractActorId(actor);
  if (!actorId) {
    throw new AppError('Vui lòng đăng nhập để tiếp tục', 401, 'UNAUTHORIZED');
  }

  const [currentUser, rawHolidays, activeRequests] = await Promise.all([
    prisma.user.findUnique({
      where: { id: actorId },
      select: { id: true, dept: true, maxOffDays: true },
    }),
    prisma.settingsOffDate.findMany({ orderBy: { fromDate: 'asc' } }),
    prisma.offRequest.findMany({
      where: {
        userId: actorId,
        status: { in: ['Approved', 'Waiting'] },
      },
    }),
  ]);

  const holidays = rawHolidays || [];
  const existingActive = activeRequests || [];
  const deptId = currentUser?.dept || actor?.dept || 'IT';
  const maxOffDays = currentUser?.maxOffDays ?? actor?.maxOffDays ?? 12;

  const fromYmd = toVNDateYmd(payload.fromDate);
  const toYmd =
    payload.offDatetime === 'Multi'
      ? toVNDateYmd(payload.toDate || payload.fromDate)
      : fromYmd;

  const effectiveDays = calculateEffectiveOffDays(
    {
      offDatetime: payload.offDatetime,
      fromDate: fromYmd,
      toDate: toYmd,
    },
    holidays
  );

  if (effectiveDays <= 0) {
    throw new AppError(
      'Khoảng thời gian đã chọn trùng vào Thứ 7, Chủ nhật hoặc ngày nghỉ lễ (0 ngày làm việc)',
      400,
      'INVALID_OFF_DAYS'
    );
  }

  const newWorkingDays = enumerateWorkingDays(fromYmd, toYmd, holidays);
  const newWorkingDaySet = new Set(newWorkingDays);

  for (const existing of existingActive) {
    if (!existing) continue;
    const reqFromYmd = toVNDateYmd(existing.offFromDatetime);
    const reqToYmd =
      existing.offDatetime === 'Multi' ? toVNDateYmd(existing.offToDatetime) : reqFromYmd;
    const reqWorkingDays = enumerateWorkingDays(reqFromYmd, reqToYmd, holidays);

    for (const ymd of reqWorkingDays) {
      if (!newWorkingDaySet.has(ymd)) continue;
      const isComplementaryHalfDay =
        (payload.offDatetime === 'Morning' && existing.offDatetime === 'Afternoon') ||
        (payload.offDatetime === 'Afternoon' && existing.offDatetime === 'Morning');
      if (!isComplementaryHalfDay) {
        throw new AppError(
          'Bạn đã có yêu cầu nghỉ phép đang chờ duyệt hoặc đã duyệt trùng với thời gian này',
          409,
          'OVERLAPPING_OFF_REQUEST'
        );
      }
    }
  }

  const currentLeaveSummary = await computeUserLeaveSummary(actorId, maxOffDays, now, {
    requests: existingActive,
    holidays,
  });

  if (
    currentLeaveSummary.usedThisYear + currentLeaveSummary.pendingThisYear + effectiveDays >
    currentLeaveSummary.maxOffDays
  ) {
    throw new AppError(
      'Số ngày xin nghỉ vượt quá quỹ phép năm còn lại của bạn',
      400,
      'LEAVE_QUOTA_EXCEEDED'
    );
  }

  const created = await prisma.offRequest.create({
    data: {
      offId: generateOffRequestId(now),
      userId: actorId,
      deptId,
      offFromDatetime: parseDateOnly(fromYmd),
      offToDatetime: parseDateOnly(toYmd),
      offDatetime: payload.offDatetime,
      offType: 'Nghỉ phép',
      reason: payload.reason,
      createdBy: actorId,
      status: 'Waiting',
    },
    include: OFF_REQUEST_INCLUDE,
  });

  const leaveSummary = await computeUserLeaveSummary(actorId, maxOffDays, now, {
    requests: [created, ...existingActive],
    holidays,
  });

  return {
    request: enrichOffRequest(created, holidays, actor),
    leaveSummary,
  };
}

async function reviewOffRequest(id, nextStatus, actor, now = new Date()) {
  const actorId = extractActorId(actor);
  const parsedNow = now instanceof Date ? now : new Date(now);

  const [existing, rawHolidays] = await Promise.all([
    prisma.offRequest.findUnique({
      where: { offId: id },
      include: OFF_REQUEST_INCLUDE,
    }),
    prisma.settingsOffDate.findMany({ orderBy: { fromDate: 'asc' } }),
  ]);

  if (!existing) {
    throw new AppError('Không tìm thấy yêu cầu nghỉ phép', 404, 'OFF_REQUEST_NOT_FOUND');
  }

  if (existing.status !== 'Waiting') {
    throw new AppError(
      'Yêu cầu nghỉ phép này đã được xử lý hoặc đã hủy',
      409,
      'OFF_REQUEST_FINALIZED'
    );
  }

  const holidays = rawHolidays || [];
  const effectiveDays = calculateEffectiveOffDays(
    {
      offDatetime: existing.offDatetime,
      fromDate: existing.offFromDatetime,
      toDate: existing.offToDatetime,
    },
    holidays
  );

  if (!canApproveOffRequest(existing, effectiveDays, actor)) {
    if (effectiveDays >= 2 && actor?.role !== 'BoD') {
      throw new AppError(
        'Yêu cầu nghỉ từ 2 ngày trở lên cần Ban Giám Đốc (BoD) phê duyệt',
        403,
        'FORBIDDEN'
      );
    }
    throw new AppError('Bạn không có quyền phê duyệt yêu cầu nghỉ phép này', 403, 'FORBIDDEN');
  }

  const updated = await prisma.offRequest.updateMany({
    where: { offId: id, status: 'Waiting' },
    data: {
      status: nextStatus,
      approvedBy: actorId,
      approvedAt: parsedNow,
    },
  });

  if (!updated || updated.count === 0) {
    throw new AppError(
      'Yêu cầu nghỉ phép này đã được xử lý hoặc đã hủy',
      409,
      'OFF_REQUEST_FINALIZED'
    );
  }

  const [updatedRow, currentUser] = await Promise.all([
    prisma.offRequest.findUnique({
      where: { offId: id },
      include: OFF_REQUEST_INCLUDE,
    }),
    actorId
      ? prisma.user.findUnique({
          where: { id: actorId },
          select: { id: true, maxOffDays: true },
        })
      : Promise.resolve(null),
  ]);

  const finalRow = updatedRow || {
    ...existing,
    status: nextStatus,
    approvedBy: actorId,
    approvedAt: parsedNow,
  };

  const leaveSummary = await computeUserLeaveSummary(
    actorId,
    currentUser?.maxOffDays ?? 12,
    parsedNow
  );

  return {
    request: enrichOffRequest(finalRow, holidays, actor),
    leaveSummary,
  };
}

export async function approveOffRequest(id, actor, now = new Date()) {
  return reviewOffRequest(id, 'Approved', actor, now);
}

export async function rejectOffRequest(id, actor, now = new Date()) {
  return reviewOffRequest(id, 'Reject', actor, now);
}

export async function cancelOffRequest(id, actor, now = new Date()) {
  const actorId = extractActorId(actor);
  const parsedNow = now instanceof Date ? now : new Date(now);

  const [existing, rawHolidays] = await Promise.all([
    prisma.offRequest.findUnique({
      where: { offId: id },
      include: OFF_REQUEST_INCLUDE,
    }),
    prisma.settingsOffDate.findMany({ orderBy: { fromDate: 'asc' } }),
  ]);

  if (!existing) {
    throw new AppError('Không tìm thấy yêu cầu nghỉ phép', 404, 'OFF_REQUEST_NOT_FOUND');
  }

  if (existing.status !== 'Waiting') {
    throw new AppError(
      'Yêu cầu nghỉ phép này đã được xử lý hoặc đã hủy',
      409,
      'OFF_REQUEST_FINALIZED'
    );
  }

  if (!canCancelOffRequest(existing, actor)) {
    throw new AppError(
      'Chỉ người tạo yêu cầu mới có thể hủy khi đang chờ duyệt',
      403,
      'FORBIDDEN'
    );
  }

  const updated = await prisma.offRequest.updateMany({
    where: { offId: id, status: 'Waiting' },
    data: { status: 'Delete' },
  });

  if (!updated || updated.count === 0) {
    throw new AppError(
      'Yêu cầu nghỉ phép này đã được xử lý hoặc đã hủy',
      409,
      'OFF_REQUEST_FINALIZED'
    );
  }

  const [updatedRow, currentUser] = await Promise.all([
    prisma.offRequest.findUnique({
      where: { offId: id },
      include: OFF_REQUEST_INCLUDE,
    }),
    actorId
      ? prisma.user.findUnique({
          where: { id: actorId },
          select: { id: true, maxOffDays: true },
        })
      : Promise.resolve(null),
  ]);

  const finalRow = updatedRow || {
    ...existing,
    status: 'Delete',
  };

  const leaveSummary = await computeUserLeaveSummary(
    actorId,
    currentUser?.maxOffDays ?? 12,
    parsedNow
  );

  return {
    request: enrichOffRequest(finalRow, rawHolidays || [], actor),
    leaveSummary,
  };
}

export async function listHolidays() {
  const rows = await prisma.settingsOffDate.findMany({
    orderBy: [{ fromDate: 'desc' }, { createdAt: 'desc' }],
  });
  return (rows || []).map(serializeHoliday);
}

export async function createHoliday(actor, payload, now = new Date()) {
  if (actor?.role !== 'BoD') {
    throw new AppError(
      'Chỉ Ban Giám Đốc (BoD) mới có quyền cấu hình ngày nghỉ lễ',
      403,
      'FORBIDDEN'
    );
  }

  const created = await prisma.settingsOffDate.create({
    data: {
      id: generateHolidayId(now),
      name: payload.name,
      fromDate: parseDateOnly(payload.fromDate),
      toDate: parseDateOnly(payload.toDate || payload.fromDate),
      createdBy: extractActorId(actor),
    },
  });

  return serializeHoliday(created);
}

export async function deleteHoliday(id, actor) {
  if (actor?.role !== 'BoD') {
    throw new AppError(
      'Chỉ Ban Giám Đốc (BoD) mới có quyền xóa ngày nghỉ lễ',
      403,
      'FORBIDDEN'
    );
  }

  const existing = await prisma.settingsOffDate.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new AppError('Không tìm thấy ngày nghỉ lễ', 404, 'HOLIDAY_NOT_FOUND');
  }

  await prisma.settingsOffDate.delete({
    where: { id },
  });

  return {
    id,
    message: 'Đã xóa ngày nghỉ lễ',
  };
}
