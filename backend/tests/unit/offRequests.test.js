import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import prisma from '../../src/database/prisma.js';
import { config } from '../../src/config/env.js';
import {
  generateOffRequestId,
  generateHolidayId,
  isWeekendYmd,
  isHolidayYmd,
  enumerateWorkingDays,
  calculateEffectiveOffDays,
  buildOffRequestsVisibilityWhere,
  canApproveOffRequest,
  canCancelOffRequest,
  computeUserLeaveSummary,
} from '../../src/modules/offRequests/offRequests.service.js';

vi.mock('../../src/database/prisma.js', () => ({
  default: {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    settingsOffDate: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      delete: vi.fn(),
    },
    offRequest: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

function createToken(payload = { id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' }) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '1h' });
}

function mockActiveUser(user = { id: 'BLC-001', role: 'BoD', dept: 'BoD', status: 'Active' }) {
  prisma.user.findUnique.mockResolvedValueOnce(user);
}

describe('OffRequests Service pure helpers', () => {
  it('generateOffRequestId and generateHolidayId format timestamps in UTC+7 accurately', () => {
    // 2026-02-22T17:30:59.000Z in UTC = 2026-02-23 00:30:59 in UTC+7
    const fixedNow = new Date('2026-02-22T17:30:59.000Z');
    const offId = generateOffRequestId(fixedNow);
    expect(offId).toMatch(/^20260223003059[A-Z0-9]{3}$/);

    // 2026-02-22T06:09:15.000Z in UTC = 2026-02-22 13:09:15 in UTC+7
    const holidayNow = new Date('2026-02-22T06:09:15.000Z');
    const holidayId = generateHolidayId(holidayNow);
    expect(holidayId).toMatch(/^OFF20260222130915[A-Z0-9]{3}$/);
  });

  it('isWeekendYmd and isHolidayYmd identify Saturdays, Sundays, and holidays without double-counting', () => {
    // 2026-11-27 is Friday, 2026-11-28 is Saturday, 2026-11-29 is Sunday, 2026-11-30 is Monday
    expect(isWeekendYmd('2026-11-27')).toBe(false);
    expect(isWeekendYmd('2026-11-28')).toBe(true);
    expect(isWeekendYmd('2026-11-29')).toBe(true);
    expect(isWeekendYmd('2026-11-30')).toBe(false);

    const holidays = [
      {
        id: 'OFF1',
        name: 'Nghỉ lễ công ty',
        fromDate: new Date('2026-11-29T00:00:00.000Z'), // Sunday
        toDate: new Date('2026-12-01T00:00:00.000Z'), // Tuesday
      },
      {
        id: 'OFF2',
        name: 'Nghỉ lễ chồng lấn',
        fromDate: '2026-11-30',
        toDate: '2026-12-02', // Wednesday
      },
    ];

    expect(isHolidayYmd('2026-11-27', holidays)).toBe(false);
    expect(isHolidayYmd('2026-11-29', holidays)).toBe(true);
    expect(isHolidayYmd('2026-11-30', holidays)).toBe(true);
    expect(isHolidayYmd('2026-12-02', holidays)).toBe(true);
    expect(isHolidayYmd('2026-12-03', holidays)).toBe(false);

    // Enumerate from Friday 2026-11-27 to Thursday 2026-12-03:
    // - 2026-11-27 (Fri): working day (1)
    // - 2026-11-28 (Sat): weekend
    // - 2026-11-29 (Sun): weekend + holiday (excluded once!)
    // - 2026-11-30 (Mon): holiday (overlapping OFF1 & OFF2, excluded once!)
    // - 2026-12-01 (Tue): holiday
    // - 2026-12-02 (Wed): holiday
    // - 2026-12-03 (Thu): working day (2)
    const workingDays = enumerateWorkingDays('2026-11-27', '2026-12-03', holidays);
    expect(workingDays).toEqual(['2026-11-27', '2026-12-03']);

    expect(
      calculateEffectiveOffDays(
        { offDatetime: 'Multi', fromDate: '2026-11-27', toDate: '2026-12-03' },
        holidays
      )
    ).toBe(2);

    // Morning / Afternoon / Full on working day vs weekend/holiday
    expect(
      calculateEffectiveOffDays(
        { offDatetime: 'Morning', fromDate: '2026-11-27' },
        holidays
      )
    ).toBe(0.5);
    expect(
      calculateEffectiveOffDays(
        { offDatetime: 'Afternoon', fromDate: '2026-11-27' },
        holidays
      )
    ).toBe(0.5);
    expect(
      calculateEffectiveOffDays({ offDatetime: 'Full', fromDate: '2026-11-27' }, holidays)
    ).toBe(1);
    expect(
      calculateEffectiveOffDays({ offDatetime: 'Full', fromDate: '2026-11-28' }, holidays)
    ).toBe(0);
    expect(
      calculateEffectiveOffDays(
        { offDatetime: 'Morning', fromDate: '2026-11-30' },
        holidays
      )
    ).toBe(0);
  });

  it('enforces visibility and RBAC rules for < 2 days vs >= 2 days and prevents Manager self-approval (Review Focus #3 & #4)', () => {
    const bodActor = { id: 'BLC-001', role: 'BoD', dept: 'BoD' };
    const itManager = { id: 'BLC-004', role: 'Manager', dept: 'IT' };
    const saleManager = { id: 'BLC-005', role: 'Manager', dept: 'Sale' };
    const itDev = { id: 'BLC-002', role: 'Dev', dept: 'IT' };

    expect(buildOffRequestsVisibilityWhere(bodActor)).toEqual({});
    expect(buildOffRequestsVisibilityWhere(itManager)).toEqual({ deptId: 'IT' });
    expect(buildOffRequestsVisibilityWhere(itDev)).toEqual({ userId: 'BLC-002' });

    const devWaitingReq = {
      offId: '20261125090000ABC',
      userId: 'BLC-002',
      deptId: 'IT',
      status: 'Waiting',
      createdBy: 'BLC-002',
    };

    // 0.5 or 1 day: IT Manager OR BoD can approve; Sale Manager or Dev cannot
    expect(canApproveOffRequest(devWaitingReq, 0.5, itManager)).toBe(true);
    expect(canApproveOffRequest(devWaitingReq, 1, itManager)).toBe(true);
    expect(canApproveOffRequest(devWaitingReq, 1, bodActor)).toBe(true);
    expect(canApproveOffRequest(devWaitingReq, 1, saleManager)).toBe(false);
    expect(canApproveOffRequest(devWaitingReq, 1, itDev)).toBe(false);

    // >= 2 days: ONLY BoD can approve; IT Manager is denied
    expect(canApproveOffRequest(devWaitingReq, 2, itManager)).toBe(false);
    expect(canApproveOffRequest(devWaitingReq, 3, itManager)).toBe(false);
    expect(canApproveOffRequest(devWaitingReq, 2, bodActor)).toBe(true);

    // Manager's own 1-day request: Manager cannot self-approve, only BoD can
    const managerOwnReq = {
      offId: '20261125090000MGR',
      userId: 'BLC-004',
      deptId: 'IT',
      status: 'Waiting',
      createdBy: 'BLC-004',
    };
    expect(canApproveOffRequest(managerOwnReq, 1, itManager)).toBe(false);
    expect(canApproveOffRequest(managerOwnReq, 1, bodActor)).toBe(true);

    // Finalized requests cannot be approved or cancelled
    expect(
      canApproveOffRequest({ ...devWaitingReq, status: 'Approved' }, 1, bodActor)
    ).toBe(false);
    expect(canCancelOffRequest(devWaitingReq, itDev)).toBe(true);
    expect(canCancelOffRequest(devWaitingReq, itManager)).toBe(false);
    expect(canCancelOffRequest({ ...devWaitingReq, status: 'Approved' }, itDev)).toBe(false);
  });

  it('computeUserLeaveSummary calculates usedThisYear, usedThisMonth, and pendingThisYear in UTC+7 with decimal support', async () => {
    const now = new Date('2026-11-25T03:00:00.000Z'); // 2026-11-25 in UTC+7
    const holidays = [
      {
        id: 'OFF_NOV',
        name: 'Nghỉ lễ tháng 11',
        fromDate: new Date('2026-11-20T00:00:00.000Z'),
        toDate: new Date('2026-11-20T00:00:00.000Z'),
      },
    ];
    const requests = [
      // Approved 1 day in Oct 2026 (Thu 2026-10-15)
      {
        offId: 'REQ1',
        userId: 'BLC-002',
        status: 'Approved',
        offDatetime: 'Full',
        offFromDatetime: new Date('2026-10-15T00:00:00.000Z'),
        offToDatetime: new Date('2026-10-15T00:00:00.000Z'),
      },
      // Approved 0.5 day in Nov 2026 (Wed 2026-11-18)
      {
        offId: 'REQ2',
        userId: 'BLC-002',
        status: 'Approved',
        offDatetime: 'Morning',
        offFromDatetime: new Date('2026-11-18T00:00:00.000Z'),
        offToDatetime: new Date('2026-11-18T00:00:00.000Z'),
      },
      // Approved Multi in Nov 2026: Thu 2026-11-19 to Mon 2026-11-23
      // Thu 19 (1), Fri 20 (holiday -> 0), Sat 21 (0), Sun 22 (0), Mon 23 (1) => 2 working days
      {
        offId: 'REQ3',
        userId: 'BLC-002',
        status: 'Approved',
        offDatetime: 'Multi',
        offFromDatetime: new Date('2026-11-19T00:00:00.000Z'),
        offToDatetime: new Date('2026-11-23T00:00:00.000Z'),
      },
      // Waiting 1 day in Nov 2026 (Thu 2026-11-26)
      {
        offId: 'REQ4',
        userId: 'BLC-002',
        status: 'Waiting',
        offDatetime: 'Full',
        offFromDatetime: new Date('2026-11-26T00:00:00.000Z'),
        offToDatetime: new Date('2026-11-26T00:00:00.000Z'),
      },
    ];

    const summary = await computeUserLeaveSummary('BLC-002', 12, now, {
      requests,
      holidays,
    });

    expect(summary).toEqual({
      usedThisYear: 3.5, // 1 (Oct) + 0.5 (Nov) + 2 (Nov)
      maxOffDays: 12,
      usedThisMonth: 2.5, // 0.5 + 2 in Nov
      pendingThisYear: 1,
    });
  });
});

describe('OffRequests API (/api/v1/off-requests)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('GET /api/v1/off-requests', () => {
    it('scopes query by role (Dev sees only self, Manager sees own dept, BoD sees all) and returns enriched items, leaveSummary, and holidays', async () => {
      const itManager = { id: 'BLC-004', email: 'mgr@vietqr.vn', role: 'Manager', dept: 'IT' };
      const token = createToken(itManager);

      // 1st user.findUnique: requireActiveUser, 2nd: currentUser maxOffDays
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'BLC-004', role: 'Manager', dept: 'IT', status: 'Active' })
        .mockResolvedValueOnce({ id: 'BLC-004', maxOffDays: 12 });

      const row1Day = {
        offId: '20261125093012ABC',
        userId: 'BLC-002',
        deptId: 'IT',
        offFromDatetime: new Date('2026-11-26T00:00:00.000Z'),
        offToDatetime: new Date('2026-11-26T00:00:00.000Z'),
        offDatetime: 'Full',
        offType: 'Nghỉ phép',
        reason: 'Việc cá nhân/gia đình',
        createdBy: 'BLC-002',
        createdAt: new Date('2026-11-25T02:30:12.000Z'),
        status: 'Waiting',
        approvedBy: null,
        approvedAt: null,
        requesterUser: {
          id: 'BLC-002',
          name: 'Nguyễn Hoàng Hiệp',
          firstName: 'Hiệp',
          dept: 'IT',
          role: 'Dev',
        },
        approverUser: null,
      };

      const row3Days = {
        ...row1Day,
        offId: '20261125093500XYZ',
        offDatetime: 'Multi',
        offFromDatetime: new Date('2026-11-25T00:00:00.000Z'), // Wed
        offToDatetime: new Date('2026-11-27T00:00:00.000Z'), // Fri (3 working days)
      };

      // 1st offRequest.findMany: paginated list, 2nd: actor's leave summary requests
      prisma.offRequest.findMany
        .mockResolvedValueOnce([row1Day, row3Days])
        .mockResolvedValueOnce([]);
      prisma.offRequest.count.mockResolvedValueOnce(2);
      prisma.settingsOffDate.findMany.mockResolvedValueOnce([
        {
          id: 'OFF202602221309ABC',
          name: 'Nghỉ Tết nguyên đán',
          fromDate: new Date('2026-02-14T00:00:00.000Z'),
          toDate: new Date('2026-02-22T00:00:00.000Z'),
          createdBy: 'BLC-001',
          createdAt: new Date('2026-02-22T06:09:00.000Z'),
        },
      ]);

      const res = await request(app)
        .get('/api/v1/off-requests?status=Waiting')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // Verify Manager visibility scope: deptId = 'IT' and status = 'Waiting'
      expect(prisma.offRequest.findMany.mock.calls[0][0].where).toEqual({
        AND: [{ deptId: 'IT' }, { status: 'Waiting' }],
      });

      const { items, leaveSummary, holidays } = res.body.data;
      expect(items).toHaveLength(2);
      // 1-day request: Manager can approve
      expect(items[0].effectiveDays).toBe(1);
      expect(items[0].requiresBoDApproval).toBe(false);
      expect(items[0].canApprove).toBe(true);
      expect(items[0].canCancel).toBe(false);

      // 3-day request: requires BoD approval, Manager cannot approve
      expect(items[1].effectiveDays).toBe(3);
      expect(items[1].requiresBoDApproval).toBe(true);
      expect(items[1].canApprove).toBe(false);

      expect(leaveSummary).toEqual({
        usedThisYear: 0,
        maxOffDays: 12,
        usedThisMonth: 0,
        pendingThisYear: 0,
      });
      expect(holidays[0].fromDate).toBe('2026-02-14');
      expect(holidays[0].toDate).toBe('2026-02-22');
    });
  });

  describe('POST /api/v1/off-requests', () => {
    it('creates a valid off-request, formats Khác customReason, and returns updated leaveSummary (201 Created)', async () => {
      const devActor = { id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' };
      const token = createToken(devActor);

      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'BLC-002', role: 'Dev', dept: 'IT', status: 'Active' })
        .mockResolvedValueOnce({ id: 'BLC-002', dept: 'IT', maxOffDays: 12 });

      prisma.settingsOffDate.findMany.mockResolvedValueOnce([]);
      prisma.offRequest.findMany.mockResolvedValueOnce([]); // no active requests

      const createdRow = {
        offId: '20261125101500A1B',
        userId: 'BLC-002',
        deptId: 'IT',
        offFromDatetime: new Date('2026-11-26T00:00:00.000Z'),
        offToDatetime: new Date('2026-11-26T00:00:00.000Z'),
        offDatetime: 'Morning',
        offType: 'Nghỉ phép',
        reason: 'Khác: Đưa người nhà đi khám bệnh',
        createdBy: 'BLC-002',
        createdAt: new Date('2026-11-25T03:15:00.000Z'),
        status: 'Waiting',
        approvedBy: null,
        approvedAt: null,
        requesterUser: {
          id: 'BLC-002',
          name: 'Nguyễn Hoàng Hiệp',
          firstName: 'Hiệp',
          dept: 'IT',
          role: 'Dev',
        },
        approverUser: null,
      };
      prisma.offRequest.create.mockResolvedValueOnce(createdRow);

      const res = await request(app)
        .post('/api/v1/off-requests')
        .set('Authorization', `Bearer ${token}`)
        .send({
          offDatetime: 'Morning',
          fromDate: '2026-11-26',
          reasonCategory: 'Khác',
          customReason: 'Đưa người nhà đi khám bệnh',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.request.reason).toBe('Khác: Đưa người nhà đi khám bệnh');
      expect(res.body.data.request.effectiveDays).toBe(0.5);
      expect(res.body.data.request.canCancel).toBe(true);
      expect(res.body.data.leaveSummary.pendingThisYear).toBe(0.5);
    });

    it('rejects request falling entirely on weekend or holiday with 400 INVALID_OFF_DAYS (Review Focus #2)', async () => {
      const devActor = { id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' };
      const token = createToken(devActor);

      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'BLC-002', role: 'Dev', dept: 'IT', status: 'Active' })
        .mockResolvedValueOnce({ id: 'BLC-002', dept: 'IT', maxOffDays: 12 });

      // 2026-11-28 is Saturday, 2026-11-29 is Sunday, 2026-11-30 is a company holiday
      prisma.settingsOffDate.findMany.mockResolvedValueOnce([
        {
          id: 'OFF_HOL',
          name: 'Nghỉ lễ',
          fromDate: new Date('2026-11-30T00:00:00.000Z'),
          toDate: new Date('2026-11-30T00:00:00.000Z'),
        },
      ]);
      prisma.offRequest.findMany.mockResolvedValueOnce([]);

      const res = await request(app)
        .post('/api/v1/off-requests')
        .set('Authorization', `Bearer ${token}`)
        .send({
          offDatetime: 'Multi',
          fromDate: '2026-11-28',
          toDate: '2026-11-30',
          reasonCategory: 'Du lịch',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_OFF_DAYS');
      expect(prisma.offRequest.create).not.toHaveBeenCalled();
    });

    it('rejects overlapping off-request on the same working day/session with 409 OVERLAPPING_OFF_REQUEST while allowing Morning + Afternoon on the same day', async () => {
      const devActor = { id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' };
      const token = createToken(devActor);

      // Case 1: Existing Morning request on 2026-11-26, trying to book Full on 2026-11-26 -> 409
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'BLC-002', role: 'Dev', dept: 'IT', status: 'Active' })
        .mockResolvedValueOnce({ id: 'BLC-002', dept: 'IT', maxOffDays: 12 });
      prisma.settingsOffDate.findMany.mockResolvedValueOnce([]);
      prisma.offRequest.findMany.mockResolvedValueOnce([
        {
          offId: 'EXISTING_MORN',
          userId: 'BLC-002',
          status: 'Waiting',
          offDatetime: 'Morning',
          offFromDatetime: new Date('2026-11-26T00:00:00.000Z'),
          offToDatetime: new Date('2026-11-26T00:00:00.000Z'),
        },
      ]);

      const resOverlap = await request(app)
        .post('/api/v1/off-requests')
        .set('Authorization', `Bearer ${token}`)
        .send({
          offDatetime: 'Full',
          fromDate: '2026-11-26',
          reasonCategory: 'Ốm đau',
        });

      expect(resOverlap.status).toBe(409);
      expect(resOverlap.body.error.code).toBe('OVERLAPPING_OFF_REQUEST');

      // Case 2: Existing Morning request on 2026-11-26, booking Afternoon on 2026-11-26 -> 201 OK
      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'BLC-002', role: 'Dev', dept: 'IT', status: 'Active' })
        .mockResolvedValueOnce({ id: 'BLC-002', dept: 'IT', maxOffDays: 12 });
      prisma.settingsOffDate.findMany.mockResolvedValueOnce([]);
      prisma.offRequest.findMany.mockResolvedValueOnce([
        {
          offId: 'EXISTING_MORN',
          userId: 'BLC-002',
          status: 'Waiting',
          offDatetime: 'Morning',
          offFromDatetime: new Date('2026-11-26T00:00:00.000Z'),
          offToDatetime: new Date('2026-11-26T00:00:00.000Z'),
        },
      ]);
      prisma.offRequest.create.mockResolvedValueOnce({
        offId: 'NEW_AFT',
        userId: 'BLC-002',
        deptId: 'IT',
        status: 'Waiting',
        offDatetime: 'Afternoon',
        offFromDatetime: new Date('2026-11-26T00:00:00.000Z'),
        offToDatetime: new Date('2026-11-26T00:00:00.000Z'),
        offType: 'Nghỉ phép',
        reason: 'Khám chữa bệnh',
        createdBy: 'BLC-002',
        createdAt: new Date('2026-11-25T04:00:00.000Z'),
      });

      const resAfternoon = await request(app)
        .post('/api/v1/off-requests')
        .set('Authorization', `Bearer ${token}`)
        .send({
          offDatetime: 'Afternoon',
          fromDate: '2026-11-26',
          reasonCategory: 'Khám chữa bệnh',
        });

      expect(resAfternoon.status).toBe(201);
    });

    it('rejects off-request exceeding annual quota with 400 LEAVE_QUOTA_EXCEEDED', async () => {
      const devActor = { id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' };
      const token = createToken(devActor);

      prisma.user.findUnique
        .mockResolvedValueOnce({ id: 'BLC-002', role: 'Dev', dept: 'IT', status: 'Active' })
        .mockResolvedValueOnce({ id: 'BLC-002', dept: 'IT', maxOffDays: 1 });

      prisma.settingsOffDate.findMany.mockResolvedValueOnce([]);
      prisma.offRequest.findMany.mockResolvedValueOnce([
        {
          offId: 'USED_1',
          userId: 'BLC-002',
          status: 'Approved',
          offDatetime: 'Full',
          offFromDatetime: new Date('2026-11-10T00:00:00.000Z'),
          offToDatetime: new Date('2026-11-10T00:00:00.000Z'),
        },
      ]);

      const res = await request(app)
        .post('/api/v1/off-requests')
        .set('Authorization', `Bearer ${token}`)
        .send({
          offDatetime: 'Morning',
          fromDate: '2026-11-26',
          reasonCategory: 'Ốm đau',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('LEAVE_QUOTA_EXCEEDED');
    });
  });

  describe('POST /api/v1/off-requests/:id/approve, /reject, /cancel', () => {
    it('blocks Manager from approving >= 2 days request (403 FORBIDDEN) while allowing BoD to approve it (Review Focus #3)', async () => {
      const itManagerToken = createToken({
        id: 'BLC-004',
        email: 'mgr@vietqr.vn',
        role: 'Manager',
        dept: 'IT',
      });
      const bodToken = createToken({
        id: 'BLC-001',
        email: 'thinh@vietqr.vn',
        role: 'BoD',
        dept: 'BoD',
      });

      const multiDayRequest = {
        offId: '20261125093500XYZ',
        userId: 'BLC-002',
        deptId: 'IT',
        offDatetime: 'Multi',
        offFromDatetime: new Date('2026-11-25T00:00:00.000Z'), // Wed
        offToDatetime: new Date('2026-11-26T00:00:00.000Z'), // Thu (2 days)
        status: 'Waiting',
        reason: 'Du lịch',
        createdBy: 'BLC-002',
      };

      // Manager attempt -> 403 FORBIDDEN
      mockActiveUser({ id: 'BLC-004', role: 'Manager', dept: 'IT', status: 'Active' });
      prisma.offRequest.findUnique.mockResolvedValueOnce(multiDayRequest);
      prisma.settingsOffDate.findMany.mockResolvedValueOnce([]);

      const resManager = await request(app)
        .post('/api/v1/off-requests/20261125093500XYZ/approve')
        .set('Authorization', `Bearer ${itManagerToken}`);

      expect(resManager.status).toBe(403);
      expect(resManager.body.error.code).toBe('FORBIDDEN');
      expect(prisma.offRequest.updateMany).not.toHaveBeenCalled();

      // BoD attempt -> 200 OK
      mockActiveUser({ id: 'BLC-001', role: 'BoD', dept: 'BoD', status: 'Active' });
      prisma.offRequest.findUnique
        .mockResolvedValueOnce(multiDayRequest)
        .mockResolvedValueOnce({
          ...multiDayRequest,
          status: 'Approved',
          approvedBy: 'BLC-001',
          approvedAt: new Date('2026-11-25T04:00:00.000Z'),
        });
      prisma.settingsOffDate.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      prisma.offRequest.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'BLC-001', maxOffDays: 12 });
      prisma.offRequest.findMany.mockResolvedValueOnce([]);

      const resBoD = await request(app)
        .post('/api/v1/off-requests/20261125093500XYZ/approve')
        .set('Authorization', `Bearer ${bodToken}`);

      expect(resBoD.status).toBe(200);
      expect(resBoD.body.data.request.status).toBe('Approved');
      expect(prisma.offRequest.updateMany).toHaveBeenCalledWith({
        where: { offId: '20261125093500XYZ', status: 'Waiting' },
        data: {
          status: 'Approved',
          approvedBy: 'BLC-001',
          approvedAt: expect.any(Date),
        },
      });
    });

    it('returns 409 OFF_REQUEST_FINALIZED when atomic updateMany returns count 0 or request is already finalized (Review Focus #5)', async () => {
      const bodToken = createToken({
        id: 'BLC-001',
        email: 'thinh@vietqr.vn',
        role: 'BoD',
        dept: 'BoD',
      });

      const waitingReq = {
        offId: '20261125093012ABC',
        userId: 'BLC-002',
        deptId: 'IT',
        offDatetime: 'Full',
        offFromDatetime: new Date('2026-11-26T00:00:00.000Z'),
        offToDatetime: new Date('2026-11-26T00:00:00.000Z'),
        status: 'Waiting',
        reason: 'Ốm đau',
        createdBy: 'BLC-002',
      };

      mockActiveUser({ id: 'BLC-001', role: 'BoD', dept: 'BoD', status: 'Active' });
      prisma.offRequest.findUnique.mockResolvedValueOnce(waitingReq);
      prisma.settingsOffDate.findMany.mockResolvedValueOnce([]);
      prisma.offRequest.updateMany.mockResolvedValueOnce({ count: 0 });

      const resRace = await request(app)
        .post('/api/v1/off-requests/20261125093012ABC/reject')
        .set('Authorization', `Bearer ${bodToken}`);

      expect(resRace.status).toBe(409);
      expect(resRace.body.error.code).toBe('OFF_REQUEST_FINALIZED');
    });

    it('allows only the requester to cancel a Waiting off-request into Delete status', async () => {
      const devToken = createToken({
        id: 'BLC-002',
        email: 'dev@vietqr.vn',
        role: 'Dev',
        dept: 'IT',
      });
      const otherDevToken = createToken({
        id: 'BLC-003',
        email: 'other@vietqr.vn',
        role: 'Dev',
        dept: 'IT',
      });

      const waitingReq = {
        offId: '20261125093012ABC',
        userId: 'BLC-002',
        deptId: 'IT',
        offDatetime: 'Full',
        offFromDatetime: new Date('2026-11-26T00:00:00.000Z'),
        offToDatetime: new Date('2026-11-26T00:00:00.000Z'),
        status: 'Waiting',
        reason: 'Ốm đau',
        createdBy: 'BLC-002',
      };

      // Other user attempt -> 403 FORBIDDEN
      mockActiveUser({ id: 'BLC-003', role: 'Dev', dept: 'IT', status: 'Active' });
      prisma.offRequest.findUnique.mockResolvedValueOnce(waitingReq);
      prisma.settingsOffDate.findMany.mockResolvedValueOnce([]);

      const resOther = await request(app)
        .post('/api/v1/off-requests/20261125093012ABC/cancel')
        .set('Authorization', `Bearer ${otherDevToken}`);
      expect(resOther.status).toBe(403);
      expect(resOther.body.error.code).toBe('FORBIDDEN');

      // Requester attempt -> 200 OK (status = Delete)
      mockActiveUser({ id: 'BLC-002', role: 'Dev', dept: 'IT', status: 'Active' });
      prisma.offRequest.findUnique
        .mockResolvedValueOnce(waitingReq)
        .mockResolvedValueOnce({ ...waitingReq, status: 'Delete' });
      prisma.settingsOffDate.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);
      prisma.offRequest.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.user.findUnique.mockResolvedValueOnce({ id: 'BLC-002', maxOffDays: 12 });
      prisma.offRequest.findMany.mockResolvedValueOnce([]);

      const resOwner = await request(app)
        .post('/api/v1/off-requests/20261125093012ABC/cancel')
        .set('Authorization', `Bearer ${devToken}`);

      expect(resOwner.status).toBe(200);
      expect(resOwner.body.data.request.status).toBe('Delete');
      expect(prisma.offRequest.updateMany).toHaveBeenCalledWith({
        where: { offId: '20261125093012ABC', status: 'Waiting' },
        data: { status: 'Delete' },
      });
    });
  });

  describe('Holidays endpoints (/api/v1/off-requests/holidays)', () => {
    it('enforces BoD-only on POST and DELETE /holidays while allowing all active users to GET /holidays', async () => {
      const devToken = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      const bodToken = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });

      // Dev GET /holidays -> 200 OK
      mockActiveUser({ id: 'BLC-002', role: 'Dev', dept: 'IT', status: 'Active' });
      prisma.settingsOffDate.findMany.mockResolvedValueOnce([
        {
          id: 'OFF202602221309ABC',
          name: 'Nghỉ Tết nguyên đán',
          fromDate: new Date('2026-02-14T00:00:00.000Z'),
          toDate: new Date('2026-02-22T00:00:00.000Z'),
          createdBy: 'BLC-001',
          createdAt: new Date('2026-02-22T06:09:00.000Z'),
        },
      ]);
      const resGet = await request(app)
        .get('/api/v1/off-requests/holidays')
        .set('Authorization', `Bearer ${devToken}`);
      expect(resGet.status).toBe(200);
      expect(resGet.body.data.items).toHaveLength(1);

      // Dev POST /holidays -> 403 FORBIDDEN
      mockActiveUser({ id: 'BLC-002', role: 'Dev', dept: 'IT', status: 'Active' });
      const resDevPost = await request(app)
        .post('/api/v1/off-requests/holidays')
        .set('Authorization', `Bearer ${devToken}`)
        .send({
          name: 'Nghỉ Quốc Khánh',
          fromDate: '2026-09-02',
          toDate: '2026-09-02',
        });
      expect(resDevPost.status).toBe(403);

      // BoD POST /holidays -> 201 Created
      mockActiveUser({ id: 'BLC-001', role: 'BoD', dept: 'BoD', status: 'Active' });
      prisma.settingsOffDate.create.mockResolvedValueOnce({
        id: 'OFF20261125102000XYZ',
        name: 'Nghỉ Quốc Khánh',
        fromDate: new Date('2026-09-02T00:00:00.000Z'),
        toDate: new Date('2026-09-02T00:00:00.000Z'),
        createdBy: 'BLC-001',
        createdAt: new Date('2026-11-25T03:20:00.000Z'),
      });
      const resBoDPost = await request(app)
        .post('/api/v1/off-requests/holidays')
        .set('Authorization', `Bearer ${bodToken}`)
        .send({
          name: 'Nghỉ Quốc Khánh',
          fromDate: '2026-09-02',
          toDate: '2026-09-02',
        });
      expect(resBoDPost.status).toBe(201);
      expect(resBoDPost.body.data.holiday.fromDate).toBe('2026-09-02');

      // BoD DELETE /holidays/:id -> 200 OK
      mockActiveUser({ id: 'BLC-001', role: 'BoD', dept: 'BoD', status: 'Active' });
      prisma.settingsOffDate.findUnique.mockResolvedValueOnce({
        id: 'OFF20261125102000XYZ',
        name: 'Nghỉ Quốc Khánh',
      });
      prisma.settingsOffDate.delete.mockResolvedValueOnce({ id: 'OFF20261125102000XYZ' });

      const resDelete = await request(app)
        .delete('/api/v1/off-requests/holidays/OFF20261125102000XYZ')
        .set('Authorization', `Bearer ${bodToken}`);
      expect(resDelete.status).toBe(200);
    });
  });
});
