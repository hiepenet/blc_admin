import crypto from 'node:crypto';
import prisma from '../../database/prisma.js';
import { AppError } from '../../errors/AppError.js';
import { sanitizeRichDescription } from '../../utils/htmlSanitizer.js';
import {
  USER_MINI_SELECT,
  combineWhere,
  enrichCollaborators,
} from '../tasks/tasks.service.js';
import { deleteLocalUploadFiles, LOCAL_UPLOAD_URL_PREFIX } from './issues.upload.js';

const UTC_PLUS_7_MS = 7 * 60 * 60 * 1000;
const ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export const ISSUE_INCLUDE = {
  systemType: {
    select: {
      typeId: true,
      typeName: true,
      typePriority: true,
    },
  },
  reporterUser: { select: USER_MINI_SELECT },
  assigneeUser: { select: USER_MINI_SELECT },
  supervisorUser: { select: USER_MINI_SELECT },
};

export function generateIssueId(now = new Date()) {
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

  return `IBS${yyyy}${mm}${dd}${hh}${min}${rand3}`;
}

export function isIssueRelatedUser(issue, actor) {
  if (!issue || !actor) return false;
  if (actor.role === 'BoD') return true;
  const actorId = typeof actor === 'string' ? actor : actor.id;
  if (!actorId) return false;
  return (
    issue.assignee === actorId ||
    issue.supervisor === actorId ||
    issue.reporter === actorId ||
    (Array.isArray(issue.collaborators) && issue.collaborators.includes(actorId))
  );
}

export function buildMineIssueWhere(actorId) {
  return {
    OR: [
      { assignee: actorId },
      { supervisor: actorId },
      { reporter: actorId },
      { collaborators: { array_contains: [actorId] } },
    ],
  };
}

export function buildStatusGroupWhere(statusGroup) {
  switch (statusGroup) {
    case 'open':
      return { status: 'Open' };
    case 'inProgress':
      return { status: { in: ['In_Progress', 'Review'] } };
    case 'unresolved':
      return { status: { in: ['Open', 'In_Progress', 'Review'] } };
    case 'resolved':
      return { status: { in: ['Fix', 'Closed'] } };
    case 'all':
    default:
      return {};
  }
}

export function buildSystemGroupWhere(systemGroup) {
  switch (systemGroup) {
    case 'core':
      return { system: { in: ['Core_1.0', 'Core_2.0'] } };
    case 'eInvoice':
      return { system: 'eInvoice' };
    case 'attendance':
      return { system: 'Attendance' };
    case 'mobileApp':
      return { system: 'MobileApp' };
    case 'web':
      return { system: 'Web' };
    case 'all':
    default:
      return {};
  }
}

export function getCurrentVNMonthRange(now = new Date()) {
  const vnNow = new Date(now.getTime() + UTC_PLUS_7_MS);
  const vnYear = vnNow.getUTCFullYear();
  const vnMonth = vnNow.getUTCMonth();

  const start = new Date(Date.UTC(vnYear, vnMonth, 1) - UTC_PLUS_7_MS);
  const end = new Date(Date.UTC(vnYear, vnMonth + 1, 1) - UTC_PLUS_7_MS);
  return { start, end };
}

export async function computeIssueStats(baseWhere = {}, now = new Date()) {
  const normalizedBase = combineWhere(baseWhere);
  const { start, end } = getCurrentVNMonthRange(now);
  const monthWhere = { reportedAt: { gte: start, lt: end } };

  const [
    all,
    open,
    inProgress,
    resolved,
    core,
    eInvoice,
    attendance,
    mobileApp,
    web,
  ] = await Promise.all([
    prisma.issue.count({ where: normalizedBase }),
    prisma.issue.count({ where: combineWhere(normalizedBase, buildStatusGroupWhere('open')) }),
    prisma.issue.count({
      where: combineWhere(normalizedBase, buildStatusGroupWhere('inProgress')),
    }),
    prisma.issue.count({
      where: combineWhere(normalizedBase, buildStatusGroupWhere('resolved')),
    }),
    prisma.issue.count({
      where: combineWhere(normalizedBase, monthWhere, buildSystemGroupWhere('core')),
    }),
    prisma.issue.count({
      where: combineWhere(normalizedBase, monthWhere, buildSystemGroupWhere('eInvoice')),
    }),
    prisma.issue.count({
      where: combineWhere(normalizedBase, monthWhere, buildSystemGroupWhere('attendance')),
    }),
    prisma.issue.count({
      where: combineWhere(normalizedBase, monthWhere, buildSystemGroupWhere('mobileApp')),
    }),
    prisma.issue.count({
      where: combineWhere(normalizedBase, monthWhere, buildSystemGroupWhere('web')),
    }),
  ]);

  return {
    statusCounts: {
      all,
      open,
      inProgress,
      resolved,
    },
    monthlySystemCounts: {
      core,
      eInvoice,
      attendance,
      mobileApp,
      web,
    },
  };
}

