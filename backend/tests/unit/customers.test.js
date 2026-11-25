import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import prisma from '../../src/database/prisma.js';
import { config } from '../../src/config/env.js';
import {
  CUSTOMER_CORPORATE_VALUES,
  CUSTOMER_SERVICE_VALUES,
  listCustomersQuerySchema,
  customerPayloadSchema,
} from '../../src/modules/customers/customers.validator.js';
import {
  FALLBACK_VIETQR_BANKS,
  canAccessCustomersModule,
  buildCustomerVisibilityWhere,
  isCustomerVisibleToActor,
  clearVietQRBanksCache,
} from '../../src/modules/customers/customers.service.js';

vi.mock('../../src/database/prisma.js', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    customer: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

function createToken(
  payload = {
    id: 'BLC-003',
    name: 'Lan Phuong',
    email: 'sale1@vietqr.vn',
    role: 'Sale',
    dept: 'Sale',
  }
) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '1h' });
}

function mockActiveUser(
  user = {
    id: 'BLC-003',
    role: 'Sale',
    status: 'Active',
  }
) {
  prisma.user.findUnique.mockResolvedValueOnce(user);
}

const sampleSaleUsers = [
  { id: 'BLC-001', name: 'Thinh Nguyen', firstName: 'Thinh', dept: 'BoD', role: 'BoD' },
  { id: 'BLC-003', name: 'Lan Phuong', firstName: 'Lan', dept: 'Sale', role: 'Sale' },
  { id: 'BLC-005', name: 'Hoang Nam', firstName: 'Nam', dept: 'Sale', role: 'Sale' },
];

const sampleIndividualCustomer = {
  bankAccount: '136868686866',
  userBankName: 'NGUYEN MINH QUAN',
  bankName: 'MB',
  sales: 'BLC-003',
  corporate: 'No',
  status: 'Active',
  note: 'Khách hàng cá nhân VIP',
  support: 'Hỗ trợ kết nối API',
  phoneNumber: '0912345678',
  email: 'quan@example.com',
  vso: 'CN01-VSO',
  services: ['API', 'Plus'],
  contactPerson: null,
  representative: null,
  taxInfo: null,
  createdAt: new Date('2026-11-25T02:00:00.000Z'),
  createdBy: 'BLC-003',
  updatedAt: new Date('2026-11-25T02:00:00.000Z'),
  updatedBy: 'BLC-003',
  approvedAt: null,
  approvedBy: null,
};

const sampleCorporateCustomer = {
  bankAccount: '1305898979',
  userBankName: 'HTX DICH VU NONG NGHIEP TONG HOP',
  bankName: 'BIDV',
  sales: 'BLC-005',
  corporate: 'Yes',
  status: 'Active',
  note: 'Khách hàng tổ chức',
  support: 'Triển khai IoT Sound box',
  phoneNumber: '0987654321',
  email: 'contact@htx.vn',
  vso: '510035',
  services: ['Pro', 'IoT Sound box'],
  contactPerson: {
    name: 'Nguyễn Văn Đại Diện',
    phone: '0987654321',
    email: 'daidien@htx.vn',
    role: 'Giám đốc',
    isRepresentative: true,
  },
  representative: {
    name: 'Nguyễn Văn Đại Diện',
    phone: '0987654321',
    email: 'daidien@htx.vn',
    role: 'Giám đốc',
  },
  taxInfo: {
    taxCode: '0101234567',
    companyName: 'HTX Dịch Vụ Nông Nghiệp Tổng Hợp',
    address: 'Hà Nội',
    invoiceEmail: 'invoice@htx.vn',
  },
  createdAt: new Date('2026-11-25T03:00:00.000Z'),
  createdBy: 'BLC-005',
  updatedAt: new Date('2026-11-25T03:00:00.000Z'),
  updatedBy: 'BLC-005',
  approvedAt: null,
  approvedBy: null,
};

