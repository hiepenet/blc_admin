import jwt from 'jsonwebtoken';
import prisma from '../../database/prisma.js';
import { AppError } from '../../errors/AppError.js';
import { verifyPassword, hashPassword } from '../../utils/hash.js';
import { config } from '../../config/env.js';

export async function login({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  // Find user by email
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  // Generic error to prevent user enumeration
  if (!user) {
    throw new AppError('Email hoặc mật khẩu không chính xác', 401, 'INVALID_CREDENTIALS');
  }

  // Check account status
  if (user.status !== 'Active') {
    throw new AppError('Tài khoản đã bị khóa hoặc không hoạt động', 403, 'ACCOUNT_INACTIVE');
  }

  // Verify password (against stored hash)
  const isMatch = await verifyPassword(password, user.hashPassword);
  if (!isMatch) {
    throw new AppError('Email hoặc mật khẩu không chính xác', 401, 'INVALID_CREDENTIALS');
  }

  // Update Last_Login_Time
  const updatedUser = await prisma.user.update({
    where: { id: user.id },
    data: {
      lastLoginTime: new Date(),
    },
    select: {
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
    },
  });

  // Ensure password hash is never leaked
  const sanitizedUser = { ...updatedUser };
  delete sanitizedUser.hashPassword;
  delete sanitizedUser.HashPassword;

  // Sign JWT
  const token = jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      dept: user.dept,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );

  return {
    user: sanitizedUser,
    token,
  };
}

export async function getCurrentUser(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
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
    },
  });

  if (!user) {
    throw new AppError('Không tìm thấy người dùng', 404, 'USER_NOT_FOUND');
  }

  if (user.status !== 'Active') {
    throw new AppError('Tài khoản đã bị khóa hoặc không hoạt động', 403, 'ACCOUNT_INACTIVE');
  }

  return user;
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      status: true,
      hashPassword: true,
    },
  });

  if (!user) {
    throw new AppError('Không tìm thấy người dùng', 404, 'USER_NOT_FOUND');
  }

  if (user.status !== 'Active') {
    throw new AppError('Tài khoản đã bị khóa hoặc không hoạt động', 403, 'ACCOUNT_INACTIVE');
  }

  const isMatch = await verifyPassword(currentPassword, user.hashPassword);
  if (!isMatch) {
    throw new AppError('Mật khẩu hiện tại không chính xác', 400, 'INVALID_CURRENT_PASSWORD');
  }

  const newHashPassword = await hashPassword(newPassword);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      hashPassword: newHashPassword,
    },
    select: {
      id: true,
    },
  });

  return {
    message: 'Đổi mật khẩu thành công',
  };
}
