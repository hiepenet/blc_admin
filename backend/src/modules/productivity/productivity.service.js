import prisma from '../../database/prisma.js';
import { AppError } from '../../errors/AppError.js';
import { isTopWorkloadBoDUser, toVNDateYmd, addDaysToYmd } from '../tasks/tasks.service.js';
import { calculateEffectiveOffDays } from '../offRequests/offRequests.service.js';

const extractVnYmd = toVNDateYmd;

export const PRIORITY_PPI_WEIGHTS = {
  Low: 10,
  Medium: 20,
  High: 35,
  Urgent: 50,
};

export function computeEmployeeLeaveDaysInWindow(
  userId,
  approvedRequests = [],
  holidays = [],
  windowStartYmd,
  todayYmd
) {
  if (!userId || !Array.isArray(approvedRequests) || approvedRequests.length === 0) {
    return 0;
  }

  let totalDays = 0;

  for (const req of approvedRequests) {
    if (!req || req.userId !== userId || req.status !== 'Approved') continue;

    const reqFromYmd = extractVnYmd(req.offFromDatetime ?? req.fromDate);
    const reqToYmd = extractVnYmd(
      req.offToDatetime ?? req.toDate ?? req.offFromDatetime ?? req.fromDate
    );

    if (!reqFromYmd || !reqToYmd) continue;
    if (windowStartYmd && reqToYmd < windowStartYmd) continue;
    if (todayYmd && reqFromYmd > todayYmd) continue;

    const clampedFrom =
      windowStartYmd && reqFromYmd < windowStartYmd ? windowStartYmd : reqFromYmd;
    const clampedTo = todayYmd && reqToYmd > todayYmd ? todayYmd : reqToYmd;

    if (clampedTo < clampedFrom) continue;

    const effective = calculateEffectiveOffDays(
      {
        offDatetime: req.offDatetime || (clampedFrom !== clampedTo ? 'Multi' : 'Full'),
        fromDate: clampedFrom,
        toDate: clampedTo,
      },
      holidays
    );

    totalDays += Number(effective) || 0;
  }

  return Number(totalDays.toFixed(1));
}

export function computeEmployeePpiRecord(user, userTasks = [], offDays = 0, now = new Date()) {
  const parsedNow = now instanceof Date ? now : new Date(now);
  const windowStart = new Date(parsedNow.getTime() - 30 * 24 * 60 * 60 * 1000);
  const windowStartYmd = toVNDateYmd(windowStart);
  const todayYmd = toVNDateYmd(parsedNow);

  const validTasks = (userTasks || []).filter((t) => t && t.status !== 'Draft');

  const totalTasks = validTasks.length;
  let completedTasks = 0;
  let completedLast30Days = 0;
  let inProgressTasks = 0;
  let todoTasks = 0;
  let overdueTasks = 0;
  let onTimeCompletedTasks = 0;

  let completedPointsRaw = 0;
  let inProgressPointsRaw = 0;
  let onTimeBonusRaw = 0;
  let aiBonusRaw = 0;
  let overduePenaltyRaw = 0;

  for (const task of validTasks) {
    const weight = PRIORITY_PPI_WEIGHTS[task.priority] || PRIORITY_PPI_WEIGHTS.Medium;
    const createdYmd = toVNDateYmd(task.createdAt);
    const updatedYmd = toVNDateYmd(task.updatedAt || task.createdAt);
    const deadlineYmd = task.deadline ? toVNDateYmd(task.deadline) : null;

    const isRecent30d = Boolean(
      (updatedYmd && updatedYmd >= windowStartYmd) ||
        (createdYmd && createdYmd >= windowStartYmd)
    );
    const activityMultiplier = isRecent30d ? 1.0 : 0.25;

    const aiScore = Number(task.aiSmartScores);
    if (Number.isFinite(aiScore) && aiScore > 0) {
      aiBonusRaw += aiScore * 0.2 * activityMultiplier;
    }

    if (task.status === 'Completed') {
      completedTasks += 1;
      if (isRecent30d) {
        completedLast30Days += 1;
      }
      const durationBonus = Math.min(20, Math.max(0, Number(task.duration) || 0) * 0.5);
      completedPointsRaw += (weight + durationBonus) * activityMultiplier;

      const isOnTime = !deadlineYmd || !updatedYmd || updatedYmd <= deadlineYmd;
      if (isOnTime) {
        onTimeCompletedTasks += 1;
        if (isRecent30d) {
          onTimeBonusRaw += 10;
        }
      } else if (isRecent30d) {
        onTimeBonusRaw -= 5;
      }
    } else if (task.status === 'In_Progress') {
      inProgressTasks += 1;
      const progress = Math.max(0, Math.min(99, Number(task.progress) || 0));
      inProgressPointsRaw += weight * (progress / 100) * 0.6;

      if (deadlineYmd && deadlineYmd < todayYmd) {
        overdueTasks += 1;
        overduePenaltyRaw += 15;
      }
    } else if (task.status === 'To_Do') {
      todoTasks += 1;
      if (deadlineYmd && deadlineYmd < todayYmd) {
        overdueTasks += 1;
        overduePenaltyRaw += 10;
      }
    }
  }

  const completedPoints = Number(completedPointsRaw.toFixed(2));
  const inProgressPoints = Number(inProgressPointsRaw.toFixed(2));
  const onTimeBonus = Number(onTimeBonusRaw.toFixed(2));
  const aiBonus = Number(aiBonusRaw.toFixed(2));
  const overduePenalty = Number(overduePenaltyRaw.toFixed(2));
  const safeOffDays = Math.max(0, Number(offDays) || 0);
  const leavePenalty = Number((safeOffDays * 5).toFixed(2));

  const ppiScore = Math.max(
    0,
    Number(
      (
        completedPoints +
        inProgressPoints +
        onTimeBonus +
        aiBonus -
        overduePenalty -
        leavePenalty
      ).toFixed(2)
    )
  );

  const completionRate =
    totalTasks > 0 ? Number(((completedTasks / totalTasks) * 100).toFixed(1)) : 0;

  return {
    userId: user.id,
    name: user.name,
    firstName: user.firstName ?? null,
    dept: user.dept,
    role: user.role,
    ppiScore,
    completionRate,
    offDays: safeOffDays,
    stats: {
      totalTasks,
      completedTasks,
      completedLast30Days,
      inProgressTasks,
      todoTasks,
      overdueTasks,
      onTimeCompletedTasks,
    },
    breakdown: {
      completedPoints,
      inProgressPoints,
      onTimeBonus,
      aiBonus,
      overduePenalty,
      leavePenalty,
    },
  };
}

