import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import prisma from '../../src/database/prisma.js';
import { config } from '../../src/config/env.js';
import {
  generateIssueId,
  isIssueRelatedUser,
  buildMineIssueWhere,
  buildStatusGroupWhere,
  buildSystemGroupWhere,
  getCurrentVNMonthRange,
  computeIssueStats,
} from '../../src/modules/issues/issues.service.js';
import {
  detectImageTypeFromMagicBytes,
  resolveUploadFilePath,
  ISSUE_UPLOADS_DIR,
  LOCAL_UPLOAD_URL_PREFIX,
} from '../../src/modules/issues/issues.upload.js';
import {
  listIssuesQuerySchema,
  createIssueSchema,
} from '../../src/modules/issues/issues.validator.js';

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
    issue: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

// Minimal valid image buffers by magic bytes
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_JPG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const VALID_GIF_BUFFER = Buffer.from('GIF89a\x01\x00\x01\x00\x80\x00\x00', 'binary');
const VALID_WEBP_BUFFER = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

function createToken(payload = { id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' }) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '1h' });
}

function mockActiveUser(user = { id: 'BLC-002', role: 'Dev', status: 'Active' }) {
  prisma.user.findUnique.mockResolvedValueOnce(user);
}

function mockIssueStats(
  statusCounts = { all: 10, open: 3, inProgress: 4, resolved: 3 },
  monthlySystemCounts = { core: 4, eInvoice: 2, attendance: 1, mobileApp: 2, web: 1 }
) {
  prisma.issue.count
    .mockResolvedValueOnce(statusCounts.all)
    .mockResolvedValueOnce(statusCounts.open)
    .mockResolvedValueOnce(statusCounts.inProgress)
    .mockResolvedValueOnce(statusCounts.resolved)
    .mockResolvedValueOnce(monthlySystemCounts.core)
    .mockResolvedValueOnce(monthlySystemCounts.eInvoice)
    .mockResolvedValueOnce(monthlySystemCounts.attendance)
    .mockResolvedValueOnce(monthlySystemCounts.mobileApp)
    .mockResolvedValueOnce(monthlySystemCounts.web);
  return { statusCounts, monthlySystemCounts };
}

const sampleUsersMini = [
  { id: 'BLC-001', name: 'Thinh Nguyen', firstName: 'Thinh', dept: 'BoD', role: 'BoD' },
  { id: 'BLC-002', name: 'Minh Duc', firstName: 'Minh', dept: 'IT', role: 'Dev' },
  { id: 'BLC-003', name: 'Duy Anh', firstName: 'Duy', dept: 'IT', role: 'Dev' },
  { id: 'BLC-004', name: 'Lan Phuong', firstName: 'Lan', dept: 'IT', role: 'IT_Support' },
];

const sampleIssueRow = {
  id: 'IBS202611231030ABC',
  title: 'Lỗi đồng bộ hóa đơn điện tử',
  description: '<p>Chi tiết lỗi khi xuất hóa đơn</p>',
  system: 'eInvoice',
  severity: 'High',
  status: 'Open',
  reporter: 'BLC-002',
  reportedAt: new Date('2026-11-23T03:30:00.000Z'),
  assignee: 'BLC-003',
  collaborators: ['BLC-004'],
  supervisor: 'BLC-001',
  slaHours: 12,
  updatedAt: new Date('2026-11-23T03:30:00.000Z'),
  imageUrls: [],
  systemType: { typeId: 'eInvoice', typeName: 'Hóa đơn điện tử', typePriority: 'P0' },
  reporterUser: sampleUsersMini[1],
  assigneeUser: sampleUsersMini[2],
  supervisorUser: sampleUsersMini[0],
};

const createdTestUploadFiles = [];

describe('Issues pure helpers & security utilities', () => {
  it('generateIssueId formats IBS + UTC+7 YYYYMMDDHHmm + 3 uppercase alphanumeric chars', () => {
    const utcDate = new Date('2026-05-02T02:07:00.000Z'); // 2026-05-02 09:07 UTC+7
    const issueId = generateIssueId(utcDate);

    expect(issueId).toMatch(/^IBS202605020907[A-Z0-9]{3}$/);
    expect(issueId).toMatch(/^IBS\d{12}[A-Z0-9]{3}$/);
  });

  it('isIssueRelatedUser allows BoD and reporter/assignee/supervisor/collaborator, blocks unrelated users', () => {
    const issue = {
      reporter: 'BLC-002',
      assignee: 'BLC-003',
      supervisor: 'BLC-004',
      collaborators: ['BLC-005', 'BLC-006'],
    };

    expect(isIssueRelatedUser(issue, { id: 'BLC-001', role: 'BoD' })).toBe(true);
    expect(isIssueRelatedUser(issue, { id: 'BLC-002', role: 'Dev' })).toBe(true);
    expect(isIssueRelatedUser(issue, { id: 'BLC-003', role: 'Dev' })).toBe(true);
    expect(isIssueRelatedUser(issue, { id: 'BLC-004', role: 'Manager' })).toBe(true);
    expect(isIssueRelatedUser(issue, { id: 'BLC-005', role: 'Staff' })).toBe(true);
    expect(isIssueRelatedUser(issue, { id: 'BLC-099', role: 'Dev' })).toBe(false);
    expect(isIssueRelatedUser(null, { id: 'BLC-001', role: 'BoD' })).toBe(false);
    expect(isIssueRelatedUser(issue, null)).toBe(false);
  });

  it('detectImageTypeFromMagicBytes validates PNG/JPG/GIF/WebP and rejects SVG/HTML/fake PNG', () => {
    expect(detectImageTypeFromMagicBytes(VALID_PNG_BUFFER)).toEqual({
      ext: 'png',
      mime: 'image/png',
    });
    expect(detectImageTypeFromMagicBytes(VALID_JPG_BUFFER)).toEqual({
      ext: 'jpg',
      mime: 'image/jpeg',
    });
    expect(detectImageTypeFromMagicBytes(VALID_GIF_BUFFER)).toEqual({
      ext: 'gif',
      mime: 'image/gif',
    });
    expect(detectImageTypeFromMagicBytes(Buffer.from('GIF87a\x01\x00', 'binary'))).toEqual({
      ext: 'gif',
      mime: 'image/gif',
    });
    expect(detectImageTypeFromMagicBytes(VALID_WEBP_BUFFER)).toEqual({
      ext: 'webp',
      mime: 'image/webp',
    });

    // Reject dangerous / disguised files
    expect(detectImageTypeFromMagicBytes(Buffer.from('<svg onload=alert(1)></svg>'))).toBeNull();
    expect(detectImageTypeFromMagicBytes(Buffer.from('<html><script>alert(1)</script></html>'))).toBeNull();
    expect(detectImageTypeFromMagicBytes(Buffer.from('not a real png file'))).toBeNull();
    expect(detectImageTypeFromMagicBytes(Buffer.alloc(0))).toBeNull();
    expect(detectImageTypeFromMagicBytes(null)).toBeNull();
  });

  it('resolveUploadFilePath allows only strict UUIDv4 image filenames and rejects path traversal', () => {
    const validName = '550e8400-e29b-41d4-a716-446655440000.png';
    expect(resolveUploadFilePath(validName)).toBe(path.resolve(ISSUE_UPLOADS_DIR, validName));

    expect(resolveUploadFilePath('../../etc/passwd')).toBeNull();
    expect(resolveUploadFilePath('..\\..\\windows\\win.ini')).toBeNull();
    expect(resolveUploadFilePath('550e8400-e29b-41d4-a716-446655440000.svg')).toBeNull();
    expect(resolveUploadFilePath('550e8400-e29b-41d4-a716-446655440000.html')).toBeNull();
    expect(resolveUploadFilePath('not-a-uuid.png')).toBeNull();
    expect(resolveUploadFilePath('')).toBeNull();
  });

  it('getCurrentVNMonthRange calculates exact UTC+7 month boundaries including timezone rollover and year rollover', () => {
    // 2026-04-30 17:30 UTC == 2026-05-01 00:30 UTC+7 -> May 2026 in VN
    const mayRange = getCurrentVNMonthRange(new Date('2026-04-30T17:30:00.000Z'));
    expect(mayRange.start.toISOString()).toBe('2026-04-30T17:00:00.000Z');
    expect(mayRange.end.toISOString()).toBe('2026-05-31T17:00:00.000Z');

    // 2026-12-15 10:00 UTC -> Dec 2026 in VN, ends Jan 1 2027 00:00 UTC+7
    const decRange = getCurrentVNMonthRange(new Date('2026-12-15T10:00:00.000Z'));
    expect(decRange.start.toISOString()).toBe('2026-11-30T17:00:00.000Z');
    expect(decRange.end.toISOString()).toBe('2026-12-31T17:00:00.000Z');
  });

  it('buildStatusGroupWhere and buildSystemGroupWhere map all groups correctly', () => {
    expect(buildStatusGroupWhere('all')).toEqual({});
    expect(buildStatusGroupWhere('open')).toEqual({ status: 'Open' });
    expect(buildStatusGroupWhere('inProgress')).toEqual({
      status: { in: ['In_Progress', 'Review'] },
    });
    expect(buildStatusGroupWhere('unresolved')).toEqual({
      status: { in: ['Open', 'In_Progress', 'Review'] },
    });
    expect(buildStatusGroupWhere('resolved')).toEqual({
      status: { in: ['Fix', 'Closed'] },
    });

    expect(buildSystemGroupWhere('all')).toEqual({});
    expect(buildSystemGroupWhere('core')).toEqual({
      system: { in: ['Core_1.0', 'Core_2.0'] },
    });
    expect(buildSystemGroupWhere('eInvoice')).toEqual({ system: 'eInvoice' });
    expect(buildSystemGroupWhere('attendance')).toEqual({ system: 'Attendance' });
    expect(buildSystemGroupWhere('mobileApp')).toEqual({ system: 'MobileApp' });
    expect(buildSystemGroupWhere('web')).toEqual({ system: 'Web' });
  });

  it('validators enforce required assignee, imageUrls allowlist, and strict mine boolean', () => {
    expect(() =>
      createIssueSchema.parse({
        title: 'Test bug',
        system: 'Web',
        assignee: '',
      })
    ).toThrow('Vui lòng chọn người xử lý');

    expect(() =>
      createIssueSchema.parse({
        title: 'Test bug',
        system: 'Web',
        assignee: 'BLC-002',
        imageUrls: ['javascript:alert(1)'],
      })
    ).toThrow();

    expect(() =>
      createIssueSchema.parse({
        title: 'Test bug',
        system: 'Web',
        assignee: 'BLC-002',
        imageUrls: [
          '/api/v1/issues/uploads/550e8400-e29b-41d4-a716-446655440001.png',
          '/api/v1/issues/uploads/550e8400-e29b-41d4-a716-446655440002.png',
          '/api/v1/issues/uploads/550e8400-e29b-41d4-a716-446655440003.png',
          '/api/v1/issues/uploads/550e8400-e29b-41d4-a716-446655440004.png',
        ],
      })
    ).toThrow();

    const parsed = createIssueSchema.parse({
      title: 'Valid issue',
      system: 'Core_2.0',
      assignee: 'BLC-002',
      imageUrls: [
        '/api/v1/issues/uploads/550e8400-e29b-41d4-a716-446655440001.png',
        '/api/v1/issues/uploads/550e8400-e29b-41d4-a716-446655440001.png',
        'https://cdn.vietqr.vn/img/bug.png',
      ],
    });
    expect(parsed.severity).toBe('Medium');
    expect(parsed.status).toBe('Open');
    expect(parsed.slaHours).toBe(24);
    expect(parsed.imageUrls).toEqual([
      '/api/v1/issues/uploads/550e8400-e29b-41d4-a716-446655440001.png',
      'https://cdn.vietqr.vn/img/bug.png',
    ]);

    expect(() => listIssuesQuerySchema.parse({ mine: 'maybe' })).toThrow();
    expect(listIssuesQuerySchema.parse({ mine: '1' }).mine).toBe(true);
  });

  it('computeIssueStats computes statusCounts and monthlySystemCounts scoped by baseWhere', async () => {
    vi.clearAllMocks();
    const expected = mockIssueStats(
      { all: 8, open: 2, inProgress: 3, resolved: 3 },
      { core: 3, eInvoice: 2, attendance: 1, mobileApp: 1, web: 1 }
    );
    const mineWhere = buildMineIssueWhere('BLC-002');
    const now = new Date('2026-11-23T03:00:00.000Z');

    const stats = await computeIssueStats(mineWhere, now);
    expect(stats).toEqual(expected);
    expect(prisma.issue.count).toHaveBeenCalledTimes(9);
    expect(prisma.issue.count.mock.calls[0][0]).toEqual({ where: mineWhere });
    expect(prisma.issue.count.mock.calls[1][0]).toEqual({
      where: { AND: [mineWhere, { status: 'Open' }] },
    });
    expect(prisma.issue.count.mock.calls[4][0].where.AND[2]).toEqual({
      system: { in: ['Core_1.0', 'Core_2.0'] },
    });
  });
});

describe('Issues Management API (/api/v1/issues)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(async () => {
    while (createdTestUploadFiles.length > 0) {
      const filePath = createdTestUploadFiles.pop();
      await fs.unlink(filePath).catch(() => {});
    }
  });

  describe('GET /api/v1/issues', () => {
    it('returns paginated issues with statusCounts, monthlySystemCounts, statusGroup, systemGroup, mine=true, and search', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      prisma.issue.findMany.mockResolvedValueOnce([sampleIssueRow]);
      prisma.issue.count.mockResolvedValueOnce(1); // total matching combinedWhere
      const expectedStats = mockIssueStats(
        { all: 7, open: 2, inProgress: 3, resolved: 2 },
        { core: 2, eInvoice: 3, attendance: 0, mobileApp: 1, web: 1 }
      );
      prisma.user.findMany.mockResolvedValueOnce([sampleUsersMini[3]]);

      const res = await request(app)
        .get('/api/v1/issues?statusGroup=inProgress&systemGroup=core&mine=true&search=invoice&page=1&limit=10')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].collaboratorUsers).toEqual([sampleUsersMini[3]]);
      expect(res.body.meta).toEqual({
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        statusCounts: expectedStats.statusCounts,
        monthlySystemCounts: expectedStats.monthlySystemCounts,
      });

      const findManyWhere = prisma.issue.findMany.mock.calls[0][0].where;
      expect(findManyWhere.AND).toHaveLength(4);
      expect(findManyWhere.AND[0]).toEqual(buildMineIssueWhere('BLC-002'));
      expect(findManyWhere.AND[1]).toEqual({ status: { in: ['In_Progress', 'Review'] } });
      expect(findManyWhere.AND[2]).toEqual({ system: { in: ['Core_1.0', 'Core_2.0'] } });
      expect(findManyWhere.AND[3].OR).toEqual([
        { id: { contains: 'invoice', mode: 'insensitive' } },
        { title: { contains: 'invoice', mode: 'insensitive' } },
        { description: { contains: 'invoice', mode: 'insensitive' } },
        { system: { contains: 'invoice', mode: 'insensitive' } },
      ]);
    });

    it('filters by statusGroup=unresolved (Open, In_Progress, Review) matching Dashboard unresolvedIssues KPI', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      prisma.issue.findMany.mockResolvedValueOnce([sampleIssueRow]);
      prisma.issue.count.mockResolvedValueOnce(1);
      mockIssueStats();
      prisma.user.findMany.mockResolvedValueOnce([sampleUsersMini[3]]);

      const res = await request(app)
        .get('/api/v1/issues?statusGroup=unresolved')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toHaveLength(1);
      expect(prisma.issue.findMany.mock.calls[0][0].where).toEqual({
        status: { in: ['Open', 'In_Progress', 'Review'] },
      });
      expect(prisma.issue.count.mock.calls[0][0].where).toEqual({
        status: { in: ['Open', 'In_Progress', 'Review'] },
      });
    });

    it('returns 400 VALIDATION_ERROR for invalid statusGroup or systemGroup', async () => {
      const token = createToken();
      mockActiveUser();

      const res = await request(app)
        .get('/api/v1/issues?statusGroup=bogus&systemGroup=unknown')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/issues/:id', () => {
    it('returns 200 with enriched issue details', async () => {
      const token = createToken();
      mockActiveUser();
      prisma.issue.findUnique.mockResolvedValueOnce(sampleIssueRow);
      prisma.user.findMany.mockResolvedValueOnce([sampleUsersMini[3]]);

      const res = await request(app)
        .get('/api/v1/issues/IBS202611231030ABC')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.issue.id).toBe('IBS202611231030ABC');
      expect(res.body.data.issue.collaboratorUsers).toEqual([sampleUsersMini[3]]);
    });

    it('returns 404 ISSUE_NOT_FOUND when issue does not exist', async () => {
      const token = createToken();
      mockActiveUser();
      prisma.issue.findUnique.mockResolvedValueOnce(null);

      const res = await request(app)
        .get('/api/v1/issues/IBS_MISSING')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ISSUE_NOT_FOUND');
    });
  });

  describe('POST /api/v1/issues', () => {
    it('sets reporter from req.user.id, generates IBS ID, sanitizes XSS description, and returns 201 with stats', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'eInvoice' });
      prisma.user.findMany
        .mockResolvedValueOnce([{ id: 'BLC-003' }, { id: 'BLC-001' }, { id: 'BLC-004' }])
        .mockResolvedValueOnce([sampleUsersMini[3]]);
      prisma.issue.create.mockImplementationOnce(async ({ data }) => ({
        ...sampleIssueRow,
        ...data,
      }));
      const expectedStats = mockIssueStats();

      const res = await request(app)
        .post('/api/v1/issues')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Lỗi không tải được PDF hóa đơn',
          description: '<p onclick="steal()">Lỗi 500</p><script>alert(1)</script><a href="https://vietqr.vn">Log</a>',
          system: 'eInvoice',
          severity: 'Critical',
          status: 'Open',
          reporter: 'BLC-999', // must be ignored
          assignee: 'BLC-003',
          supervisor: 'BLC-001',
          collaborators: ['BLC-004', 'BLC-004'],
          slaHours: 4,
          imageUrls: ['/api/v1/issues/uploads/550e8400-e29b-41d4-a716-446655440000.png'],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.issue.id).toMatch(/^IBS\d{12}[A-Z0-9]{3}$/);
      expect(res.body.meta).toEqual(expectedStats);

      const createData = prisma.issue.create.mock.calls[0][0].data;
      expect(createData.reporter).toBe('BLC-002');
      expect(createData.collaborators).toEqual(['BLC-004']);
      expect(createData.description).toContain('<p>Lỗi 500</p>');
      expect(createData.description).toContain('rel="noopener noreferrer"');
      expect(createData.description).not.toMatch(/<script/i);
      expect(createData.description).not.toMatch(/onclick/i);
    });
  });

  describe('PUT /api/v1/issues/:id', () => {
    it('blocks unrelated Dev with 403 FORBIDDEN', async () => {
      const token = createToken({ id: 'BLC-099', email: 'other@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-099', role: 'Dev', status: 'Active' });

      prisma.issue.findUnique.mockResolvedValueOnce({
        id: 'IBS202611231030ABC',
        status: 'In_Progress',
        reporter: 'BLC-002',
        assignee: 'BLC-003',
        supervisor: 'BLC-001',
        collaborators: ['BLC-004'],
        imageUrls: [],
      });

      const res = await request(app)
        .put('/api/v1/issues/IBS202611231030ABC')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Cố gắng sửa trái phép',
          system: 'eInvoice',
          assignee: 'BLC-003',
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(prisma.issue.update).not.toHaveBeenCalled();
    });

    it('allows Assignee, Collaborator, Supervisor, Reporter, and unrelated BoD to update (200)', async () => {
      const actors = [
        { id: 'BLC-003', role: 'Dev', label: 'Assignee' },
        { id: 'BLC-004', role: 'IT_Support', label: 'Collaborator' },
        { id: 'BLC-005', role: 'Manager', label: 'Supervisor' },
        { id: 'BLC-002', role: 'Dev', label: 'Reporter' },
        { id: 'BLC-001', role: 'BoD', label: 'Unrelated BoD' },
      ];

      for (const actor of actors) {
        vi.resetAllMocks();
        const token = createToken({ id: actor.id, email: 'user@vietqr.vn', role: actor.role, dept: 'IT' });
        mockActiveUser({ id: actor.id, role: actor.role, status: 'Active' });

        prisma.issue.findUnique.mockResolvedValueOnce({
          id: 'IBS202611231030ABC',
          status: 'In_Progress',
          reporter: 'BLC-002',
          assignee: 'BLC-003',
          supervisor: 'BLC-005',
          collaborators: ['BLC-004'],
          imageUrls: [],
        });
        prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'eInvoice' });
        prisma.user.findMany.mockResolvedValueOnce([{ id: 'BLC-003' }]);
        prisma.issue.update.mockResolvedValueOnce({
          ...sampleIssueRow,
          status: 'Review',
          collaborators: [],
        });
        const expectedStats = mockIssueStats();

        const res = await request(app)
          .put('/api/v1/issues/IBS202611231030ABC')
          .set('Authorization', `Bearer ${token}`)
          .send({
            title: `Cập nhật bởi ${actor.label}`,
            system: 'eInvoice',
            assignee: 'BLC-003',
            status: 'Review',
            collaborators: [],
          });

        expect(res.status).toBe(200);
        expect(res.body.meta).toEqual(expectedStats);
      }
    });

    it('blocks updating a Closed issue with 409 ISSUE_LOCKED even for BoD', async () => {
      const token = createToken({ id: 'BLC-001', email: 'bod@vietqr.vn', role: 'BoD', dept: 'BoD' });
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });

      prisma.issue.findUnique.mockResolvedValueOnce({
        id: 'IBS_CLOSED',
        status: 'Closed',
        reporter: 'BLC-001',
        assignee: 'BLC-002',
        supervisor: 'BLC-001',
        collaborators: [],
        imageUrls: [],
      });

      const res = await request(app)
        .put('/api/v1/issues/IBS_CLOSED')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Cố sửa issue đã đóng',
          system: 'eInvoice',
          assignee: 'BLC-002',
          status: 'Open',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('ISSUE_LOCKED');
      expect(prisma.issue.update).not.toHaveBeenCalled();
    });

    it('cleans up removed local upload files when imageUrls are updated', async () => {
      await fs.mkdir(ISSUE_UPLOADS_DIR, { recursive: true });
      const removedName = '550e8400-e29b-41d4-a716-4466554400bb.png';
      const keptName = '550e8400-e29b-41d4-a716-4466554400cc.png';
      const removedPath = path.resolve(ISSUE_UPLOADS_DIR, removedName);
      const keptPath = path.resolve(ISSUE_UPLOADS_DIR, keptName);
      await fs.writeFile(removedPath, VALID_PNG_BUFFER);
      await fs.writeFile(keptPath, VALID_PNG_BUFFER);
      createdTestUploadFiles.push(removedPath, keptPath);

      const removedUrl = `${LOCAL_UPLOAD_URL_PREFIX}${removedName}`;
      const keptUrl = `${LOCAL_UPLOAD_URL_PREFIX}${keptName}`;

      const token = createToken({ id: 'BLC-003', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-003', role: 'Dev', status: 'Active' });

      prisma.issue.findUnique.mockResolvedValueOnce({
        id: 'IBS202611231030ABC',
        status: 'In_Progress',
        reporter: 'BLC-002',
        assignee: 'BLC-003',
        supervisor: 'BLC-001',
        collaborators: [],
        imageUrls: [removedUrl, keptUrl],
      });
      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'eInvoice' });
      prisma.user.findMany.mockResolvedValueOnce([{ id: 'BLC-003' }]);
      prisma.issue.update.mockResolvedValueOnce({
        ...sampleIssueRow,
        imageUrls: [keptUrl],
        collaborators: [],
      });
      mockIssueStats();

      const res = await request(app)
        .put('/api/v1/issues/IBS202611231030ABC')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Xóa 1 ảnh cũ',
          system: 'eInvoice',
          assignee: 'BLC-003',
          status: 'In_Progress',
          imageUrls: [keptUrl],
        });

      expect(res.status).toBe(200);
      await expect(fs.access(removedPath)).rejects.toThrow();
      await expect(fs.access(keptPath)).resolves.toBeUndefined();
    });
  });

  describe('DELETE /api/v1/issues/:id', () => {
    it('blocks unrelated Dev with 403 FORBIDDEN', async () => {
      const token = createToken({ id: 'BLC-003', email: 'assignee@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-003', role: 'Dev', status: 'Active' });

      prisma.issue.findUnique.mockResolvedValueOnce({
        id: 'IBS202611231030ABC',
        status: 'Open',
        reporter: 'BLC-002',
        imageUrls: [],
      });

      const res = await request(app)
        .delete('/api/v1/issues/IBS202611231030ABC')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(prisma.issue.delete).not.toHaveBeenCalled();
    });

    it('allows reporter or BoD to delete open issue (200) and cleans up local upload files', async () => {
      await fs.mkdir(ISSUE_UPLOADS_DIR, { recursive: true });
      const testFilename = '550e8400-e29b-41d4-a716-4466554400aa.png';
      const testFilePath = path.resolve(ISSUE_UPLOADS_DIR, testFilename);
      await fs.writeFile(testFilePath, VALID_PNG_BUFFER);
      createdTestUploadFiles.push(testFilePath);

      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      prisma.issue.findUnique.mockResolvedValueOnce({
        id: 'IBS202611231030ABC',
        status: 'Open',
        reporter: 'BLC-002',
        imageUrls: [`${LOCAL_UPLOAD_URL_PREFIX}${testFilename}`],
      });
      prisma.issue.delete.mockResolvedValueOnce({ id: 'IBS202611231030ABC' });
      const expectedStats = mockIssueStats();

      const res = await request(app)
        .delete('/api/v1/issues/IBS202611231030ABC')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe('IBS202611231030ABC');
      expect(res.body.meta).toEqual(expectedStats);

      // Local upload file should have been unlinked
      await expect(fs.access(testFilePath)).rejects.toThrow();
    });

    it('blocks deleting a Closed issue with 409 ISSUE_LOCKED even for BoD', async () => {
      const token = createToken({ id: 'BLC-001', email: 'bod@vietqr.vn', role: 'BoD', dept: 'BoD' });
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });

      prisma.issue.findUnique.mockResolvedValueOnce({
        id: 'IBS_CLOSED',
        status: 'Closed',
        reporter: 'BLC-001',
        imageUrls: [],
      });

      const res = await request(app)
        .delete('/api/v1/issues/IBS_CLOSED')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('ISSUE_LOCKED');
      expect(prisma.issue.delete).not.toHaveBeenCalled();
    });

    it('prevents cross-issue IDOR: blocks claiming another issue local upload URL (400) and retains shared file on delete', async () => {
      await fs.mkdir(ISSUE_UPLOADS_DIR, { recursive: true });
      const sharedName = '550e8400-e29b-41d4-a716-4466554400dd.png';
      const sharedPath = path.resolve(ISSUE_UPLOADS_DIR, sharedName);
      await fs.writeFile(sharedPath, VALID_PNG_BUFFER);
      createdTestUploadFiles.push(sharedPath);
      const sharedUrl = `${LOCAL_UPLOAD_URL_PREFIX}${sharedName}`;

      // 1. Attempting to attach another issue's local upload URL on POST returns 400 INVALID_IMAGE_REFERENCE
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });
      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'eInvoice' });
      prisma.user.findMany.mockResolvedValueOnce([{ id: 'BLC-002' }]);
      prisma.issue.findFirst.mockResolvedValueOnce({ id: 'IBS_VICTIM_CLOSED' });

      const hijackRes = await request(app)
        .post('/api/v1/issues')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Attempt to claim victim image',
          system: 'eInvoice',
          assignee: 'BLC-002',
          imageUrls: [sharedUrl],
        });

      expect(hijackRes.status).toBe(400);
      expect(hijackRes.body.error.code).toBe('INVALID_IMAGE_REFERENCE');
      expect(prisma.issue.create).not.toHaveBeenCalled();

      // 2. Deleting an issue does NOT unlink a file if another DB row still references it
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });
      prisma.issue.findUnique.mockResolvedValueOnce({
        id: 'IBS_DUPLICATE_REF',
        status: 'Open',
        reporter: 'BLC-002',
        imageUrls: [sharedUrl],
      });
      prisma.issue.delete.mockResolvedValueOnce({ id: 'IBS_DUPLICATE_REF' });
      prisma.issue.findFirst.mockResolvedValueOnce({ id: 'IBS_VICTIM_CLOSED' });
      mockIssueStats();

      const delRes = await request(app)
        .delete('/api/v1/issues/IBS_DUPLICATE_REF')
        .set('Authorization', `Bearer ${token}`);

      expect(delRes.status).toBe(200);
      await expect(fs.access(sharedPath)).resolves.toBeUndefined();
    });
  });

  describe('POST & GET /api/v1/issues/uploads (Secure Image Uploads)', () => {
    it('accepts valid PNG buffer (201), stores UUID filename, and serves it with nosniff', async () => {
      const token = createToken();
      mockActiveUser();

      const uploadRes = await request(app)
        .post('/api/v1/issues/uploads')
        .set('Authorization', `Bearer ${token}`)
        .attach('images', VALID_PNG_BUFFER, {
          filename: 'screenshot.png',
          contentType: 'image/png',
        });

      expect(uploadRes.status).toBe(201);
      expect(uploadRes.body.success).toBe(true);
      expect(uploadRes.body.data.urls).toHaveLength(1);

      const uploadedUrl = uploadRes.body.data.urls[0];
      expect(uploadedUrl).toMatch(
        /^\/api\/v1\/issues\/uploads\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.png$/
      );

      const savedFilename = uploadedUrl.slice(LOCAL_UPLOAD_URL_PREFIX.length);
      createdTestUploadFiles.push(path.resolve(ISSUE_UPLOADS_DIR, savedFilename));

      // Verify GET serving works without auth & includes nosniff
      const getRes = await request(app).get(uploadedUrl);
      expect(getRes.status).toBe(200);
      expect(getRes.headers['x-content-type-options']).toBe('nosniff');
      expect(getRes.headers['content-type']).toMatch(/image\/png/);
      expect(Buffer.compare(getRes.body, VALID_PNG_BUFFER)).toBe(0);
    });

    it('rejects fake text disguised as .png with 400 INVALID_FILE_TYPE', async () => {
      const token = createToken();
      mockActiveUser();

      const res = await request(app)
        .post('/api/v1/issues/uploads')
        .set('Authorization', `Bearer ${token}`)
        .attach('images', Buffer.from('<script>alert("xss")</script>'), {
          filename: 'fake.png',
          contentType: 'image/png',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
    });

    it('rejects uploading more than 3 images with 400 TOO_MANY_FILES', async () => {
      const token = createToken();
      mockActiveUser();

      const res = await request(app)
        .post('/api/v1/issues/uploads')
        .set('Authorization', `Bearer ${token}`)
        .attach('images', VALID_PNG_BUFFER, { filename: '1.png', contentType: 'image/png' })
        .attach('images', VALID_PNG_BUFFER, { filename: '2.png', contentType: 'image/png' })
        .attach('images', VALID_PNG_BUFFER, { filename: '3.png', contentType: 'image/png' })
        .attach('images', VALID_PNG_BUFFER, { filename: '4.png', contentType: 'image/png' });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('TOO_MANY_FILES');
    });

    it('rejects path traversal on GET /api/v1/issues/uploads/../../etc/passwd and URL-encoded traversal', async () => {
      const rawRes = await request(app).get('/api/v1/issues/uploads/../../etc/passwd');
      expect([400, 404]).toContain(rawRes.status);

      const encodedRes = await request(app).get('/api/v1/issues/uploads/..%2F..%2Fetc%2Fpasswd');
      expect(encodedRes.status).toBe(400);
      expect(encodedRes.body.error.code).toBe('INVALID_FILENAME');

      const svgRes = await request(app).get(
        '/api/v1/issues/uploads/550e8400-e29b-41d4-a716-446655440000.svg'
      );
      expect(svgRes.status).toBe(400);
      expect(svgRes.body.error.code).toBe('INVALID_FILENAME');
    });
  });
});
