import crypto from 'node:crypto';
import prisma from '../../database/prisma.js';
import { AppError } from '../../errors/AppError.js';
import { sanitizeRichDescription } from '../../utils/htmlSanitizer.js';

const UTC_PLUS_7_MS = 7 * 60 * 60 * 1000;
const ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export const sanitizeTaskDescription = sanitizeRichDescription;

export function extractActorId(actor) {
  const raw = typeof actor === 'string' ? actor : actor?.id;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function isDraftVisibleToActor(task, actor) {
  if (!task) return false;
  if (task.status !== 'Draft') return true;
  const actorId = extractActorId(actor);
  if (!actorId) return false;
  const matches = (val) => typeof val === 'string' && val.trim() === actorId;
  return (
    matches(task.createdBy) ||
    matches(task.assignee) ||
    matches(task.supervisor) ||
    (Array.isArray(task.collaborators) && task.collaborators.some((c) => matches(c)))
  );
}

export function isTaskRelatedUser(task, actor) {
  if (!task || !actor) return false;
  if (actor.role === 'BoD') return true;
  const actorId = extractActorId(actor);
  if (!actorId) return false;
  const matches = (val) => typeof val === 'string' && val.trim() === actorId;
  return (
    matches(task.assignee) ||
    matches(task.supervisor) ||
    matches(task.createdBy) ||
    (Array.isArray(task.collaborators) && task.collaborators.some((c) => matches(c)))
  );
}

export function isTopWorkloadBoDUser(actor) {
  return Boolean(
    actor &&
      typeof actor === 'object' &&
      actor.role === 'BoD' &&
      extractActorId(actor) === 'BLC-001'
  );
}

export const USER_MINI_SELECT = {
  id: true,
  name: true,
  firstName: true,
  dept: true,
  role: true,
};

export const TASK_INCLUDE = {
  taskType: {
    select: {
      typeId: true,
      typeName: true,
      typePriority: true,
    },
  },
  assigneeUser: { select: USER_MINI_SELECT },
  creatorUser: { select: USER_MINI_SELECT },
  supervisorUser: { select: USER_MINI_SELECT },
};

export function generateTaskId(now = new Date()) {
  const vnDate = new Date(now.getTime() + UTC_PLUS_7_MS);
  const yyyy = String(vnDate.getUTCFullYear());
  const mm = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vnDate.getUTCDate()).padStart(2, '0');
  const hh = String(vnDate.getUTCHours()).padStart(2, '0');
  const min = String(vnDate.getUTCMinutes()).padStart(2, '0');

  let rand3 = '';
  for (let i = 0; i < 3; i += 1) {
    rand3 += ID_ALPHABET[crypto.randomInt(0, ID_ALPHABET.length)];
  }

  return `TSK${yyyy}${mm}${dd}${hh}${min}${rand3}`;
}

export function parseDateOnly(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = String(dateStr).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toVNDateYmd(date = new Date()) {
  if (!date) return null;
  if (typeof date === 'string') {
    const trimmed = date.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
  }
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return null;
  const vnDate = new Date(parsed.getTime() + UTC_PLUS_7_MS);
  const yyyy = String(vnDate.getUTCFullYear()).padStart(4, '0');
  const mm = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vnDate.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getTodayVNYmd(now = new Date()) {
  return toVNDateYmd(now);
}

export function addDaysToYmd(ymd, days) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(String(ymd))) return null;
  if (!Number.isFinite(Number(days))) return null;
  const [y, m, d] = String(ymd).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + Math.trunc(Number(days))));
  if (Number.isNaN(dt.getTime())) return null;
  const year = dt.getUTCFullYear();
  if (year < 1900 || year > 9999) return null;
  const yyyy = String(year).padStart(4, '0');
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function computeMinDeadlineYmd(baseYmd, durationHours) {
  const hours = Number(durationHours);
  const daysOffset = Number.isFinite(hours) && hours > 0 ? Math.ceil(hours / 8) : 0;
  return addDaysToYmd(baseYmd, daysOffset);
}

