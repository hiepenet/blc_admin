import { z } from 'zod';

export const CUSTOMER_CORPORATE_VALUES = ['No', 'Yes'];

export const CUSTOMER_SERVICE_VALUES = [
  'API',
  'Plus',
  'Pro',
  'Fix',
  'IoT - Pay Box',
  'IoT Sound box',
  'Khác',
];

export const CUSTOMER_STATUS_VALUES = ['Active', 'Inactive', 'Pending'];

export const CUSTOMER_SORT_BY_VALUES = [
  'createdAt',
  'updatedAt',
  'userBankName',
  'bankAccount',
  'bankName',
  'vso',
  'status',
  'corporate',
];

export const CUSTOMER_SORT_ORDER_VALUES = ['asc', 'desc'];

const emptyToUndefined = (val) => (val === '' || val === null ? undefined : val);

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
      .optional()
      .transform((val) => val ?? null)
  );
}

function nullableEmailString(maxLen, label) {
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
      .email(`${label} không đúng định dạng email`)
      .nullable()
      .optional()
      .transform((val) => val ?? null)
  );
}

export const listCustomersQuerySchema = z.object({
  search: z.preprocess(
    (val) => {
      if (typeof val !== 'string') return undefined;
      const trimmed = val.trim();
      return trimmed === '' ? undefined : trimmed;
    },
    z.string().max(100, 'Từ khóa tìm kiếm tối đa 100 ký tự').optional()
  ),
  bankName: z.preprocess(
    (val) => {
      if (typeof val !== 'string') return undefined;
      const trimmed = val.trim();
      return trimmed === '' || trimmed.toLowerCase() === 'all' ? undefined : trimmed;
    },
    z.string().max(100, 'Tên ngân hàng không được vượt quá 100 ký tự').optional()
  ),
  corporate: z.preprocess(
    (val) => {
      if (typeof val !== 'string') return undefined;
      const trimmed = val.trim();
      return trimmed === '' || trimmed.toLowerCase() === 'all' ? undefined : trimmed;
    },
    z
      .enum(CUSTOMER_CORPORATE_VALUES, {
        errorMap: () => ({ message: 'Loại khách hàng không hợp lệ' }),
      })
      .optional()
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
      .enum(CUSTOMER_SORT_BY_VALUES, {
        errorMap: () => ({ message: 'Trường sắp xếp không hợp lệ' }),
      })
      .default('createdAt')
  ),
  sortOrder: z.preprocess(
    emptyToUndefined,
    z
      .enum(CUSTOMER_SORT_ORDER_VALUES, {
        errorMap: () => ({ message: 'Thứ tự sắp xếp không hợp lệ' }),
      })
      .default('desc')
  ),
});

export const customerBankAccountParamSchema = z.object({
  bankAccount: z
    .string({ required_error: 'Số tài khoản không được để trống' })
    .trim()
    .min(1, 'Số tài khoản không được để trống')
    .max(100, 'Số tài khoản không được vượt quá 100 ký tự'),
});

const contactPersonSchema = z
  .object({
    name: nullableTrimmedString(255, 'Họ và tên người liên hệ'),
    phone: nullableTrimmedString(50, 'Số điện thoại người liên hệ'),
    email: nullableEmailString(255, 'Email người liên hệ'),
    role: nullableTrimmedString(150, 'Chức vụ người liên hệ'),
    isRepresentative: z.boolean().optional().default(false),
  })
  .nullable()
  .optional()
  .transform((val) => {
    if (!val) return null;
    if (!val.name && !val.phone && !val.email && !val.role && !val.isRepresentative) {
      return null;
    }
    return {
      name: val.name || '',
      phone: val.phone || null,
      email: val.email || null,
      role: val.role || null,
      isRepresentative: Boolean(val.isRepresentative),
    };
  });

const taxInfoSchema = z
  .object({
    taxCode: nullableTrimmedString(100, 'Mã số thuế'),
    companyName: nullableTrimmedString(255, 'Tên công ty'),
    address: nullableTrimmedString(500, 'Địa chỉ công ty'),
    invoiceEmail: nullableEmailString(255, 'Email nhận hóa đơn'),
  })
  .nullable()
  .optional()
  .transform((val) => {
    if (!val) return null;
    if (!val.taxCode && !val.companyName && !val.address && !val.invoiceEmail) {
      return null;
    }
    return {
      taxCode: val.taxCode || '',
      companyName: val.companyName || null,
      address: val.address || null,
      invoiceEmail: val.invoiceEmail || null,
    };
  });

export const customerPayloadSchema = z
  .object({
    bankAccount: z
      .string({
        required_error: 'Số tài khoản không được để trống',
        invalid_type_error: 'Số tài khoản không được để trống',
      })
      .trim()
      .min(1, 'Số tài khoản không được để trống')
      .max(100, 'Số tài khoản không được vượt quá 100 ký tự'),
    userBankName: z
      .string({
        required_error: 'Tên chủ tài khoản không được để trống',
        invalid_type_error: 'Tên chủ tài khoản không được để trống',
      })
      .trim()
      .min(1, 'Tên chủ tài khoản không được để trống')
      .max(255, 'Tên chủ tài khoản không được vượt quá 255 ký tự'),
    bankName: z
      .string({
        required_error: 'Ngân hàng không được để trống',
        invalid_type_error: 'Ngân hàng không được để trống',
      })
      .trim()
      .min(1, 'Ngân hàng không được để trống')
      .max(100, 'Ngân hàng không được vượt quá 100 ký tự'),
    vso: nullableTrimmedString(100, 'Mã VSO'),
    phoneNumber: nullableTrimmedString(50, 'Số điện thoại'),
    email: nullableEmailString(255, 'Email'),
    corporate: z.preprocess(
      emptyToUndefined,
      z
        .enum(CUSTOMER_CORPORATE_VALUES, {
          errorMap: () => ({ message: 'Loại khách hàng không hợp lệ' }),
        })
        .default('No')
    ),
    sales: nullableTrimmedString(100, 'Nhân viên Sale'),
    status: z.preprocess(
      (val) => {
        if (typeof val !== 'string') return undefined;
        const trimmed = val.trim();
        return trimmed === '' ? undefined : trimmed;
      },
      z.string().max(50, 'Trạng thái không được vượt quá 50 ký tự').default('Active')
    ),
    services: z.preprocess(
      (val) => (val === null || val === undefined ? [] : val),
      z
        .array(
          z.enum(CUSTOMER_SERVICE_VALUES, {
            errorMap: () => ({ message: 'Dịch vụ triển khai không hợp lệ' }),
          })
        )
        .default([])
        .transform((arr) => [...new Set(arr)])
    ),
    contactPerson: contactPersonSchema,
    taxInfo: taxInfoSchema,
    note: nullableTrimmedString(5000, 'Ghi chú'),
    support: nullableTrimmedString(5000, 'Thông tin hỗ trợ'),
  })
  .superRefine((data, ctx) => {
    if (data.corporate === 'Yes') {
      if (!data.contactPerson?.name || !String(data.contactPerson.name).trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['contactPerson', 'name'],
          message: 'Họ và tên người liên hệ là bắt buộc đối với khách hàng Tổ chức',
        });
      }
      if (!data.taxInfo?.taxCode || !String(data.taxInfo.taxCode).trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['taxInfo', 'taxCode'],
          message: 'Mã số thuế là bắt buộc đối với khách hàng Tổ chức',
        });
      }
    }
  });

export const createCustomerSchema = customerPayloadSchema;
export const updateCustomerSchema = customerPayloadSchema;
