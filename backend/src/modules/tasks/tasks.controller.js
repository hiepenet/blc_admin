import {
  listTasksQuerySchema,
  mineQuerySchema,
  taskIdParamSchema,
  createTaskSchema,
  updateTaskSchema,
} from './tasks.validator.js';
import * as tasksService from './tasks.service.js';

export async function listTasks(req, res, next) {
  try {
    const validatedQuery = listTasksQuerySchema.parse(req.query);
    const { items, meta } = await tasksService.listTasks(validatedQuery, req.user.id);

    return res.status(200).json({
      success: true,
      data: { items },
      meta,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listTaskTypes(req, res, next) {
  try {
    const items = await tasksService.listTaskTypes();

    return res.status(200).json({
      success: true,
      data: { items },
      meta: { total: items.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function listTaskEmployees(req, res, next) {
  try {
    const items = await tasksService.listTaskEmployees();

    return res.status(200).json({
      success: true,
      data: { items },
      meta: { total: items.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getTaskById(req, res, next) {
  try {
    const { id } = taskIdParamSchema.parse(req.params);
    const task = await tasksService.getTaskById(id, req.user);

    return res.status(200).json({
      success: true,
      data: { task },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function createTask(req, res, next) {
  try {
    const { mine } = mineQuerySchema.parse(req.query);
    const validatedData = createTaskSchema.parse(req.body);
    const { task, counts } = await tasksService.createTask(req.user.id, validatedData, { mine });

    return res.status(201).json({
      success: true,
      data: { task },
      meta: { counts },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateTask(req, res, next) {
  try {
    const { id } = taskIdParamSchema.parse(req.params);
    const { mine } = mineQuerySchema.parse(req.query);
    const validatedData = updateTaskSchema.parse(req.body);
    const { task, counts } = await tasksService.updateTask(id, validatedData, req.user, { mine });

    return res.status(200).json({
      success: true,
      data: { task },
      meta: { counts },
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteTask(req, res, next) {
  try {
    const { id } = taskIdParamSchema.parse(req.params);
    const { mine } = mineQuerySchema.parse(req.query);
    const { message, id: deletedId, counts } = await tasksService.deleteTask(id, req.user, { mine });

    return res.status(200).json({
      success: true,
      data: { message, id: deletedId },
      meta: { counts },
    });
  } catch (error) {
    return next(error);
  }
}
