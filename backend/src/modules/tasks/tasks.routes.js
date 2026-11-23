import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { requireActiveUser } from '../../middlewares/activeUser.middleware.js';
import * as tasksController from './tasks.controller.js';

const router = Router();

router.use(authenticate, requireActiveUser);

router.get('/', tasksController.listTasks);
router.get('/options/types', tasksController.listTaskTypes);
router.get('/options/employees', tasksController.listTaskEmployees);
router.get('/:id', tasksController.getTaskById);
router.post('/', tasksController.createTask);
router.put('/:id', tasksController.updateTask);
router.delete('/:id', tasksController.deleteTask);

export default router;
