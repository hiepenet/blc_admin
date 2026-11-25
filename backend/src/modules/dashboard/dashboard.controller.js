import { approveTaskParamSchema } from './dashboard.validator.js';
import * as dashboardService from './dashboard.service.js';

export async function getDashboardSummary(req, res, next) {
  try {
    const data = await dashboardService.getDashboardSummary(req.user);

    return res.status(200).json({
      success: true,
      data,
      meta: {
        generatedAt: new Date().toISOString(),
        timezone: 'Asia/Ho_Chi_Minh',
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getNotifications(req, res, next) {
  try {
    const result = await dashboardService.getUserNotifications(req.user);

    return res.status(200).json({
      success: true,
      data: { items: result.items },
      meta: result.meta,
    });
  } catch (error) {
    return next(error);
  }
}

export async function approvePendingTask(req, res, next) {
  try {
    const { id } = approveTaskParamSchema.parse(req.params);
    const data = await dashboardService.approvePendingTask(id, req.user);

    return res.status(200).json({
      success: true,
      data,
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}
