import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import prisma from '../../src/database/prisma.js';
import { config } from '../../src/config/env.js';

vi.mock('../../src/database/prisma.js', () => {
  return {
    default: {
      user: {
        findUnique: vi.fn(),
      },
    },
  };
});

describe('GET /api/v1/auth/me', () => {
  it('should return 401 when no token is provided', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('should return current user when valid token is provided in header', async () => {
    const token = jwt.sign(
      { id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' },
      config.jwtSecret,
      { expiresIn: '1d' }
    );

    prisma.user.findUnique.mockResolvedValue({
      id: 'BLC-001',
      name: 'Thinh Nguyen',
      email: 'thinh@vietqr.vn',
      phone: '0913552688',
      dept: 'BoD',
      role: 'BoD',
      status: 'Active',
    });

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('thinh@vietqr.vn');
    expect(res.body.data.user.name).toBe('Thinh Nguyen');
  });
});
