import prisma from '../../database/prisma.js';
import { AppError } from '../../errors/AppError.js';
import {
  USER_MINI_SELECT,
  extractActorId,
  isDraftVisibleToActor,
  isTopWorkloadBoDUser,
  buildVisibleTaskWhere,
  buildMineWhere,
  combineWhere,
} from '../tasks/tasks.service.js';
import { buildMineIssueWhere, ISSUE_INCLUDE } from '../issues/issues.service.js';
import {
  computeUserLeaveSummary,
  calculateEffectiveOffDays,
  canApproveOffRequest,
} from '../offRequests/offRequests.service.js';

const UTC_PLUS_7_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function formatShiftedYmd(shiftedDate) {
  const yyyy = String(shiftedDate.getUTCFullYear()).padStart(4, '0');
  const mm = String(shiftedDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(shiftedDate.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatShiftedDdMm(shiftedDate) {
  const mm = String(shiftedDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(shiftedDate.getUTCDate()).padStart(2, '0');
  return `${dd}/${mm}`;
}

export function getLast5VNWeeks(now = new Date()) {
  const parsedNow = now instanceof Date ? now : new Date(now);
  const vnNow = new Date(parsedNow.getTime() + UTC_PLUS_7_MS);
  const vnDay = vnNow.getUTCDay();
  const daysSinceMonday = (vnDay + 6) % 7;

  const currentMondayShiftedMs = Date.UTC(
    vnNow.getUTCFullYear(),
    vnNow.getUTCMonth(),
    vnNow.getUTCDate() - daysSinceMonday
  );

  const weeks = [];
  for (let weeksAgo = 4; weeksAgo >= 0; weeksAgo -= 1) {
    const mondayShiftedMs = currentMondayShiftedMs - weeksAgo * 7 * DAY_MS;
    const sundayShiftedMs = mondayShiftedMs + 6 * DAY_MS;
    const nextMondayShiftedMs = mondayShiftedMs + 7 * DAY_MS;

    const mondayShifted = new Date(mondayShiftedMs);
    const sundayShifted = new Date(sundayShiftedMs);

    weeks.push({
      weekStart: formatShiftedYmd(mondayShifted),
      weekEnd: formatShiftedYmd(sundayShifted),
      label: `${formatShiftedDdMm(mondayShifted)} - ${formatShiftedDdMm(sundayShifted)}`,
      startUtc: new Date(mondayShiftedMs - UTC_PLUS_7_MS),
      endUtc: new Date(nextMondayShiftedMs - UTC_PLUS_7_MS),
    });
  }

  return weeks;
}

export function getAvatarShortLabel(name, firstName) {
  if (typeof name === 'string') {
    const trimmedName = name.trim();
    if (trimmedName.length > 0) {
      const parts = trimmedName.split(/\s+/);
      const lastWord = parts[parts.length - 1];
      if (lastWord) return lastWord;
    }
  }
  if (typeof firstName === 'string') {
    const trimmedFirst = firstName.trim();
    if (trimmedFirst.length > 0) {
      return trimmedFirst;
    }
  }
  return '?';
}

export function canApproveTask(task, actor) {
  return Boolean(
    actor?.id &&
      (actor.role === 'BoD' ||
        (typeof task?.supervisor === 'string' &&
          task.supervisor.trim().length > 0 &&
          task.supervisor.trim() === String(actor.id).trim()))
  );
}

export async function getDashboardSummary(actor, now = new Date()) {
  const actorId = extractActorId(actor);
  const visibleWhere = buildVisibleTaskWhere(actor);
  const weeks = getLast5VNWeeks(now);
  const rangeStartUtc = weeks[0].startUtc;
  const rangeEndUtc = weeks[weeks.length - 1].endUtc;

  const [
    unresolvedIssues,
    inProgressTasks,
    highPriorityTasks,
    completedTasks,
    p1TaskTypes,
    taskGroupsByTypeAndStatus,
    recentCreatedTasks,
    recentCompletedTasks,
    pendingApprovalsTotal,
    pendingApprovalRows,
    topAssigneeGroups,
    currentUser,
  ] = await Promise.all([
    prisma.issue.count({
      where: { status: { in: ['Open', 'In_Progress', 'Review'] } },
    }),
    prisma.task.count({
      where: combineWhere(visibleWhere, { status: 'In_Progress' }),
    }),
    prisma.task.count({
      where: combineWhere(visibleWhere, { priority: { in: ['High', 'Urgent'] } }),
    }),
    prisma.task.count({
      where: combineWhere(visibleWhere, { status: 'Completed' }),
    }),
    prisma.taskType.findMany({
      where: { typePriority: 'P1' },
      select: {
        typeId: true,
        typeName: true,
        typeDescription: true,
        typePriority: true,
      },
    }),
    prisma.task.groupBy({
      by: ['type', 'status'],
      where: visibleWhere,
      _count: { _all: true },
    }),
    prisma.task.findMany({
      where: combineWhere(visibleWhere, {
        createdAt: { gte: rangeStartUtc, lt: rangeEndUtc },
      }),
      select: { createdAt: true },
    }),
    prisma.task.findMany({
      where: combineWhere(visibleWhere, {
        status: 'Completed',
        updatedAt: { gte: rangeStartUtc, lt: rangeEndUtc },
      }),
      select: { updatedAt: true },
    }),
    prisma.task.count({
      where: { status: 'To_Do', accepted: false },
    }),
    prisma.task.findMany({
      where: { status: 'To_Do', accepted: false },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        title: true,
        createdAt: true,
        status: true,
        accepted: true,
        supervisor: true,
        creatorUser: {
          select: {
            id: true,
            name: true,
            firstName: true,
          },
        },
      },
    }),
    prisma.task.groupBy({
      by: ['assignee'],
      where: {
        status: 'Completed',
        assignee: { not: null },
      },
      _count: { id: true },
      orderBy: [{ _count: { id: 'desc' } }, { assignee: 'asc' }],
      take: 5,
    }),
    actorId
      ? prisma.user.findUnique({
          where: { id: actorId },
          select: { id: true, maxOffDays: true },
        })
      : Promise.resolve(null),
  ]);

  const countsByType = new Map();
  for (const row of taskGroupsByTypeAndStatus || []) {
    if (!row?.type) continue;
    const current = countsByType.get(row.type) || { inProgress: 0, pending: 0, completed: 0 };
    const cnt = Number(row?._count?._all ?? row?._count?.id ?? 0);
    if (row.status === 'In_Progress') {
      current.inProgress += cnt;
    } else if (row.status === 'Draft' || row.status === 'To_Do') {
      current.pending += cnt;
    } else if (row.status === 'Completed') {
      current.completed += cnt;
    }
    countsByType.set(row.type, current);
  }

  const projectStats = (p1TaskTypes || [])
    .map((typeObj, dbIndex) => {
      const bucket = countsByType.get(typeObj.typeId) || {
        inProgress: 0,
        pending: 0,
        completed: 0,
      };
      const total = bucket.inProgress + bucket.pending + bucket.completed;
      return {
        dbIndex,
        typeId: typeObj.typeId,
        typeName: typeObj.typeName,
        typeDescription: typeObj.typeDescription ?? null,
        total,
        inProgress: bucket.inProgress,
        pending: bucket.pending,
        completed: bucket.completed,
      };
    })
    .sort((a, b) => (b.total !== a.total ? b.total - a.total : a.dbIndex - b.dbIndex))
    .map(({ dbIndex, ...rest }) => rest);

  const createdTimestamps = (recentCreatedTasks || [])
    .map((t) => (t?.createdAt ? new Date(t.createdAt).getTime() : NaN))
    .filter((ms) => Number.isFinite(ms));

  const completedTimestamps = (recentCompletedTasks || [])
    .map((t) => (t?.updatedAt ? new Date(t.updatedAt).getTime() : NaN))
    .filter((ms) => Number.isFinite(ms));

  const weeklyStatus = weeks.map((week) => {
    const startMs = week.startUtc.getTime();
    const endMs = week.endUtc.getTime();
    const created = createdTimestamps.filter((ms) => ms >= startMs && ms < endMs).length;
    const completed = completedTimestamps.filter((ms) => ms >= startMs && ms < endMs).length;
    return {
      weekStart: week.weekStart,
      weekEnd: week.weekEnd,
      label: week.label,
      created,
      completed,
    };
  });

  const pendingItems = (pendingApprovalRows || []).map((item) => ({
    id: item.id,
    title: item.title,
    createdAt: item.createdAt,
    status: item.status,
    accepted: Boolean(item.accepted),
    supervisor: item.supervisor ?? null,
    creatorUser: item.creatorUser
      ? {
          id: item.creatorUser.id,
          name: item.creatorUser.name,
          firstName: item.creatorUser.firstName ?? null,
        }
      : null,
    canApprove: canApproveTask(item, actor),
  }));

  const canSeeProductivity = isTopWorkloadBoDUser(actor);
  const assigneeIds = canSeeProductivity
    ? (topAssigneeGroups || [])
        .map((row) => row?.assignee)
        .filter((id) => typeof id === 'string' && id.trim().length > 0)
    : [];

  const performerUsers =
    assigneeIds.length > 0
      ? await prisma.user.findMany({
          where: { id: { in: assigneeIds } },
          select: { id: true, name: true, firstName: true },
        })
      : [];
  const performerMap = new Map((performerUsers || []).map((u) => [u.id, u]));

  const topPerformers = canSeeProductivity
    ? (topAssigneeGroups || [])
        .filter((row) => typeof row?.assignee === 'string' && row.assignee.trim().length > 0)
        .map((row, idx) => {
          const user = performerMap.get(row.assignee);
          const name = user?.name || row.assignee;
          const firstName = user?.firstName ?? null;
          const completedCount = Number(row?._count?.id ?? row?._count?._all ?? 0);
          return {
            rank: idx + 1,
            userId: row.assignee,
            name,
            firstName,
            avatarLabel: getAvatarShortLabel(name, firstName),
            completedCount,
          };
        })
    : [];

  const leaveStats = await computeUserLeaveSummary(
    actorId,
    currentUser?.maxOffDays ?? 12,
    now
  );

  return {
    kpis: {
      unresolvedIssues,
      inProgressTasks,
      highPriorityTasks,
      completedTasks,
    },
    projectStats,
    weeklyStatus,
    pendingApprovals: {
      total: pendingApprovalsTotal,
      items: pendingItems,
    },
    topPerformers,
    leaveSummary: {
      usedThisYear: leaveStats.usedThisYear,
      maxOffDays: leaveStats.maxOffDays,
      usedThisMonth: leaveStats.usedThisMonth,
    },
  };
}

export async function approvePendingTask(id, actor) {
  const task = await prisma.task.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      accepted: true,
      supervisor: true,
      createdBy: true,
      assignee: true,
      collaborators: true,
    },
  });

  if (!task || (task.status === 'Draft' && !isDraftVisibleToActor(task, actor))) {
    throw new AppError('Không tìm thấy công việc', 404, 'TASK_NOT_FOUND');
  }

  if (task.status === 'Draft') {
    throw new AppError(
      'Bản nháp chưa được gửi chờ phê duyệt',
      409,
      'TASK_NOT_PENDING_APPROVAL'
    );
  }

  if (!canApproveTask(task, actor)) {
    throw new AppError(
      'Chỉ BoD hoặc Người giám sát của công việc mới có quyền phê duyệt',
      403,
      'FORBIDDEN'
    );
  }

  if (task.accepted === true) {
    throw new AppError(
      'Công việc này đã được phê duyệt trước đó',
      409,
      'TASK_ALREADY_APPROVED'
    );
  }

  if (task.status !== 'To_Do') {
    throw new AppError(
      'Chỉ có thể phê duyệt công việc đang ở trạng thái To Do',
      409,
      'TASK_NOT_PENDING_APPROVAL'
    );
  }

  const updated = await prisma.task.updateMany({
    where: { id, status: 'To_Do', accepted: false },
    data: {
      accepted: true,
      status: 'In_Progress',
      progress: 0,
      updatedAt: new Date(),
    },
  });

  if (!updated || updated.count === 0) {
    throw new AppError(
      'Công việc này đã được phê duyệt trước đó',
      409,
      'TASK_ALREADY_APPROVED'
    );
  }

  return {
    id,
    status: 'In_Progress',
    progress: 0,
    accepted: true,
    message: 'Đã phê duyệt và chuyển công việc sang đang thực hiện',
  };
}

