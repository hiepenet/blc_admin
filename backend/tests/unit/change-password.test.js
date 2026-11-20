import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import prisma from '../../src/database/prisma.js';
import { hashSha256, hashPassword, verifyPassword } from '../../src/utils/hash.js';
import { changePasswordSchema } from '../../src/modules/auth/auth.validator.js';
import { config } from '../../src/config/env.js';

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

function createToken(payload = { id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' }) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '1h' });
}

describe('Password Hashing & Change Password Validator', () => {
  it('hashes password with bcrypt and verifies it correctly', async () => {
    const hashed = await hashPassword('newSecurePass123');
    expect(hashed).toMatch(/^\$2[aby]\$/);
    expect(await verifyPassword('newSecurePass123', hashed)).toBe(true);
    expect(await verifyPassword('wrongPass', hashed)).toBe(false);
  });

  it('accepts valid changePassword payload', () => {
    const parsed = changePasswordSchema.parse({
      currentPassword: '0913552688',
      newPassword: 'newpassword123',
      confirmPassword: 'newpassword123',
    });
    expect(parsed.newPassword).toBe('newpassword123');
  });

  it('rejects newPassword shorter than 6 characters', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: '0913552688',
      newPassword: '12345',
      confirmPassword: '12345',
    });
    expect(result.success).toBe(false);
  });

  it('rejects when confirmPassword does not match newPassword', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: '0913552688',
      newPassword: 'newpassword123',
      confirmPassword: 'differentpassword',
    });
    expect(result.success).toBe(false);
  });

  it('rejects when newPassword equals currentPassword', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: '0913552688',
      newPassword: '0913552688',
      confirmPassword: '0913552688',
    });
    expect(result.success).toBe(false);
  });

  it('rejects newPassword longer than 72 characters (bcrypt truncation guard)', () => {
    const tooLong = 'a'.repeat(73);
    const result = changePasswordSchema.safeParse({
      currentPassword: '0913552688',
      newPassword: tooLong,
      confirmPassword: tooLong,
    });
    expect(result.success).toBe(false);
  });
});

describe('PUT /api/v1/auth/change-password', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 when unauthenticated', async () => {
    const res = await request(app)
      .put('/api/v1/auth/change-password')
      .send({
        currentPassword: '0913552688',
        newPassword: 'newpassword123',
        confirmPassword: 'newpassword123',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 400 when validation fails (short or mismatched or same password)', async () => {
    const token = createToken();

    const res = await request(app)
      .put('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: '0913552688',
        newPassword: '0913552688',
        confirmPassword: '0913552688',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 when user is not found in database', async () => {
    const token = createToken();
    prisma.user.findUnique.mockResolvedValue(null);

    const res = await request(app)
      .put('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: '0913552688',
        newPassword: 'newpassword123',
        confirmPassword: 'newpassword123',
      });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('USER_NOT_FOUND');
  });

  it('returns 403 when user account status is not Active', async () => {
    const token = createToken();
    prisma.user.findUnique.mockResolvedValue({
      id: 'BLC-001',
      email: 'thinh@vietqr.vn',
      status: 'Inactive',
      hashPassword: hashSha256('0913552688'),
    });

    const res = await request(app)
      .put('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: '0913552688',
        newPassword: 'newpassword123',
        confirmPassword: 'newpassword123',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_INACTIVE');
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('returns 400 when current password is incorrect and does not update DB', async () => {
    const token = createToken();
    prisma.user.findUnique.mockResolvedValue({
      id: 'BLC-001',
      email: 'thinh@vietqr.vn',
      status: 'Active',
      hashPassword: hashSha256('0913552688'),
    });

    const res = await request(app)
      .put('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: 'wrong-old-password',
        newPassword: 'newpassword123',
        confirmPassword: 'newpassword123',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CURRENT_PASSWORD');
    expect(res.body.error.message).toBe('Mật khẩu hiện tại không chính xác');
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('returns 200 and updates SHA-256 password to bcrypt hash', async () => {
    const token = createToken();
    prisma.user.findUnique.mockResolvedValue({
      id: 'BLC-001',
      email: 'thinh@vietqr.vn',
      status: 'Active',
      hashPassword: hashSha256('0913552688'),
    });
    prisma.user.update.mockResolvedValue({ id: 'BLC-001' });

    const res = await request(app)
      .put('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: '0913552688',
        newPassword: 'newpassword123',
        confirmPassword: 'newpassword123',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.message).toBe('Đổi mật khẩu thành công');
    expect(res.body.data.hashPassword).toBeUndefined();

    expect(prisma.user.update).toHaveBeenCalledTimes(1);
    const updateArg = prisma.user.update.mock.calls[0][0];
    expect(updateArg.where).toEqual({ id: 'BLC-001' });
    expect(updateArg.data.hashPassword).toMatch(/^\$2[aby]\$/);
    expect(await verifyPassword('newpassword123', updateArg.data.hashPassword)).toBe(true);
  });

  it('returns 200 when current password is already bcrypt-hashed', async () => {
    const token = createToken();
    const existingBcryptHash = await hashPassword('oldBcryptPass1');
    prisma.user.findUnique.mockResolvedValue({
      id: 'BLC-001',
      email: 'thinh@vietqr.vn',
      status: 'Active',
      hashPassword: existingBcryptHash,
    });
    prisma.user.update.mockResolvedValue({ id: 'BLC-001' });

    const res = await request(app)
      .put('/api/v1/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: 'oldBcryptPass1',
        newPassword: 'newBcryptPass2',
        confirmPassword: 'newBcryptPass2',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const updateArg = prisma.user.update.mock.calls[0][0];
    expect(await verifyPassword('newBcryptPass2', updateArg.data.hashPassword)).toBe(true);
  });
});
