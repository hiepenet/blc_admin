import { z } from 'zod';
import { parseBooleanQuery, mineQuerySchema } from '../tasks/tasks.validator.js';

export { parseBooleanQuery, mineQuerySchema };

export const ISSUE_SEVERITY_VALUES = ['Low', 'Medium', 'High', 'Critical'];
export const ISSUE_STATUS_VALUES = ['Open', 'In_Progress', 'Review', 'Fix', 'Closed'];
export const ISSUE_STATUS_GROUP_VALUES = ['all', 'open', 'inProgress', 'unresolved', 'resolved'];
export const ISSUE_SYSTEM_GROUP_VALUES = [
  'all',
  'core',
  'eInvoice',
  'attendance',
  'mobileApp',
  'web',
];
export const ISSUE_SORT_BY_VALUES = [
  'id',
  'title',
  'system',
  'severity',
  'status',
  'reportedAt',
  'updatedAt',
  'slaHours',
];
export const ISSUE_SORT_ORDER_VALUES = ['asc', 'desc'];

const SAFE_LOCAL_UPLOAD_URL_REGEX =
  /^\/api\/v1\/issues\/uploads\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|gif|webp)$/;

export const SAFE_IMAGE_URL_REGEX =
  /^(?:\/api\/v1\/issues\/uploads\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(?:jpg|png|gif|webp)|https?:\/\/[^\s<>"'`\\]+)$/i;

function isSafeImageUrl(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 500) {
    return false;
  }
  if (SAFE_LOCAL_UPLOAD_URL_REGEX.test(value)) {
    return true;
  }
  if (/^https?:\/\//i.test(value) && SAFE_IMAGE_URL_REGEX.test(value)) {
    try {
      const parsed = new URL(value);
      return (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        parsed.hostname.length > 0
      );
    } catch {
      return false;
    }
  }
  return false;
}

const emptyToUndefined = (val) => (val === '' || val === null ? undefined : val);

const mineBooleanField = z.preprocess(
  parseBooleanQuery,
  z.boolean({
    invalid_type_error: 'Tham số mine phải là giá trị boolean hợp lệ (true/false/1/0)',
  })
);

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

export const listIssuesQuerySchema = z.object({
  statusGroup: z.preprocess(
    emptyToUndefined,
    z
      .enum(ISSUE_STATUS_GROUP_VALUES, {
        errorMap: () => ({ message: 'Nhóm trạng thái không hợp lệ' }),
      })
      .default('all')
  ),
  systemGroup: z.preprocess(
    emptyToUndefined,
    z
      .enum(ISSUE_SYSTEM_GROUP_VALUES, {
        errorMap: () => ({ message: 'Nhóm hệ thống không hợp lệ' }),
      })
      .default('all')
  ),
  severity: z.preprocess(
    (val) => (val === '' || val === null || val === 'all' ? undefined : val),
    z
      .enum(ISSUE_SEVERITY_VALUES, {
        errorMap: () => ({ message: 'Mức độ nghiêm trọng không hợp lệ' }),
      })
      .optional()
  ),
  status: z.preprocess(
    (val) => (val === '' || val === null || val === 'all' ? undefined : val),
    z
      .enum(ISSUE_STATUS_VALUES, {
        errorMap: () => ({ message: 'Trạng thái issue không hợp lệ' }),
      })
      .optional()
  ),
  system: z.preprocess(
    (val) => {
      if (typeof val !== 'string') return undefined;
      const trimmed = val.trim();
      return trimmed === '' || trimmed === 'all' ? undefined : trimmed;
    },
    z.string().max(50, 'Hệ thống không được vượt quá 50 ký tự').optional()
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
      .enum(ISSUE_SORT_BY_VALUES, {
        errorMap: () => ({ message: 'Trường sắp xếp không hợp lệ' }),
      })
      .default('reportedAt')
  ),
  sortOrder: z.preprocess(
    emptyToUndefined,
    z
      .enum(ISSUE_SORT_ORDER_VALUES, {
        errorMap: () => ({ message: 'Thứ tự sắp xếp không hợp lệ' }),
      })
      .default('desc')
  ),
  mine: mineBooleanField,
});

export const issueIdParamSchema = z.object({
  id: z
    .string({ required_error: 'Mã issue không được để trống' })
    .trim()
    .min(1, 'Mã issue không được để trống')
    .max(50, 'Mã issue không hợp lệ'),
});

const issuePayloadSchema = z.object({
  title: z
    .string({ required_error: 'Tiêu đề sự cố không được để trống' })
    .trim()
    .min(1, 'Tiêu đề sự cố không được để trống')
    .max(255, 'Tiêu đề sự cố không được vượt quá 255 ký tự'),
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
      .string({ invalid_type_error: 'Mô tả sự cố phải là chuỗi ký tự' })
      .max(50000, 'Mô tả sự cố không được vượt quá 50000 ký tự')
      .nullable()
  ),
  system: z
    .string({ required_error: 'Vui lòng chọn hệ thống' })
    .trim()
    .min(1, 'Vui lòng chọn hệ thống')
    .max(50, 'Hệ thống không được vượt quá 50 ký tự'),
  severity: z.preprocess(
    emptyToUndefined,
    z
      .enum(ISSUE_SEVERITY_VALUES, {
        errorMap: () => ({ message: 'Mức độ nghiêm trọng không hợp lệ' }),
      })
      .default('Medium')
  ),
  status: z.preprocess(
    emptyToUndefined,
    z
      .enum(ISSUE_STATUS_VALUES, {
        errorMap: () => ({ message: 'Trạng thái sự cố không hợp lệ' }),
      })
      .default('Open')
  ),
  assignee: z
    .string({
      required_error: 'Vui lòng chọn người xử lý',
      invalid_type_error: 'Vui lòng chọn người xử lý',
    })
    .trim()
    .min(1, 'Vui lòng chọn người xử lý')
    .max(20, 'Người xử lý không được vượt quá 20 ký tự'),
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
  slaHours: z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return undefined;
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (trimmed === '') return undefined;
        return Number(trimmed);
      }
      return val;
    },
    z
      .number({ invalid_type_error: 'SLA xử lý phải là số hợp lệ' })
      .finite('SLA xử lý phải là số hữu hạn')
      .min(0, 'SLA xử lý phải lớn hơn hoặc bằng 0')
      .max(10000, 'SLA xử lý tối đa là 10000 giờ')
      .default(24)
  ),
  imageUrls: z.preprocess(
    (val) => (val === null || val === undefined ? [] : val),
    z
      .array(
        z
          .string({ invalid_type_error: 'Đường dẫn ảnh phải là chuỗi ký tự' })
          .trim()
          .min(1, 'Đường dẫn ảnh không được để trống')
          .max(500, 'Đường dẫn ảnh không được vượt quá 500 ký tự')
          .refine(isSafeImageUrl, { message: 'Đường dẫn ảnh không hợp lệ' })
      )
      .max(3, 'Tối đa 3 ảnh minh chứng')
      .transform((arr) => [...new Set(arr)])
  ),
});

export const createIssueSchema = issuePayloadSchema;
export const updateIssueSchema = issuePayloadSchema;