function toIsoTimestamp(value, fallback = new Date()) {
  if (value) {
    const parsed = value instanceof Date ? value : new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  const fb = fallback instanceof Date ? fallback : new Date(fallback);
  return fb.toISOString();
}

export async function getUserNotifications(actor, now = new Date()) {
  const parsedNow = now instanceof Date ? now : new Date(now);
  const actorId = extractActorId(actor);
  const isBoD = actor?.role === 'BoD';
  const isManager = actor?.role === 'Manager' && Boolean(actor?.dept);

  const vnNow = new Date(parsedNow.getTime() + UTC_PLUS_7_MS);
  const twoDaysLater = new Date(
    Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate() + 2)
  );

  const issueWhere = isBoD
    ? {
        status: { in: ['Open', 'In_Progress', 'Review'] },
        OR: [
          ...(actorId ? [buildMineIssueWhere(actorId)] : []),
          { severity: { in: ['High', 'Critical'] } },
        ],
      }
    : combineWhere(
        { status: { in: ['Open', 'In_Progress', 'Review'] } },
        buildMineIssueWhere(actorId)
      );

  const [
    pendingApprovalRows,
    unresolvedIssueRows,
    relatedTaskRows,
    pendingOffRequestRows,
    rawHolidays,
  ] = await Promise.all([
    isBoD || actorId
      ? prisma.task.findMany({
          where: isBoD
            ? { status: 'To_Do', accepted: false }
            : { status: 'To_Do', accepted: false, supervisor: actorId },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            title: true,
            type: true,
            status: true,
            accepted: true,
            supervisor: true,
            createdBy: true,
            createdAt: true,
            updatedAt: true,
            creatorUser: { select: USER_MINI_SELECT },
            taskType: { select: { typeId: true, typeName: true } },
          },
        })
      : Promise.resolve([]),
    (isBoD || actorId) && typeof prisma.issue?.findMany === 'function'
      ? prisma.issue.findMany({
          where: issueWhere,
          orderBy: { updatedAt: 'desc' },
          take: 10,
          include: ISSUE_INCLUDE,
        })
      : Promise.resolve([]),
    actorId
      ? prisma.task.findMany({
          where: combineWhere(
            buildVisibleTaskWhere(actor),
            buildMineWhere(actorId),
            { status: { in: ['To_Do', 'In_Progress'] } }
          ),
          orderBy: { updatedAt: 'desc' },
          take: 15,
          select: {
            id: true,
            title: true,
            type: true,
            priority: true,
            status: true,
            progress: true,
            deadline: true,
            accepted: true,
            createdAt: true,
            updatedAt: true,
            taskType: { select: { typeId: true, typeName: true } },
          },
        })
      : Promise.resolve([]),
    (isBoD || isManager) && typeof prisma.offRequest?.findMany === 'function'
      ? prisma.offRequest.findMany({
          where: isBoD
            ? { status: 'Waiting' }
            : {
                status: 'Waiting',
                deptId: actor.dept,
                ...(actorId ? { userId: { not: actorId } } : {}),
              },
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            requesterUser: { select: USER_MINI_SELECT },
          },
        })
      : Promise.resolve([]),
    (isBoD || isManager) && typeof prisma.settingsOffDate?.findMany === 'function'
      ? prisma.settingsOffDate.findMany({ orderBy: { fromDate: 'asc' } })
      : Promise.resolve([]),
  ]);

  const pendingTaskIds = new Set();
  const pendingApprovalItems = (pendingApprovalRows || []).map((t) => {
    pendingTaskIds.add(t.id);
    const ts = toIsoTimestamp(t.updatedAt || t.createdAt, parsedNow);
    return {
      id: `pending_approval:${t.id}`,
      category: 'pending_approval',
      entityType: 'task',
      entityId: t.id,
      title: t.title,
      subtitle: `Chờ bạn phê duyệt • Tạo bởi: ${t.creatorUser?.name || t.createdBy || 'Không rõ'}`,
      badgeLabel: 'Cần duyệt',
      severity: 'high',
      targetPath: '/',
      timestamp: ts,
      updatedAt: ts,
    };
  });

  const pendingOffApprovalItems = [];
  for (const req of pendingOffRequestRows || []) {
    if (!req) continue;
    const effectiveDays = calculateEffectiveOffDays(
      {
        offDatetime: req.offDatetime,
        fromDate: req.offFromDatetime,
        toDate: req.offToDatetime,
      },
      rawHolidays || []
    );
    if (!canApproveOffRequest(req, effectiveDays, actor)) continue;
    const ts = toIsoTimestamp(req.createdAt, parsedNow);
    pendingOffApprovalItems.push({
      id: `off_pending_approval:${req.offId}`,
      category: 'pending_approval',
      entityType: 'off_request',
      entityId: req.offId,
      title: `Xin nghỉ phép (${effectiveDays} ngày): ${req.requesterUser?.name || req.userId}`,
      subtitle: `Lý do: ${req.reason} • Phòng: ${req.deptId}`,
      badgeLabel: 'Duyệt nghỉ phép',
      severity: 'high',
      targetPath: '/off-requests?status=Waiting',
      timestamp: ts,
      updatedAt: ts,
    });
  }

  const unresolvedIssueItems = (unresolvedIssueRows || []).map((iss) => {
    const ts = toIsoTimestamp(iss.updatedAt || iss.reportedAt, parsedNow);
    return {
      id: `issue_unresolved:${iss.id}`,
      category: 'issue_unresolved',
      entityType: 'issue',
      entityId: iss.id,
      title: iss.title,
      subtitle: `Hệ thống: ${iss.systemType?.typeName || iss.system} • Trạng thái: ${
        iss.status === 'In_Progress' ? 'In Progress' : iss.status
      }`,
      badgeLabel: `Bug • ${iss.severity}`,
      severity: iss.severity === 'Critical' || iss.severity === 'High' ? 'high' : 'normal',
      targetPath: '/issues?statusGroup=unresolved',
      timestamp: ts,
      updatedAt: ts,
    };
  });

  const urgentTaskItems = [];
  const activeTaskItems = [];

  for (const t of relatedTaskRows || []) {
    if (!t || pendingTaskIds.has(t.id)) continue;
    const ts = toIsoTimestamp(t.updatedAt || t.createdAt, parsedNow);
    const deadlineDate = t.deadline
      ? t.deadline instanceof Date
        ? t.deadline
        : new Date(t.deadline)
      : null;
    const isDeadlineSoon =
      Boolean(deadlineDate && !Number.isNaN(deadlineDate.getTime()) && deadlineDate <= twoDaysLater);
    const isUrgent =
      t.status === 'In_Progress' &&
      (t.priority === 'High' || t.priority === 'Urgent' || isDeadlineSoon);

    if (isUrgent) {
      urgentTaskItems.push({
        id: `task_urgent:${t.id}`,
        category: 'task_urgent',
        entityType: 'task',
        entityId: t.id,
        title: t.title,
        subtitle: `Công việc gấp / sắp đến hạn • Tiến độ: ${t.progress ?? 0}%`,
        badgeLabel: 'Gấp • Đến hạn',
        severity: 'high',
        targetPath: '/tasks?tab=urgentDue&mine=true',
        timestamp: ts,
        updatedAt: ts,
      });
    } else {
      activeTaskItems.push({
        id: `task_active:${t.id}`,
        category: 'task_active',
        entityType: 'task',
        entityId: t.id,
        title: t.title,
        subtitle: `${
          t.status === 'To_Do' ? 'Đang chờ phê duyệt' : `Đang thực hiện (${t.progress ?? 0}%)`
        } • ${t.taskType?.typeName || t.type}`,
        badgeLabel: t.status === 'To_Do' ? 'Chờ duyệt' : 'Công việc',
        severity: 'normal',
        targetPath:
          t.status === 'To_Do'
            ? '/tasks?tab=pending&mine=true'
            : '/tasks?tab=inProgress&mine=true',
        timestamp: ts,
        updatedAt: ts,
      });
    }
  }

  const items = [
    ...pendingApprovalItems,
    ...pendingOffApprovalItems,
    ...unresolvedIssueItems,
    ...urgentTaskItems,
    ...activeTaskItems,
  ].slice(0, 25);

  return {
    items,
    meta: {
      total: items.length,
      generatedAt: parsedNow.toISOString(),
    },
  };
}
