import prisma from '../../database/prisma.js';
import { AppError } from '../../errors/AppError.js';
import { hashPassword } from '../../utils/hash.js';

export const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  firstName: true,
  email: true,
  phone: true,
  dept: true,
  role: true,
  status: true,
  lastLoginTime: true,
  maxOffDays: true,
  github: true,
};

export function extractFirstName(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) return '';
  return trimmed.split(/\s+/)[0];
}

async function syncUserIdSequence(tx) {
  if (typeof tx.$executeRaw === 'function') {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('users_id_seq'))`;
    await tx.$executeRaw`
      SELECT setval(
        'users_id_seq',
        GREATEST(COALESCE((SELECT MAX(CAST(SUBSTRING("ID" FROM 5) AS INTEGER)) FROM users WHERE "ID" ~ '^BLC-[0-9]+$'), 0), 1),
        EXISTS (SELECT 1 FROM users WHERE "ID" ~ '^BLC-[0-9]+$')
      )
    `;
  } else {
    await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtext('users_id_seq'))`);
    await tx.$executeRawUnsafe(
      `SELECT setval('users_id_seq', GREATEST(COALESCE((SELECT MAX(CAST(SUBSTRING("ID" FROM 5) AS INTEGER)) FROM users WHERE "ID" ~ '^BLC-[0-9]+$'), 0), 1), EXISTS (SELECT 1 FROM users WHERE "ID" ~ '^BLC-[0-9]+$'))`
    );
  }
}

export async function listUsers({
  search,
  dept,
  status,
  page = 1,
  limit = 10,
  sortBy = 'id',
  sortOrder = 'asc',
} = {}) {
  const where = {};

  if (dept) {
    where.dept = dept;
  }

  if (status) {
    where.status = status;
  }

  if (search) {
    where.OR = [
      { id: { contains: search, mode: 'insensitive' } },
      { name: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search, mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;
  const orderBy = { [sortBy]: sortOrder };

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy,
      skip,
      take: limit,
      select: USER_PUBLIC_SELECT,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getNextEmployeeId() {
  let maxNum = 0;

  if (typeof prisma.$queryRaw === 'function') {
    const result = await prisma.$queryRaw`
      SELECT COALESCE(MAX(CAST(SUBSTRING("ID" FROM 5) AS INTEGER)), 0) AS max_num
      FROM users
      WHERE "ID" ~ '^BLC-[0-9]+$'
    `;

    if (Array.isArray(result) && result.length > 0 && result[0]?.max_num != null) {
      maxNum = Number(result[0].max_num) || 0;
    }
  } else {
    const users = await prisma.user.findMany({
      where: { id: { startsWith: 'BLC-' } },
      select: { id: true },
    });

    for (const user of users) {
      const match = /^BLC-(\d+)$/.exec(user.id);
      if (match) {
        const parsed = parseInt(match[1], 10);
        if (parsed > maxNum) {
          maxNum = parsed;
        }
      }
    }
  }

  return {
    nextId: `BLC-${String(maxNum + 1).padStart(3, '0')}`,
  };
}

export async function getUserById(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT,
  });

  if (!user) {
    throw new AppError('Không tìm thấy nhân viên', 404, 'USER_NOT_FOUND');
  }

  return user;
}

export async function createUser({ name, email, phone, dept, role, status = 'Active' }) {
  const trimmedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const trimmedPhone = phone.trim();

  const existingEmail = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existingEmail) {
    throw new AppError('Email đã tồn tại trong hệ thống', 409, 'EMAIL_ALREADY_EXISTS');
  }

  const hashedPhone = await hashPassword(trimmedPhone);

  try {
    return await prisma.$transaction(async (tx) => {
      await syncUserIdSequence(tx);

      return tx.user.create({
        data: {
          name: trimmedName,
          firstName: extractFirstName(trimmedName),
          email: normalizedEmail,
          phone: trimmedPhone,
          dept,
          role,
          status,
          maxOffDays: 12,
          hashPassword: hashedPhone,
        },
        select: USER_PUBLIC_SELECT,
      });
    });
  } catch (error) {
    if (error?.code === 'P2002') {
      const target = Array.isArray(error.meta?.target)
        ? error.meta.target.join(',').toLowerCase()
        : String(error.meta?.target || '').toLowerCase();
      if (!target || target.includes('email')) {
        throw new AppError('Email đã tồn tại trong hệ thống', 409, 'EMAIL_ALREADY_EXISTS');
      }
      throw new AppError('Dữ liệu nhân viên bị trùng lặp, vui lòng thử lại', 409, 'DUPLICATE_CONFLICT');
    }
    throw error;
  }
}

export async function updateUser(targetId, actorId, { name, email, phone, dept, role, status }) {
  const existingUser = await prisma.user.findUnique({
    where: { id: targetId },
    select: { id: true, email: true },
  });

  if (!existingUser) {
    throw new AppError('Không tìm thấy nhân viên', 404, 'USER_NOT_FOUND');
  }

  if (targetId === actorId && (status !== 'Active' || role !== 'BoD')) {
    throw new AppError(
      'Không thể tự khóa hoặc tự hạ quyền tài khoản của chính mình',
      400,
      'CANNOT_MODIFY_OWN_ACCESS'
    );
  }

  const trimmedName = name.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const trimmedPhone = phone.trim();

  const existingEmail = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existingEmail && existingEmail.id !== targetId) {
    throw new AppError('Email đã tồn tại trong hệ thống', 409, 'EMAIL_ALREADY_EXISTS');
  }

  try {
    return await prisma.user.update({
      where: { id: targetId },
      data: {
        name: trimmedName,
        firstName: extractFirstName(trimmedName),
        email: normalizedEmail,
        phone: trimmedPhone,
        dept,
        role,
        status,
      },
      select: USER_PUBLIC_SELECT,
    });
  } catch (error) {
    if (error?.code === 'P2002') {
      const target = Array.isArray(error.meta?.target)
        ? error.meta.target.join(',').toLowerCase()
        : String(error.meta?.target || '').toLowerCase();
      if (!target || target.includes('email')) {
        throw new AppError('Email đã tồn tại trong hệ thống', 409, 'EMAIL_ALREADY_EXISTS');
      }
      throw new AppError('Dữ liệu nhân viên bị trùng lặp, vui lòng thử lại', 409, 'DUPLICATE_CONFLICT');
    }
    throw error;
  }
}

export async function updateUserStatus(targetId, actorId, { status }) {
  const existingUser = await prisma.user.findUnique({
    where: { id: targetId },
    select: { id: true, status: true },
  });

  if (!existingUser) {
    throw new AppError('Không tìm thấy nhân viên', 404, 'USER_NOT_FOUND');
  }

  if (targetId === actorId && status !== 'Active') {
    throw new AppError(
      'Không thể tự khóa tài khoản của chính mình',
      400,
      'CANNOT_MODIFY_OWN_ACCESS'
    );
  }

  return prisma.user.update({
    where: { id: targetId },
    data: { status },
    select: USER_PUBLIC_SELECT,
  });
}
