import { z } from 'zod';

export const loginFormSchema = z.object({
  email: z
    .string({ required_error: 'Vui lòng nhập email' })
    .min(1, 'Vui lòng nhập email')
    .email('Email không đúng định dạng'),
  password: z
    .string({ required_error: 'Vui lòng nhập mật khẩu' })
    .min(1, 'Vui lòng nhập mật khẩu'),
});
