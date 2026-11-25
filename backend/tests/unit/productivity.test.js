import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import prisma from '../../src/database/prisma.js';
import { config } from '../../src/config/env.js';
import {
  PRIORITY_PPI_WEIGHTS,
  computeEmployeeLeaveDaysInWindow,
  computeEmployeePpiRecord,
  getProductivityLeaderboard,
} from '../../src/modules/productivity/productivity.service.js';

vi.mock('../../src/database/prisma.js', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    task: {
      findMany: vi.fn(),
    },
    offRequest: {
      findMany: vi.fn(),
    },
    settingsOffDate: {
      findMany: vi.fn(),
    },
  },
}));

function createToken(payload = { id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' }) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '1h' });
}

function mockActiveUser(user = { id: 'BLC-001', role: 'BoD', status: 'Active' }) {
  prisma.user.findUnique.mockResolvedValueOnce(user);
}

describe('Productivity Service pure helpers', () => {
  it('PRIORITY_PPI_WEIGHTS defines exact priority base weights', () => {
    expect(PRIORITY_PPI_WEIGHTS).toEqual({
      Low: 10,
      Medium: 20,
      High: 35,
      Urgent: 50,
    });
  });

  it('computeEmployeeLeaveDaysInWindow clamps multi-day leave to [windowStartYmd, todayYmd] and excludes weekends and holidays (Review Focus #4)', () => {
    // Window: 2026-10-26 to 2026-11-25
    const windowStartYmd = '2026-10-26';
    const todayYmd = '2026-11-25';

    // Holiday on Wed 2026-10-28
    const holidays = [
      {
        id: 'OFF-1',
        name: 'Company Holiday',
        fromDate: new Date('2026-10-28T00:00:00.000Z'),
        toDate: new Date('2026-10-28T00:00:00.000Z'),
      },
    ];

    const approvedRequests = [
      // Multi-day request starting BEFORE windowStart (2026-10-22 Thu to 2026-11-01 Sun)
      // Clamped to 2026-10-26 (Mon) .. 2026-11-01 (Sun):
      // Mon 26, Tue 27, Wed 28 (Holiday - excluded), Thu 29, Fri 30, Sat 31 (Weekend), Sun 01 (Weekend)
      // => 4 working days inside window
      {
        offId: 'REQ-1',
        userId: 'BLC-002',
        status: 'Approved',
        offDatetime: 'Multi',
        offFromDatetime: new Date('2026-10-22T00:00:00.000Z'),
        offToDatetime: new Date('2026-11-01T00:00:00.000Z'),
      },
      // Morning half-day on Tue 2026-11-10 => +0.5 day
      {
        offId: 'REQ-2',
        userId: 'BLC-002',
        status: 'Approved',
        offDatetime: 'Morning',
        offFromDatetime: new Date('2026-11-10T00:00:00.000Z'),
        offToDatetime: new Date('2026-11-10T00:00:00.000Z'),
      },
      // Waiting request (should be ignored)
      {
        offId: 'REQ-3',
        userId: 'BLC-002',
        status: 'Waiting',
        offDatetime: 'Full',
        offFromDatetime: new Date('2026-11-12T00:00:00.000Z'),
        offToDatetime: new Date('2026-11-12T00:00:00.000Z'),
      },
      // Another user's request (should be ignored)
      {
        offId: 'REQ-4',
        userId: 'BLC-003',
        status: 'Approved',
        offDatetime: 'Full',
        offFromDatetime: new Date('2026-11-12T00:00:00.000Z'),
        offToDatetime: new Date('2026-11-12T00:00:00.000Z'),
      },
      // Completely before window (should be ignored)
      {
        offId: 'REQ-5',
        userId: 'BLC-002',
        status: 'Approved',
        offDatetime: 'Full',
        offFromDatetime: new Date('2026-10-10T00:00:00.000Z'),
        offToDatetime: new Date('2026-10-10T00:00:00.000Z'),
      },
    ];

    const days = computeEmployeeLeaveDaysInWindow(
      'BLC-002',
      approvedRequests,
      holidays,
      windowStartYmd,
      todayYmd
    );
    expect(days).toBe(4.5);
  });

  it('computeEmployeePpiRecord returns 0 across all metrics without NaN for active employee with 0 tasks and 0 leave days (Review Focus #2)', () => {
    const now = new Date('2026-11-25T03:00:00.000Z');
    const user = {
      id: 'BLC-008',
      name: 'Phạm Văn Mới',
      firstName: 'Mới',
      dept: 'Sale',
      role: 'Sale',
    };

    const record = computeEmployeePpiRecord(user, [], 0, now);
    expect(record).toEqual({
      userId: 'BLC-008',
      name: 'Phạm Văn Mới',
      firstName: 'Mới',
      dept: 'Sale',
      role: 'Sale',
      ppiScore: 0,
      completionRate: 0,
      offDays: 0,
      stats: {
        totalTasks: 0,
        completedTasks: 0,
        completedLast30Days: 0,
        inProgressTasks: 0,
        todoTasks: 0,
        overdueTasks: 0,
        onTimeCompletedTasks: 0,
      },
      breakdown: {
        completedPoints: 0,
        inProgressPoints: 0,
        onTimeBonus: 0,
        aiBonus: 0,
        overduePenalty: 0,
        leavePenalty: 0,
      },
    });
    expect(Number.isNaN(record.ppiScore)).toBe(false);
    expect(Number.isNaN(record.completionRate)).toBe(false);
  });

  it('computeEmployeePpiRecord excludes Draft tasks and accurately computes PPI score breakdown (Review Focus #3)', () => {
    const now = new Date('2026-11-25T03:00:00.000Z'); // 2026-11-25 in VN
    const user = {
      id: 'BLC-002',
      name: 'Nguyễn Hoàng Hiệp',
      firstName: 'Hiệp',
      dept: 'IT',
      role: 'Dev',
    };

    const tasks = [
      // 1. Draft task -> MUST be ignored completely
      {
        taskId: 'TSK-DRAFT',
        status: 'Draft',
        priority: 'Urgent',
        duration: 40,
        progress: 100,
        aiSmartScores: 95,
        createdAt: new Date('2026-11-20T03:00:00.000Z'),
        updatedAt: new Date('2026-11-20T03:00:00.000Z'),
      },
      // 2. Recent Completed High task on time, duration 10h, AI score 80
      // weight = 35, durationBonus = 5 => completedPoints = 40 * 1.0 = 40
      // onTimeBonus = +10
      // aiBonus = 80 * 0.2 * 1.0 = 16
      {
        taskId: 'TSK-COMP-1',
        status: 'Completed',
        priority: 'High',
        duration: 10,
        progress: 100,
        aiSmartScores: 80,
        deadline: new Date('2026-11-22T00:00:00.000Z'),
        createdAt: new Date('2026-11-15T03:00:00.000Z'),
        updatedAt: new Date('2026-11-20T03:00:00.000Z'),
      },
      // 3. Historical Completed Medium task (> 30 days ago), duration 0, on time
      // weight = 20, durationBonus = 0, multiplier = 0.25 => completedPoints += 5
      // onTimeCompletedTasks += 1, but onTimeBonus only applies in 30d window (+0)
      {
        taskId: 'TSK-COMP-OLD',
        status: 'Completed',
        priority: 'Medium',
        duration: 0,
        progress: 100,
        aiSmartScores: null,
        deadline: new Date('2026-09-15T00:00:00.000Z'),
        createdAt: new Date('2026-09-01T03:00:00.000Z'),
        updatedAt: new Date('2026-09-10T03:00:00.000Z'),
      },
      // 4. In_Progress Urgent task, 50% progress, overdue (deadline 2026-11-20 < 2026-11-25)
      // inProgressPoints = 50 * 0.5 * 0.6 = 15
      // overduePenalty += 15
      {
        taskId: 'TSK-INPROG-OVERDUE',
        status: 'In_Progress',
        priority: 'Urgent',
        duration: 8,
        progress: 50,
        aiSmartScores: 0,
        deadline: new Date('2026-11-20T00:00:00.000Z'),
        createdAt: new Date('2026-11-10T03:00:00.000Z'),
        updatedAt: new Date('2026-11-18T03:00:00.000Z'),
      },
      // 5. To_Do Low task, not overdue (deadline 2026-11-30)
      {
        taskId: 'TSK-TODO',
        status: 'To_Do',
        priority: 'Low',
        duration: 2,
        progress: 0,
        aiSmartScores: null,
        deadline: new Date('2026-11-30T00:00:00.000Z'),
        createdAt: new Date('2026-11-22T03:00:00.000Z'),
        updatedAt: new Date('2026-11-22T03:00:00.000Z'),
      },
    ];

    // 1.5 offDays => leavePenalty = 7.5
    const record = computeEmployeePpiRecord(user, tasks, 1.5, now);

    // Total non-Draft tasks = 4, completed = 2 => completionRate = 50%
    expect(record.stats).toEqual({
      totalTasks: 4,
      completedTasks: 2,
      completedLast30Days: 1,
      inProgressTasks: 1,
      todoTasks: 1,
      overdueTasks: 1,
      onTimeCompletedTasks: 2,
    });

    expect(record.breakdown).toEqual({
      completedPoints: 45,
      inProgressPoints: 15,
      onTimeBonus: 10,
      aiBonus: 16,
      overduePenalty: 15,
      leavePenalty: 7.5,
    });

    // ppiScore = 45 + 15 + 10 + 16 - 15 - 7.5 = 63.5
    expect(record.ppiScore).toBe(63.5);
    expect(record.completionRate).toBe(50);
    expect(record.offDays).toBe(1.5);
  });
});

describe('GET /api/v1/productivity integration tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/v1/productivity');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('returns 403 FORBIDDEN for non-BLC-001 users including Dev (BLC-002), Manager (BLC-004), other BoD (BLC-009), and lookalike BLC_001 (Review Focus #1)', async () => {
    const deniedAccounts = [
      { id: 'BLC-002', role: 'Dev', dept: 'IT', status: 'Active' },
      { id: 'BLC-004', role: 'Manager', dept: 'IT', status: 'Active' },
      { id: 'BLC-009', role: 'BoD', dept: 'BoD', status: 'Active' },
      { id: 'BLC_001', role: 'BoD', dept: 'BoD', status: 'Active' },
    ];

    for (const acc of deniedAccounts) {
      mockActiveUser(acc);
      const token = createToken(acc);
      const res = await request(app)
        .get('/api/v1/productivity')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });

  it('returns 200 OK for BLC-001 (BoD) with ranked non-BoD employees, KPI summary, Draft exclusion, and search/dept filtering', async () => {
    mockActiveUser({ id: 'BLC-001', role: 'BoD', dept: 'BoD', status: 'Active' });
    const token = createToken({ id: 'BLC-001', role: 'BoD', dept: 'BoD' });

    const nowIso = new Date().toISOString();

    prisma.user.findMany.mockResolvedValueOnce([
      { id: 'BLC-002', name: 'Nguyễn Hoàng Hiệp', firstName: 'Hiệp', dept: 'IT', role: 'Dev' },
      { id: 'BLC-003', name: 'Trần Thị Mai', firstName: 'Mai', dept: 'Sale', role: 'Sale' },
      { id: 'BLC-005', name: 'Lê Văn Không Việc', firstName: 'Việc', dept: 'Finance', role: 'Finance' },
    ]);

    prisma.task.findMany.mockResolvedValueOnce([
      // BLC-002: 2 completed Urgent tasks
      {
        taskId: 'TSK-1',
        assignee: 'BLC-002',
        status: 'Completed',
        priority: 'Urgent',
        duration: 20,
        progress: 100,
        aiSmartScores: 90,
        deadline: new Date(Date.now() + 86400000),
        createdAt: new Date(nowIso),
        updatedAt: new Date(nowIso),
      },
      {
        taskId: 'TSK-2',
        assignee: 'BLC-002',
        status: 'Completed',
        priority: 'High',
        duration: 10,
        progress: 100,
        aiSmartScores: 80,
        deadline: new Date(Date.now() + 86400000),
        createdAt: new Date(nowIso),
        updatedAt: new Date(nowIso),
      },
      // Draft task assigned to BLC-002 (even if returned, service must ignore Draft)
      {
        taskId: 'TSK-DRAFT',
        assignee: 'BLC-002',
        status: 'Draft',
        priority: 'Urgent',
        duration: 40,
        progress: 100,
        aiSmartScores: 100,
        createdAt: new Date(nowIso),
        updatedAt: new Date(nowIso),
      },
      // BLC-003: 1 completed Medium task, 1 To_Do task
      {
        taskId: 'TSK-3',
        assignee: 'BLC-003',
        status: 'Completed',
        priority: 'Medium',
        duration: 4,
        progress: 100,
        aiSmartScores: 70,
        deadline: new Date(Date.now() + 86400000),
        createdAt: new Date(nowIso),
        updatedAt: new Date(nowIso),
      },
      {
        taskId: 'TSK-4',
        assignee: 'BLC-003',
        status: 'To_Do',
        priority: 'Low',
        duration: 2,
        progress: 0,
        aiSmartScores: null,
        deadline: new Date(Date.now() + 86400000),
        createdAt: new Date(nowIso),
        updatedAt: new Date(nowIso),
      },
    ]);

    prisma.offRequest.findMany.mockResolvedValueOnce([]);
    prisma.settingsOffDate.findMany.mockResolvedValueOnce([]);

    const res = await request(app)
      .get('/api/v1/productivity')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    // Verify Prisma queried only Active non-BoD employees
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'Active',
          role: { not: 'BoD' },
        },
      })
    );

    const { summary, items } = res.body.data;
    expect(items).toHaveLength(3);
    expect(items[0].rank).toBe(1);
    expect(items[0].userId).toBe('BLC-002');
    expect(items[0].stats.totalTasks).toBe(2); // Draft excluded
    expect(items[0].completionRate).toBe(100);

    expect(items[1].rank).toBe(2);
    expect(items[1].userId).toBe('BLC-003');
    expect(items[1].stats.totalTasks).toBe(2);
    expect(items[1].completionRate).toBe(50);

    expect(items[2].rank).toBe(3);
    expect(items[2].userId).toBe('BLC-005');
    expect(items[2].ppiScore).toBe(0);
    expect(items[2].completionRate).toBe(0);

    expect(summary.topPerformer).toEqual({
      userId: 'BLC-002',
      name: 'Nguyễn Hoàng Hiệp',
      dept: 'IT',
      ppiScore: items[0].ppiScore,
    });
    expect(summary.totalEvaluatedTasks).toBe(4);
    expect(summary.averageCompletionRate).toBe(75); // 3 completed / 4 total = 75%
    expect(summary.windowDays).toBe(30);
  });

  it('filters by dept and search while preserving rank within department', async () => {
    const actor = { id: 'BLC-001', role: 'BoD' };
    prisma.user.findMany.mockResolvedValueOnce([
      { id: 'BLC-002', name: 'Nguyễn Hoàng Hiệp', firstName: 'Hiệp', dept: 'IT', role: 'Dev' },
      { id: 'BLC-004', name: 'Trường Đào', firstName: 'Trường', dept: 'IT', role: 'Manager' },
    ]);
    prisma.task.findMany.mockResolvedValueOnce([
      {
        taskId: 'TSK-1',
        assignee: 'BLC-002',
        status: 'Completed',
        priority: 'Urgent',
        duration: 10,
        progress: 100,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    prisma.offRequest.findMany.mockResolvedValueOnce([]);
    prisma.settingsOffDate.findMany.mockResolvedValueOnce([]);

    const result = await getProductivityLeaderboard(actor, { dept: 'IT', search: 'Trường' });
    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'Active',
          role: { not: 'BoD' },
          dept: 'IT',
        },
      })
    );
    expect(result.items).toHaveLength(1);
    expect(result.items[0].userId).toBe('BLC-004');
    expect(result.items[0].rank).toBe(2); // Rank #2 in IT preserved even when searching
  });
});
