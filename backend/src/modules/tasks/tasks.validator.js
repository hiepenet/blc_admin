import { z } from 'zod';

export const TASK_PRIORITY_VALUES = ['Low', 'Medium', 'High', 'Urgent'];
export const TASK_PRIORITY_GROUP_VALUES = ['all', 'high'];
export const TASK_DEPT_VALUES = ['IT', 'Sale', 'Finance', 'BoD'];
export const TASK_STATUS_VALUES = ['Draft', 'To_Do', 'In_Progress', 'Completed'];
export const TASK_TAB_VALUES = ['all', 'urgentDue', 'inProgress', 'pending', 'completed'];
export const TASK_SORT_BY_VALUES = [
  'id',
  'title',
  'status',
  'priority',
  'progress',
  'deadline',
  'createdAt',
  'updatedAt',
];
export const TASK_SORT_ORDER_VALUES = ['asc', 'desc'];

const emptyToUndefined = (val) => (val === '' || val === null ? undefined : val);

export function parseBooleanQuery(val) {
  if (val === undefined) return false;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (normalized === '') return false;
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  return val;
}

const mineBooleanField = z.preprocess(
  parseBooleanQuery,
  z.boolean({
    invalid_type_error: 'Tham số mine phải là giá trị boolean hợp lệ (true/false/1/0)',
  })
);

export const mineQuerySchema = z.object({
  mine: mineBooleanField,
});

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateOnlyString(value) {
  if (!DATE_ONLY_REGEX.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 1900 || y > 2999) return false;
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d
  );
}

function nullableTrimmedString(maxLen, label) {
  return z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return null;
      if (typeof val === 'string') {
        const trimmed = val.trim();
        return trimmed === '' ? null : trimmed;
      }
      return val;
    },
    z
      .string({ invalid_type_error: `${label} phải là chuỗi ký tự` })
      .max(maxLen, `${label} không được vượt quá ${maxLen} ký tự`)
      .nullable()
  );
}

function nullableDateOnlyString(label) {
  return z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return null;
      if (typeof val === 'string') {
        const trimmed = val.trim();
        return trimmed === '' ? null : trimmed;
      }
      return val;
    },
    z
      .string({ invalid_type_error: `${label} phải có định dạng YYYY-MM-DD` })
      .refine(isValidDateOnlyString, { message: `${label} không đúng định dạng ngày YYYY-MM-DD` })
      .nullable()
  );
}

export const listTasksQuerySchema = z.object({
  tab: z.preprocess(
    emptyToUndefined,
    z
      .enum(TASK_TAB_VALUES, {
        errorMap: () => ({ message: 'Tab lọc công việc không hợp lệ' }),
      })
      .default('all')
  ),
  type: z.preprocess(
    (val) => {
      if (typeof val !== 'string') return undefined;
      const trimmed = val.trim();
      return trimmed === '' || trimmed === 'all' ? undefined : trimmed;
    },
    z.string().max(50, 'Loại công việc không được vượt quá 50 ký tự').optional()
  ),
  priorityGroup: z.preprocess(
    emptyToUndefined,
    z
      .enum(TASK_PRIORITY_GROUP_VALUES, {
        errorMap: () => ({ message: 'Nhóm độ ưu tiên không hợp lệ' }),
      })
      .default('all')
  ),
  dept: z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return undefined;
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (trimmed === '' || trimmed.toLowerCase() === 'all') return undefined;
        return trimmed;
      }
      return val;
    },
    z
      .enum(TASK_DEPT_VALUES, {
        errorMap: () => ({ message: 'Bộ phận lọc không hợp lệ' }),
      })
      .optional()
  ),
  assignee: z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return undefined;
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (trimmed === '' || trimmed.toLowerCase() === 'all') return undefined;
        return trimmed;
      }
      return val;
    },
    z.string().trim().max(20, 'Mã nhân viên lọc không hợp lệ').optional()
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
  sortBy: z.preprocess(
    emptyToUndefined,
    z
      .enum(TASK_SORT_BY_VALUES, {
        errorMap: () => ({ message: 'Trường sắp xếp không hợp lệ' }),
      })
      .default('createdAt')
  ),
  sortOrder: z.preprocess(
    emptyToUndefined,
    z
      .enum(TASK_SORT_ORDER_VALUES, {
        errorMap: () => ({ message: 'Thứ tự sắp xếp không hợp lệ' }),
      })
      .default('desc')
  ),
  mine: mineBooleanField,
});