export async function getProductivityLeaderboard(
  actor,
  { dept, search } = {},
  now = new Date()
) {
  if (!isTopWorkloadBoDUser(actor)) {
    throw new AppError(
      'Chỉ tài khoản BLC-001 mới có quyền truy cập Bảng xếp hạng Năng suất',
      403,
      'FORBIDDEN'
    );
  }

  const parsedNow = now instanceof Date ? now : new Date(now);
  const windowStart = new Date(parsedNow.getTime() - 30 * 24 * 60 * 60 * 1000);
  const windowStartYmd = toVNDateYmd(windowStart);
  const todayYmd = toVNDateYmd(parsedNow);

  const normalizedDept = dept ? String(dept).trim() : '';
  const deptFilter = ['IT', 'Sale', 'Finance', 'BoD'].includes(normalizedDept)
    ? normalizedDept
    : null;

  const employees =
    (await prisma.user.findMany({
      where: {
        status: 'Active',
        role: { not: 'BoD' },
        ...(deptFilter ? { dept: deptFilter } : {}),
      },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        name: true,
        firstName: true,
        dept: true,
        role: true,
      },
    })) || [];

  if (employees.length === 0) {
    return {
      summary: {
        topPerformer: null,
        averagePpi: 0,
        averageCompletionRate: 0,
        totalEvaluatedTasks: 0,
        windowDays: 30,
      },
      items: [],
    };
  }

  const employeeIds = employees.map((u) => u.id);

  const [allTasks, approvedLeaveRequests, holidays] = await Promise.all([
    prisma.task.findMany({
      where: {
        assignee: { in: employeeIds },
        status: { not: 'Draft' },
      },
      select: {
        id: true,
        assignee: true,
        status: true,
        priority: true,
        duration: true,
        progress: true,
        aiSmartScores: true,
        deadline: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    typeof prisma.offRequest?.findMany === 'function'
      ? prisma.offRequest.findMany({
          where: {
            userId: { in: employeeIds },
            status: 'Approved',
          },
        })
      : Promise.resolve([]),
    typeof prisma.settingsOffDate?.findMany === 'function'
      ? prisma.settingsOffDate.findMany({
          orderBy: { fromDate: 'asc' },
        })
      : Promise.resolve([]),
  ]);

  const tasksByUser = new Map();
  for (const empId of employeeIds) {
    tasksByUser.set(empId, []);
  }
  for (const task of allTasks || []) {
    if (!task || task.status === 'Draft') continue;
    const list = tasksByUser.get(task.assignee);
    if (list) {
      list.push(task);
    }
  }

  const records = employees
    .map((emp) => {
      const userTasks = tasksByUser.get(emp.id) || [];
      const offDays = computeEmployeeLeaveDaysInWindow(
        emp.id,
        approvedLeaveRequests || [],
        holidays || [],
        windowStartYmd,
        todayYmd
      );
      return computeEmployeePpiRecord(emp, userTasks, offDays, parsedNow);
    })
    .sort(
      (a, b) =>
        b.ppiScore - a.ppiScore ||
        b.completionRate - a.completionRate ||
        b.stats.completedTasks - a.stats.completedTasks ||
        a.userId.localeCompare(b.userId)
    )
    .map((rec, idx) => ({
      rank: idx + 1,
      ...rec,
    }));

  const topPerformer = records[0]
    ? {
        userId: records[0].userId,
        name: records[0].name,
        dept: records[0].dept,
        ppiScore: records[0].ppiScore,
      }
    : null;

  const averagePpi =
    records.length > 0
      ? Number((records.reduce((sum, r) => sum + r.ppiScore, 0) / records.length).toFixed(2))
      : 0;

  const totalEvaluatedTasks = records.reduce((sum, r) => sum + r.stats.totalTasks, 0);
  const totalCompletedTasks = records.reduce((sum, r) => sum + r.stats.completedTasks, 0);
  const averageCompletionRate =
    totalEvaluatedTasks > 0
      ? Number(((totalCompletedTasks / totalEvaluatedTasks) * 100).toFixed(1))
      : 0;

  const summary = {
    topPerformer,
    averagePpi,
    averageCompletionRate,
    totalEvaluatedTasks,
    windowDays: 30,
  };

  const trimmedSearch = search ? String(search).trim().toLowerCase() : '';
  const items = trimmedSearch
    ? records.filter(
        (r) =>
          String(r.name || '')
            .toLowerCase()
            .includes(trimmedSearch) ||
          String(r.userId || '')
            .toLowerCase()
            .includes(trimmedSearch) ||
          String(r.dept || '')
            .toLowerCase()
            .includes(trimmedSearch)
      )
    : records;

  return {
    summary,
    items,
  };
}
