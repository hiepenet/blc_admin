import { describe, it, expect, vi, beforeEach } from 'vitest';
import prisma from '../../src/database/prisma.js';
import { AppError } from '../../src/errors/AppError.js';
import { requireActiveUser } from '../../src/middlewares/activeUser.middleware.js';

vi.mock('../../src/database/prisma.js', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
    },
  },
}));

describe('requireActiveUser middleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls next with 401 UNAUTHORIZED when req.user is missing', async () => {
    const req = {};
    const res = {};
    const next = vi.fn();

    await requireActiveUser(req, res, next);

    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(401);
    expect(err.code).toBe('UNAUTHORIZED');
  });

  it('calls next with 401 UNAUTHORIZED when user does not exist in DB', async () => {
    const req = { user: { id: 'BLC-999', role: 'Dev' } };
    const res = {};
    const next = vi.fn();
    prisma.user.findUnique.mockResolvedValue(null);

    await requireActiveUser(req, res, next);

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 'BLC-999' },
      select: { id: true, role: true, status: true },
    });
    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(401);
    expect(err.code).toBe('UNAUTHORIZED');
  });

  it('calls next with 403 ACCOUNT_INACTIVE when DB user status is not Active', async () => {
    const req = { user: { id: 'BLC-002', role: 'Dev' } };
    const res = {};
    const next = vi.fn();
    prisma.user.findUnique.mockResolvedValue({
      id: 'BLC-002',
      role: 'Dev',
      status: 'Locked',
    });

    await requireActiveUser(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(403);
    expect(err.code).toBe('ACCOUNT_INACTIVE');
  });

  it('syncs req.user.role from DB and calls next() when user is Active', async () => {
    const req = { user: { id: 'BLC-002', role: 'Staff' } };
    const res = {};
    const next = vi.fn();
    prisma.user.findUnique.mockResolvedValue({
      id: 'BLC-002',
      role: 'BoD',
      status: 'Active',
    });

    await requireActiveUser(req, res, next);

    expect(req.user.role).toBe('BoD');
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });

  it('forwards unexpected database errors to next(error)', async () => {
    const req = { user: { id: 'BLC-002', role: 'Dev' } };
    const res = {};
    const next = vi.fn();
    const dbError = new Error('DB connection lost');
    prisma.user.findUnique.mockRejectedValue(dbError);

    await requireActiveUser(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(dbError);
  });
});
