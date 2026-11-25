import {
  listOffRequestsQuerySchema,
  offRequestIdParamSchema,
  holidayIdParamSchema,
  createOffRequestSchema,
  createHolidaySchema,
} from './offRequests.validator.js';
import * as offRequestsService from './offRequests.service.js';

export async function listOffRequests(req, res, next) {
  try {
    const validatedQuery = listOffRequestsQuerySchema.parse(req.query);
    const { items, leaveSummary, holidays, meta } = await offRequestsService.listOffRequests(
      validatedQuery,
      req.user
    );

    return res.status(200).json({
      success: true,
      data: {
        items,
        leaveSummary,
        holidays,
      },
      meta,
    });
  } catch (error) {
    return next(error);
  }
}

export async function createOffRequest(req, res, next) {
  try {
    const validatedData = createOffRequestSchema.parse(req.body);
    const { request, leaveSummary } = await offRequestsService.createOffRequest(
      req.user,
      validatedData
    );

    return res.status(201).json({
      success: true,
      data: {
        request,
        leaveSummary,
      },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function approveOffRequest(req, res, next) {
  try {
    const { id } = offRequestIdParamSchema.parse(req.params);
    const { request, leaveSummary } = await offRequestsService.approveOffRequest(id, req.user);

    return res.status(200).json({
      success: true,
      data: {
        request,
        leaveSummary,
      },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function rejectOffRequest(req, res, next) {
  try {
    const { id } = offRequestIdParamSchema.parse(req.params);
    const { request, leaveSummary } = await offRequestsService.rejectOffRequest(id, req.user);

    return res.status(200).json({
      success: true,
      data: {
        request,
        leaveSummary,
      },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function cancelOffRequest(req, res, next) {
  try {
    const { id } = offRequestIdParamSchema.parse(req.params);
    const { request, leaveSummary } = await offRequestsService.cancelOffRequest(id, req.user);

    return res.status(200).json({
      success: true,
      data: {
        request,
        leaveSummary,
      },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function listHolidays(req, res, next) {
  try {
    const items = await offRequestsService.listHolidays();

    return res.status(200).json({
      success: true,
      data: { items },
      meta: { total: items.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function createHoliday(req, res, next) {
  try {
    if (req.user?.role !== 'BoD') {
      const holiday = await offRequestsService.createHoliday(req.user, {});
      return res.status(201).json({ success: true, data: { holiday }, meta: {} });
    }
    const validatedData = createHolidaySchema.parse(req.body);
    const holiday = await offRequestsService.createHoliday(req.user, validatedData);

    return res.status(201).json({
      success: true,
      data: { holiday },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteHoliday(req, res, next) {
  try {
    const { id } = holidayIdParamSchema.parse(req.params);
    const result = await offRequestsService.deleteHoliday(id, req.user);

    return res.status(200).json({
      success: true,
      data: result,
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}