export const taskIdParamSchema = z.object({
  id: z
    .string({ required_error: 'Mã công việc không được để trống' })
    .trim()
    .min(1, 'Mã công việc không được để trống')
    .max(50, 'Mã công việc không hợp lệ'),
});

const taskPayloadSchema = z
  .object({
    title: z
      .string({ required_error: 'Tiêu đề công việc không được để trống' })
      .trim()
      .min(1, 'Tiêu đề công việc không được để trống')
      .max(255, 'Tiêu đề công việc không được vượt quá 255 ký tự'),
    type: z
      .string({ required_error: 'Loại công việc không được để trống' })
      .trim()
      .min(1, 'Loại công việc không được để trống')
      .max(50, 'Loại công việc không được vượt quá 50 ký tự'),
    priority: z.preprocess(
      emptyToUndefined,
      z
        .enum(TASK_PRIORITY_VALUES, {
          errorMap: () => ({ message: 'Độ ưu tiên không hợp lệ' }),
        })
        .default('Medium')
    ),
    description: z.preprocess(
      (val) => {
        if (val === '' || val === null || val === undefined) return null;
        if (typeof val === 'string') {
          const trimmed = val.trim();
          return trimmed === '' ? null : trimmed;
        }
        return val;
      },
      z
        .string({ invalid_type_error: 'Mô tả công việc phải là chuỗi ký tự' })
        .max(50000, 'Mô tả công việc không được vượt quá 50000 ký tự')
        .nullable()
    ),
    assignee: nullableTrimmedString(20, 'Người thực hiện'),
    supervisor: nullableTrimmedString(20, 'Người giám sát'),
    collaborators: z.preprocess(
      (val) => (val === null || val === undefined ? [] : val),
      z
        .array(
          z
            .string({ invalid_type_error: 'Mã người phối hợp phải là chuỗi ký tự' })
            .trim()
            .min(1, 'Mã người phối hợp không được để trống')
            .max(20, 'Mã người phối hợp không được vượt quá 20 ký tự')
        )
        .max(50, 'Tối đa 50 người phối hợp')
        .transform((arr) => [...new Set(arr)])
    ),
    startDate: nullableDateOnlyString('Ngày bắt đầu'),
    deadline: nullableDateOnlyString('Hạn hoàn thành'),
    duration: z.preprocess(
      (val) => {
        if (val === '' || val === null || val === undefined) return null;
        if (typeof val === 'string') {
          const trimmed = val.trim();
          if (trimmed === '') return null;
          return Number(trimmed);
        }
        return val;
      },
      z
        .number({ invalid_type_error: 'Thời gian dự kiến phải là số hợp lệ' })
        .finite('Thời gian dự kiến phải là số hữu hạn')
        .min(0, 'Thời gian dự kiến phải lớn hơn hoặc bằng 0')
        .max(100000, 'Thời gian dự kiến tối đa là 100000 giờ')
        .nullable()
    ),
    status: z.preprocess(
      emptyToUndefined,
      z
        .enum(TASK_STATUS_VALUES, {
          errorMap: () => ({ message: 'Trạng thái công việc không hợp lệ' }),
        })
        .default('Draft')
    ),
    progress: z.preprocess(
      (val) => (val === '' || val === null || val === undefined ? undefined : val),
      z.coerce
        .number({ invalid_type_error: 'Tiến độ phải là số nguyên từ 0 đến 100' })
        .int('Tiến độ phải là số nguyên')
        .min(0, 'Tiến độ tối thiểu là 0%')
        .max(100, 'Tiến độ tối đa là 100%')
        .optional()
    ),
  })
  .refine(
    (data) => !data.startDate || !data.deadline || data.deadline >= data.startDate,
    {
      message: 'Hạn hoàn thành phải lớn hơn hoặc bằng ngày bắt đầu',
      path: ['deadline'],
    }
  );

export const createTaskSchema = taskPayloadSchema;
export const updateTaskSchema = taskPayloadSchema;
