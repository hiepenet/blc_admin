import { z } from 'zod';

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email không được để trống' })
    .email('Email không đúng định dạng')
    .trim(),
  password: z
    .string({ required_error: 'Mật khẩu không được để trống' })
    .min(1, 'Mật khẩu không được để trống'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Vui lòng nhập mật khẩu hiện tại' })
      .min(1, 'Vui lòng nhập mật khẩu hiện tại'),
    newPassword: z
      .string({ required_error: 'Vui lòng nhập mật khẩu mới' })
      .min(6, 'Mật khẩu mới phải có ít nhất 6 ký tự')
      .max(72, 'Mật khẩu mới không được vượt quá 72 ký tự'),
    confirmPassword: z
      .string({ required_error: 'Vui lòng xác nhận mật khẩu mới' })
      .min(1, 'Vui lòng xác nhận mật khẩu mới'),
  })
  .refine((data) => data.confirmPassword === data.newPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'Mật khẩu mới không được trùng với mật khẩu hiện tại',
    path: ['newPassword'],
  });
