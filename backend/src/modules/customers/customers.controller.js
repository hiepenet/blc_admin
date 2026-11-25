import {
  listCustomersQuerySchema,
  customerBankAccountParamSchema,
  createCustomerSchema,
  updateCustomerSchema,
} from './customers.validator.js';
import * as customersService from './customers.service.js';

export async function listCustomers(req, res, next) {
  try {
    const validatedQuery = listCustomersQuerySchema.parse(req.query);
    const { items, meta } = await customersService.listCustomers(validatedQuery, req.user);

    return res.status(200).json({
      success: true,
      data: { items },
      meta,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listSaleEmployees(req, res, next) {
  try {
    const items = await customersService.listSaleEmployees(req.user);

    return res.status(200).json({
      success: true,
      data: { items },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function listVietQRBanks(req, res, next) {
  try {
    customersService.assertCanAccessCustomersModule(req.user);
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const { items, source } = await customersService.listVietQRBanks({ forceRefresh });

    return res.status(200).json({
      success: true,
      data: { items },
      meta: { source },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getCustomerByBankAccount(req, res, next) {
  try {
    const { bankAccount } = customerBankAccountParamSchema.parse(req.params);
    const customer = await customersService.getCustomerByBankAccount(bankAccount, req.user);

    return res.status(200).json({
      success: true,
      data: { customer },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function createCustomer(req, res, next) {
  try {
    const validatedData = createCustomerSchema.parse(req.body);
    const { customer } = await customersService.createCustomer(req.user, validatedData);

    return res.status(201).json({
      success: true,
      data: { customer },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateCustomer(req, res, next) {
  try {
    const { bankAccount } = customerBankAccountParamSchema.parse(req.params);
    const validatedData = updateCustomerSchema.parse(req.body);
    const { customer } = await customersService.updateCustomer(
      bankAccount,
      req.user,
      validatedData
    );

    return res.status(200).json({
      success: true,
      data: { customer },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}