export function formatYmdToDMY(ymd) {
  if (!ymd) return '';
  const [y, m, d] = String(ymd).split('-');
  if (!y || !m || !d) return String(ymd);
  return `${d}/${m}/${y}`;
}

export function normalizeStatusAndProgress(status, progress, existing = null) {
  if (progress === undefined || progress === null) {
    if (status === 'Completed') {
      return { status: 'Completed', progress: 100 };
    }
    if (status === 'In_Progress') {
      const existingProgress = existing?.progress;
      const resolvedProgress =
        typeof existingProgress === 'number' && existingProgress >= 0 && existingProgress <= 99
          ? existingProgress
          : 0;
      return { status: 'In_Progress', progress: resolvedProgress };
    }
    if (status === 'Draft') {
      return { status: 'Draft', progress: 0 };
    }
    return { status: 'To_Do', progress: 0 };
  }

  if (progress === 100) {
    return { status: 'Completed', progress: 100 };
  }
  if (progress >= 1 && progress <= 99) {
    return { status: 'In_Progress', progress };
  }
  if (status === 'Draft') {
    return { status: 'Draft', progress: 0 };
  }
  if (status === 'In_Progress') {
    return { status: 'In_Progress', progress: 0 };
  }
  if (status === 'Completed' && existing?.status !== 'Completed') {
    return { status: 'Completed', progress: 100 };
  }
  return { status: 'To_Do', progress: 0 };
}

export function buildUrgentDueWhere(now = new Date()) {
  const vnNow = new Date(now.getTime() + UTC_PLUS_7_MS);
  const twoDaysLater = new Date(
    Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), vnNow.getUTCDate() + 2)
  );

  return {
    status: { in: ['To_Do', 'In_Progress'] },
    OR: [
      { priority: { in: ['High', 'Urgent'] } },
      { deadline: { lte: twoDaysLater } },
    ],
  };
}

export async function enrichCollaborators(tasks) {
  if (!Array.isArray(tasks) || tasks.length === 0) {
    return [];
  }

  const idSet = new Set();
  for (const task of tasks) {
    if (Array.isArray(task.collaborators)) {
      for (const userId of task.collaborators) {
        if (typeof userId === 'string' && userId.trim()) {
          idSet.add(userId.trim());
        }
      }
    }
  }

  if (idSet.size === 0) {
    return tasks.map((task) => ({ ...task, collaboratorUsers: [] }));
  }

  const users = await prisma.user.findMany({
    where: { id: { in: [...idSet] } },
    select: USER_MINI_SELECT,
  });
  const userMap = new Map(users.map((user) => [user.id, user]));

  return tasks.map((task) => {
    const collabIds = Array.isArray(task.collaborators) ? task.collaborators : [];
    const collaboratorUsers = collabIds
      .map((userId) => (typeof userId === 'string' ? userMap.get(userId.trim()) : undefined))
      .filter(Boolean);
    return { ...task, collaboratorUsers };
  });
}

function buildTabWhere(tab, urgentDueWhere) {
  switch (tab) {
    case 'urgentDue':
      return urgentDueWhere;
    case 'inProgress':
      return { status: 'In_Progress' };
    case 'pending':
      return { status: { in: ['Draft', 'To_Do'] } };
    case 'completed':
      return { status: 'Completed' };
    case 'all':
    default:
      return null;
  }
}

export function buildMineWhere(actorId) {
  return {
    OR: [
      { assignee: actorId },
      { supervisor: actorId },
      { createdBy: actorId },
      { collaborators: { array_contains: [actorId] } },
    ],
  };
}

export function combineWhere(...clauses) {
  const active = clauses.filter(
    (clause) => clause && typeof clause === 'object' && Object.keys(clause).length > 0
  );
  if (active.length === 0) return {};
  if (active.length === 1) return active[0];
  return { AND: active };
}

