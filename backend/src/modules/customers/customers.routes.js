import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { requireActiveUser } from '../../middlewares/activeUser.middleware.js';
import * as customersController from './customers.controller.js';

const router = Router();

router.use(authenticate, requireActiveUser);

router.get('/options/sales', customersController.listSaleEmployees);
router.get('/options/banks', customersController.listVietQRBanks);
router.get('/', customersController.listCustomers);
router.get('/:bankAccount', customersController.getCustomerByBankAccount);
router.post('/', customersController.createCustomer);
router.put('/:bankAccount', customersController.updateCustomer);

export default router;
