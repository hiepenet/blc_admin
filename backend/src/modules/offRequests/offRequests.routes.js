import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { requireActiveUser } from '../../middlewares/activeUser.middleware.js';
import * as offRequestsController from './offRequests.controller.js';

const router = Router();

router.use(authenticate, requireActiveUser);

router.get('/', offRequestsController.listOffRequests);
router.post('/', offRequestsController.createOffRequest);

router.get('/holidays', offRequestsController.listHolidays);
router.post('/holidays', offRequestsController.createHoliday);
router.delete('/holidays/:id', offRequestsController.deleteHoliday);

router.post('/:id/approve', offRequestsController.approveOffRequest);
router.post('/:id/reject', offRequestsController.rejectOffRequest);
router.post('/:id/cancel', offRequestsController.cancelOffRequest);

export default router;