export async function validateIssueReferences({ system, assignee, supervisor, collaborators = [] }) {
  const existingSystem = await prisma.taskType.findUnique({
    where: { typeId: system },
    select: { typeId: true },
  });

  if (!existingSystem) {
    throw new AppError('Hệ thống không tồn tại', 400, 'INVALID_SYSTEM');
  }

  const userIds = [
    ...new Set(
      [assignee, supervisor, ...collaborators].filter((id) => typeof id === 'string' && id.length > 0)
    ),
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

export async function listIssues(
  {
    statusGroup = 'all',
    systemGroup = 'all',
    severity,
    status,
    system,
    search,
    page = 1,
    limit = 10,
    sortBy = 'reportedAt',
    sortOrder = 'desc',
    mine = false,
  } = {},
  actorId = null
) {
  const mineWhere = mine && actorId ? buildMineIssueWhere(actorId) : {};
  const statusGroupWhere = buildStatusGroupWhere(statusGroup);
  const systemGroupWhere = buildSystemGroupWhere(systemGroup);
  const severityWhere = severity ? { severity } : null;
  const statusWhere = status ? { status } : null;
  const systemWhere = system ? { system } : null;

  const searchWhere = search
    ? {
        OR: [
          { id: { contains: search, mode: 'insensitive' } },
          { title: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { system: { contains: search, mode: 'insensitive' } },
        ],
      }
    : null;

  const combinedWhere = combineWhere(
    mineWhere,
    statusGroupWhere,
    systemGroupWhere,
    severityWhere,
    statusWhere,
    systemWhere,
    searchWhere
  );

  const skip = (page - 1) * limit;
  const orderBy = { [sortBy]: sortOrder };

  const [rows, total, stats] = await Promise.all([
    prisma.issue.findMany({
      where: combinedWhere,
      orderBy,
      skip,
      take: limit,
      include: ISSUE_INCLUDE,
    }),
    prisma.issue.count({ where: combinedWhere }),
    computeIssueStats(mineWhere),
  ]);

  const items = await enrichCollaborators(rows);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      statusCounts: stats.statusCounts,
      monthlySystemCounts: stats.monthlySystemCounts,
    },
  };
}

export async function getIssueById(id) {
  const issue = await prisma.issue.findUnique({
    where: { id },
    include: ISSUE_INCLUDE,
  });

  if (!issue) {
    throw new AppError('Không tìm thấy issue', 404, 'ISSUE_NOT_FOUND');
  }

  const [enriched] = await enrichCollaborators([issue]);
  return enriched;
}

function extractLocalUploadUrls(urls) {
  if (!Array.isArray(urls)) return [];
  return urls.filter(
    (url) => typeof url === 'string' && url.startsWith(LOCAL_UPLOAD_URL_PREFIX)
  );
}

async function assertLocalUploadsNotClaimedByOtherIssue(urls, currentIssueId = null) {
  const localUrls = extractLocalUploadUrls(urls);
  for (const url of localUrls) {
    const owner = await prisma.issue.findFirst({
      where: {
        imageUrls: { array_contains: [url] },
        ...(currentIssueId ? { id: { not: currentIssueId } } : {}),
      },
      select: { id: true },
    });
    if (owner) {
      throw new AppError(
        'Ảnh minh chứng không hợp lệ hoặc đã thuộc về một issue khác',
        400,
        'INVALID_IMAGE_REFERENCE'
      );
    }
  }
}

async function cleanupUnreferencedUploadFiles(urls) {
  const localUrls = extractLocalUploadUrls(urls);
  if (localUrls.length === 0) return;

  const unreferenced = [];
  for (const url of localUrls) {
    const stillReferenced = await prisma.issue.findFirst({
      where: { imageUrls: { array_contains: [url] } },
      select: { id: true },
    });
    if (!stillReferenced) {
      unreferenced.push(url);
    }
  }

  if (unreferenced.length > 0) {
    await deleteLocalUploadFiles(unreferenced);
  }
}

export async function createIssue(actorId, payload, { mine = false } = {}) {
  await validateIssueReferences(payload);
  await assertLocalUploadsNotClaimedByOtherIssue(payload.imageUrls ?? []);

  const id = generateIssueId();

  const created = await prisma.issue.create({
    data: {
      id,
      title: payload.title,
      description: sanitizeRichDescription(payload.description),
      system: payload.system,
      severity: payload.severity ?? 'Medium',
      status: payload.status ?? 'Open',
      reporter: actorId,
      assignee: payload.assignee,
      collaborators: payload.collaborators ?? [],
      supervisor: payload.supervisor ?? null,
      slaHours: payload.slaHours ?? 24,
      imageUrls: payload.imageUrls ?? [],
    },
    include: ISSUE_INCLUDE,
  });

  const [enriched] = await enrichCollaborators([created]);
  const stats = await computeIssueStats(mine && actorId ? buildMineIssueWhere(actorId) : {});

  return {
    issue: enriched,
    ...stats,
  };
}

export async function updateIssue(id, payload, actor, { mine = false } = {}) {
  const existing = await prisma.issue.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      reporter: true,
      assignee: true,
      supervisor: true,
      collaborators: true,
      imageUrls: true,
    },
  });

  if (!existing) {
    throw new AppError('Không tìm thấy issue', 404, 'ISSUE_NOT_FOUND');
  }

  if (existing.status === 'Closed') {
    throw new AppError('Issue đã đóng và bị khóa, không thể chỉnh sửa', 409, 'ISSUE_LOCKED');
  }

  if (!isIssueRelatedUser(existing, actor)) {
    throw new AppError(
      'Chỉ người liên quan hoặc BoD mới có quyền cập nhật issue này',
      403,
      'FORBIDDEN'
    );
  }

  await validateIssueReferences(payload);

  const nextImageUrls = payload.imageUrls ?? [];
  const oldUrls = Array.isArray(existing.imageUrls) ? existing.imageUrls : [];
  const oldUrlSet = new Set(oldUrls);
  const newlyAddedUrls = nextImageUrls.filter((url) => !oldUrlSet.has(url));
  await assertLocalUploadsNotClaimedByOtherIssue(newlyAddedUrls, id);

  const updated = await prisma.issue.update({
    where: { id },
    data: {
      title: payload.title,
      description: sanitizeRichDescription(payload.description),
      system: payload.system,
      severity: payload.severity ?? 'Medium',
      status: payload.status ?? 'Open',
      assignee: payload.assignee,
      collaborators: payload.collaborators ?? [],
      supervisor: payload.supervisor ?? null,
      slaHours: payload.slaHours ?? 24,
      imageUrls: nextImageUrls,
    },
    include: ISSUE_INCLUDE,
  });

  const nextUrlSet = new Set(nextImageUrls);
  const removedUrls = oldUrls.filter((url) => !nextUrlSet.has(url));
  if (removedUrls.length > 0) {
    await cleanupUnreferencedUploadFiles(removedUrls);
  }

  const actorId = typeof actor === 'string' ? actor : actor?.id || null;
  const [enriched] = await enrichCollaborators([updated]);
  const stats = await computeIssueStats(mine && actorId ? buildMineIssueWhere(actorId) : {});

  return {
    issue: enriched,
    ...stats,
  };
}

export async function deleteIssue(id, actor, { mine = false } = {}) {
  const existing = await prisma.issue.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      reporter: true,
      imageUrls: true,
    },
  });

  if (!existing) {
    throw new AppError('Không tìm thấy issue', 404, 'ISSUE_NOT_FOUND');
  }

  if (existing.status === 'Closed') {
    throw new AppError('Issue đã đóng và bị khóa, không thể xóa', 409, 'ISSUE_LOCKED');
  }

  if (actor.role !== 'BoD' && existing.reporter !== actor.id) {
    throw new AppError(
      'Bạn chỉ có thể xóa issue do mình báo cáo hoặc cần quyền BoD',
      403,
      'FORBIDDEN'
    );
  }

  await prisma.issue.delete({ where: { id } });

  if (Array.isArray(existing.imageUrls) && existing.imageUrls.length > 0) {
    await cleanupUnreferencedUploadFiles(existing.imageUrls);
  }

  const stats = await computeIssueStats(mine && actor?.id ? buildMineIssueWhere(actor.id) : {});

  return {
    message: 'Xóa issue thành công',
    id,
    ...stats,
  };
}