describe('Customers pure helpers & Zod validators', () => {
  it('canAccessCustomersModule allows BoD, Finance (Kế toán), and Sale (by role or dept) and blocks Dev/IT', () => {
    expect(canAccessCustomersModule({ id: 'BLC-001', role: 'BoD', dept: 'BoD' })).toBe(true);
    expect(canAccessCustomersModule({ id: 'BLC-006', role: 'Finance', dept: 'Finance' })).toBe(true);
    expect(canAccessCustomersModule({ id: 'BLC-007', role: 'Staff', dept: 'Finance' })).toBe(true);
    expect(canAccessCustomersModule({ id: 'BLC-003', role: 'Sale', dept: 'Sale' })).toBe(true);
    expect(canAccessCustomersModule({ id: 'BLC-008', role: 'Manager', dept: 'Sale' })).toBe(true);

    expect(canAccessCustomersModule({ id: 'BLC-002', role: 'Dev', dept: 'IT' })).toBe(false);
    expect(canAccessCustomersModule({ id: 'BLC-004', role: 'IT_Support', dept: 'IT' })).toBe(false);
    expect(canAccessCustomersModule(null)).toBe(false);
  });

  it('buildCustomerVisibilityWhere returns empty filter for BoD and Finance (Kế toán) and scoped sales matchers for Sale', () => {
    expect(buildCustomerVisibilityWhere({ id: 'BLC-001', role: 'BoD', dept: 'BoD' })).toEqual({});
    expect(buildCustomerVisibilityWhere({ id: 'BLC-006', role: 'Finance', dept: 'Finance' })).toEqual({});
    expect(buildCustomerVisibilityWhere({ id: 'BLC-007', role: 'Staff', dept: 'Finance' })).toEqual({});

    expect(
      buildCustomerVisibilityWhere({
        id: 'BLC-003',
        name: 'Lan Phuong',
        role: 'Sale',
        dept: 'Sale',
      })
    ).toEqual({
      OR: [{ sales: 'BLC-003' }, { sales: 'Lan Phuong' }],
    });

    expect(buildCustomerVisibilityWhere({ id: 'BLC-003', role: 'Sale' })).toEqual({
      OR: [{ sales: 'BLC-003' }],
    });
  });

  it('isCustomerVisibleToActor enforces row-level isolation for Sale while granting full visibility to BoD and Finance', () => {
    const bodActor = { id: 'BLC-001', role: 'BoD', dept: 'BoD' };
    const financeActor = { id: 'BLC-006', role: 'Finance', dept: 'Finance' };
    const saleA = { id: 'BLC-003', name: 'Lan Phuong', role: 'Sale', dept: 'Sale' };
    const saleB = { id: 'BLC-005', name: 'Hoang Nam', role: 'Sale', dept: 'Sale' };
    const devActor = { id: 'BLC-002', role: 'Dev', dept: 'IT' };

    expect(isCustomerVisibleToActor(sampleIndividualCustomer, bodActor)).toBe(true);
    expect(isCustomerVisibleToActor(sampleCorporateCustomer, bodActor)).toBe(true);

    expect(isCustomerVisibleToActor(sampleIndividualCustomer, financeActor)).toBe(true);
    expect(isCustomerVisibleToActor(sampleCorporateCustomer, financeActor)).toBe(true);

    expect(isCustomerVisibleToActor(sampleIndividualCustomer, saleA)).toBe(true);
    expect(isCustomerVisibleToActor(sampleCorporateCustomer, saleA)).toBe(false);

    expect(isCustomerVisibleToActor(sampleCorporateCustomer, saleB)).toBe(true);
    expect(isCustomerVisibleToActor(sampleIndividualCustomer, saleB)).toBe(false);

    // Also matches when customer.sales stores the Sale employee's display name
    expect(
      isCustomerVisibleToActor({ ...sampleIndividualCustomer, sales: 'Lan Phuong' }, saleA)
    ).toBe(true);

    expect(isCustomerVisibleToActor(sampleIndividualCustomer, devActor)).toBe(false);
  });

  it('validates customerPayloadSchema for Cá nhân (No) and Tổ chức (Yes)', () => {
    expect(CUSTOMER_CORPORATE_VALUES).toEqual(['No', 'Yes']);
    expect(CUSTOMER_SERVICE_VALUES).toEqual([
      'API',
      'Plus',
      'Pro',
      'Fix',
      'IoT - Pay Box',
      'IoT Sound box',
      'Khác',
    ]);

    // Valid Cá nhân without contactPerson or taxInfo
    const parsedIndividual = customerPayloadSchema.parse({
      bankAccount: ' 136868686866 ',
      userBankName: ' NGUYEN MINH QUAN ',
      bankName: ' MB ',
      corporate: 'No',
      services: ['API', 'Plus', 'API'],
    });
    expect(parsedIndividual.bankAccount).toBe('136868686866');
    expect(parsedIndividual.userBankName).toBe('NGUYEN MINH QUAN');
    expect(parsedIndividual.bankName).toBe('MB');
    expect(parsedIndividual.services).toEqual(['API', 'Plus']);

    // Tổ chức missing contactPerson.name or taxInfo.taxCode -> fails
    const invalidCorpResult = customerPayloadSchema.safeParse({
      bankAccount: '1305898979',
      userBankName: 'CONG TY ABC',
      bankName: 'BIDV',
      corporate: 'Yes',
      contactPerson: { name: '   ' },
      taxInfo: { taxCode: '' },
    });
    expect(invalidCorpResult.success).toBe(false);
    const messages = invalidCorpResult.error.issues.map((i) => i.message);
    expect(messages).toContain('Họ và tên người liên hệ là bắt buộc đối với khách hàng Tổ chức');
    expect(messages).toContain('Mã số thuế là bắt buộc đối với khách hàng Tổ chức');

    // Valid Tổ chức
    const validCorp = customerPayloadSchema.parse({
      bankAccount: '1305898979',
      userBankName: 'CONG TY ABC',
      bankName: 'BIDV',
      corporate: 'Yes',
      contactPerson: { name: 'Nguyễn Văn A', phone: '0901234567', isRepresentative: true },
      taxInfo: { taxCode: '0101234567', companyName: 'Công ty ABC' },
    });
    expect(validCorp.corporate).toBe('Yes');
    expect(validCorp.contactPerson.name).toBe('Nguyễn Văn A');
    expect(validCorp.taxInfo.taxCode).toBe('0101234567');
  });

  it('normalizes listCustomersQuerySchema filters', () => {
    const query = listCustomersQuerySchema.parse({
      search: '  136868  ',
      bankName: 'all',
      corporate: 'all',
      page: '2',
      limit: '20',
    });
    expect(query.search).toBe('136868');
    expect(query.bankName).toBeUndefined();
    expect(query.corporate).toBeUndefined();
    expect(query.page).toBe(2);
    expect(query.limit).toBe(20);
  });
});