export function buildVisibleTaskWhere(actor) {
  const actorId = extractActorId(actor);
  if (!actorId) {
    return { status: { not: 'Draft' } };
  }
  return {
    OR: [
      { status: { not: 'Draft' } },
      combineWhere({ status: 'Draft' }, buildMineWhere(actorId)),
    ],
  };
}

export function buildPriorityGroupWhere(priorityGroup) {
  if (priorityGroup === 'high') {
    return { priority: { in: ['High', 'Urgent'] } };
  }
  return {};
}

export async function computeTaskCounts(baseWhere = {}, urgentDueWhere = buildUrgentDueWhere()) {
  const normalizedBase = combineWhere(baseWhere);
  const [all, urgentDue, inProgress, pending, completed] = await Promise.all([
    prisma.task.count({ where: normalizedBase }),
    prisma.task.count({ where: combineWhere(normalizedBase, urgentDueWhere) }),
    prisma.task.count({ where: combineWhere(normalizedBase, { status: 'In_Progress' }) }),
    prisma.task.count({
      where: combineWhere(normalizedBase, { status: { in: ['Draft', 'To_Do'] } }),
    }),
    prisma.task.count({ where: combineWhere(normalizedBase, { status: 'Completed' }) }),
  ]);

  return {
    all,
    urgentDue,
    inProgress,
    pending,
    completed,
  };
}

export async function computeITWorkloadSummary(now = new Date()) {
  if (
    typeof prisma.user?.findMany !== 'function' ||
    typeof prisma.task?.findMany !== 'function'
  ) {
    return { overloaded: [], idle: [] };
  }

  const itUsers =
    (await prisma.user.findMany({
      where: { dept: 'IT', status: 'Active' },
      orderBy: { id: 'asc' },
      select: USER_MINI_SELECT,
    })) || [];

  if (!Array.isArray(itUsers) || itUsers.length === 0) {
    return { overloaded: [], idle: [] };
  }

  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const itUserIds = itUsers.map((u) => u.id);

  const workloadTasks =
    (await prisma.task.findMany({
      where: {
        assignee: { in: itUserIds },
        OR: [
          { status: 'In_Progress' },
          { status: 'Completed', updatedAt: { gte: sevenDaysAgo } },
        ],
      },
      select: {
        assignee: true,
        status: true,
        updatedAt: true,
      },
    })) || [];

  const stats = itUsers.map((user) => {
    let inProgressCount = 0;
    let completedLast7DaysCount = 0;

    for (const task of workloadTasks) {
      if (task.assignee !== user.id) continue;
      if (task.status === 'In_Progress') {
        inProgressCount += 1;
      } else if (
        task.status === 'Completed' &&
        (!task.updatedAt || new Date(task.updatedAt) >= sevenDaysAgo)
      ) {
        completedLast7DaysCount += 1;
      }
    }

    return {
      id: user.id,
      name: user.name,
      firstName: user.firstName,
      dept: user.dept,
      role: user.role,
      inProgressCount,
      completedLast7DaysCount,
    };
  });

  const overloaded = [...stats]
    .sort(
      (a, b) =>
        b.inProgressCount - a.inProgressCount ||
        b.completedLast7DaysCount - a.completedLast7DaysCount ||
        a.id.localeCompare(b.id)
    )
    .slice(0, 3);

  const idle = [...stats]
    .sort(
      (a, b) =>
        a.inProgressCount - b.inProgressCount ||
        a.completedLast7DaysCount - b.completedLast7DaysCount ||
        a.id.localeCompare(b.id)
    )
    .slice(0, 3);

  return { overloaded, idle };
}

