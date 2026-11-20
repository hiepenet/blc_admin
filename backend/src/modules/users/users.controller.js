import {
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
} from './users.validator.js';
import * as usersService from './users.service.js';

export async function listUsers(req, res, next) {
  try {
    const validatedQuery = listUsersQuerySchema.parse(req.query);
    const { items, meta } = await usersService.listUsers(validatedQuery);

    return res.status(200).json({
      success: true,
      data: { items },
      meta,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getNextId(req, res, next) {
  try {
    const data = await usersService.getNextEmployeeId();

    return res.status(200).json({
      success: true,
      data,
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function getUserById(req, res, next) {
  try {
    const user = await usersService.getUserById(req.params.id);

    return res.status(200).json({
      success: true,
      data: { user },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function createUser(req, res, next) {
  try {
    const validatedData = createUserSchema.parse(req.body);
    const user = await usersService.createUser(validatedData);

    return res.status(201).json({
      success: true,
      data: { user },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateUser(req, res, next) {
  try {
    const validatedData = updateUserSchema.parse(req.body);
    const user = await usersService.updateUser(req.params.id, req.user.id, validatedData);

    return res.status(200).json({
      success: true,
      data: { user },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateUserStatus(req, res, next) {
  try {
    const validatedData = updateUserStatusSchema.parse(req.body);
    const user = await usersService.updateUserStatus(req.params.id, req.user.id, validatedData);

    return res.status(200).json({
      success: true,
      data: { user },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}
