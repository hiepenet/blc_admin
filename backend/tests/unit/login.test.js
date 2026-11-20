import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import prisma from '../../src/database/prisma.js';
import { hashSha256 } from '../../src/utils/hash.js';

vi.mock('../../src/database/prisma.js', () => {
  return {
    default: {
      user: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
    },
  };
});

describe('POST /api/v1/auth/login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return 400 when email format is invalid', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'not-an-email', password: 'password123' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('should return 400 when password is missing', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'duc@vietqr.vn' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('should return 401 when user does not exist', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'notfound@vietqr.vn', password: 'password123' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toBe('Email hoặc mật khẩu không chính xác');
  });

  it('should return 403 when user status is Inactive', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'BLC-008',
      email: 'duc@vietqr.vn',
      status: 'Inactive',
      hashPassword: hashSha256('123456'),
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'duc@vietqr.vn', password: '123456' });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ACCOUNT_INACTIVE');
  });

  it('should return 401 when password does not match', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'BLC-008',
      email: 'duc@vietqr.vn',
      status: 'Active',
      hashPassword: hashSha256('123456'),
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'duc@vietqr.vn', password: 'wrongpassword' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toBe('Email hoặc mật khẩu không chính xác');
  });

  it('should return 200 and token when password matches (SHA-256)', async () => {
    const mockUser = {
      id: 'BLC-008',
      name: 'Đức Nguyễn',
      firstName: 'Đức',
      email: 'duc@vietqr.vn',
      phone: '0936382229',
      dept: 'IT',
      role: 'Dev',
      status: 'Active',
      maxOffDays: 12,
      hashPassword: hashSha256('123456'),
    };

    prisma.user.findUnique.mockResolvedValue(mockUser);
    prisma.user.update.mockResolvedValue({
      ...mockUser,
      lastLoginTime: new Date(),
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'duc@vietqr.vn', password: '123456' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBe('duc@vietqr.vn');
    expect(res.body.data.user.name).toBe('Đức Nguyễn');
    expect(res.body.data.user.role).toBe('Dev');
    // Ensure HashPassword is never leaked!
    expect(res.body.data.user.hashPassword).toBeUndefined();
    expect(res.body.data.user.HashPassword).toBeUndefined();
  });

  it('should return 200 when logging in with default password (phone number)', async () => {
    const phone = '0913552688';
    const mockUser = {
      id: 'BLC-001',
      name: 'Thinh Nguyen',
      firstName: 'Thinh',
      email: 'thinh@vietqr.vn',
      phone: phone,
      dept: 'BoD',
      role: 'BoD',
      status: 'Active',
      maxOffDays: 12,
      hashPassword: hashSha256(phone),
    };

    prisma.user.findUnique.mockResolvedValue(mockUser);
    prisma.user.update.mockResolvedValue({
      ...mockUser,
      lastLoginTime: new Date(),
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'thinh@vietqr.vn', password: phone });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBe('thinh@vietqr.vn');
    expect(res.body.data.user.phone).toBe('0913552688');
    expect(res.body.data.user.role).toBe('BoD');
    expect(res.body.data.user.dept).toBe('BoD');
  });
});
