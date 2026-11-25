import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { requireActiveUser } from '../../middlewares/activeUser.middleware.js';
import * as productivityController from './productivity.controller.js';

const router = Router();

router.use(authenticate, requireActiveUser);

router.get('/', productivityController.getLeaderboard);

export default router;
