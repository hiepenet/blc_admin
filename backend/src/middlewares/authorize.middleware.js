import prisma from '../database/prisma.js';
import { AppError } from '../errors/AppError.js';

export function authorize(...allowedRoles) {
  return async (req, res, next) => {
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

      if (!allowedRoles.includes(dbUser.role)) {
        return next(new AppError('Bạn không có quyền thực hiện thao tác này', 403, 'FORBIDDEN'));
      }

      req.user.role = dbUser.role;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
