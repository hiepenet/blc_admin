import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { requireActiveUser } from '../../middlewares/activeUser.middleware.js';
import { AppError } from '../../errors/AppError.js';
import * as productivityController from './productivity.controller.js';

const router = Router();

router.use(authenticate, requireActiveUser);

// Guard: Chỉ tài khoản có role=BoD VÀ id=BLC-001 mới được truy cập
function requireBoDAdmin(req, res, next) {
  const user = req.user;
  if (user && user.role === 'BoD' && String(user.id || '').trim() === 'BLC-001') {
    return next();
  }
  return next(
    new AppError(
      'Chỉ tài khoản quản trị BoD (BLC-001) mới có quyền truy cập trang Năng suất',
      403,
      'FORBIDDEN'
    )
  );
}

router.get('/', requireBoDAdmin, productivityController.getLeaderboard);

export default router;
