import prisma from '../database/prisma.js';
import { AppError } from '../errors/AppError.js';

export async function requireActiveUser(req, res, next) {
  try {
    if (!req.user?.id) {
      return next(new AppError('Vui lòng đăng nhập để tiếp tục', 401, 'UNAUTHORIZED'));
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        role: true,
        status: true,
      },
    });

    if (!dbUser) {
      return next(new AppError('Vui lòng đăng nhập để tiếp tục', 401, 'UNAUTHORIZED'));
    }

    if (dbUser.status !== 'Active') {
      return next(new AppError('Tài khoản đã bị khóa hoặc không hoạt động', 403, 'ACCOUNT_INACTIVE'));
    }

    req.user.role = dbUser.role;
    return next();
  } catch (error) {
    return next(error);
  }
}
