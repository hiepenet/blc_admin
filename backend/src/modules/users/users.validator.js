import { z } from 'zod';

export const DEPT_VALUES = ['IT', 'Sale', 'Finance', 'BoD'];
export const ROLE_VALUES = [
  'BoD',
  'Manager',
  'Dev',
  'Sale',
  'IT_Support',
  'Staff',
  'Finance',
  'Marketing',
];
export const STATUS_VALUES = ['Active', 'Locked'];
export const SORT_BY_VALUES = ['id', 'name', 'email', 'dept', 'role', 'status'];
export const SORT_ORDER_VALUES = ['asc', 'desc'];

const emptyToUndefined = (val) => (val === '' || val === null ? undefined : val);

export const listUsersQuerySchema = z.object({
  search: z.preprocess(
    (val) => {
      if (typeof val !== 'string') return undefined;
      const trimmed = val.trim();
      return trimmed === '' ? undefined : trimmed;
    },
    z.string().max(100, 'Từ khóa tìm kiếm tối đa 100 ký tự').optional()
  ),
  dept: z.preprocess(
    emptyToUndefined,
    z
      .enum(DEPT_VALUES, {
        errorMap: () => ({ message: 'Bộ phận lọc không hợp lệ' }),
      })
      .optional()
  ),
  status: z.preprocess(
    emptyToUndefined,
    z
      .enum(STATUS_VALUES, {
        errorMap: () => ({ message: 'Trạng thái lọc không hợp lệ' }),
      })
      .optional()
  ),
  page: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1, 'Số trang phải lớn hơn hoặc bằng 1').default(1)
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
      .enum(SORT_BY_VALUES, {
        errorMap: () => ({ message: 'Trường sắp xếp không hợp lệ' }),
      })
      .default('id')
  ),
  sortOrder: z.preprocess(
    emptyToUndefined,
    z
      .enum(SORT_ORDER_VALUES, {
        errorMap: () => ({ message: 'Thứ tự sắp xếp không hợp lệ' }),
      })
      .default('asc')
  ),
});

const baseUserFields = {
  name: z
    .string({ required_error: 'Họ và tên không được để trống' })
    .trim()
    .min(1, 'Họ và tên không được để trống')
    .max(100, 'Họ và tên không được vượt quá 100 ký tự'),
  email: z
    .string({ required_error: 'Email không được để trống' })
    .trim()
    .toLowerCase()
    .email('Email không đúng định dạng')
    .max(255, 'Email không được vượt quá 255 ký tự'),
  phone: z
    .string({ required_error: 'Số điện thoại không được để trống' })
    .trim()
    .min(6, 'Số điện thoại phải có ít nhất 6 ký tự')
    .max(20, 'Số điện thoại không được vượt quá 20 ký tự')
    .regex(/^[0-9+\s-]+$/, 'Số điện thoại chỉ được chứa chữ số, dấu +, - và khoảng trắng'),
  dept: z.enum(DEPT_VALUES, {
    errorMap: () => ({ message: 'Bộ phận không hợp lệ' }),
  }),
  role: z.enum(ROLE_VALUES, {
    errorMap: () => ({ message: 'Chức vụ không hợp lệ' }),
  }),
};

export const createUserSchema = z.object({
  ...baseUserFields,
  status: z
    .enum(STATUS_VALUES, {
      errorMap: () => ({ message: 'Trạng thái không hợp lệ' }),
    })
    .default('Active'),
});

export const updateUserSchema = z.object({
  ...baseUserFields,
  status: z.enum(STATUS_VALUES, {
    errorMap: () => ({ message: 'Trạng thái không hợp lệ' }),
  }),
});

export const updateUserStatusSchema = z.object({
  status: z.enum(STATUS_VALUES, {
    errorMap: () => ({ message: 'Trạng thái không hợp lệ' }),
  }),
});
