import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import prisma from '../../src/database/prisma.js';
import { config } from '../../src/config/env.js';
import { verifyPassword } from '../../src/utils/hash.js';

vi.mock('../../src/database/prisma.js', () => {
  const txMock = {
    $executeRaw: vi.fn(),
    $executeRawUnsafe: vi.fn(),
    user: {
      create: vi.fn(),
    },
  };

  return {
    default: {
      user: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      $queryRaw: vi.fn(),
      $transaction: vi.fn(async (callback) => callback(txMock)),
      __txMock: txMock,
    },
  };
});

function createToken(payload = { id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' }) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '1h' });
}

function mockAuthorizedBoD(id = 'BLC-001') {
  prisma.user.findUnique.mockResolvedValueOnce({
    id,
    role: 'BoD',
    status: 'Active',
  });
}

const sampleUsers = [
  {
    id: 'BLC-001',
    name: 'Thinh Nguyen',
    firstName: 'Thinh',
    email: 'thinh@vietqr.vn',
    phone: '0913552688',
    dept: 'BoD',
    role: 'BoD',
    status: 'Active',
    lastLoginTime: null,
    maxOffDays: 12,
    github: null,
  },
  {
    id: 'BLC-002',
    name: 'Minh Duc',
    firstName: 'Minh',
    email: 'duc@vietqr.vn',
    phone: '0901234567',
    dept: 'IT',
    role: 'Dev',
    status: 'Active',
    lastLoginTime: null,
    maxOffDays: 12,
    github: 'minhduc',
  },
];

describe('Users Management API (/api/v1/users)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback) => callback(prisma.__txMock));
  });

  describe('RBAC & Authentication', () => {
    it('returns 401 UNAUTHORIZED when no token is provided on GET and POST', async () => {
      const getRes = await request(app).get('/api/v1/users');
      expect(getRes.status).toBe(401);
      expect(getRes.body.error.code).toBe('UNAUTHORIZED');

      const postRes = await request(app).post('/api/v1/users').send({});
      expect(postRes.status).toBe(401);
      expect(postRes.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 403 FORBIDDEN for Dev / Manager / Sale roles across all endpoints', async () => {
      const nonBodRoles = ['Dev', 'Manager', 'Sale'];

      for (const role of nonBodRoles) {
        const token = createToken({ id: 'BLC-002', email: `${role.toLowerCase()}@vietqr.vn`, role, dept: 'IT' });

        const endpoints = [
          () => request(app).get('/api/v1/users').set('Authorization', `Bearer ${token}`),
          () => request(app).get('/api/v1/users/next-id').set('Authorization', `Bearer ${token}`),
          () => request(app).get('/api/v1/users/BLC-001').set('Authorization', `Bearer ${token}`),
          () => request(app).post('/api/v1/users').set('Authorization', `Bearer ${token}`).send({}),
          () => request(app).put('/api/v1/users/BLC-001').set('Authorization', `Bearer ${token}`).send({}),
          () =>
            request(app)
              .patch('/api/v1/users/BLC-001/status')
              .set('Authorization', `Bearer ${token}`)
              .send({ status: 'Locked' }),
        ];

        for (const callEndpoint of endpoints) {
          prisma.user.findUnique.mockResolvedValueOnce({
            id: 'BLC-002',
            role,
            status: 'Active',
          });
          const res = await callEndpoint();
          expect(res.status).toBe(403);
          expect(res.body.success).toBe(false);
          expect(res.body.error.code).toBe('FORBIDDEN');
        }
      }
    });

    it('returns 403 ACCOUNT_INACTIVE when BoD account is Locked in DB', async () => {
      const token = createToken();
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'BLC-001',
        role: 'BoD',
        status: 'Locked',
      });

      const res = await request(app)
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ACCOUNT_INACTIVE');
    });

    it('returns 403 FORBIDDEN when stale BoD JWT user was downgraded to Dev in DB', async () => {
      const staleBoDToken = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'BLC-001',
        role: 'Dev',
        status: 'Active',
      });

      const res = await request(app)
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${staleBoDToken}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('GET /api/v1/users', () => {
    it('returns paginated users sorted by ID ascending by default without exposing hashPassword', async () => {
      const token = createToken();
      mockAuthorizedBoD();
      prisma.user.findMany.mockResolvedValueOnce(sampleUsers);
      prisma.user.count.mockResolvedValueOnce(2);

      const res = await request(app)
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toHaveLength(2);
      expect(res.body.meta).toEqual({
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
      });

      for (const item of res.body.data.items) {
        expect(item.hashPassword).toBeUndefined();
      }

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
          orderBy: { id: 'asc' },
          skip: 0,
          take: 10,
          select: expect.not.objectContaining({ hashPassword: true }),
        })
      );
    });

    it('applies search, dept, status, pagination, and sort parameters', async () => {
      const token = createToken();
      mockAuthorizedBoD();
      prisma.user.findMany.mockResolvedValueOnce([sampleUsers[1]]);
      prisma.user.count.mockResolvedValueOnce(15);

      const res = await request(app)
        .get('/api/v1/users?search=duc&dept=IT&status=Active&page=2&limit=5&sortBy=name&sortOrder=desc')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.meta).toEqual({
        page: 2,
        limit: 5,
        total: 15,
        totalPages: 3,
      });

      const findManyArg = prisma.user.findMany.mock.calls[0][0];
      expect(findManyArg.orderBy).toEqual({ name: 'desc' });
      expect(findManyArg.skip).toBe(5);
      expect(findManyArg.take).toBe(5);
      expect(findManyArg.where.dept).toBe('IT');
      expect(findManyArg.where.status).toBe('Active');
      expect(findManyArg.where.OR).toEqual([
        { id: { contains: 'duc', mode: 'insensitive' } },
        { name: { contains: 'duc', mode: 'insensitive' } },
        { email: { contains: 'duc', mode: 'insensitive' } },
        { phone: { contains: 'duc', mode: 'insensitive' } },
      ]);
    });

    it('treats empty dept and status query strings as undefined', async () => {
      const token = createToken();
      mockAuthorizedBoD();
      prisma.user.findMany.mockResolvedValueOnce(sampleUsers);
      prisma.user.count.mockResolvedValueOnce(2);

      const res = await request(app)
        .get('/api/v1/users?search=&dept=&status=')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(prisma.user.findMany.mock.calls[0][0].where).toEqual({});
    });

    it('returns 400 VALIDATION_ERROR when limit exceeds 100 or sortBy is invalid', async () => {
      const token = createToken();
      mockAuthorizedBoD();

      const res = await request(app)
        .get('/api/v1/users?limit=500&sortBy=hashPassword')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/users/next-id', () => {
    it('returns BLC-009 when max existing ID is BLC-008', async () => {
      const token = createToken();
      mockAuthorizedBoD();
      prisma.$queryRaw.mockResolvedValueOnce([{ max_num: 8 }]);

      const res = await request(app)
        .get('/api/v1/users/next-id')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        data: { nextId: 'BLC-009' },
        meta: {},
      });
    });

    it('returns BLC-001 when no BLC-XXX users exist yet', async () => {
      const token = createToken();
      mockAuthorizedBoD();
      prisma.$queryRaw.mockResolvedValueOnce([{ max_num: null }]);

      const res = await request(app)
        .get('/api/v1/users/next-id')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.nextId).toBe('BLC-001');
    });
  });

  describe('GET /api/v1/users/:id', () => {
    it('returns 200 with user detail without hashPassword', async () => {
      const token = createToken();
      mockAuthorizedBoD();
      prisma.user.findUnique.mockResolvedValueOnce(sampleUsers[1]);

      const res = await request(app)
        .get('/api/v1/users/BLC-002')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.user.id).toBe('BLC-002');
      expect(res.body.data.user.hashPassword).toBeUndefined();
    });

    it('returns 404 USER_NOT_FOUND when user does not exist', async () => {
      const token = createToken();
      mockAuthorizedBoD();
      prisma.user.findUnique.mockResolvedValueOnce(null);

      const res = await request(app)
        .get('/api/v1/users/BLC-999')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('USER_NOT_FOUND');
    });
  });

  describe('POST /api/v1/users', () => {
    it('creates user (201), syncs users_id_seq, hashes phone with bcrypt, and extracts firstName', async () => {
      const token = createToken();
      mockAuthorizedBoD();
      prisma.user.findUnique.mockResolvedValueOnce(null); // duplicate email check

      const createdUser = {
        id: 'BLC-009',
        name: 'Nguyen Van An',
        firstName: 'Nguyen',
        email: 'an.nguyen@vietqr.vn',
        phone: '0987654321',
        dept: 'IT',
        role: 'IT_Support',
        status: 'Active',
        lastLoginTime: null,
        maxOffDays: 12,
        github: null,
      };
      prisma.__txMock.$executeRawUnsafe.mockResolvedValueOnce(1);
      prisma.__txMock.user.create.mockResolvedValueOnce(createdUser);

      const res = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: '  Nguyen Van An  ',
          email: '  AN.NGUYEN@vietqr.vn ',
          phone: ' 0987654321 ',
          dept: 'IT',
          role: 'IT_Support',
          status: 'Active',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.id).toBe('BLC-009');
      expect(res.body.data.user.hashPassword).toBeUndefined();

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.__txMock.$executeRaw).toHaveBeenCalledTimes(2);
      expect(String(prisma.__txMock.$executeRaw.mock.calls[0][0])).toContain(
        "pg_advisory_xact_lock(hashtext('users_id_seq'))"
      );
      expect(String(prisma.__txMock.$executeRaw.mock.calls[1][0])).toContain("setval(");
      expect(String(prisma.__txMock.$executeRaw.mock.calls[1][0])).toContain("'users_id_seq'");

      const createArg = prisma.__txMock.user.create.mock.calls[0][0];
      expect(createArg.data.name).toBe('Nguyen Van An');
      expect(createArg.data.firstName).toBe('Nguyen');
      expect(createArg.data.email).toBe('an.nguyen@vietqr.vn');
      expect(createArg.data.phone).toBe('0987654321');
      expect(createArg.data.dept).toBe('IT');
      expect(createArg.data.role).toBe('IT_Support');
      expect(createArg.data.status).toBe('Active');
      expect(createArg.data.maxOffDays).toBe(12);
      expect(createArg.data.hashPassword).toMatch(/^\$2[aby]\$/);
      expect(await verifyPassword('0987654321', createArg.data.hashPassword)).toBe(true);
      expect(createArg.select.hashPassword).toBeUndefined();
    });

    it('returns 409 EMAIL_ALREADY_EXISTS when email already exists', async () => {
      const token = createToken();
      mockAuthorizedBoD();
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'BLC-002', email: 'duc@vietqr.vn' });

      const res = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Another User',
          email: 'DUC@vietqr.vn',
          phone: '0988888888',
          dept: 'IT',
          role: 'Dev',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('returns 400 VALIDATION_ERROR on invalid payload (missing phone, bad email, invalid role)', async () => {
      const token = createToken();
      mockAuthorizedBoD();

      const res = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Invalid User',
          email: 'not-an-email',
          phone: '123',
          dept: 'HR',
          role: 'SuperAdmin',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PUT /api/v1/users/:id', () => {
    it('updates user fields without overwriting hashPassword even when phone changes', async () => {
      const token = createToken();
      mockAuthorizedBoD();
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'BLC-002', email: 'duc@vietqr.vn' }) // existing target
        .mockResolvedValueOnce(null); // duplicate email check

      const updatedUser = {
        ...sampleUsers[1],
        name: 'Tran Minh Duc',
        firstName: 'Tran',
        email: 'duc.tran@vietqr.vn',
        phone: '0911223344',
        dept: 'Sale',
        role: 'Manager',
        status: 'Active',
      };
      prisma.user.update.mockResolvedValueOnce(updatedUser);

      const res = await request(app)
        .put('/api/v1/users/BLC-002')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Tran Minh Duc',
          email: 'duc.tran@vietqr.vn',
          phone: '0911223344',
          dept: 'Sale',
          role: 'Manager',
          status: 'Active',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.user.name).toBe('Tran Minh Duc');
      expect(res.body.data.user.hashPassword).toBeUndefined();

      const updateArg = prisma.user.update.mock.calls[0][0];
      expect(updateArg.where).toEqual({ id: 'BLC-002' });
      expect(updateArg.data).toEqual({
        name: 'Tran Minh Duc',
        firstName: 'Tran',
        email: 'duc.tran@vietqr.vn',
        phone: '0911223344',
        dept: 'Sale',
        role: 'Manager',
        status: 'Active',
      });
      expect(updateArg.data.hashPassword).toBeUndefined();
    });

    it('returns 400 CANNOT_MODIFY_OWN_ACCESS when BoD attempts to self-demote or self-lock', async () => {
      const token = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });

      // Attempt self-demote
      mockAuthorizedBoD('BLC-001');
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'BLC-001', email: 'thinh@vietqr.vn' });

      const demoteRes = await request(app)
        .put('/api/v1/users/BLC-001')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Thinh Nguyen',
          email: 'thinh@vietqr.vn',
          phone: '0913552688',
          dept: 'BoD',
          role: 'Dev',
          status: 'Active',
        });

      expect(demoteRes.status).toBe(400);
      expect(demoteRes.body.error.code).toBe('CANNOT_MODIFY_OWN_ACCESS');

      // Attempt self-lock
      mockAuthorizedBoD('BLC-001');
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'BLC-001', email: 'thinh@vietqr.vn' });

      const lockRes = await request(app)
        .put('/api/v1/users/BLC-001')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Thinh Nguyen',
          email: 'thinh@vietqr.vn',
          phone: '0913552688',
          dept: 'BoD',
          role: 'BoD',
          status: 'Locked',
        });

      expect(lockRes.status).toBe(400);
      expect(lockRes.body.error.code).toBe('CANNOT_MODIFY_OWN_ACCESS');
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('returns 409 EMAIL_ALREADY_EXISTS when updating to another user email', async () => {
      const token = createToken();
      mockAuthorizedBoD();
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'BLC-002', email: 'duc@vietqr.vn' })
        .mockResolvedValueOnce({ id: 'BLC-003', email: 'other@vietqr.vn' });

      const res = await request(app)
        .put('/api/v1/users/BLC-002')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Minh Duc',
          email: 'other@vietqr.vn',
          phone: '0901234567',
          dept: 'IT',
          role: 'Dev',
          status: 'Active',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('returns 404 USER_NOT_FOUND when target user does not exist', async () => {
      const token = createToken();
      mockAuthorizedBoD();
      prisma.user.findUnique.mockResolvedValueOnce(null);

      const res = await request(app)
        .put('/api/v1/users/BLC-999')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Missing User',
          email: 'missing@vietqr.vn',
          phone: '0901234567',
          dept: 'IT',
          role: 'Dev',
          status: 'Active',
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('USER_NOT_FOUND');
    });
  });

  describe('PATCH /api/v1/users/:id/status', () => {
    it('toggles status Active <-> Locked successfully', async () => {
      const token = createToken();

      // Active -> Locked
      mockAuthorizedBoD();
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'BLC-002', status: 'Active' });
      prisma.user.update.mockResolvedValueOnce({ ...sampleUsers[1], status: 'Locked' });

      const lockRes = await request(app)
        .patch('/api/v1/users/BLC-002/status')
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'Locked' });

      expect(lockRes.status).toBe(200);
      expect(lockRes.body.data.user.status).toBe('Locked');

      // Locked -> Active
      mockAuthorizedBoD();
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'BLC-002', status: 'Locked' });
      prisma.user.update.mockResolvedValueOnce({ ...sampleUsers[1], status: 'Active' });

      const unlockRes = await request(app)
        .patch('/api/v1/users/BLC-002/status')
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'Active' });

      expect(unlockRes.status).toBe(200);
      expect(unlockRes.body.data.user.status).toBe('Active');
    });

    it('returns 400 CANNOT_MODIFY_OWN_ACCESS when BoD attempts to lock themselves', async () => {
      const token = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });
      mockAuthorizedBoD('BLC-001');
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'BLC-001', status: 'Active' });

      const res = await request(app)
        .patch('/api/v1/users/BLC-001/status')
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'Locked' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('CANNOT_MODIFY_OWN_ACCESS');
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('returns 404 USER_NOT_FOUND when user does not exist', async () => {
      const token = createToken();
      mockAuthorizedBoD();
      prisma.user.findUnique.mockResolvedValueOnce(null);

      const res = await request(app)
        .patch('/api/v1/users/BLC-999/status')
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'Locked' });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('USER_NOT_FOUND');
    });

    it('returns 400 VALIDATION_ERROR on invalid status value', async () => {
      const token = createToken();
      mockAuthorizedBoD();

      const res = await request(app)
        .patch('/api/v1/users/BLC-002/status')
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'Suspended' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
