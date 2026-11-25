import * as productivityService from './productivity.service.js';

function sendSuccess(res, data, status = 200) {
  return res.status(status).json({
    success: true,
    data,
    meta: {
      generatedAt: new Date().toISOString(),
      timezone: 'Asia/Ho_Chi_Minh',
    },
  });
}

export async function getLeaderboard(req, res, next) {
  try {
    const result = await productivityService.getProductivityLeaderboard(req.user, req.query);
    return sendSuccess(res, result);
  } catch (error) {
    return next(error);
  }
}
