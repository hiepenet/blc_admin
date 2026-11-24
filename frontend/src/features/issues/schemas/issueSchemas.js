import { z } from 'zod';

const SEVERITY_VALUES = ['Low', 'Medium', 'High', 'Critical'];
const STATUS_VALUES = ['Open', 'In_Progress', 'Review', 'Fix', 'Closed'];

export const issueFormSchema = z.object({
  title: z
    .string({ required_error: 'Vui lòng nhập tiêu đề lỗi' })
    .trim()
    .min(1, 'Vui lòng nhập tiêu đề lỗi')
    .max(255, 'Tiêu đề lỗi không được vượt quá 255 ký tự'),
  description: z
    .string()
    .max(50000, 'Mô tả lỗi không được vượt quá 50000 ký tự')
    .optional()
    .default(''),
  system: z
    .string({ required_error: 'Vui lòng chọn hệ thống - hạng mục' })
    .trim()
    .min(1, 'Vui lòng chọn hệ thống - hạng mục'),
  severity: z.enum(SEVERITY_VALUES, {
    errorMap: () => ({ message: 'Vui lòng chọn mức độ nghiêm trọng hợp lệ' }),
  }),
  status: z.enum(STATUS_VALUES, {
    errorMap: () => ({ message: 'Vui lòng chọn trạng thái hợp lệ' }),
  }),
  assignee: z
    .string({ required_error: 'Vui lòng chọn người xử lý' })
    .trim()
    .min(1, 'Vui lòng chọn người xử lý'),
  supervisor: z.string().optional().default(''),
  collaborators: z.array(z.string()).optional().default([]),
  slaHours: z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return 24;
      return Number(val);
    },
    z
      .number({ invalid_type_error: 'SLA xử lý phải là số hợp lệ' })
      .finite('SLA xử lý phải là số hợp lệ')
      .min(0, 'SLA xử lý phải lớn hơn hoặc bằng 0')
      .max(10000, 'SLA xử lý tối đa là 10000 giờ')
  ),
  imageUrls: z
    .array(z.string())
    .max(3, 'Chỉ được đính kèm tối đa 3 ảnh minh chứng')
    .optional()
    .default([]),
});
