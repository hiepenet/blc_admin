import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/authorize.middleware.js';
import * as usersController from './users.controller.js';

const router = Router();

router.use(authenticate, authorize('BoD'));

router.get('/', usersController.listUsers);
router.get('/next-id', usersController.getNextId);
router.get('/:id', usersController.getUserById);
router.post('/', usersController.createUser);
router.put('/:id', usersController.updateUser);
router.patch('/:id/status', usersController.updateUserStatus);

export default router;