export async function listTasks(
  {
    tab = 'all',
    type,
    priorityGroup = 'all',
    dept,
    assignee,
    search,
    page = 1,
    limit = 10,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    mine = false,
  } = {},
  actor = null
) {
  const actorId = extractActorId(actor);
  const isBoD = actor?.role === 'BoD';
  const urgentDueWhere = buildUrgentDueWhere();
  const visibleWhere = buildVisibleTaskWhere(actorId);
  const mineWhere = mine && actorId ? buildMineWhere(actorId) : {};
  const typeWhere = type ? { type } : {};
  const priorityGroupWhere = buildPriorityGroupWhere(priorityGroup);
  const deptWhere = isBoD && dept ? { assigneeUser: { is: { dept } } } : {};
  const assigneeWhere = isBoD && assignee ? { assignee } : {};
  const baseWhere = combineWhere(
    visibleWhere,
    mineWhere,
    typeWhere,
    priorityGroupWhere,
    deptWhere,
    assigneeWhere
  );
  const tabWhere = buildTabWhere(tab, urgentDueWhere);

  const searchWhere = search
    ? {
        OR: [
          { id: { contains: search, mode: 'insensitive' } },
          { title: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      }
    : null;

  const combinedWhere = combineWhere(baseWhere, tabWhere, searchWhere);

  const skip = (page - 1) * limit;
  const orderBy = { [sortBy]: sortOrder };

  const [rows, total, counts] = await Promise.all([
    prisma.task.findMany({
      where: combinedWhere,
      orderBy,
      skip,
      take: limit,
      include: TASK_INCLUDE,
    }),
    prisma.task.count({ where: combinedWhere }),
    computeTaskCounts(baseWhere, urgentDueWhere),
  ]);

  const items = await enrichCollaborators(rows);
  const workloadSummary = isTopWorkloadBoDUser(actor)
    ? await computeITWorkloadSummary()
    : null;

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      counts,
      workloadSummary,
    },
  };
}

export async function listTaskTypes() {
  return prisma.taskType.findMany();
}

export async function listTaskEmployees() {
  return prisma.user.findMany({
    where: { status: 'Active' },
    orderBy: { id: 'asc' },
    select: USER_MINI_SELECT,
  });
}

export async function validateTaskReferences({ type, assignee, supervisor, collaborators = [] }) {
  const existingType = await prisma.taskType.findUnique({
    where: { typeId: type },
    select: { typeId: true },
  });

  if (!existingType) {
    throw new AppError('Loại công việc không tồn tại', 400, 'INVALID_TASK_TYPE');
  }

  const userIds = [
    ...new Set([assignee, supervisor, ...collaborators].filter((id) => typeof id === 'string' && id.length > 0)),
  ];

  if (userIds.length > 0) {
    const existingUsers = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true },
    });

    if (existingUsers.length !== userIds.length) {
      throw new AppError(
        'Nhân viên được chọn không tồn tại trong hệ thống',
        400,
        'INVALID_USER_REFERENCE'
      );
    }
  }
}

export async function getTaskById(id, actor = null) {
  const task = await prisma.task.findUnique({
    where: { id },
    include: TASK_INCLUDE,
  });

  if (!task || (task.status === 'Draft' && !isDraftVisibleToActor(task, actor))) {
    throw new AppError('Không tìm thấy công việc', 404, 'TASK_NOT_FOUND');
  }

  const [enriched] = await enrichCollaborators([task]);
  return enriched;
}

