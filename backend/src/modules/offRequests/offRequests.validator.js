import { z } from 'zod';

export const OFF_DATETIME_VALUES = ['Full', 'Morning', 'Afternoon', 'Multi'];
export const OFF_REQUEST_STATUS_VALUES = ['Waiting', 'Approved', 'Reject', 'Delete'];
export const OFF_REQUEST_STATUS_FILTER_VALUES = ['all', ...OFF_REQUEST_STATUS_VALUES];
export const OFF_REASON_CATEGORY_VALUES = [
  'Ốm đau',
  'Việc cá nhân/gia đình',
  'Khám chữa bệnh',
  'Du lịch',
  'Khác',
];

const emptyToUndefined = (val) => (val === '' || val === null ? undefined : val);

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateOnlyString(value) {
  if (typeof value !== 'string' || !DATE_ONLY_REGEX.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1900 || y > 2999) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

function getCalendarSpanDays(fromYmd, toYmd) {
  const [y1, m1, d1] = fromYmd.split('-').map(Number);
  const [y2, m2, d2] = toYmd.split('-').map(Number);
  const startMs = Date.UTC(y1, m1 - 1, d1);
  const endMs = Date.UTC(y2, m2 - 1, d2);
  return Math.round((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1;
}

export const listOffRequestsQuerySchema = z.object({
  status: z.preprocess(
    emptyToUndefined,
    z
      .enum(OFF_REQUEST_STATUS_FILTER_VALUES, {
        errorMap: () => ({ message: 'Trạng thái lọc không hợp lệ' }),
      })
      .default('all')
  ),
  search: z.preprocess(
    (val) => {
      if (typeof val !== 'string') return undefined;
      const trimmed = val.trim();
      return trimmed === '' ? undefined : trimmed;
    },
    z.string().max(100, 'Từ khóa tìm kiếm tối đa 100 ký tự').optional()
  ),
  page: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number()
      .int()
      .min(1, 'Số trang phải lớn hơn hoặc bằng 1')
      .max(10000, 'Số trang tối đa là 10000')
      .default(1)
  ),
  limit: z.preprocess(
    emptyToUndefined,
    z.coerce
      .number()
      .int()
      .min(1, 'Số dòng tối thiểu là 1')
      .max(100, 'Số dòng tối đa là 100')
      .default(10)
  ),
});

export const offRequestIdParamSchema = z.object({
  id: z
    .string({ required_error: 'Mã yêu cầu nghỉ phép không được để trống' })
    .trim()
    .min(1, 'Mã yêu cầu nghỉ phép không được để trống')
    .max(50, 'Mã yêu cầu nghỉ phép không hợp lệ'),
});

export const holidayIdParamSchema = z.object({
  id: z
    .string({ required_error: 'Mã ngày nghỉ lễ không được để trống' })
    .trim()
    .min(1, 'Mã ngày nghỉ lễ không được để trống')
    .max(50, 'Mã ngày nghỉ lễ không hợp lệ'),
});

export const createOffRequestSchema = z
  .object({
    offDatetime: z.enum(OFF_DATETIME_VALUES, {
      errorMap: () => ({ message: 'Loại thời gian nghỉ không hợp lệ' }),
    }),
    fromDate: z
      .string({ required_error: 'Ngày bắt đầu nghỉ không được để trống' })
      .trim()
      .refine(isValidDateOnlyString, {
        message: 'Ngày bắt đầu nghỉ phải có định dạng YYYY-MM-DD hợp lệ',
      }),
    toDate: z.preprocess(
      (val) => {
        if (val === '' || val === null || val === undefined) return undefined;
        return typeof val === 'string' ? val.trim() : val;
      },
      z
        .string()
        .refine(isValidDateOnlyString, {
          message: 'Ngày kết thúc nghỉ phải có định dạng YYYY-MM-DD hợp lệ',
        })
        .optional()
    ),
    reasonCategory: z.preprocess(
      emptyToUndefined,
      z
        .enum(OFF_REASON_CATEGORY_VALUES, {
          errorMap: () => ({ message: 'Nhóm lý do nghỉ không hợp lệ' }),
        })
        .optional()
    ),
    customReason: z.preprocess(
      (val) => (val === null || val === undefined ? '' : typeof val === 'string' ? val.trim() : val),
      z.string().max(1000, 'Lý do chi tiết không được vượt quá 1000 ký tự').default('')
    ),
    reason: z.preprocess(
      (val) => (val === null || val === undefined ? '' : typeof val === 'string' ? val.trim() : val),
      z.string().max(1000, 'Lý do nghỉ không được vượt quá 1000 ký tự').default('')
    ),
  })
  .superRefine((data, ctx) => {
    const resolvedToDate = data.offDatetime === 'Multi' ? data.toDate || data.fromDate : data.fromDate;

    if (data.offDatetime === 'Multi') {
      if (resolvedToDate < data.fromDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Ngày kết thúc nghỉ phải lớn hơn hoặc bằng ngày bắt đầu',
          path: ['toDate'],
        });
      } else if (getCalendarSpanDays(data.fromDate, resolvedToDate) > 60) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Khoảng thời gian xin nghỉ tối đa 60 ngày một lần',
          path: ['toDate'],
        });
      }
    }

    if (data.reasonCategory === 'Khác') {
      if (!data.customReason && !data.reason) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Vui lòng nhập lý do cụ thể khi chọn Khác',
          path: ['customReason'],
        });
      }
    } else if (!data.reasonCategory && !data.reason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Vui lòng chọn hoặc nhập lý do nghỉ',
        path: ['reasonCategory'],
      });
    }
  })
  .transform((data) => {
    const toDate = data.offDatetime === 'Multi' ? data.toDate || data.fromDate : data.fromDate;
    let finalReason = '';
    if (data.reasonCategory === 'Khác') {
      finalReason = data.customReason ? `Khác: ${data.customReason}` : data.reason;
    } else if (data.reasonCategory) {
      finalReason = data.reasonCategory;
    } else {
      finalReason = data.reason;
    }
    return {
      offDatetime: data.offDatetime,
      fromDate: data.fromDate,
      toDate,
      reasonCategory: data.reasonCategory ?? null,
      customReason: data.customReason,
      reason: finalReason.trim(),
    };
  });

export const createHolidaySchema = z
  .object({
    name: z
      .string({ required_error: 'Tên kỳ nghỉ lễ không được để trống' })
      .trim()
      .min(1, 'Tên kỳ nghỉ lễ không được để trống')
      .max(255, 'Tên kỳ nghỉ lễ không được vượt quá 255 ký tự'),
    fromDate: z
      .string({ required_error: 'Từ ngày không được để trống' })
      .trim()
      .refine(isValidDateOnlyString, {
        message: 'Từ ngày phải có định dạng YYYY-MM-DD hợp lệ',
      }),
    toDate: z.preprocess(
      (val) => {
        if (val === '' || val === null || val === undefined) return undefined;
        return typeof val === 'string' ? val.trim() : val;
      },
      z
        .string()
        .refine(isValidDateOnlyString, {
          message: 'Đến ngày phải có định dạng YYYY-MM-DD hợp lệ',
        })
        .optional()
    ),
  })
  .superRefine((data, ctx) => {
    const resolvedToDate = data.toDate || data.fromDate;
    if (resolvedToDate < data.fromDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Đến ngày phải lớn hơn hoặc bằng Từ ngày',
        path: ['toDate'],
      });
    }
  })
  .transform((data) => ({
    name: data.name,
    fromDate: data.fromDate,
    toDate: data.toDate || data.fromDate,
  }));
