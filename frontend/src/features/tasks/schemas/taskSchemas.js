import { z } from 'zod';
import { formatYmdToDMY, isValidYmd } from '../constants/taskOptions.js';

const PRIORITY_VALUES = ['Low', 'Medium', 'High', 'Urgent'];
const STATUS_VALUES = ['Draft', 'To_Do', 'In_Progress', 'Completed'];

const optionalDateField = z
  .string()
  .optional()
  .default('')
  .refine((val) => !val || isValidYmd(val), {
    message: 'Ngày không hợp lệ (định dạng dd/mm/yyyy)',
  });

const baseTaskFormSchema = z.object({
  title: z
    .string({ required_error: 'Vui lòng nhập tiêu đề công việc' })
    .trim()
    .min(1, 'Vui lòng nhập tiêu đề công việc')
    .max(255, 'Tiêu đề công việc không được vượt quá 255 ký tự'),
  type: z
    .string({ required_error: 'Vui lòng chọn loại công việc' })
    .trim()
    .min(1, 'Vui lòng chọn loại công việc'),
  priority: z.enum(PRIORITY_VALUES, {
    errorMap: () => ({ message: 'Vui lòng chọn độ ưu tiên hợp lệ' }),
  }),
  description: z
    .string()
    .max(50000, 'Mô tả công việc không được vượt quá 50000 ký tự')
    .optional()
    .default(''),
  assignee: z.string().optional().default(''),
  supervisor: z.string().optional().default(''),
  collaborators: z.array(z.string()).optional().default([]),
  startDate: optionalDateField,
  deadline: optionalDateField,
  duration: z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return null;
      return Number(val);
    },
    z
      .number({ invalid_type_error: 'Thời gian dự kiến phải là số hợp lệ' })
      .finite('Thời gian dự kiến phải là số hợp lệ')
      .min(0, 'Thời gian dự kiến phải lớn hơn hoặc bằng 0')
      .max(100000, 'Thời gian dự kiến tối đa là 100000 giờ')
      .nullable()
  ),
  status: z.enum(STATUS_VALUES, {
    errorMap: () => ({ message: 'Vui lòng chọn trạng thái hợp lệ' }),
  }),
  progress: z.coerce
    .number({ invalid_type_error: 'Tiến độ phải là số hợp lệ' })
    .int('Tiến độ phải là số nguyên')
    .min(0, 'Tiến độ từ 0 đến 100%')
    .max(100, 'Tiến độ từ 0 đến 100%'),
});

export function buildMinDeadlineErrorMessage(minDeadlineYmd, isEdit = false) {
  const basis = isEdit ? 'ngày bắt đầu + số giờ dự kiến' : 'ngày hiện tại + số giờ dự kiến';
  return `Hạn hoàn thành không được nhỏ hơn ${formatYmdToDMY(minDeadlineYmd)} (${basis})`;
}

export function buildTaskFormSchema(minDeadlineYmd = '', { isEdit = false } = {}) {
  return baseTaskFormSchema.superRefine((data, ctx) => {
    if (!data.deadline || !isValidYmd(data.deadline)) {
      return;
    }

    if (minDeadlineYmd && isValidYmd(minDeadlineYmd) && data.deadline < minDeadlineYmd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: buildMinDeadlineErrorMessage(minDeadlineYmd, isEdit),
        path: ['deadline'],
      });
      return;
    }

    if (data.startDate && isValidYmd(data.startDate) && data.deadline < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Hạn hoàn thành phải lớn hơn hoặc bằng ngày bắt đầu',
        path: ['deadline'],
      });
    }
  });
}

export const taskFormSchema = buildTaskFormSchema();
