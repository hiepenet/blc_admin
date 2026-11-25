import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { requireActiveUser } from '../../middlewares/activeUser.middleware.js';
import * as dashboardController from './dashboard.controller.js';

const router = Router();

router.use(authenticate, requireActiveUser);

router.get('/summary', dashboardController.getDashboardSummary);
router.get('/notifications', dashboardController.getNotifications);
router.post('/tasks/:id/approve', dashboardController.approvePendingTask);

export default router;
