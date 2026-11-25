import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import prisma from '../../src/database/prisma.js';
import { config } from '../../src/config/env.js';
import {
  buildVisibleTaskWhere,
  buildMineWhere,
  combineWhere,
} from '../../src/modules/tasks/tasks.service.js';
import { buildMineIssueWhere } from '../../src/modules/issues/issues.service.js';
import {
  getLast5VNWeeks,
  getAvatarShortLabel,
  canApproveTask,
  getUserNotifications,
} from '../../src/modules/dashboard/dashboard.service.js';

vi.mock('../../src/database/prisma.js', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    taskType: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    task: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      delete: vi.fn(),
      groupBy: vi.fn(),
    },
    issue: {
      findMany: vi.fn(),
      count: vi.fn(),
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

describe('Dashboard Service pure helpers', () => {
  it('getLast5VNWeeks computes 5 chronological Monday-to-Sunday weeks in UTC+7 accurately including Sunday boundaries (Review Focus #4)', () => {
    // Tuesday 2026-11-24 10:00:00 UTC+7 = 2026-11-24T03:00:00.000Z
    const weeksOnTuesday = getLast5VNWeeks(new Date('2026-11-24T03:00:00.000Z'));
    expect(weeksOnTuesday).toHaveLength(5);
    expect(weeksOnTuesday.map((w) => ({ weekStart: w.weekStart, weekEnd: w.weekEnd, label: w.label }))).toEqual([
      { weekStart: '2026-10-26', weekEnd: '2026-11-01', label: '26/10 - 01/11' },
      { weekStart: '2026-11-02', weekEnd: '2026-11-08', label: '02/11 - 08/11' },
      { weekStart: '2026-11-09', weekEnd: '2026-11-15', label: '09/11 - 15/11' },
      { weekStart: '2026-11-16', weekEnd: '2026-11-22', label: '16/11 - 22/11' },
      { weekStart: '2026-11-23', weekEnd: '2026-11-29', label: '23/11 - 29/11' },
    ]);

    const week4 = weeksOnTuesday[3]; // 16/11 - 22/11
    const week5 = weeksOnTuesday[4]; // 23/11 - 29/11

    // Monday 2026-11-23T00:00:00+07:00 is Sunday 2026-11-22T17:00:00.000Z
    expect(week5.startUtc.toISOString()).toBe('2026-11-22T17:00:00.000Z');
    expect(week5.endUtc.toISOString()).toBe('2026-11-29T17:00:00.000Z');

    // Boundary check: Monday 2026-11-23T00:30:00+07:00 (2026-11-22T17:30:00Z) belongs to new week (week5)
    const mondayEarlyUtc = new Date('2026-11-22T17:30:00.000Z');
    expect(mondayEarlyUtc >= week5.startUtc && mondayEarlyUtc < week5.endUtc).toBe(true);
    expect(mondayEarlyUtc >= week4.startUtc && mondayEarlyUtc < week4.endUtc).toBe(false);

    // Boundary check: Sunday 2026-11-22T23:30:00+07:00 (2026-11-22T16:30:00Z) belongs to old week (week4)
    const sundayLateUtc = new Date('2026-11-22T16:30:00.000Z');
    expect(sundayLateUtc >= week4.startUtc && sundayLateUtc < week4.endUtc).toBe(true);
    expect(sundayLateUtc >= week5.startUtc && sundayLateUtc < week5.endUtc).toBe(false);

    // When "now" itself is Sunday 2026-11-22T23:30:00+07:00, current week (5th) is 16/11 - 22/11 (steps back 6 days)
    const weeksOnSunday = getLast5VNWeeks(sundayLateUtc);
    expect(weeksOnSunday[4].weekStart).toBe('2026-11-16');
    expect(weeksOnSunday[4].weekEnd).toBe('2026-11-22');
    expect(weeksOnSunday[4].label).toBe('16/11 - 22/11');
  });

  it('getAvatarShortLabel extracts last word of full name or falls back to firstName or "?"', () => {
    expect(getAvatarShortLabel('Trường Đào', 'Trường')).toBe('Đào');
    expect(getAvatarShortLabel('  Nguyễn Hoàng Hiệp  ', 'Hiệp')).toBe('Hiệp');
    expect(getAvatarShortLabel('Single', '')).toBe('Single');
    expect(getAvatarShortLabel('   ', '  Minh  ')).toBe('Minh');
    expect(getAvatarShortLabel('', '')).toBe('?');
    expect(getAvatarShortLabel(null, undefined)).toBe('?');
  });

  it('canApproveTask allows only BoD or exact matching non-empty supervisor (Review Focus #3)', () => {
    expect(canApproveTask({ supervisor: null }, { id: 'BLC-001', role: 'BoD' })).toBe(true);
    expect(canApproveTask({ supervisor: 'BLC-004' }, { id: 'BLC-001', role: 'BoD' })).toBe(true);
    expect(canApproveTask({ supervisor: 'BLC-004' }, { id: 'BLC-004', role: 'Manager' })).toBe(true);
    expect(canApproveTask({ supervisor: ' BLC-002 ' }, { id: 'BLC-002', role: 'Dev' })).toBe(true);

    // Denied cases
    expect(canApproveTask({ supervisor: 'BLC-004' }, { id: 'BLC-002', role: 'Dev' })).toBe(false);
    expect(canApproveTask({ supervisor: null }, { id: 'BLC-002', role: 'Dev' })).toBe(false);
    expect(canApproveTask({ supervisor: '' }, { id: 'BLC-002', role: 'Dev' })).toBe(false);
    expect(canApproveTask({ supervisor: 'BLC-002' }, null)).toBe(false);
    expect(canApproveTask({ supervisor: 'BLC-002' }, {})).toBe(false);
  });
});

describe('Dashboard API (/api/v1/dashboard)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('GET /api/v1/dashboard/summary', () => {
    it('returns 401 UNAUTHORIZED when token is missing', async () => {
      const res = await request(app).get('/api/v1/dashboard/summary');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('aggregates 5 dashboard sections in 1 batch, scopes task queries by buildVisibleTaskWhere(actor), sorts dynamic P1 projectStats by total DESC, and handles null creatorUser safely', async () => {
      const devActor = { id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' };
      const token = createToken(devActor);

      // 1st user.findUnique is for requireActiveUser middleware, 2nd is for leaveSummary maxOffDays
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'BLC-002', role: 'Dev', status: 'Active' })
        .mockResolvedValueOnce({ id: 'BLC-002', maxOffDays: 15 });

      prisma.issue.count.mockResolvedValueOnce(8); // unresolvedIssues
      prisma.task.count
        .mockResolvedValueOnce(16) // inProgressTasks
        .mockResolvedValueOnce(357) // highPriorityTasks
        .mockResolvedValueOnce(1050) // completedTasks
        .mockResolvedValueOnce(2); // pendingApprovals.total

      // Dynamic P1 project types (including a newly added P1 type with 0 tasks)
      prisma.taskType.findMany.mockResolvedValueOnce([
        {
          typeId: 'TGTT',
          typeName: 'Trung gian thanh toán',
          typeDescription: 'Dự án TGTT',
          typePriority: 'P1',
        },
        {
          typeId: 'SysOps',
          typeName: 'Hạ tầng - Vận hành',
          typeDescription: 'Các công việc Hạ tầng - Vận hành',
          typePriority: 'P1',
        },
        {
          typeId: 'NEW_P1',
          typeName: 'Dự án P1 Mới',
          typeDescription: null,
          typePriority: 'P1',
        },
      ]);

      // 1st task.groupBy: by ['type', 'status'], 2nd task.groupBy: topPerformers by ['assignee']
      prisma.task.groupBy
        .mockResolvedValueOnce([
          { type: 'SysOps', status: 'In_Progress', _count: { _all: 2 } },
          { type: 'SysOps', status: 'Draft', _count: { _all: 1 } },
          { type: 'SysOps', status: 'Completed', _count: { _all: 203 } },
          { type: 'TGTT', status: 'To_Do', _count: { _all: 3 } },
          { type: 'TGTT', status: 'Completed', _count: { _all: 20 } },
        ])
        .mockResolvedValueOnce([
          { assignee: 'BLC-003', _count: { id: 142 } },
          { assignee: 'BLC-001', _count: { id: 140 } },
        ]);

      const now = new Date();
      const weeks = getLast5VNWeeks(now);
      const currentWeekMondayInsideUtc = new Date(weeks[4].startUtc.getTime() + 30 * 60 * 1000);
      const prevWeekSundayInsideUtc = new Date(weeks[4].startUtc.getTime() - 30 * 60 * 1000);

      // 1st task.findMany: recentCreatedTasks, 2nd: recentCompletedTasks, 3rd: pendingApprovalRows
      prisma.task.findMany
        .mockResolvedValueOnce([
          { createdAt: prevWeekSundayInsideUtc },
          { createdAt: currentWeekMondayInsideUtc },
          { createdAt: currentWeekMondayInsideUtc },
        ])
        .mockResolvedValueOnce([
          { updatedAt: currentWeekMondayInsideUtc },
        ])
        .mockResolvedValueOnce([
          {
            id: 'TSK_PENDING_1',
            title: 'Task do BLC-002 giám sát',
            createdAt: new Date('2026-11-23T01:53:39.000Z'),
            status: 'To_Do',
            accepted: false,
            supervisor: 'BLC-002',
            creatorUser: { id: 'BLC-003', name: 'Duy Anh', firstName: 'Anh' },
          },
          {
            id: 'TSK_PENDING_2',
            title: 'Task không có creatorUser (SetNull) và supervisor khác',
            createdAt: new Date('2026-11-22T01:00:00.000Z'),
            status: 'To_Do',
            accepted: false,
            supervisor: 'BLC-001',
            creatorUser: null,
          },
        ]);

      // user.findMany for topPerformers
      prisma.user.findMany.mockResolvedValueOnce([
        { id: 'BLC-003', name: 'Trường Đào', firstName: 'Trường' },
        { id: 'BLC-001', name: 'Thịnh Nguyễn', firstName: 'Thịnh' },
      ]);

      const res = await request(app)
        .get('/api/v1/dashboard/summary')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.meta.timezone).toBe('Asia/Ho_Chi_Minh');
      expect(res.body.meta.generatedAt).toEqual(expect.any(String));

      const { kpis, projectStats, weeklyStatus, pendingApprovals, topPerformers, leaveSummary } =
        res.body.data;

      expect(kpis).toEqual({
        unresolvedIssues: 8,
        inProgressTasks: 16,
        highPriorityTasks: 357,
        completedTasks: 1050,
      });

      // Verify Draft visibility filter was applied to highPriorityTasks and groupBy
      const expectedVisibleWhere = buildVisibleTaskWhere(devActor);
      expect(prisma.task.count).toHaveBeenCalledWith({
        where: combineWhere(expectedVisibleWhere, { priority: { in: ['High', 'Urgent'] } }),
      });
      expect(prisma.task.groupBy.mock.calls[0][0]).toEqual({
        by: ['type', 'status'],
        where: expectedVisibleWhere,
        _count: { _all: true },
      });

      // Sorted by total DESC: SysOps (206) -> TGTT (23) -> NEW_P1 (0)
      expect(projectStats).toEqual([
        {
          typeId: 'SysOps',
          typeName: 'Hạ tầng - Vận hành',
          typeDescription: 'Các công việc Hạ tầng - Vận hành',
          total: 206,
          inProgress: 2,
          pending: 1,
          completed: 203,
        },
        {
          typeId: 'TGTT',
          typeName: 'Trung gian thanh toán',
          typeDescription: 'Dự án TGTT',
          total: 23,
          inProgress: 0,
          pending: 3,
          completed: 20,
        },
        {
          typeId: 'NEW_P1',
          typeName: 'Dự án P1 Mới',
          typeDescription: null,
          total: 0,
          inProgress: 0,
          pending: 0,
          completed: 0,
        },
      ]);

      expect(weeklyStatus).toHaveLength(5);
      expect(weeklyStatus[3].created).toBe(1);
      expect(weeklyStatus[3].completed).toBe(0);
      expect(weeklyStatus[4].created).toBe(2);
      expect(weeklyStatus[4].completed).toBe(1);

      expect(pendingApprovals.total).toBe(2);
      expect(pendingApprovals.items).toHaveLength(2);
      expect(pendingApprovals.items[0].canApprove).toBe(true); // BLC-002 is supervisor
      expect(pendingApprovals.items[1].canApprove).toBe(false); // supervisor is BLC-001
      expect(pendingApprovals.items[1].creatorUser).toBeNull();

      // Non-BLC-001 users do not receive topPerformers
      expect(topPerformers).toEqual([]);

      expect(leaveSummary).toEqual({
        usedThisYear: 0,
        maxOffDays: 15,
        usedThisMonth: 0,
      });
    });

    it('returns topPerformers ranking exclusively for BoD user with exact ID BLC-001', async () => {
      const bodToken = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'BLC-001', role: 'BoD', status: 'Active' })
        .mockResolvedValueOnce({ id: 'BLC-001', maxOffDays: 12 });

      prisma.issue.count.mockResolvedValueOnce(0);
      prisma.task.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);
      prisma.taskType.findMany.mockResolvedValueOnce([]);
      prisma.task.groupBy
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          { assignee: 'BLC-003', _count: { id: 142 } },
          { assignee: 'BLC-001', _count: { id: 140 } },
        ]);
      prisma.task.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      prisma.user.findMany.mockResolvedValueOnce([
        { id: 'BLC-003', name: 'Trường Đào', firstName: 'Trường' },
        { id: 'BLC-001', name: 'Thịnh Nguyễn', firstName: 'Thịnh' },
      ]);

      const res = await request(app)
        .get('/api/v1/dashboard/summary')
        .set('Authorization', `Bearer ${bodToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.topPerformers).toEqual([
        {
          rank: 1,
          userId: 'BLC-003',
          name: 'Trường Đào',
          firstName: 'Trường',
          avatarLabel: 'Đào',
          completedCount: 142,
        },
        {
          rank: 2,
          userId: 'BLC-001',
          name: 'Thịnh Nguyễn',
          firstName: 'Thịnh',
          avatarLabel: 'Nguyễn',
          completedCount: 140,
        },
      ]);
    });

    it('handles empty topPerformers without calling prisma.user.findMany and defaults maxOffDays to 12', async () => {
      const token = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'BLC-001', role: 'BoD', status: 'Active' })
        .mockResolvedValueOnce(null);

      prisma.issue.count.mockResolvedValueOnce(0);
      prisma.task.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);
      prisma.taskType.findMany.mockResolvedValueOnce([]);
      prisma.task.groupBy.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
      prisma.task.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      const res = await request(app)
        .get('/api/v1/dashboard/summary')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.topPerformers).toEqual([]);
      expect(res.body.data.leaveSummary).toEqual({
        usedThisYear: 0,
        maxOffDays: 12,
        usedThisMonth: 0,
      });
      expect(prisma.user.findMany).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/v1/dashboard/tasks/:id/approve', () => {
    it('allows BoD or task Supervisor to approve a pending To_Do task atomically into In_Progress at 0% (200 OK)', async () => {
      const supervisorToken = createToken({
        id: 'BLC-004',
        email: 'manager@vietqr.vn',
        role: 'Manager',
        dept: 'IT',
      });
      mockActiveUser({ id: 'BLC-004', role: 'Manager', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK202611050853ABC',
        status: 'To_Do',
        accepted: false,
        supervisor: 'BLC-004',
        createdBy: 'BLC-002',
        assignee: 'BLC-002',
        collaborators: [],
      });
      prisma.task.updateMany.mockResolvedValueOnce({ count: 1 });

      const res = await request(app)
        .post('/api/v1/dashboard/tasks/TSK202611050853ABC/approve')
        .set('Authorization', `Bearer ${supervisorToken}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        data: {
          id: 'TSK202611050853ABC',
          status: 'In_Progress',
          progress: 0,
          accepted: true,
          message: 'Đã phê duyệt và chuyển công việc sang đang thực hiện',
        },
        meta: {},
      });

      expect(prisma.task.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'TSK202611050853ABC',
          status: 'To_Do',
          accepted: false,
        },
        data: {
          accepted: true,
          status: 'In_Progress',
          progress: 0,
          updatedAt: expect.any(Date),
        },
      });
    });

    it('returns 403 FORBIDDEN when caller is not BoD and not task Supervisor (including when supervisor is null)', async () => {
      const devToken = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });

      for (const supervisorVal of ['BLC-001', null]) {
        mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });
        prisma.task.findUnique.mockResolvedValueOnce({
          id: 'TSK202611050853ABC',
          status: 'To_Do',
          accepted: false,
          supervisor: supervisorVal,
          createdBy: 'BLC-002',
          assignee: 'BLC-002',
          collaborators: [],
        });

        const res = await request(app)
          .post('/api/v1/dashboard/tasks/TSK202611050853ABC/approve')
          .set('Authorization', `Bearer ${devToken}`);

        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('FORBIDDEN');
      }
      expect(prisma.task.updateMany).not.toHaveBeenCalled();
    });

    it('returns 404 TASK_NOT_FOUND when task does not exist or is another user Draft task', async () => {
      const bodToken = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });

      // Missing task
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });
      prisma.task.findUnique.mockResolvedValueOnce(null);
      const resMissing = await request(app)
        .post('/api/v1/dashboard/tasks/TSK_MISSING/approve')
        .set('Authorization', `Bearer ${bodToken}`);
      expect(resMissing.status).toBe(404);
      expect(resMissing.body.error.code).toBe('TASK_NOT_FOUND');

      // Unrelated Draft task (even for BoD)
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });
      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK_DRAFT_OTHER',
        status: 'Draft',
        accepted: false,
        supervisor: 'BLC-003',
        createdBy: 'BLC-002',
        assignee: 'BLC-002',
        collaborators: [],
      });
      const resOtherDraft = await request(app)
        .post('/api/v1/dashboard/tasks/TSK_DRAFT_OTHER/approve')
        .set('Authorization', `Bearer ${bodToken}`);
      expect(resOtherDraft.status).toBe(404);
      expect(resOtherDraft.body.error.code).toBe('TASK_NOT_FOUND');
    });

    it('returns 409 TASK_NOT_PENDING_APPROVAL when task is a visible Draft or already In_Progress/Completed', async () => {
      const bodToken = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });

      // Visible Draft (BoD is supervisor)
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });
      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK_DRAFT_VISIBLE',
        status: 'Draft',
        accepted: false,
        supervisor: 'BLC-001',
        createdBy: 'BLC-002',
        assignee: 'BLC-002',
        collaborators: [],
      });
      const resVisibleDraft = await request(app)
        .post('/api/v1/dashboard/tasks/TSK_DRAFT_VISIBLE/approve')
        .set('Authorization', `Bearer ${bodToken}`);
      expect(resVisibleDraft.status).toBe(409);
      expect(resVisibleDraft.body.error.code).toBe('TASK_NOT_PENDING_APPROVAL');

      // Completed task with accepted=false edge case
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });
      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK_COMPLETED',
        status: 'Completed',
        accepted: false,
        supervisor: 'BLC-001',
        createdBy: 'BLC-002',
        assignee: 'BLC-002',
        collaborators: [],
      });
      const resCompleted = await request(app)
        .post('/api/v1/dashboard/tasks/TSK_COMPLETED/approve')
        .set('Authorization', `Bearer ${bodToken}`);
      expect(resCompleted.status).toBe(409);
      expect(resCompleted.body.error.code).toBe('TASK_NOT_PENDING_APPROVAL');
    });

    it('returns 409 TASK_ALREADY_APPROVED when task.accepted is already true or atomic updateMany returns count 0', async () => {
      const bodToken = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });

      // Already accepted = true
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });
      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK_APPROVED',
        status: 'In_Progress',
        accepted: true,
        supervisor: 'BLC-001',
        createdBy: 'BLC-002',
        assignee: 'BLC-002',
        collaborators: [],
      });
      const resAlready = await request(app)
        .post('/api/v1/dashboard/tasks/TSK_APPROVED/approve')
        .set('Authorization', `Bearer ${bodToken}`);
      expect(resAlready.status).toBe(409);
      expect(resAlready.body.error.code).toBe('TASK_ALREADY_APPROVED');

      // Race condition: findUnique sees To_Do + accepted=false, but updateMany returns { count: 0 }
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });
      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK_RACE',
        status: 'To_Do',
        accepted: false,
        supervisor: 'BLC-001',
        createdBy: 'BLC-002',
        assignee: 'BLC-002',
        collaborators: [],
      });
      prisma.task.updateMany.mockResolvedValueOnce({ count: 0 });

      const resRace = await request(app)
        .post('/api/v1/dashboard/tasks/TSK_RACE/approve')
        .set('Authorization', `Bearer ${bodToken}`);
      expect(resRace.status).toBe(409);
      expect(resRace.body.error.code).toBe('TASK_ALREADY_APPROVED');
    });

    it('returns 400 VALIDATION_ERROR when task id param exceeds 50 characters', async () => {
      const bodToken = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });

      const tooLongId = 'T'.repeat(55);
      const res = await request(app)
        .post(`/api/v1/dashboard/tasks/${tooLongId}/approve`)
        .set('Authorization', `Bearer ${bodToken}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(prisma.task.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/v1/dashboard/notifications', () => {
    it('returns 401 UNAUTHORIZED when token is missing', async () => {
      const res = await request(app).get('/api/v1/dashboard/notifications');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns personalized notifications for BoD in priority order (pending_approval -> issue_unresolved -> task_urgent -> task_active) and deduplicates pending tasks', async () => {
      const bodActor = { id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' };
      const token = createToken(bodActor);
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });

      // 1st task.findMany: pending_approval, 2nd task.findMany: related tasks
      prisma.task.findMany
        .mockResolvedValueOnce([
          {
            id: 'TSK_PEND_1',
            title: 'Thêm xử lý callback thanh toán',
            type: 'TGTT',
            status: 'To_Do',
            accepted: false,
            supervisor: 'BLC-004',
            createdBy: 'BLC-003',
            createdAt: new Date('2026-11-24T17:18:00.000Z'),
            updatedAt: new Date('2026-11-24T17:18:00.000Z'),
            creatorUser: { id: 'BLC-003', name: 'Duy Anh', firstName: 'Anh', dept: 'IT', role: 'Dev' },
            taskType: { typeId: 'TGTT', typeName: 'Trung gian thanh toán' },
          },
        ])
        .mockResolvedValueOnce([
          // Duplicate of TSK_PEND_1 must be filtered out from related tasks
          {
            id: 'TSK_PEND_1',
            title: 'Thêm xử lý callback thanh toán',
            type: 'TGTT',
            priority: 'High',
            status: 'To_Do',
            progress: 0,
            deadline: null,
            accepted: false,
            createdAt: new Date('2026-11-24T17:18:00.000Z'),
            updatedAt: new Date('2026-11-24T17:18:00.000Z'),
            taskType: { typeId: 'TGTT', typeName: 'Trung gian thanh toán' },
          },
          {
            id: 'TSK_URGENT_1',
            title: 'Tối ưu tải core banking',
            type: 'Core_1.0',
            priority: 'Urgent',
            status: 'In_Progress',
            progress: 65,
            deadline: new Date('2026-11-30T00:00:00.000Z'),
            accepted: true,
            createdAt: new Date('2026-11-23T10:00:00.000Z'),
            updatedAt: new Date('2026-11-24T15:00:00.000Z'),
            taskType: { typeId: 'Core_1.0', typeName: 'Core 1.0' },
          },
          {
            id: 'TSK_ACTIVE_1',
            title: 'Rà soát tài liệu vận hành',
            type: 'SysOps',
            priority: 'Medium',
            status: 'In_Progress',
            progress: 30,
            deadline: new Date('2026-12-20T00:00:00.000Z'),
            accepted: true,
            createdAt: new Date('2026-11-22T10:00:00.000Z'),
            updatedAt: new Date('2026-11-24T12:00:00.000Z'),
            taskType: { typeId: 'SysOps', typeName: 'Hạ tầng - Vận hành' },
          },
        ]);

      prisma.issue.findMany.mockResolvedValueOnce([
        {
          id: 'IBS_HIGH_1',
          title: 'Lỗi kết nối cổng eInvoice',
          system: 'eInvoice',
          severity: 'Critical',
          status: 'In_Progress',
          reportedAt: new Date('2026-11-24T08:00:00.000Z'),
          updatedAt: new Date('2026-11-24T16:00:00.000Z'),
          systemType: { typeId: 'eInvoice', typeName: 'Hóa đơn điện tử' },
        },
      ]);

      const res = await request(app)
        .get('/api/v1/dashboard/notifications')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.meta.total).toBe(4);
      expect(res.body.meta.generatedAt).toEqual(expect.any(String));

      const items = res.body.data.items;
      expect(items.map((i) => i.id)).toEqual([
        'pending_approval:TSK_PEND_1',
        'issue_unresolved:IBS_HIGH_1',
        'task_urgent:TSK_URGENT_1',
        'task_active:TSK_ACTIVE_1',
      ]);

      expect(items[0]).toEqual({
        id: 'pending_approval:TSK_PEND_1',
        category: 'pending_approval',
        entityType: 'task',
        entityId: 'TSK_PEND_1',
        title: 'Thêm xử lý callback thanh toán',
        subtitle: 'Chờ bạn phê duyệt • Tạo bởi: Duy Anh',
        badgeLabel: 'Cần duyệt',
        severity: 'high',
        targetPath: '/',
        timestamp: '2026-11-24T17:18:00.000Z',
        updatedAt: '2026-11-24T17:18:00.000Z',
      });

      expect(items[1]).toEqual({
        id: 'issue_unresolved:IBS_HIGH_1',
        category: 'issue_unresolved',
        entityType: 'issue',
        entityId: 'IBS_HIGH_1',
        title: 'Lỗi kết nối cổng eInvoice',
        subtitle: 'Hệ thống: Hóa đơn điện tử • Trạng thái: In Progress',
        badgeLabel: 'Bug • Critical',
        severity: 'high',
        targetPath: '/issues?statusGroup=unresolved',
        timestamp: '2026-11-24T16:00:00.000Z',
        updatedAt: '2026-11-24T16:00:00.000Z',
      });

      expect(items[2]).toEqual({
        id: 'task_urgent:TSK_URGENT_1',
        category: 'task_urgent',
        entityType: 'task',
        entityId: 'TSK_URGENT_1',
        title: 'Tối ưu tải core banking',
        subtitle: 'Công việc gấp / sắp đến hạn • Tiến độ: 65%',
        badgeLabel: 'Gấp • Đến hạn',
        severity: 'high',
        targetPath: '/tasks?tab=urgentDue&mine=true',
        timestamp: '2026-11-24T15:00:00.000Z',
        updatedAt: '2026-11-24T15:00:00.000Z',
      });

      expect(items[3]).toEqual({
        id: 'task_active:TSK_ACTIVE_1',
        category: 'task_active',
        entityType: 'task',
        entityId: 'TSK_ACTIVE_1',
        title: 'Rà soát tài liệu vận hành',
        subtitle: 'Đang thực hiện (30%) • Hạ tầng - Vận hành',
        badgeLabel: 'Công việc',
        severity: 'normal',
        targetPath: '/tasks?tab=inProgress&mine=true',
        timestamp: '2026-11-24T12:00:00.000Z',
        updatedAt: '2026-11-24T12:00:00.000Z',
      });

      // Verify BoD query filters
      expect(prisma.task.findMany.mock.calls[0][0].where).toEqual({
        status: 'To_Do',
        accepted: false,
      });
      expect(prisma.issue.findMany.mock.calls[0][0].where).toEqual({
        status: { in: ['Open', 'In_Progress', 'Review'] },
        OR: [buildMineIssueWhere('BLC-001'), { severity: { in: ['High', 'Critical'] } }],
      });
    });

    it('scopes Dev notifications strictly to supervised pending_approval tasks, Dev-related unresolved issues, and Dev-related tasks (Review Focus #3)', async () => {
      const devActor = { id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' };
      const now = new Date('2026-11-24T03:00:00.000Z'); // 2026-11-24 10:00 UTC+7

      prisma.task.findMany
        .mockResolvedValueOnce([
          {
            id: 'TSK_SUP_BY_DEV',
            title: 'Task giao BLC-002 giám sát',
            type: 'DEV',
            status: 'To_Do',
            accepted: false,
            supervisor: 'BLC-002',
            createdBy: 'BLC-003',
            createdAt: new Date('2026-11-24T01:00:00.000Z'),
            updatedAt: new Date('2026-11-24T01:00:00.000Z'),
            creatorUser: null,
            taskType: null,
          },
        ])
        .mockResolvedValueOnce([
          {
            id: 'TSK_DUE_SOON',
            title: 'Task hạn chót trong 2 ngày tới',
            type: 'DEV',
            priority: 'Medium',
            status: 'In_Progress',
            progress: 50,
            deadline: new Date('2026-11-26T00:00:00.000Z'),
            accepted: true,
            createdAt: new Date('2026-11-23T01:00:00.000Z'),
            updatedAt: new Date('2026-11-24T02:00:00.000Z'),
            taskType: { typeId: 'DEV', typeName: 'Phát triển' },
          },
          {
            id: 'TSK_MY_TODO',
            title: 'Task do Dev tạo đang chờ BoD duyệt',
            type: 'SysOps',
            priority: 'High',
            status: 'To_Do',
            progress: 0,
            deadline: null,
            accepted: false,
            createdAt: new Date('2026-11-23T05:00:00.000Z'),
            updatedAt: new Date('2026-11-23T05:00:00.000Z'),
            taskType: null,
          },
        ]);

      prisma.issue.findMany.mockResolvedValueOnce([
        {
          id: 'IBS_DEV_1',
          title: 'Bug giao cho Dev',
          system: 'Web',
          severity: 'Medium',
          status: 'Open',
          reportedAt: new Date('2026-11-23T08:00:00.000Z'),
          updatedAt: new Date('2026-11-23T09:00:00.000Z'),
          systemType: null,
        },
      ]);

      const result = await getUserNotifications(devActor, now);

      expect(prisma.task.findMany.mock.calls[0][0].where).toEqual({
        status: 'To_Do',
        accepted: false,
        supervisor: 'BLC-002',
      });
      expect(prisma.issue.findMany.mock.calls[0][0].where).toEqual(
        combineWhere(
          { status: { in: ['Open', 'In_Progress', 'Review'] } },
          buildMineIssueWhere('BLC-002')
        )
      );
      expect(prisma.task.findMany.mock.calls[1][0].where).toEqual(
        combineWhere(
          buildVisibleTaskWhere(devActor),
          buildMineWhere('BLC-002'),
          { status: { in: ['To_Do', 'In_Progress'] } }
        )
      );

      expect(result.items.map((i) => ({ id: i.id, category: i.category, targetPath: i.targetPath }))).toEqual([
        {
          id: 'pending_approval:TSK_SUP_BY_DEV',
          category: 'pending_approval',
          targetPath: '/',
        },
        {
          id: 'issue_unresolved:IBS_DEV_1',
          category: 'issue_unresolved',
          targetPath: '/issues?statusGroup=unresolved',
        },
        {
          id: 'task_urgent:TSK_DUE_SOON',
          category: 'task_urgent',
          targetPath: '/tasks?tab=urgentDue&mine=true',
        },
        {
          id: 'task_active:TSK_MY_TODO',
          category: 'task_active',
          targetPath: '/tasks?tab=pending&mine=true',
        },
      ]);
      expect(result.items[0].subtitle).toBe('Chờ bạn phê duyệt • Tạo bởi: BLC-003');
      expect(result.items[1].severity).toBe('normal');
      expect(result.items[3].badgeLabel).toBe('Chờ duyệt');
      expect(result.items[3].subtitle).toBe('Đang chờ phê duyệt • SysOps');
    });

    it('includes approvable pending off-requests in notifications for Manager (<= 1 day same dept) and BoD (all), with targetPath /off-requests?status=Waiting', async () => {
      const itManager = { id: 'BLC-004', email: 'mgr@vietqr.vn', role: 'Manager', dept: 'IT' };
      const now = new Date('2026-11-25T03:00:00.000Z');

      prisma.task.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
      prisma.issue.findMany.mockResolvedValueOnce([]);
      prisma.settingsOffDate.findMany.mockResolvedValueOnce([]);
      prisma.offRequest.findMany.mockResolvedValueOnce([
        // 1-day request from IT Dev -> Manager can approve
        {
          offId: '20261125093012ABC',
          userId: 'BLC-002',
          deptId: 'IT',
          offDatetime: 'Full',
          offFromDatetime: new Date('2026-11-26T00:00:00.000Z'),
          offToDatetime: new Date('2026-11-26T00:00:00.000Z'),
          status: 'Waiting',
          reason: 'Việc cá nhân/gia đình',
          createdAt: new Date('2026-11-25T02:30:12.000Z'),
          requesterUser: { id: 'BLC-002', name: 'Nguyễn Hoàng Hiệp', firstName: 'Hiệp', dept: 'IT', role: 'Dev' },
        },
        // 2-day request from IT Dev -> requires BoD, Manager cannot approve so filtered out
        {
          offId: '20261125093500XYZ',
          userId: 'BLC-002',
          deptId: 'IT',
          offDatetime: 'Multi',
          offFromDatetime: new Date('2026-11-25T00:00:00.000Z'),
          offToDatetime: new Date('2026-11-26T00:00:00.000Z'),
          status: 'Waiting',
          reason: 'Du lịch',
          createdAt: new Date('2026-11-25T02:35:00.000Z'),
          requesterUser: { id: 'BLC-002', name: 'Nguyễn Hoàng Hiệp', firstName: 'Hiệp', dept: 'IT', role: 'Dev' },
        },
      ]);

      const result = await getUserNotifications(itManager, now);
      expect(result.items).toHaveLength(1);
      expect(result.items[0]).toEqual({
        id: 'off_pending_approval:20261125093012ABC',
        category: 'pending_approval',
        entityType: 'off_request',
        entityId: '20261125093012ABC',
        title: 'Xin nghỉ phép (1 ngày): Nguyễn Hoàng Hiệp',
        subtitle: 'Lý do: Việc cá nhân/gia đình • Phòng: IT',
        badgeLabel: 'Duyệt nghỉ phép',
        severity: 'high',
        targetPath: '/off-requests?status=Waiting',
        timestamp: '2026-11-25T02:30:12.000Z',
        updatedAt: '2026-11-25T02:30:12.000Z',
      });
    });
  });
});
