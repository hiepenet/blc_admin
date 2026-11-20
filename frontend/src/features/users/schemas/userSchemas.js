import { z } from 'zod';

const DEPT_VALUES = ['BoD', 'IT', 'Sale', 'Finance'];
const ROLE_VALUES = [
  'BoD',
  'Manager',
  'Dev',
  'Sale',
  'IT_Support',
  'Staff',
  'Finance',
  'Marketing',
];
const STATUS_VALUES = ['Active', 'Locked'];

const userFieldsSchema = z.object({
  name: z
    .string({ required_error: 'Vui lòng nhập họ và tên' })
    .trim()
    .min(1, 'Vui lòng nhập họ và tên')
    .max(100, 'Họ và tên không được vượt quá 100 ký tự'),
  email: z
    .string({ required_error: 'Vui lòng nhập email' })
    .trim()
    .min(1, 'Vui lòng nhập email')
    .email('Email không hợp lệ')
    .max(255, 'Email không được vượt quá 255 ký tự'),
  phone: z
    .string({ required_error: 'Vui lòng nhập số điện thoại' })
    .trim()
    .min(6, 'Số điện thoại phải có ít nhất 6 ký tự')
    .max(20, 'Số điện thoại không được vượt quá 20 ký tự')
    .regex(/^[0-9+\s-]+$/, 'Số điện thoại chỉ được chứa chữ số, dấu +, dấu - và khoảng trắng'),
  dept: z.enum(DEPT_VALUES, {
    errorMap: () => ({ message: 'Vui lòng chọn bộ phận hợp lệ' }),
  }),
  role: z.enum(ROLE_VALUES, {
    errorMap: () => ({ message: 'Vui lòng chọn chức vụ hợp lệ' }),
  }),
  status: z.enum(STATUS_VALUES, {
    errorMap: () => ({ message: 'Vui lòng chọn trạng thái hợp lệ' }),
  }),
});

export const createUserSchema = userFieldsSchema;
export const updateUserSchema = userFieldsSchema;
