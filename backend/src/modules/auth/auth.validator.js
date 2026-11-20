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