export async function createTask(actorId, payload, { mine = false } = {}) {
  if (
    (payload.status && payload.status !== 'Draft' && payload.status !== 'To_Do') ||
    (payload.progress !== undefined && payload.progress !== null && Number(payload.progress) > 0)
  ) {
    throw new AppError(
      'Công việc mới chỉ có thể lưu Bản nháp (Draft) hoặc gửi Chờ phê duyệt (To Do) với tiến độ 0%',
      400,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const todayYmd = getTodayVNYmd();
  const effectiveDuration = payload.duration ?? 0;
  const minDeadlineYmd = computeMinDeadlineYmd(todayYmd, effectiveDuration);
  const deadlineYmd = payload.deadline ? toVNDateYmd(payload.deadline) : null;

  if (!minDeadlineYmd) {
    throw new AppError('Thời gian dự kiến hoặc hạn hoàn thành không hợp lệ', 400, 'VALIDATION_ERROR');
  }

  if (deadlineYmd && deadlineYmd < minDeadlineYmd) {
    throw new AppError(
      `Hạn hoàn thành phải từ ngày ${formatYmdToDMY(minDeadlineYmd)} trở đi (tối thiểu ngày hiện tại + số giờ dự kiến)`,
      400,
      'DEADLINE_TOO_EARLY'
    );
  }

  await validateTaskReferences(payload);

  const { status, progress } = normalizeStatusAndProgress(payload.status, payload.progress);
  const id = generateTaskId();

  const created = await prisma.task.create({
    data: {
      id,
      title: payload.title,
      description: sanitizeTaskDescription(payload.description),
      type: payload.type,
      priority: payload.priority,
      status,
      progress,
      assignee: payload.assignee ?? null,
      supervisor: payload.supervisor ?? null,
      collaborators: payload.collaborators ?? [],
      startDate: parseDateOnly(payload.startDate),
      deadline: parseDateOnly(payload.deadline),
      duration: payload.duration ?? null,
      createdBy: actorId,
    },
    include: TASK_INCLUDE,
  });

  const [enriched] = await enrichCollaborators([created]);
  const counts = await computeTaskCounts(
    combineWhere(buildVisibleTaskWhere(actorId), mine && actorId ? buildMineWhere(actorId) : {})
  );

  return {
    task: enriched,
    counts,
  };
}

export async function updateTask(id, payload, actor, { mine = false } = {}) {
  const existing = await prisma.task.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      accepted: true,
      progress: true,
      startDate: true,
      createdAt: true,
      duration: true,
      deadline: true,
      assignee: true,
      supervisor: true,
      createdBy: true,
      collaborators: true,
    },
  });

  if (!existing || (existing.status === 'Draft' && !isDraftVisibleToActor(existing, actor))) {
    throw new AppError('Không tìm thấy công việc', 404, 'TASK_NOT_FOUND');
  }

  if (existing.status === 'Completed' || Number(existing.progress) >= 100) {
    throw new AppError(
      'Công việc đã hoàn thành và bị khóa, không thể chỉnh sửa',
      409,
      'TASK_LOCKED'
    );
  }

  if (existing.status === 'To_Do' && !existing.accepted) {
    throw new AppError(
      'Công việc đang chờ phê duyệt, tất cả chỉ có quyền xem',
      409,
      'TASK_PENDING_APPROVAL'
    );
  }

  if (!isTaskRelatedUser(existing, actor)) {
    throw new AppError(
      'Chỉ người liên quan hoặc BoD mới có quyền cập nhật công việc này',
      403,
      'FORBIDDEN'
    );
  }

  if (existing.status === 'Draft') {
    if (
      (payload.status && payload.status !== 'Draft' && payload.status !== 'To_Do') ||
      (payload.progress !== undefined && payload.progress !== null && Number(payload.progress) > 0)
    ) {
      throw new AppError(
        'Bản nháp chỉ có thể lưu Nháp (Draft) hoặc chuyển sang Chờ phê duyệt (To Do) với tiến độ 0%',
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }
  } else if (existing.status === 'In_Progress') {
    if (payload.status === 'Draft' || payload.status === 'To_Do') {
      throw new AppError(
        'Công việc đang thực hiện không thể hạ ngược về Bản nháp hoặc Chờ phê duyệt',
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }
  }

  const actorId = extractActorId(actor);

  const existingStartYmd = toVNDateYmd(existing.startDate);
  const existingDeadlineYmd = toVNDateYmd(existing.deadline);
  const existingDuration = existing.duration ?? 0;

  const nextStartYmd = payload.startDate ? toVNDateYmd(payload.startDate) : null;
  const nextDeadlineYmd = payload.deadline ? toVNDateYmd(payload.deadline) : null;
  const nextDuration = payload.duration ?? 0;

  const deadlineChanged = nextDeadlineYmd !== existingDeadlineYmd;
  const durationChanged = nextDuration !== existingDuration;
  const startDateChanged = nextStartYmd !== existingStartYmd;

  if (nextDeadlineYmd && (deadlineChanged || durationChanged || startDateChanged)) {
    const baseDateYmd = nextStartYmd || toVNDateYmd(existing.createdAt) || getTodayVNYmd();
    const minDeadlineYmd = computeMinDeadlineYmd(baseDateYmd, nextDuration);
    if (!minDeadlineYmd) {
      throw new AppError(
        'Thời gian dự kiến hoặc hạn hoàn thành không hợp lệ',
        400,
        'VALIDATION_ERROR'
      );
    }
    if (nextDeadlineYmd < minDeadlineYmd) {
      throw new AppError(
        `Hạn hoàn thành phải từ ngày ${formatYmdToDMY(minDeadlineYmd)} trở đi`,
        400,
        'DEADLINE_TOO_EARLY'
      );
    }
  }

  await validateTaskReferences(payload);

  const { status, progress } = normalizeStatusAndProgress(
    payload.status,
    payload.progress,
    existing
  );

  const updated = await prisma.task.update({
    where: { id },
    data: {
      title: payload.title,
      description: sanitizeTaskDescription(payload.description),
      type: payload.type,
      priority: payload.priority,
      status,
      progress,
      assignee: payload.assignee ?? null,
      supervisor: payload.supervisor ?? null,
      collaborators: payload.collaborators ?? [],
      startDate: parseDateOnly(payload.startDate),
      deadline: parseDateOnly(payload.deadline),
      duration: payload.duration ?? null,
    },
    include: TASK_INCLUDE,
  });

  const [enriched] = await enrichCollaborators([updated]);
  const counts = await computeTaskCounts(
    combineWhere(buildVisibleTaskWhere(actorId), mine && actorId ? buildMineWhere(actorId) : {})
  );

  return {
    task: enriched,
    counts,
  };
}

export async function deleteTask(id, actor, { mine = false } = {}) {
  const task = await prisma.task.findUnique({
    where: { id },
    select: {
      id: true,
      createdBy: true,
      assignee: true,
      supervisor: true,
      collaborators: true,
      status: true,
      accepted: true,
      progress: true,
    },
  });

  if (!task || (task.status === 'Draft' && !isDraftVisibleToActor(task, actor))) {
    throw new AppError('Không tìm thấy công việc', 404, 'TASK_NOT_FOUND');
  }

  if (task.status === 'Completed' || Number(task.progress) >= 100) {
    throw new AppError(
      'Công việc đã hoàn thành và bị khóa, không thể xóa',
      409,
      'TASK_LOCKED'
    );
  }

  if (task.status === 'To_Do' && !task.accepted) {
    throw new AppError(
      'Công việc đang chờ phê duyệt, tất cả chỉ có quyền xem',
      409,
      'TASK_PENDING_APPROVAL'
    );
  }

  if (actor.role !== 'BoD' && task.createdBy !== actor.id) {
    throw new AppError(
      'Bạn chỉ có thể xóa công việc do mình tạo hoặc cần quyền BoD',
      403,
      'FORBIDDEN'
    );
  }

  await prisma.task.delete({ where: { id } });

  const counts = await computeTaskCounts(
    combineWhere(
      buildVisibleTaskWhere(actor?.id),
      mine && actor?.id ? buildMineWhere(actor.id) : {}
    )
  );

  return {
    message: 'Xóa công việc thành công',
    id,
    counts,
  };
}