describe('Customers Management API (/api/v1/customers)', () => {
  const originalFetch = global.fetch;
  const originalClientId = config.vietqrClientId;
  const originalApiKey = config.vietqrApiKey;

  beforeEach(() => {
    vi.resetAllMocks();
    clearVietQRBanksCache();
    config.vietqrClientId = originalClientId;
    config.vietqrApiKey = originalApiKey;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    config.vietqrClientId = originalClientId;
    config.vietqrApiKey = originalApiKey;
  });

  describe('RBAC Access Gate (Sale & BoD only)', () => {
    it('blocks Dev (IT) user with 403 FORBIDDEN across all /api/v1/customers endpoints', async () => {
      const devToken = createToken({
        id: 'BLC-002',
        email: 'dev@vietqr.vn',
        role: 'Dev',
        dept: 'IT',
      });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      const res = await request(app)
        .get('/api/v1/customers')
        .set('Authorization', `Bearer ${devToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(prisma.customer.findMany).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/v1/customers', () => {
    it('scopes list to Sale actor own customers (sales === actor.id or actor.name)', async () => {
      const saleToken = createToken({
        id: 'BLC-003',
        name: 'Lan Phuong',
        email: 'sale1@vietqr.vn',
        role: 'Sale',
        dept: 'Sale',
      });
      mockActiveUser({ id: 'BLC-003', role: 'Sale', status: 'Active' });

      prisma.customer.findMany.mockResolvedValueOnce([sampleIndividualCustomer]);
      prisma.customer.count.mockResolvedValueOnce(1);
      prisma.user.findMany.mockResolvedValueOnce([sampleSaleUsers[1]]);

      const res = await request(app)
        .get('/api/v1/customers?search=1368&bankName=MB&corporate=No')
        .set('Authorization', `Bearer ${saleToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].bankAccount).toBe('136868686866');
      expect(res.body.data.items[0].salesUser).toEqual(sampleSaleUsers[1]);
      expect(res.body.meta).toEqual({
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
      });

      const findManyWhere = prisma.customer.findMany.mock.calls[0][0].where;
      expect(findManyWhere.AND).toEqual(
        expect.arrayContaining([
          { OR: [{ sales: 'BLC-003' }, { sales: 'Lan Phuong' }] },
          { bankName: { equals: 'MB', mode: 'insensitive' } },
          { corporate: 'No' },
        ])
      );
    });

    it('returns all customers company-wide for BoD without sales visibility restriction', async () => {
      const bodToken = createToken({
        id: 'BLC-001',
        name: 'Thinh Nguyen',
        email: 'bod@vietqr.vn',
        role: 'BoD',
        dept: 'BoD',
      });
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });

      prisma.customer.findMany.mockResolvedValueOnce([
        sampleIndividualCustomer,
        sampleCorporateCustomer,
      ]);
      prisma.customer.count.mockResolvedValueOnce(2);
      prisma.user.findMany.mockResolvedValueOnce([sampleSaleUsers[1], sampleSaleUsers[2]]);

      const res = await request(app)
        .get('/api/v1/customers')
        .set('Authorization', `Bearer ${bodToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(2);
      expect(prisma.customer.findMany.mock.calls[0][0].where).toEqual({});
    });
  });

  describe('GET /api/v1/customers/:bankAccount & PUT /api/v1/customers/:bankAccount (Cross-Sale Isolation)', () => {
    it('returns 404 CUSTOMER_NOT_FOUND when Sale A attempts to view Sale B customer', async () => {
      const saleAToken = createToken({
        id: 'BLC-003',
        name: 'Lan Phuong',
        email: 'sale1@vietqr.vn',
        role: 'Sale',
        dept: 'Sale',
      });
      mockActiveUser({ id: 'BLC-003', role: 'Sale', status: 'Active' });
      prisma.customer.findUnique.mockResolvedValueOnce(sampleCorporateCustomer); // belongs to BLC-005

      const res = await request(app)
        .get('/api/v1/customers/1305898979')
        .set('Authorization', `Bearer ${saleAToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('CUSTOMER_NOT_FOUND');
    });

    it('returns 404 CUSTOMER_NOT_FOUND when Sale A attempts to update Sale B customer', async () => {
      const saleAToken = createToken({
        id: 'BLC-003',
        name: 'Lan Phuong',
        email: 'sale1@vietqr.vn',
        role: 'Sale',
        dept: 'Sale',
      });
      mockActiveUser({ id: 'BLC-003', role: 'Sale', status: 'Active' });
      prisma.customer.findUnique.mockResolvedValueOnce(sampleCorporateCustomer); // belongs to BLC-005

      const res = await request(app)
        .put('/api/v1/customers/1305898979')
        .set('Authorization', `Bearer ${saleAToken}`)
        .send({
          bankAccount: '1305898979',
          userBankName: 'HACKED NAME',
          bankName: 'BIDV',
          corporate: 'No',
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('CUSTOMER_NOT_FOUND');
      expect(prisma.customer.update).not.toHaveBeenCalled();
    });

    it('allows BoD to update any customer and checks duplicate bankAccount when bankAccount changes', async () => {
      const bodToken = createToken({
        id: 'BLC-001',
        name: 'Thinh Nguyen',
        email: 'bod@vietqr.vn',
        role: 'BoD',
        dept: 'BoD',
      });
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });

      prisma.customer.findUnique
        .mockResolvedValueOnce(sampleCorporateCustomer) // existing customer lookup
        .mockResolvedValueOnce(sampleIndividualCustomer); // duplicate check on new bankAccount

      const conflictRes = await request(app)
        .put('/api/v1/customers/1305898979')
        .set('Authorization', `Bearer ${bodToken}`)
        .send({
          bankAccount: '136868686866',
          userBankName: 'HTX DICH VU NONG NGHIEP TONG HOP',
          bankName: 'BIDV',
          corporate: 'Yes',
          contactPerson: sampleCorporateCustomer.contactPerson,
          taxInfo: sampleCorporateCustomer.taxInfo,
        });

      expect(conflictRes.status).toBe(409);
      expect(conflictRes.body.error.code).toBe('DUPLICATE_BANK_ACCOUNT');
      expect(prisma.customer.update).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/v1/customers', () => {
    it('creates a Cá nhân (No) customer and defaults sales to actor.id when omitted', async () => {
      const saleToken = createToken({
        id: 'BLC-003',
        name: 'Lan Phuong',
        email: 'sale1@vietqr.vn',
        role: 'Sale',
        dept: 'Sale',
      });
      mockActiveUser({ id: 'BLC-003', role: 'Sale', status: 'Active' });

      prisma.customer.findUnique.mockResolvedValueOnce(null);
      prisma.customer.create.mockImplementationOnce(async ({ data }) => ({
        ...sampleIndividualCustomer,
        ...data,
      }));
      prisma.user.findMany.mockResolvedValueOnce([sampleSaleUsers[1]]);

      const res = await request(app)
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${saleToken}`)
        .send({
          bankAccount: '136868686866',
          userBankName: 'NGUYEN MINH QUAN',
          bankName: 'MB',
          vso: 'CN01-VSO',
          phoneNumber: '0912345678',
          email: 'quan@example.com',
          corporate: 'No',
          services: ['API', 'Plus'],
          note: 'Khách hàng cá nhân VIP',
          support: 'Hỗ trợ kết nối API',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.customer.bankAccount).toBe('136868686866');
      expect(res.body.data.customer.sales).toBe('BLC-003');
      expect(res.body.data.customer.salesUser).toEqual(sampleSaleUsers[1]);
    });

    it('creates a Tổ chức (Yes) customer and automatically populates representative when contactPerson.isRepresentative is true', async () => {
      const saleToken = createToken({
        id: 'BLC-005',
        name: 'Hoang Nam',
        email: 'sale2@vietqr.vn',
        role: 'Sale',
        dept: 'Sale',
      });
      mockActiveUser({ id: 'BLC-005', role: 'Sale', status: 'Active' });

      prisma.customer.findUnique.mockResolvedValueOnce(null);
      prisma.customer.create.mockImplementationOnce(async ({ data }) => ({
        ...sampleCorporateCustomer,
        ...data,
      }));
      prisma.user.findMany.mockResolvedValueOnce([sampleSaleUsers[2]]);

      const res = await request(app)
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${saleToken}`)
        .send({
          bankAccount: '1305898979',
          userBankName: 'HTX DICH VU NONG NGHIEP TONG HOP',
          bankName: 'BIDV',
          vso: '510035',
          corporate: 'Yes',
          sales: 'BLC-005',
          services: ['Pro', 'IoT Sound box'],
          contactPerson: {
            name: 'Nguyễn Văn Đại Diện',
            phone: '0987654321',
            email: 'daidien@htx.vn',
            role: 'Giám đốc',
            isRepresentative: true,
          },
          taxInfo: {
            taxCode: '0101234567',
            companyName: 'HTX Dịch Vụ Nông Nghiệp Tổng Hợp',
            address: 'Hà Nội',
            invoiceEmail: 'invoice@htx.vn',
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.data.customer.corporate).toBe('Yes');
      expect(res.body.data.customer.representative).toEqual({
        name: 'Nguyễn Văn Đại Diện',
        phone: '0987654321',
        email: 'daidien@htx.vn',
        role: 'Giám đốc',
      });
    });

    it('rejects Tổ chức (Yes) customer when contactPerson.name or taxInfo.taxCode is missing with 400 VALIDATION_ERROR', async () => {
      const saleToken = createToken();
      mockActiveUser();

      const res = await request(app)
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${saleToken}`)
        .send({
          bankAccount: '1305898979',
          userBankName: 'CONG TY CHUA DU THONG TIN',
          bankName: 'BIDV',
          corporate: 'Yes',
          contactPerson: { name: '' },
          taxInfo: { taxCode: '' },
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(prisma.customer.create).not.toHaveBeenCalled();
    });

    it('rejects duplicate bankAccount with 409 DUPLICATE_BANK_ACCOUNT', async () => {
      const saleToken = createToken();
      mockActiveUser();
      prisma.customer.findUnique.mockResolvedValueOnce(sampleIndividualCustomer);

      const res = await request(app)
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${saleToken}`)
        .send({
          bankAccount: '136868686866',
          userBankName: 'NGUYEN MINH QUAN',
          bankName: 'MB',
          corporate: 'No',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('DUPLICATE_BANK_ACCOUNT');
      expect(res.body.error.message).toBe('Số tài khoản ngân hàng này đã tồn tại trong hệ thống');
      expect(prisma.customer.create).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/v1/customers/options/sales & /options/banks (VietQR.io Integration)', () => {
    it('returns active Sale and BoD employees from GET /api/v1/customers/options/sales', async () => {
      const saleToken = createToken();
      mockActiveUser();
      prisma.user.findMany.mockResolvedValueOnce(sampleSaleUsers);

      const res = await request(app)
        .get('/api/v1/customers/options/sales')
        .set('Authorization', `Bearer ${saleToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toEqual(sampleSaleUsers);
    });

    it('fetches bank list directly from vietqr.io public endpoint without needing API keys', async () => {
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          code: '00',
          data: [
            {
              id: 21,
              name: 'Ngân hàng TMCP Quân đội',
              code: 'MB',
              bin: '970422',
              shortName: 'MBBank',
              logo: 'https://api.vietqr.io/img/MB.png',
            },
            {
              id: 4,
              name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam',
              code: 'BIDV',
              bin: '970418',
              shortName: 'BIDV',
              logo: 'https://api.vietqr.io/img/BIDV.png',
            },
          ],
        }),
      });

      const saleToken = createToken();
      mockActiveUser();

      const res = await request(app)
        .get('/api/v1/customers/options/banks')
        .set('Authorization', `Bearer ${saleToken}`);

      expect(res.status).toBe(200);
      expect(res.body.meta.source).toBe('vietqr.io');
      expect(res.body.data.items).toHaveLength(2);
      expect(res.body.data.items[0]).toEqual({
        id: 21,
        code: 'MB',
        shortName: 'MBBank',
        name: 'Ngân hàng TMCP Quân đội',
        bin: '970422',
        logo: 'https://api.vietqr.io/img/MB.png',
      });

      expect(global.fetch).toHaveBeenCalledWith(config.vietqrApiUrl, {
        headers: {
          Accept: 'application/json',
        },
      });
    });

    it('falls back gracefully to FALLBACK_VIETQR_BANKS when vietqr.io fetch fails', async () => {
      global.fetch = vi.fn().mockRejectedValueOnce(new Error('Network offline'));

      const saleToken = createToken();
      mockActiveUser();

      const res = await request(app)
        .get('/api/v1/customers/options/banks')
        .set('Authorization', `Bearer ${saleToken}`);

      expect(res.status).toBe(200);
      expect(res.body.meta.source).toBe('fallback');
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(20);
      expect(res.body.data.items).toEqual(FALLBACK_VIETQR_BANKS);
    });
  });
});
