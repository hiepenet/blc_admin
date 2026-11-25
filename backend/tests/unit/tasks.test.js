import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../../src/app.js';
import prisma from '../../src/database/prisma.js';
import { config } from '../../src/config/env.js';
import {
  generateTaskId,
  normalizeStatusAndProgress,
  buildUrgentDueWhere,
  parseDateOnly,
  buildMineWhere,
  combineWhere,
  computeTaskCounts,
  addDaysToYmd,
  computeMinDeadlineYmd,
  formatYmdToDMY,
  toVNDateYmd,
  sanitizeTaskDescription,
  isTaskRelatedUser,
  extractActorId,
  isDraftVisibleToActor,
  buildVisibleTaskWhere,
  buildPriorityGroupWhere,
  isTopWorkloadBoDUser,
  computeITWorkloadSummary,
} from '../../src/modules/tasks/tasks.service.js';
import {
  parseBooleanQuery,
  listTasksQuerySchema,
  mineQuerySchema,
  TASK_DEPT_VALUES,
} from '../../src/modules/tasks/tasks.validator.js';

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
      count: vi.fn(),
    },
  },
}));

function createToken(payload = { id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' }) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '1h' });
}

function mockActiveUser(user = { id: 'BLC-002', role: 'Dev', status: 'Active' }) {
  prisma.user.findUnique.mockResolvedValueOnce(user);
}

function mockTabCounts(
  counts = { all: 12, urgentDue: 4, inProgress: 5, pending: 3, completed: 4 }
) {
  prisma.task.count
    .mockResolvedValueOnce(counts.all)
    .mockResolvedValueOnce(counts.urgentDue)
    .mockResolvedValueOnce(counts.inProgress)
    .mockResolvedValueOnce(counts.pending)
    .mockResolvedValueOnce(counts.completed);
  return counts;
}

const sampleUsersMini = [
  { id: 'BLC-001', name: 'Thinh Nguyen', firstName: 'Thinh', dept: 'BoD', role: 'BoD' },
  { id: 'BLC-002', name: 'Minh Duc', firstName: 'Minh', dept: 'IT', role: 'Dev' },
  { id: 'BLC-003', name: 'Duy Anh', firstName: 'Duy', dept: 'IT', role: 'Dev' },
];

const sampleTaskTypes = [
  { typeId: 'DEV', typeName: 'Phát triển tính năng', typeDescription: 'Dev tasks', typePriority: 'P1' },
  { typeId: 'SUP', typeName: 'Hỗ trợ khách hàng', typeDescription: 'Support', typePriority: 'P0' },
];

const sampleTaskRow = {
  id: 'TSK202611230900ABC',
  title: 'Thiết kế API quản lý công việc',
  description: 'Triển khai CRUD đầy đủ cho module tasks',
  type: 'DEV',
  priority: 'High',
  status: 'In_Progress',
  assignee: 'BLC-002',
  assigneeSeenAt: null,
  createdBy: 'BLC-001',
  collaborators: ['BLC-003', 'BLC-001'],
  supervisor: 'BLC-001',
  createdAt: new Date('2026-11-23T02:00:00.000Z'),
  accepted: false,
  startDate: new Date('2026-11-23T00:00:00.000Z'),
  deadline: new Date('2026-11-25T00:00:00.000Z'),
  aiReviewAt: null,
  aiSmartScores: null,
  aiImprovementSuggestions: null,
  aiResolveSuggestions: null,
  aiReviewCount: 0,
  duration: 8,
  progress: 40,
  updatedAt: new Date('2026-11-23T02:00:00.000Z'),
  attachedUrls: null,
  taskType: { typeId: 'DEV', typeName: 'Phát triển tính năng', typePriority: 'P1' },
  assigneeUser: sampleUsersMini[1],
  creatorUser: sampleUsersMini[0],
  supervisorUser: sampleUsersMini[0],
};

describe('Tasks Service pure helpers', () => {
  it('generateTaskId formats UTC+7 YYYYMMDDHHmm + 3 uppercase alphanumeric chars', () => {
    const utcDate = new Date('2026-05-02T02:07:00.000Z'); // 2026-05-02 09:07 UTC+7
    const taskId = generateTaskId(utcDate);

    expect(taskId).toMatch(/^TSK202605020907[A-Z0-9]{3}$/);
    expect(taskId).toMatch(/^TSK\d{12}[A-Z0-9]{3}$/);
  });

  it('parseDateOnly parses YYYY-MM-DD as UTC midnight without timezone shift', () => {
    const parsed = parseDateOnly('2026-11-25');
    expect(parsed).toBeInstanceOf(Date);
    expect(parsed.toISOString()).toBe('2026-11-25T00:00:00.000Z');
    expect(parseDateOnly(null)).toBeNull();
    expect(parseDateOnly('')).toBeNull();
  });

  it('normalizeStatusAndProgress enforces 2-way consistency with In_Progress supporting 0%..99%', () => {
    expect(normalizeStatusAndProgress('Draft', 0)).toEqual({ status: 'Draft', progress: 0 });
    expect(normalizeStatusAndProgress('To_Do', 0)).toEqual({ status: 'To_Do', progress: 0 });
    expect(normalizeStatusAndProgress('In_Progress', 0)).toEqual({
      status: 'In_Progress',
      progress: 0,
    });
    expect(normalizeStatusAndProgress('Completed', 0)).toEqual({ status: 'Completed', progress: 100 });
    expect(
      normalizeStatusAndProgress('Completed', 0, { status: 'Completed', progress: 100 })
    ).toEqual({ status: 'To_Do', progress: 0 });
    expect(normalizeStatusAndProgress('In_Progress', undefined)).toEqual({
      status: 'In_Progress',
      progress: 0,
    });
    expect(normalizeStatusAndProgress('In_Progress', null, { progress: 0 })).toEqual({
      status: 'In_Progress',
      progress: 0,
    });
    expect(normalizeStatusAndProgress('In_Progress', undefined, { progress: 45 })).toEqual({
      status: 'In_Progress',
      progress: 45,
    });
    expect(normalizeStatusAndProgress('Draft', 10)).toEqual({ status: 'In_Progress', progress: 10 });
    expect(normalizeStatusAndProgress('To_Do', 55)).toEqual({ status: 'In_Progress', progress: 55 });
    expect(normalizeStatusAndProgress('In_Progress', 100)).toEqual({ status: 'Completed', progress: 100 });
    expect(normalizeStatusAndProgress('Draft', 100)).toEqual({ status: 'Completed', progress: 100 });
  });

  it('extractActorId, isDraftVisibleToActor, and buildVisibleTaskWhere enforce strict Draft isolation without BoD bypass', () => {
    expect(extractActorId('  BLC-001 ')).toBe('BLC-001');
    expect(extractActorId({ id: ' BLC-002 ', role: 'BoD' })).toBe('BLC-002');
    expect(extractActorId('')).toBeNull();
    expect(extractActorId(null)).toBeNull();
    expect(extractActorId({})).toBeNull();

    const draftTask = {
      id: 'TSK_DRAFT_1',
      status: 'Draft',
      createdBy: 'BLC-002',
      assignee: 'BLC-003',
      supervisor: 'BLC-004',
      collaborators: [' BLC-005 '],
    };

    expect(isDraftVisibleToActor(null, { id: 'BLC-002', role: 'Dev' })).toBe(false);
    expect(isDraftVisibleToActor({ ...draftTask, status: 'To_Do' }, { id: 'BLC-099', role: 'Dev' })).toBe(true);
    expect(isDraftVisibleToActor(draftTask, 'BLC-002')).toBe(true); // createdBy
    expect(isDraftVisibleToActor(draftTask, { id: 'BLC-003', role: 'Dev' })).toBe(true); // assignee
    expect(isDraftVisibleToActor(draftTask, { id: 'BLC-004', role: 'Manager' })).toBe(true); // supervisor
    expect(isDraftVisibleToActor(draftTask, { id: 'BLC-005', role: 'Staff' })).toBe(true); // collaborator (trimmed)

    // Unrelated users including BoD must NOT see Draft
    expect(isDraftVisibleToActor(draftTask, { id: 'BLC-001', role: 'BoD' })).toBe(false);
    expect(isDraftVisibleToActor(draftTask, { id: 'BLC-099', role: 'Dev' })).toBe(false);
    expect(isDraftVisibleToActor(draftTask, null)).toBe(false);

    expect(buildVisibleTaskWhere(null)).toEqual({ status: { not: 'Draft' } });
    expect(buildVisibleTaskWhere({ id: 'BLC-002', role: 'BoD' })).toEqual({
      OR: [
        { status: { not: 'Draft' } },
        {
          AND: [{ status: 'Draft' }, buildMineWhere('BLC-002')],
        },
      ],
    });
  });

  it('buildUrgentDueWhere includes To_Do and In_Progress, excludes Draft and Completed, and uses UTC+7 today + 2 days', () => {
    // 2026-11-23 18:00 UTC = 2026-11-24 01:00 UTC+7 -> +2 days = 2026-11-26T00:00:00.000Z
    const where = buildUrgentDueWhere(new Date('2026-11-23T18:00:00.000Z'));

    expect(where).toEqual({
      status: { in: ['To_Do', 'In_Progress'] },
      OR: [
        { priority: { in: ['High', 'Urgent'] } },
        { deadline: { lte: new Date('2026-11-26T00:00:00.000Z') } },
      ],
    });
    expect(where.status.in).not.toContain('Draft');
    expect(where.status.in).not.toContain('Completed');
  });

  it('parseBooleanQuery & mine schemas map true/1/false/0/empty/omitted explicitly and reject invalid strings', () => {
    expect(parseBooleanQuery(undefined)).toBe(false);
    expect(parseBooleanQuery('')).toBe(false);
    expect(parseBooleanQuery(true)).toBe(true);
    expect(parseBooleanQuery('true')).toBe(true);
    expect(parseBooleanQuery('1')).toBe(true);
    expect(parseBooleanQuery(false)).toBe(false);
    expect(parseBooleanQuery('false')).toBe(false);
    expect(parseBooleanQuery('0')).toBe(false);

    expect(mineQuerySchema.parse({})).toEqual({ mine: false });
    expect(mineQuerySchema.parse({ mine: '' })).toEqual({ mine: false });
    expect(mineQuerySchema.parse({ mine: 'true' })).toEqual({ mine: true });
    expect(mineQuerySchema.parse({ mine: '1' })).toEqual({ mine: true });
    expect(mineQuerySchema.parse({ mine: 'false' })).toEqual({ mine: false });
    expect(mineQuerySchema.parse({ mine: '0' })).toEqual({ mine: false });
    expect(() => mineQuerySchema.parse({ mine: 'invalid' })).toThrow();
    expect(() => mineQuerySchema.parse({ mine: ['true', 'false'] })).toThrow();

    expect(listTasksQuerySchema.parse({}).mine).toBe(false);
    expect(listTasksQuerySchema.parse({ mine: 'true' }).mine).toBe(true);
    expect(listTasksQuerySchema.parse({ mine: 'false' }).mine).toBe(false);
    expect(() => listTasksQuerySchema.parse({ mine: 'yes' })).toThrow();

    expect(listTasksQuerySchema.parse({ type: '  DevOps - CI/CD  ', priorityGroup: 'high' })).toEqual(
      expect.objectContaining({
        type: 'DevOps - CI/CD',
        priorityGroup: 'high',
      })
    );
    expect(listTasksQuerySchema.parse({ type: 'all', priorityGroup: '' })).toEqual(
      expect.objectContaining({
        type: undefined,
        priorityGroup: 'all',
      })
    );
    expect(() => listTasksQuerySchema.parse({ priorityGroup: 'invalid' })).toThrow(
      'Nhóm độ ưu tiên không hợp lệ'
    );
    expect(buildPriorityGroupWhere('high')).toEqual({
      priority: { in: ['High', 'Urgent'] },
    });
    expect(buildPriorityGroupWhere('all')).toEqual({});
    expect(buildPriorityGroupWhere()).toEqual({});
  });

  it('listTasksQuerySchema validates BoD dept and assignee filters and normalizes empty/all to undefined', () => {
    expect(TASK_DEPT_VALUES).toEqual(['IT', 'Sale', 'Finance', 'BoD']);

    expect(
      listTasksQuerySchema.parse({ dept: 'IT', assignee: '  BLC-002  ' })
    ).toEqual(
      expect.objectContaining({
        dept: 'IT',
        assignee: 'BLC-002',
      })
    );

    for (const emptyVal of ['', 'all', 'ALL', '  all ', null, undefined]) {
      const parsed = listTasksQuerySchema.parse({ dept: emptyVal, assignee: emptyVal });
      expect(parsed.dept).toBeUndefined();
      expect(parsed.assignee).toBeUndefined();
    }

    expect(() => listTasksQuerySchema.parse({ dept: 'HR' })).toThrow(
      'Bộ phận lọc không hợp lệ'
    );
    expect(() =>
      listTasksQuerySchema.parse({ assignee: 'BLC-123456789012345678901' })
    ).toThrow('Mã nhân viên lọc không hợp lệ');
  });

  it('isTopWorkloadBoDUser returns true strictly for BoD user with exact ID BLC-001', () => {
    expect(isTopWorkloadBoDUser({ id: 'BLC-001', role: 'BoD' })).toBe(true);
    expect(isTopWorkloadBoDUser({ id: '  BLC-001  ', role: 'BoD' })).toBe(true);

    expect(isTopWorkloadBoDUser({ id: 'BLC_001', role: 'BoD' })).toBe(false);
    expect(isTopWorkloadBoDUser({ id: 'BLC-009', role: 'BoD' })).toBe(false);
    expect(isTopWorkloadBoDUser({ id: 'BLC-005', role: 'BoD' })).toBe(false);
    expect(isTopWorkloadBoDUser({ id: 'BLC-001', role: 'Dev' })).toBe(false);
    expect(isTopWorkloadBoDUser({ id: 'BLC-001', role: 'Manager' })).toBe(false);
    expect(isTopWorkloadBoDUser('BLC-001')).toBe(false);
    expect(isTopWorkloadBoDUser(null)).toBe(false);
    expect(isTopWorkloadBoDUser(undefined)).toBe(false);
  });

  it('computeITWorkloadSummary ranks active IT staff into top 3 overloaded and top 3 idle within 7-day window', async () => {
    vi.clearAllMocks();
    const now = new Date('2026-11-25T12:00:00.000Z');
    const within7Days = new Date('2026-11-20T12:00:00.000Z');
    const olderThan7Days = new Date('2026-11-10T12:00:00.000Z');

    const itUsers = [
      { id: 'BLC-002', name: 'Nguyễn Minh Đức', firstName: 'Đức', dept: 'IT', role: 'Dev' },
      { id: 'BLC-003', name: 'Trần Duy Anh', firstName: 'Anh', dept: 'IT', role: 'Dev' },
      { id: 'BLC-004', name: 'Lê Hoàng Nam', firstName: 'Nam', dept: 'IT', role: 'Manager' },
      { id: 'BLC-006', name: 'Phạm Quốc Bảo', firstName: 'Bảo', dept: 'IT', role: 'Dev' },
    ];

    prisma.user.findMany.mockResolvedValueOnce(itUsers);
    prisma.task.findMany.mockResolvedValueOnce([
      // BLC-003: 3 In_Progress, 2 Completed in last 7d
      { assignee: 'BLC-003', status: 'In_Progress', updatedAt: within7Days },
      { assignee: 'BLC-003', status: 'In_Progress', updatedAt: within7Days },
      { assignee: 'BLC-003', status: 'In_Progress', updatedAt: within7Days },
      { assignee: 'BLC-003', status: 'Completed', updatedAt: within7Days },
      { assignee: 'BLC-003', status: 'Completed', updatedAt: within7Days },
      // BLC-002: 2 In_Progress, 3 Completed in last 7d (+1 older than 7d ignored)
      { assignee: 'BLC-002', status: 'In_Progress', updatedAt: within7Days },
      { assignee: 'BLC-002', status: 'In_Progress', updatedAt: within7Days },
      { assignee: 'BLC-002', status: 'Completed', updatedAt: within7Days },
      { assignee: 'BLC-002', status: 'Completed', updatedAt: within7Days },
      { assignee: 'BLC-002', status: 'Completed', updatedAt: within7Days },
      { assignee: 'BLC-002', status: 'Completed', updatedAt: olderThan7Days },
      // BLC-004: 2 In_Progress, 1 Completed in last 7d
      { assignee: 'BLC-004', status: 'In_Progress', updatedAt: within7Days },
      { assignee: 'BLC-004', status: 'In_Progress', updatedAt: within7Days },
      { assignee: 'BLC-004', status: 'Completed', updatedAt: within7Days },
      // BLC-006: 0 tasks
    ]);

    const summary = await computeITWorkloadSummary(now);

    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: { dept: 'IT', status: 'Active' },
      orderBy: { id: 'asc' },
      select: { id: true, name: true, firstName: true, dept: true, role: true },
    });

    expect(summary.overloaded.map((u) => ({
      id: u.id,
      inProgressCount: u.inProgressCount,
      completedLast7DaysCount: u.completedLast7DaysCount,
    }))).toEqual([
      { id: 'BLC-003', inProgressCount: 3, completedLast7DaysCount: 2 },
      { id: 'BLC-002', inProgressCount: 2, completedLast7DaysCount: 3 },
      { id: 'BLC-004', inProgressCount: 2, completedLast7DaysCount: 1 },
    ]);

    expect(summary.idle.map((u) => ({
      id: u.id,
      inProgressCount: u.inProgressCount,
      completedLast7DaysCount: u.completedLast7DaysCount,
    }))).toEqual([
      { id: 'BLC-006', inProgressCount: 0, completedLast7DaysCount: 0 },
      { id: 'BLC-004', inProgressCount: 2, completedLast7DaysCount: 1 },
      { id: 'BLC-002', inProgressCount: 2, completedLast7DaysCount: 3 },
    ]);
  });

  it('buildMineWhere builds 4-role OR clause including collaborators jsonb array_contains', () => {
    expect(buildMineWhere('BLC-002')).toEqual({
      OR: [
        { assignee: 'BLC-002' },
        { supervisor: 'BLC-002' },
        { createdBy: 'BLC-002' },
        { collaborators: { array_contains: ['BLC-002'] } },
      ],
    });
  });

  it('combineWhere filters empty/null clauses and wraps 2+ clauses in AND', () => {
    expect(combineWhere()).toEqual({});
    expect(combineWhere(null, undefined, {})).toEqual({});
    expect(combineWhere({}, { status: 'Completed' }, null)).toEqual({ status: 'Completed' });
    expect(combineWhere({ a: 1 }, {}, { b: 2 }, { c: 3 })).toEqual({
      AND: [{ a: 1 }, { b: 2 }, { c: 3 }],
    });
  });

  it('addDaysToYmd, toVNDateYmd, formatYmdToDMY, and computeMinDeadlineYmd calculate deadline accurately', () => {
    expect(addDaysToYmd('2026-11-23', 0)).toBe('2026-11-23');
    expect(addDaysToYmd('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDaysToYmd('2026-12-31', 2)).toBe('2027-01-02');

    expect(toVNDateYmd(new Date('2026-11-23T18:00:00.000Z'))).toBe('2026-11-24');
    expect(toVNDateYmd(new Date('2026-11-23T00:00:00.000Z'))).toBe('2026-11-23');
    expect(toVNDateYmd('2026-11-25')).toBe('2026-11-25');
    expect(toVNDateYmd(null)).toBeNull();

    expect(formatYmdToDMY('2026-11-24')).toBe('24/11/2026');

    expect(computeMinDeadlineYmd('2026-11-23', 0)).toBe('2026-11-23');
    expect(computeMinDeadlineYmd('2026-11-23', null)).toBe('2026-11-23');
    expect(computeMinDeadlineYmd('2026-11-23', 1)).toBe('2026-11-24');
    expect(computeMinDeadlineYmd('2026-11-23', 8)).toBe('2026-11-24');
    expect(computeMinDeadlineYmd('2026-11-23', 9)).toBe('2026-11-25');
    expect(computeMinDeadlineYmd('2026-11-23', 16)).toBe('2026-11-25');
    expect(computeMinDeadlineYmd('2026-11-23', 24)).toBe('2026-11-26');
  });

  it('computeTaskCounts scopes all 5 tab counts by baseWhere', async () => {
    vi.clearAllMocks();
    const expected = mockTabCounts({ all: 4, urgentDue: 1, inProgress: 2, pending: 1, completed: 1 });
    const baseWhere = buildMineWhere('BLC-002');

    const counts = await computeTaskCounts(baseWhere);
    expect(counts).toEqual(expected);
    expect(prisma.task.count).toHaveBeenCalledTimes(5);
    expect(prisma.task.count.mock.calls[0][0]).toEqual({ where: baseWhere });
    expect(prisma.task.count.mock.calls[1][0].where.AND[0]).toEqual(baseWhere);
    expect(prisma.task.count.mock.calls[2][0]).toEqual({
      where: { AND: [baseWhere, { status: 'In_Progress' }] },
    });
    expect(prisma.task.count.mock.calls[3][0]).toEqual({
      where: { AND: [baseWhere, { status: { in: ['Draft', 'To_Do'] } }] },
    });
    expect(prisma.task.count.mock.calls[4][0]).toEqual({
      where: { AND: [baseWhere, { status: 'Completed' }] },
    });
  });

  describe('sanitizeTaskDescription', () => {
    it('returns null for null, undefined, non-string, blank text, and empty HTML', () => {
      expect(sanitizeTaskDescription(null)).toBeNull();
      expect(sanitizeTaskDescription(undefined)).toBeNull();
      expect(sanitizeTaskDescription(12345)).toBeNull();
      expect(sanitizeTaskDescription('')).toBeNull();
      expect(sanitizeTaskDescription('   \n\t  ')).toBeNull();
      expect(sanitizeTaskDescription('<p></p>')).toBeNull();
      expect(sanitizeTaskDescription('<p>   <br> </p>')).toBeNull();
      expect(sanitizeTaskDescription('<p>&nbsp; &nbsp;</p>')).toBeNull();
      expect(sanitizeTaskDescription('<script>alert(1)</script>')).toBeNull();
      expect(sanitizeTaskDescription('<img src="x" onerror="alert(1)" />')).toBeNull();
    });

    it('preserves plain text with line breaks and comparison operators intact', () => {
      const legacyMultiline = '  Hiện tại, V2QR\nSau fix, V3BLC  ';
      expect(sanitizeTaskDescription(legacyMultiline)).toBe('Hiện tại, V2QR\nSau fix, V3BLC');
      expect(sanitizeTaskDescription('Điều kiện a < b và c > d')).toBe('Điều kiện a < b và c > d');
    });

    it('strips XSS payloads, event handlers, style/iframe tags, Word mso garbage, and javascript: links', () => {
      const dirtyWordAndXss = [
        '<style>p.MsoNormal { mso-style-name: Normal; color: red; }</style>',
        '<p class="MsoNormal" style="mso-margin-top-alt:auto;font-family:Calibri" onclick="steal()">',
        'Nội dung chính<o:p>&nbsp;</o:p></p>',
        '<script>alert("xss")</script>',
        '<img src="x" onerror="alert(2)" />',
        '<iframe src="https://evil.example/embed"></iframe>',
        '<a href="javascript:alert(3)" onclick="evil()">Liên kết độc</a>',
      ].join('');

      const sanitized = sanitizeTaskDescription(dirtyWordAndXss);

      expect(sanitized).not.toBeNull();
      expect(sanitized).toContain('Nội dung chính');
      expect(sanitized).toContain('Liên kết độc');
      expect(sanitized).not.toMatch(/<script/i);
      expect(sanitized).not.toContain('alert("xss")');
      expect(sanitized).not.toMatch(/onerror/i);
      expect(sanitized).not.toMatch(/onclick/i);
      expect(sanitized).not.toMatch(/<style/i);
      expect(sanitized).not.toContain('MsoNormal');
      expect(sanitized).not.toMatch(/<iframe/i);
      expect(sanitized).not.toMatch(/<o:p/i);
      expect(sanitized).not.toMatch(/mso-/i);
      expect(sanitized).not.toMatch(/javascript:/i);
    });

    it('preserves safe Word/TipTap formatting and hardens anchor tags with target and rel', () => {
      const safeRichHtml = [
        '<h2>Tiêu đề mục</h2>',
        '<p>Đoạn có <strong>in đậm</strong>, <em>in nghiêng</em>, <u>gạch chân</u>, <s>gạch ngang</s> và <code>code()</code>.</p>',
        '<ul><li>Mục 1</li><li>Mục 2</li></ul>',
        '<ol><li>Bước 1</li></ol>',
        '<blockquote><p>Trích dẫn quan trọng</p></blockquote>',
        '<table><thead><tr><th>Cột A</th></tr></thead><tbody><tr><td>Giá trị 1</td></tr></tbody></table>',
        '<p><a href="https://vietqr.vn/docs">Tài liệu VietQR</a></p>',
      ].join('');

      const sanitized = sanitizeTaskDescription(safeRichHtml);

      expect(sanitized).toContain('<h2>Tiêu đề mục</h2>');
      expect(sanitized).toContain('<strong>in đậm</strong>');
      expect(sanitized).toContain('<em>in nghiêng</em>');
      expect(sanitized).toContain('<u>gạch chân</u>');
      expect(sanitized).toContain('<s>gạch ngang</s>');
      expect(sanitized).toContain('<code>code()</code>');
      expect(sanitized).toContain('<ul><li>Mục 1</li><li>Mục 2</li></ul>');
      expect(sanitized).toContain('<ol><li>Bước 1</li></ol>');
      expect(sanitized).toContain('<blockquote><p>Trích dẫn quan trọng</p></blockquote>');
      expect(sanitized).toContain('<table><thead><tr><th>Cột A</th></tr></thead><tbody><tr><td>Giá trị 1</td></tr></tbody></table>');
      expect(sanitized).toContain('href="https://vietqr.vn/docs"');
      expect(sanitized).toContain('target="_blank"');
      expect(sanitized).toContain('rel="noopener noreferrer"');
    });
  });
});

describe('Tasks Management API (/api/v1/tasks)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('Authentication & Active User Guard', () => {
    it('returns 401 UNAUTHORIZED when no token is provided', async () => {
      const res = await request(app).get('/api/v1/tasks');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 403 ACCOUNT_INACTIVE when authenticated user is Locked in DB', async () => {
      const token = createToken();
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'BLC-002',
        role: 'Dev',
        status: 'Locked',
      });

      const res = await request(app)
        .get('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ACCOUNT_INACTIVE');
    });
  });

  describe('GET /api/v1/tasks', () => {
    it('returns paginated tasks enriched with collaboratorUsers (1 batch query) and 5 tab counts', async () => {
      const token = createToken();
      mockActiveUser();

      prisma.task.findMany.mockResolvedValueOnce([sampleTaskRow]);
      prisma.task.count
        .mockResolvedValueOnce(1) // combinedWhere total
        .mockResolvedValueOnce(12) // all
        .mockResolvedValueOnce(4) // urgentDue
        .mockResolvedValueOnce(5) // inProgress
        .mockResolvedValueOnce(3) // pending
        .mockResolvedValueOnce(4); // completed
      prisma.user.findMany.mockResolvedValueOnce([sampleUsersMini[0], sampleUsersMini[2]]);

      const res = await request(app)
        .get('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].collaboratorUsers).toEqual([
        sampleUsersMini[2],
        sampleUsersMini[0],
      ]);
      expect(res.body.meta).toEqual({
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        counts: {
          all: 12,
          urgentDue: 4,
          inProgress: 5,
          pending: 3,
          completed: 4,
        },
        workloadSummary: null,
      });

      expect(prisma.user.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: { id: { in: ['BLC-003', 'BLC-001'] } },
        select: { id: true, name: true, firstName: true, dept: true, role: true },
      });
    });

    it('filters correctly by each tab (urgentDue, inProgress, pending, completed) and search + sort', async () => {
      const token = createToken();
      const expectedVisibleWhere = buildVisibleTaskWhere('BLC-002');

      const tabExpectations = [
        {
          tab: 'urgentDue',
          checkWhere: (where) => {
            expect(where.AND).toHaveLength(3);
            expect(where.AND[0]).toEqual(expectedVisibleWhere);
            expect(where.AND[1].status).toEqual({ in: ['To_Do', 'In_Progress'] });
            expect(where.AND[1].OR).toEqual(
              expect.arrayContaining([
                { priority: { in: ['High', 'Urgent'] } },
                expect.objectContaining({ deadline: { lte: expect.any(Date) } }),
              ])
            );
            expect(where.AND[2].OR).toEqual([
              { id: { contains: 'api', mode: 'insensitive' } },
              { title: { contains: 'api', mode: 'insensitive' } },
              { description: { contains: 'api', mode: 'insensitive' } },
            ]);
          },
        },
        {
          tab: 'inProgress',
          checkWhere: (where) => {
            expect(where.AND[0]).toEqual(expectedVisibleWhere);
            expect(where.AND[1]).toEqual({ status: 'In_Progress' });
          },
        },
        {
          tab: 'pending',
          checkWhere: (where) => {
            expect(where.AND[0]).toEqual(expectedVisibleWhere);
            expect(where.AND[1]).toEqual({ status: { in: ['Draft', 'To_Do'] } });
          },
        },
        {
          tab: 'completed',
          checkWhere: (where) => {
            expect(where.AND[0]).toEqual(expectedVisibleWhere);
            expect(where.AND[1]).toEqual({ status: 'Completed' });
          },
        },
      ];

      for (const { tab, checkWhere } of tabExpectations) {
        vi.clearAllMocks();
        mockActiveUser();
        prisma.task.findMany.mockResolvedValueOnce([]);
        prisma.task.count
          .mockResolvedValueOnce(0)
          .mockResolvedValueOnce(10)
          .mockResolvedValueOnce(2)
          .mockResolvedValueOnce(3)
          .mockResolvedValueOnce(4)
          .mockResolvedValueOnce(3);

        const res = await request(app)
          .get(`/api/v1/tasks?tab=${tab}&search=api&page=2&limit=5&sortBy=deadline&sortOrder=asc`)
          .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        const findManyArg = prisma.task.findMany.mock.calls[0][0];
        checkWhere(findManyArg.where);
        expect(findManyArg.orderBy).toEqual({ deadline: 'asc' });
        expect(findManyArg.skip).toBe(5);
        expect(findManyArg.take).toBe(5);
      }
    });

    it('returns 400 VALIDATION_ERROR for invalid tab or sortBy', async () => {
      const token = createToken();
      mockActiveUser();

      const res = await request(app)
        .get('/api/v1/tasks?tab=unknown&sortBy=password')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('filters by mine=true combined with tab=urgentDue and search=VA and scopes all 5 tab counts to req.user.id', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      prisma.task.findMany.mockResolvedValueOnce([]);
      prisma.task.count
        .mockResolvedValueOnce(2) // total
        .mockResolvedValueOnce(6) // all (mine)
        .mockResolvedValueOnce(2) // urgentDue (mine)
        .mockResolvedValueOnce(3) // inProgress (mine)
        .mockResolvedValueOnce(1) // pending (mine)
        .mockResolvedValueOnce(2); // completed (mine)

      const res = await request(app)
        .get('/api/v1/tasks?mine=true&tab=urgentDue&search=VA')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.meta.counts).toEqual({
        all: 6,
        urgentDue: 2,
        inProgress: 3,
        pending: 1,
        completed: 2,
      });

      const expectedBaseWhere = combineWhere(
        buildVisibleTaskWhere('BLC-002'),
        buildMineWhere('BLC-002')
      );
      const findManyWhere = prisma.task.findMany.mock.calls[0][0].where;
      expect(findManyWhere.AND).toHaveLength(3);
      expect(findManyWhere.AND[0]).toEqual(expectedBaseWhere);
      expect(findManyWhere.AND[1].status).toEqual({ in: ['To_Do', 'In_Progress'] });
      expect(findManyWhere.AND[2].OR).toEqual([
        { id: { contains: 'VA', mode: 'insensitive' } },
        { title: { contains: 'VA', mode: 'insensitive' } },
        { description: { contains: 'VA', mode: 'insensitive' } },
      ]);

      // count[0] is total, count[1..5] are the 5 tab counts scoped by baseWhere (visible + mine)
      expect(prisma.task.count).toHaveBeenCalledTimes(6);
      expect(prisma.task.count.mock.calls[0][0].where).toEqual(findManyWhere);
      expect(prisma.task.count.mock.calls[1][0].where).toEqual(expectedBaseWhere);
      expect(prisma.task.count.mock.calls[2][0].where.AND[0]).toEqual(expectedBaseWhere);
      expect(prisma.task.count.mock.calls[3][0].where).toEqual({
        AND: [expectedBaseWhere, { status: 'In_Progress' }],
      });
      expect(prisma.task.count.mock.calls[4][0].where).toEqual({
        AND: [expectedBaseWhere, { status: { in: ['Draft', 'To_Do'] } }],
      });
      expect(prisma.task.count.mock.calls[5][0].where).toEqual({
        AND: [expectedBaseWhere, { status: 'Completed' }],
      });
    });

    it('treats mine=false as unfiltered by mineWhere while still applying buildVisibleTaskWhere', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      prisma.task.findMany.mockResolvedValueOnce([]);
      prisma.task.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(4);

      const res = await request(app)
        .get('/api/v1/tasks?mine=false')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      const expectedVisible = buildVisibleTaskWhere('BLC-002');
      expect(prisma.task.findMany.mock.calls[0][0].where).toEqual(expectedVisible);
      expect(prisma.task.count.mock.calls[1][0].where).toEqual(expectedVisible);
    });

    it('returns 400 VALIDATION_ERROR for invalid mine query value', async () => {
      const token = createToken();
      mockActiveUser();

      const res = await request(app)
        .get('/api/v1/tasks?mine=invalid')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('filters by type (including special characters like DevOps - CI/CD) and priorityGroup=high, scoping findMany, total, and all 5 tab counts', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      prisma.task.findMany.mockResolvedValueOnce([]);
      prisma.task.count
        .mockResolvedValueOnce(3) // total
        .mockResolvedValueOnce(3) // all
        .mockResolvedValueOnce(3) // urgentDue
        .mockResolvedValueOnce(1) // inProgress
        .mockResolvedValueOnce(1) // pending
        .mockResolvedValueOnce(1); // completed

      const res = await request(app)
        .get('/api/v1/tasks?type=DevOps%20-%20CI%2FCD&priorityGroup=high')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.meta.counts).toEqual({
        all: 3,
        urgentDue: 3,
        inProgress: 1,
        pending: 1,
        completed: 1,
      });

      const expectedBaseWhere = combineWhere(
        buildVisibleTaskWhere('BLC-002'),
        { type: 'DevOps - CI/CD' },
        { priority: { in: ['High', 'Urgent'] } }
      );
      expect(prisma.task.findMany.mock.calls[0][0].where).toEqual(expectedBaseWhere);
      expect(prisma.task.count.mock.calls[0][0].where).toEqual(expectedBaseWhere);
      expect(prisma.task.count.mock.calls[1][0].where).toEqual(expectedBaseWhere);
      expect(prisma.task.count.mock.calls[3][0].where).toEqual({
        AND: [expectedBaseWhere, { status: 'In_Progress' }],
      });
    });

    it('applies dept and assignee filters and returns meta.workloadSummary when actor is BoD with exact id BLC-001', async () => {
      const token = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });

      const itUsers = [
        { id: 'BLC-002', name: 'Minh Duc', firstName: 'Minh', dept: 'IT', role: 'Dev' },
        { id: 'BLC-003', name: 'Duy Anh', firstName: 'Duy', dept: 'IT', role: 'Dev' },
      ];

      prisma.task.findMany
        .mockResolvedValueOnce([{ ...sampleTaskRow, collaborators: [] }]) // main listTasks query
        .mockResolvedValueOnce([
          { assignee: 'BLC-002', status: 'In_Progress', updatedAt: new Date() },
          { assignee: 'BLC-002', status: 'Completed', updatedAt: new Date() },
        ]); // workloadSummary tasks query

      prisma.task.count
        .mockResolvedValueOnce(1) // total
        .mockResolvedValueOnce(1) // all
        .mockResolvedValueOnce(1) // urgentDue
        .mockResolvedValueOnce(1) // inProgress
        .mockResolvedValueOnce(0) // pending
        .mockResolvedValueOnce(0); // completed

      prisma.user.findMany.mockResolvedValueOnce(itUsers);

      const res = await request(app)
        .get('/api/v1/tasks?dept=IT&assignee=BLC-002')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      const expectedBaseWhere = combineWhere(
        buildVisibleTaskWhere('BLC-001'),
        { assigneeUser: { is: { dept: 'IT' } } },
        { assignee: 'BLC-002' }
      );
      expect(prisma.task.findMany.mock.calls[0][0].where).toEqual(expectedBaseWhere);
      expect(prisma.task.count.mock.calls[1][0].where).toEqual(expectedBaseWhere);

      expect(res.body.meta.workloadSummary).toEqual({
        overloaded: [
          expect.objectContaining({ id: 'BLC-002', inProgressCount: 1, completedLast7DaysCount: 1 }),
          expect.objectContaining({ id: 'BLC-003', inProgressCount: 0, completedLast7DaysCount: 0 }),
        ],
        idle: [
          expect.objectContaining({ id: 'BLC-003', inProgressCount: 0, completedLast7DaysCount: 0 }),
          expect.objectContaining({ id: 'BLC-002', inProgressCount: 1, completedLast7DaysCount: 1 }),
        ],
      });
    });

    it('applies dept/assignee filters for other BoD users (BLC-009, BLC_001) without workloadSummary, and ignores dept/assignee for non-BoD', async () => {
      // 1) Other BoD user BLC-009: filters apply, workloadSummary is null
      const otherBodToken = createToken({ id: 'BLC-009', email: 'bod9@vietqr.vn', role: 'BoD', dept: 'BoD' });
      mockActiveUser({ id: 'BLC-009', role: 'BoD', status: 'Active' });
      prisma.task.findMany.mockResolvedValueOnce([]);
      prisma.task.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);

      const resBod9 = await request(app)
        .get('/api/v1/tasks?dept=IT&assignee=BLC-002')
        .set('Authorization', `Bearer ${otherBodToken}`);

      expect(resBod9.status).toBe(200);
      expect(resBod9.body.meta.workloadSummary).toBeNull();
      expect(prisma.task.findMany.mock.calls[0][0].where).toEqual(
        combineWhere(
          buildVisibleTaskWhere('BLC-009'),
          { assigneeUser: { is: { dept: 'IT' } } },
          { assignee: 'BLC-002' }
        )
      );

      // 2) Alias BLC_001 (BoD): workloadSummary must be null
      vi.clearAllMocks();
      const aliasBodToken = createToken({ id: 'BLC_001', email: 'bod1@vietqr.vn', role: 'BoD', dept: 'BoD' });
      mockActiveUser({ id: 'BLC_001', role: 'BoD', status: 'Active' });
      prisma.task.findMany.mockResolvedValueOnce([]);
      prisma.task.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);

      const resAliasBod = await request(app)
        .get('/api/v1/tasks')
        .set('Authorization', `Bearer ${aliasBodToken}`);

      expect(resAliasBod.status).toBe(200);
      expect(resAliasBod.body.meta.workloadSummary).toBeNull();

      // 3) Non-BoD user (Dev BLC-002): dept and assignee query params ignored, workloadSummary is null
      vi.clearAllMocks();
      const devToken = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });
      prisma.task.findMany.mockResolvedValueOnce([]);
      prisma.task.count
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0)
        .mockResolvedValueOnce(0);

      const resDev = await request(app)
        .get('/api/v1/tasks?dept=IT&assignee=BLC-003')
        .set('Authorization', `Bearer ${devToken}`);

      expect(resDev.status).toBe(200);
      expect(resDev.body.meta.workloadSummary).toBeNull();
      expect(prisma.task.findMany.mock.calls[0][0].where).toEqual(
        buildVisibleTaskWhere('BLC-002')
      );
    });
  });

  describe('GET /api/v1/tasks/options/types & /options/employees', () => {
    it('GET /api/v1/tasks/options/types returns task types directly in DB order without hardcoded sorting', async () => {
      const token = createToken();
      mockActiveUser();
      prisma.taskType.findMany.mockResolvedValueOnce(sampleTaskTypes);

      const res = await request(app)
        .get('/api/v1/tasks/options/types')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        data: { items: sampleTaskTypes },
        meta: { total: sampleTaskTypes.length },
      });
      expect(prisma.taskType.findMany).toHaveBeenCalledWith();
    });

    it('GET /api/v1/tasks/options/employees returns Active employees with minimized fields only', async () => {
      const token = createToken();
      mockActiveUser();
      prisma.user.findMany.mockResolvedValueOnce(sampleUsersMini);

      const res = await request(app)
        .get('/api/v1/tasks/options/employees')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        data: { items: sampleUsersMini },
        meta: { total: 3 },
      });
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: { status: 'Active' },
        orderBy: { id: 'asc' },
        select: { id: true, name: true, firstName: true, dept: true, role: true },
      });
      for (const emp of res.body.data.items) {
        expect(emp.email).toBeUndefined();
        expect(emp.phone).toBeUndefined();
        expect(emp.hashPassword).toBeUndefined();
      }
    });
  });

  describe('GET /api/v1/tasks/:id', () => {
    it('returns 200 with enriched task details', async () => {
      const token = createToken();
      mockActiveUser();
      prisma.task.findUnique.mockResolvedValueOnce(sampleTaskRow);
      prisma.user.findMany.mockResolvedValueOnce([sampleUsersMini[0], sampleUsersMini[2]]);

      const res = await request(app)
        .get('/api/v1/tasks/TSK202611230900ABC')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.task.id).toBe('TSK202611230900ABC');
      expect(res.body.data.task.collaboratorUsers).toEqual([sampleUsersMini[2], sampleUsersMini[0]]);
    });

    it('returns 404 TASK_NOT_FOUND when task does not exist', async () => {
      const token = createToken();
      mockActiveUser();
      prisma.task.findUnique.mockResolvedValueOnce(null);

      const res = await request(app)
        .get('/api/v1/tasks/TSK_NOT_EXIST')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('TASK_NOT_FOUND');
    });

    it('returns 404 TASK_NOT_FOUND when viewing another user Draft task even for unrelated BoD', async () => {
      const bodToken = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });
      prisma.task.findUnique.mockResolvedValueOnce({
        ...sampleTaskRow,
        id: 'TSK_PRIVATE_DRAFT',
        status: 'Draft',
        progress: 0,
        createdBy: 'BLC-002',
        assignee: 'BLC-002',
        supervisor: 'BLC-003',
        collaborators: [],
      });

      const res = await request(app)
        .get('/api/v1/tasks/TSK_PRIVATE_DRAFT')
        .set('Authorization', `Bearer ${bodToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('TASK_NOT_FOUND');
    });
  });

  describe('POST /api/v1/tasks', () => {
    it('creates a task in To_Do (or Draft) with 0% progress, sets createdBy from actor, returns 201 with meta.counts', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      const todayYmd = toVNDateYmd(new Date());
      const deadlineYmd = addDaysToYmd(todayYmd, 2);

      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'DEV' });
      prisma.user.findMany
        .mockResolvedValueOnce([{ id: 'BLC-002' }, { id: 'BLC-001' }, { id: 'BLC-003' }]) // reference validation
        .mockResolvedValueOnce([sampleUsersMini[2]]); // enrichCollaborators

      prisma.task.create.mockImplementationOnce(async ({ data }) => ({
        ...sampleTaskRow,
        ...data,
        taskType: sampleTaskRow.taskType,
        assigneeUser: sampleUsersMini[1],
        creatorUser: sampleUsersMini[1],
        supervisorUser: sampleUsersMini[0],
      }));
      const expectedCounts = mockTabCounts({
        all: 13,
        urgentDue: 5,
        inProgress: 5,
        pending: 4,
        completed: 4,
      });

      const res = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Xây dựng bộ lọc công việc',
          type: 'DEV',
          priority: 'Urgent',
          description: 'Thêm 5 tab thống kê',
          assignee: 'BLC-002',
          supervisor: 'BLC-001',
          collaborators: ['BLC-003', 'BLC-003'],
          startDate: todayYmd,
          deadline: deadlineYmd,
          duration: 6.5,
          status: 'To_Do',
          progress: 0,
          createdBy: 'BLC-999', // must be ignored
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.task.id).toMatch(/^TSK\d{12}[A-Z0-9]{3}$/);
      expect(res.body.meta).toEqual({ counts: expectedCounts });

      const createArg = prisma.task.create.mock.calls[0][0].data;
      expect(createArg.id).toMatch(/^TSK\d{12}[A-Z0-9]{3}$/);
      expect(createArg.createdBy).toBe('BLC-002');
      expect(createArg.status).toBe('To_Do');
      expect(createArg.progress).toBe(0);
      expect(createArg.collaborators).toEqual(['BLC-003']);
      expect(createArg.startDate).toEqual(parseDateOnly(todayYmd));
      expect(createArg.deadline).toEqual(parseDateOnly(deadlineYmd));
    });

    it('rejects creating a task with In_Progress, Completed, or progress > 0 with 400 INVALID_STATUS_TRANSITION', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });

      const invalidPayloads = [
        { title: 'Nhảy cóc sang In_Progress', type: 'DEV', status: 'In_Progress', progress: 0 },
        { title: 'Nhảy cóc sang Completed', type: 'DEV', status: 'Completed', progress: 100 },
        { title: 'Tạo mới với progress > 0', type: 'DEV', status: 'Draft', progress: 20 },
      ];

      for (const payload of invalidPayloads) {
        mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });
        const res = await request(app)
          .post('/api/v1/tasks')
          .set('Authorization', `Bearer ${token}`)
          .send(payload);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('INVALID_STATUS_TRANSITION');
      }
      expect(prisma.task.create).not.toHaveBeenCalled();
    });

    it('returns 400 DEADLINE_TOO_EARLY when deadline is earlier than today + ceil(duration / 8)', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      const todayYmd = toVNDateYmd(new Date());
      const minDeadlineYmd = computeMinDeadlineYmd(todayYmd, 16); // today + 2 days
      const tooEarlyDeadline = addDaysToYmd(todayYmd, 1); // today + 1 day (< minDeadline)

      const res = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Task deadline quá sớm',
          type: 'DEV',
          duration: 16,
          deadline: tooEarlyDeadline,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('DEADLINE_TOO_EARLY');
      expect(res.body.error.message).toContain(formatYmdToDMY(minDeadlineYmd));
      expect(prisma.task.create).not.toHaveBeenCalled();
    });

    it('returns 201 with mine-scoped meta.counts when POST /api/v1/tasks?mine=true succeeds at exact minDeadline', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      const todayYmd = toVNDateYmd(new Date());
      const exactMinDeadline = computeMinDeadlineYmd(todayYmd, 16);

      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'DEV' });
      prisma.task.create.mockResolvedValueOnce({
        ...sampleTaskRow,
        duration: 16,
        deadline: parseDateOnly(exactMinDeadline),
        collaborators: [],
      });
      const expectedCounts = mockTabCounts({
        all: 5,
        urgentDue: 2,
        inProgress: 2,
        pending: 2,
        completed: 1,
      });

      const res = await request(app)
        .post('/api/v1/tasks?mine=true')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Task hợp lệ đúng minDeadline',
          type: 'DEV',
          duration: 16,
          deadline: exactMinDeadline,
        });

      expect(res.status).toBe(201);
      expect(res.body.meta).toEqual({ counts: expectedCounts });
      expect(prisma.task.count.mock.calls[0][0].where).toEqual(
        combineWhere(buildVisibleTaskWhere('BLC-002'), buildMineWhere('BLC-002'))
      );
    });

    it('returns 400 VALIDATION_ERROR when deadline is earlier than startDate', async () => {
      const token = createToken();
      mockActiveUser();

      const res = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Invalid dates task',
          type: 'DEV',
          startDate: '2026-11-26',
          deadline: '2026-11-25',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toBe('Hạn hoàn thành phải lớn hơn hoặc bằng ngày bắt đầu');
    });

    it('returns 400 VALIDATION_ERROR when duration exceeds 100000 or date year exceeds 2999 (prevents overflow bypass)', async () => {
      const token = createToken();
      mockActiveUser();

      const resBigDuration = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Overflow duration attack',
          type: 'DEV',
          duration: 24000000,
          deadline: '2026-11-23',
        });

      expect(resBigDuration.status).toBe(400);
      expect(resBigDuration.body.error.code).toBe('VALIDATION_ERROR');

      mockActiveUser();
      const resExtremeYear = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Extreme year attack',
          type: 'DEV',
          startDate: '9999-12-30',
          deadline: '9999-12-31',
          duration: 16,
        });

      expect(resExtremeYear.status).toBe(400);
      expect(resExtremeYear.body.error.code).toBe('VALIDATION_ERROR');
      expect(prisma.task.create).not.toHaveBeenCalled();
    });

    it('returns 400 INVALID_TASK_TYPE when task type does not exist', async () => {
      const token = createToken();
      mockActiveUser();
      prisma.taskType.findUnique.mockResolvedValueOnce(null);

      const res = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Unknown type task',
          type: 'INVALID_TYPE',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_TASK_TYPE');
    });

    it('returns 400 INVALID_USER_REFERENCE when assignee, supervisor, or collaborator does not exist', async () => {
      const token = createToken();
      mockActiveUser();
      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'DEV' });
      prisma.user.findMany.mockResolvedValueOnce([{ id: 'BLC-002' }]); // missing BLC-999

      const res = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Unknown collaborator task',
          type: 'DEV',
          assignee: 'BLC-002',
          collaborators: ['BLC-999'],
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_USER_REFERENCE');
    });

    it('accepts rich HTML description up to 50000 chars and sanitizes XSS before saving', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      const xssPrefix = '<h2>Spec</h2><script>alert(1)</script><p onclick="bad()">';
      const xssSuffix = '</p><a href="https://vietqr.vn">Docs</a><a href="javascript:evil()">Bad</a>';
      const fillerLen = 50000 - xssPrefix.length - xssSuffix.length;
      const richDescription = `${xssPrefix}${'a'.repeat(fillerLen)}${xssSuffix}`;
      expect(richDescription.length).toBe(50000);

      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'DEV' });
      prisma.task.create.mockImplementationOnce(async ({ data }) => ({
        ...sampleTaskRow,
        ...data,
        collaborators: [],
      }));
      mockTabCounts();

      const res = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Rich text task 50k',
          type: 'DEV',
          description: richDescription,
        });

      expect(res.status).toBe(201);
      const savedDescription = prisma.task.create.mock.calls[0][0].data.description;
      expect(savedDescription).toContain('<h2>Spec</h2>');
      expect(savedDescription).toContain('href="https://vietqr.vn"');
      expect(savedDescription).toContain('rel="noopener noreferrer"');
      expect(savedDescription).not.toMatch(/<script/i);
      expect(savedDescription).not.toMatch(/onclick/i);
      expect(savedDescription).not.toMatch(/javascript:/i);
    });

    it('rejects description exceeding 50000 chars with 400 VALIDATION_ERROR', async () => {
      const token = createToken();
      mockActiveUser();

      const tooLongDescription = `<p>${'x'.repeat(50000)}</p>`;
      expect(tooLongDescription.length).toBeGreaterThan(50000);

      const res = await request(app)
        .post('/api/v1/tasks')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Too long description task',
          type: 'DEV',
          description: tooLongDescription,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toBe('Mô tả công việc không được vượt quá 50000 ký tự');
      expect(prisma.task.create).not.toHaveBeenCalled();
    });
  });

  describe('PUT /api/v1/tasks/:id', () => {
    it('isTaskRelatedUser allows BoD and assignee/collaborator/supervisor/creator, blocks unrelated users', () => {
      const task = {
        assignee: 'BLC-002',
        supervisor: 'BLC-004',
        createdBy: 'BLC-005',
        collaborators: ['BLC-003'],
      };

      expect(isTaskRelatedUser(task, { id: 'BLC-001', role: 'BoD' })).toBe(true);
      expect(isTaskRelatedUser(task, { id: 'BLC-002', role: 'Dev' })).toBe(true);
      expect(isTaskRelatedUser(task, { id: 'BLC-003', role: 'Dev' })).toBe(true);
      expect(isTaskRelatedUser(task, { id: 'BLC-004', role: 'Manager' })).toBe(true);
      expect(isTaskRelatedUser(task, { id: 'BLC-005', role: 'Staff' })).toBe(true);
      expect(isTaskRelatedUser(task, { id: 'BLC-099', role: 'Dev' })).toBe(false);
    });

    it('blocks non-related Dev from updating task with 403 FORBIDDEN', async () => {
      const token = createToken({ id: 'BLC-003', email: 'duyanh@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-003', role: 'Dev', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK202611230900ABC',
        status: 'In_Progress',
        progress: 40,
        startDate: null,
        createdAt: new Date('2026-11-23T02:00:00.000Z'),
        duration: null,
        deadline: null,
        assignee: 'BLC-002',
        supervisor: 'BLC-001',
        createdBy: 'BLC-001',
        collaborators: ['BLC-004'],
      });

      const res = await request(app)
        .put('/api/v1/tasks/TSK202611230900ABC')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Người ngoài cố cập nhật',
          type: 'DEV',
          status: 'In_Progress',
          progress: 60,
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(prisma.task.update).not.toHaveBeenCalled();
    });

    it('allows Assignee, Collaborator, Supervisor, Creator Dev and unrelated BoD to update task (200)', async () => {
      const actors = [
        { id: 'BLC-002', role: 'Dev', label: 'Assignee' },
        { id: 'BLC-003', role: 'Dev', label: 'Collaborator' },
        { id: 'BLC-004', role: 'Manager', label: 'Supervisor' },
        { id: 'BLC-005', role: 'Staff', label: 'Creator' },
        { id: 'BLC-001', role: 'BoD', label: 'Unrelated BoD' },
      ];

      for (const actor of actors) {
        vi.resetAllMocks();
        const token = createToken({ id: actor.id, email: 'user@vietqr.vn', role: actor.role, dept: 'IT' });
        mockActiveUser({ id: actor.id, role: actor.role, status: 'Active' });

        prisma.task.findUnique.mockResolvedValueOnce({
          id: 'TSK202611230900ABC',
          status: 'In_Progress',
          progress: 40,
          startDate: null,
          createdAt: new Date('2026-11-23T02:00:00.000Z'),
          duration: null,
          deadline: null,
          assignee: 'BLC-002',
          collaborators: ['BLC-003'],
          supervisor: 'BLC-004',
          createdBy: 'BLC-005',
        });
        prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'DEV' });
        prisma.task.update.mockResolvedValueOnce({
          ...sampleTaskRow,
          title: `Updated by ${actor.label}`,
          collaborators: [],
        });
        mockTabCounts();

        const res = await request(app)
          .put('/api/v1/tasks/TSK202611230900ABC')
          .set('Authorization', `Bearer ${token}`)
          .send({
            title: `Updated by ${actor.label}`,
            type: 'DEV',
            status: 'In_Progress',
            progress: 50,
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      }
    });

    it('allows related Active employee to update task, returns meta.counts, and never mutates id, createdBy, or createdAt', async () => {
      const token = createToken({ id: 'BLC-003', email: 'duyanh@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-003', role: 'Dev', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK202611230900ABC',
        status: 'In_Progress',
        progress: 40,
        startDate: null,
        createdAt: new Date('2026-11-23T02:00:00.000Z'),
        duration: null,
        deadline: null,
        assignee: 'BLC-002',
        supervisor: 'BLC-001',
        createdBy: 'BLC-001',
        collaborators: ['BLC-003'],
      });
      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'DEV' });
      prisma.user.findMany
        .mockResolvedValueOnce([{ id: 'BLC-002' }]) // ref check
        .mockResolvedValueOnce([]); // enrichCollaborators (no collaborators -> not even called if empty)
      prisma.task.update.mockResolvedValueOnce({
        ...sampleTaskRow,
        title: 'Đã cập nhật',
        status: 'Completed',
        progress: 100,
        collaborators: [],
      });
      const expectedCounts = mockTabCounts({
        all: 12,
        urgentDue: 3,
        inProgress: 4,
        pending: 3,
        completed: 5,
      });

      const res = await request(app)
        .put('/api/v1/tasks/TSK202611230900ABC')
        .set('Authorization', `Bearer ${token}`)
        .send({
          id: 'TSK_HACKED',
          createdBy: 'BLC-999',
          createdAt: '2020-01-01T00:00:00.000Z',
          title: 'Đã cập nhật',
          type: 'DEV',
          priority: 'Low',
          assignee: 'BLC-002',
          collaborators: [],
          status: 'Completed',
          progress: 0, // normalized to 100
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.meta).toEqual({ counts: expectedCounts });

      const updateArg = prisma.task.update.mock.calls[0][0].data;
      expect(updateArg.id).toBeUndefined();
      expect(updateArg.createdBy).toBeUndefined();
      expect(updateArg.createdAt).toBeUndefined();
      expect(updateArg.status).toBe('Completed');
      expect(updateArg.progress).toBe(100);
    });

    it('returns mine-scoped meta.counts when PUT /api/v1/tasks/:id?mine=true succeeds', async () => {
      const token = createToken({ id: 'BLC-003', email: 'duyanh@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-003', role: 'Dev', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK202611230900ABC',
        status: 'In_Progress',
        accepted: true,
        progress: 50,
        startDate: new Date('2026-11-20T00:00:00.000Z'),
        createdAt: new Date('2026-11-20T02:00:00.000Z'),
        duration: 8,
        deadline: new Date('2026-11-22T00:00:00.000Z'),
        assignee: 'BLC-003',
        supervisor: null,
        createdBy: 'BLC-001',
        collaborators: [],
      });
      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'DEV' });
      prisma.task.update.mockResolvedValueOnce({
        ...sampleTaskRow,
        status: 'Completed',
        progress: 100,
        collaborators: [],
      });
      const expectedCounts = mockTabCounts({
        all: 4,
        urgentDue: 0,
        inProgress: 1,
        pending: 1,
        completed: 2,
      });

      const res = await request(app)
        .put('/api/v1/tasks/TSK202611230900ABC?mine=true')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Hoàn thành task',
          type: 'DEV',
          startDate: '2026-11-20',
          deadline: '2026-11-22',
          duration: 8,
          status: 'Completed',
          progress: 100,
        });

      expect(res.status).toBe(200);
      expect(res.body.meta).toEqual({ counts: expectedCounts });
      expect(prisma.task.count.mock.calls[0][0].where).toEqual(
        combineWhere(buildVisibleTaskWhere('BLC-003'), buildMineWhere('BLC-003'))
      );
    });

    it('returns 404 TASK_NOT_FOUND when an unrelated user (including BoD) attempts to update a Draft task', async () => {
      const bodToken = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK_DRAFT_PRIVATE',
        status: 'Draft',
        accepted: false,
        progress: 0,
        startDate: null,
        createdAt: new Date('2026-11-23T02:00:00.000Z'),
        duration: null,
        deadline: null,
        assignee: 'BLC-002',
        supervisor: 'BLC-003',
        createdBy: 'BLC-002',
        collaborators: [],
      });

      const res = await request(app)
        .put('/api/v1/tasks/TSK_DRAFT_PRIVATE')
        .set('Authorization', `Bearer ${bodToken}`)
        .send({
          title: 'BoD không liên quan sửa Draft',
          type: 'DEV',
          status: 'To_Do',
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('TASK_NOT_FOUND');
      expect(prisma.task.update).not.toHaveBeenCalled();
    });

    it('blocks updating a To_Do (accepted=false) task with 409 TASK_PENDING_APPROVAL even for BoD and creator', async () => {
      for (const actor of [
        { id: 'BLC-001', role: 'BoD' },
        { id: 'BLC-002', role: 'Dev' },
      ]) {
        mockActiveUser({ id: actor.id, role: actor.role, status: 'Active' });
        const token = createToken({ id: actor.id, email: 'u@vietqr.vn', role: actor.role, dept: 'IT' });

        prisma.task.findUnique.mockResolvedValueOnce({
          id: 'TSK_TODO_PENDING',
          status: 'To_Do',
          accepted: false,
          progress: 0,
          startDate: null,
          createdAt: new Date('2026-11-23T02:00:00.000Z'),
          duration: null,
          deadline: null,
          assignee: 'BLC-002',
          supervisor: 'BLC-001',
          createdBy: 'BLC-002',
          collaborators: [],
        });

        const res = await request(app)
          .put('/api/v1/tasks/TSK_TODO_PENDING')
          .set('Authorization', `Bearer ${token}`)
          .send({
            title: 'Cố sửa task đang chờ duyệt',
            type: 'DEV',
            status: 'In_Progress',
            progress: 10,
          });

        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe('TASK_PENDING_APPROVAL');
      }
      expect(prisma.task.update).not.toHaveBeenCalled();
    });

    it('enforces valid status transitions on PUT: Draft->To_Do allowed, Draft->In_Progress/Completed blocked (400), In_Progress at 0% allowed (200), In_Progress->Draft/To_Do blocked (400)', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });

      // 1) Draft -> In_Progress blocked with 400 INVALID_STATUS_TRANSITION
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });
      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK_DRAFT_1',
        status: 'Draft',
        accepted: false,
        progress: 0,
        startDate: null,
        createdAt: new Date('2026-11-23T02:00:00.000Z'),
        duration: null,
        deadline: null,
        assignee: 'BLC-002',
        supervisor: 'BLC-001',
        createdBy: 'BLC-002',
        collaborators: [],
      });

      const resDraftToInProgress = await request(app)
        .put('/api/v1/tasks/TSK_DRAFT_1')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Nhảy cóc từ Draft sang In_Progress',
          type: 'DEV',
          status: 'In_Progress',
          progress: 0,
        });
      expect(resDraftToInProgress.status).toBe(400);
      expect(resDraftToInProgress.body.error.code).toBe('INVALID_STATUS_TRANSITION');

      // 2) Draft -> To_Do allowed (200)
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });
      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK_DRAFT_1',
        status: 'Draft',
        accepted: false,
        progress: 0,
        startDate: null,
        createdAt: new Date('2026-11-23T02:00:00.000Z'),
        duration: null,
        deadline: null,
        assignee: 'BLC-002',
        supervisor: 'BLC-001',
        createdBy: 'BLC-002',
        collaborators: [],
      });
      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'DEV' });
      prisma.task.update.mockImplementationOnce(async ({ data }) => ({
        ...sampleTaskRow,
        ...data,
        collaborators: [],
      }));
      mockTabCounts();

      const resDraftToToDo = await request(app)
        .put('/api/v1/tasks/TSK_DRAFT_1')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Gửi chờ phê duyệt',
          type: 'DEV',
          status: 'To_Do',
          progress: 0,
        });
      expect(resDraftToToDo.status).toBe(200);
      expect(resDraftToToDo.body.data.task.status).toBe('To_Do');
      expect(resDraftToToDo.body.data.task.progress).toBe(0);

      // 3) In_Progress -> Draft or To_Do blocked with 400 INVALID_STATUS_TRANSITION
      for (const badStatus of ['Draft', 'To_Do']) {
        mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });
        prisma.task.findUnique.mockResolvedValueOnce({
          id: 'TSK_IN_PROGRESS_1',
          status: 'In_Progress',
          accepted: true,
          progress: 25,
          startDate: null,
          createdAt: new Date('2026-11-23T02:00:00.000Z'),
          duration: null,
          deadline: null,
          assignee: 'BLC-002',
          supervisor: 'BLC-001',
          createdBy: 'BLC-002',
          collaborators: [],
        });

        const resDowngrade = await request(app)
          .put('/api/v1/tasks/TSK_IN_PROGRESS_1')
          .set('Authorization', `Bearer ${token}`)
          .send({
            title: 'Hạ ngược trạng thái',
            type: 'DEV',
            status: badStatus,
            progress: 0,
          });
        expect(resDowngrade.status).toBe(400);
        expect(resDowngrade.body.error.code).toBe('INVALID_STATUS_TRANSITION');
      }

      // 4) In_Progress with progress = 0 stays In_Progress (200 OK)
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });
      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK_IN_PROGRESS_1',
        status: 'In_Progress',
        accepted: true,
        progress: 25,
        startDate: null,
        createdAt: new Date('2026-11-23T02:00:00.000Z'),
        duration: null,
        deadline: null,
        assignee: 'BLC-002',
        supervisor: 'BLC-001',
        createdBy: 'BLC-002',
        collaborators: [],
      });
      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'DEV' });
      prisma.task.update.mockImplementationOnce(async ({ data }) => ({
        ...sampleTaskRow,
        ...data,
        collaborators: [],
      }));
      mockTabCounts();

      const resInProgressZero = await request(app)
        .put('/api/v1/tasks/TSK_IN_PROGRESS_1')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Giữ In_Progress ở 0%',
          type: 'DEV',
          status: 'In_Progress',
          progress: 0,
        });
      expect(resInProgressZero.status).toBe(200);
      expect(resInProgressZero.body.data.task.status).toBe('In_Progress');
      expect(resInProgressZero.body.data.task.progress).toBe(0);
    });

    it('returns 400 DEADLINE_TOO_EARLY when updating deadline or duration below baseDate + ceil(duration/8)', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK202611230900ABC',
        status: 'In_Progress',
        accepted: true,
        progress: 40,
        startDate: new Date('2026-11-20T00:00:00.000Z'),
        createdAt: new Date('2026-11-20T02:00:00.000Z'),
        duration: 8,
        deadline: new Date('2026-11-25T00:00:00.000Z'),
        assignee: 'BLC-002',
        supervisor: null,
        createdBy: 'BLC-001',
        collaborators: [],
      });

      const res = await request(app)
        .put('/api/v1/tasks/TSK202611230900ABC')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Sửa duration quá lớn so với deadline',
          type: 'DEV',
          status: 'In_Progress',
          startDate: '2026-11-20',
          deadline: '2026-11-22', // minDeadline with duration=24 is 2026-11-23
          duration: 24,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('DEADLINE_TOO_EARLY');
      expect(res.body.error.message).toContain('23/11/2026');
      expect(prisma.task.update).not.toHaveBeenCalled();
    });

    it('falls back to createdAt VN date when startDate is null on update deadline validation', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK202611230900ABC',
        status: 'Draft',
        accepted: false,
        progress: 0,
        startDate: null,
        createdAt: new Date('2026-11-20T02:00:00.000Z'), // VN: 2026-11-20
        duration: 8,
        deadline: new Date('2026-11-25T00:00:00.000Z'),
        assignee: 'BLC-002',
        supervisor: null,
        createdBy: 'BLC-001',
        collaborators: [],
      });

      const res = await request(app)
        .put('/api/v1/tasks/TSK202611230900ABC')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Sửa deadline không có startDate',
          type: 'DEV',
          duration: 16, // minDeadline = 2026-11-20 + 2 = 2026-11-22
          deadline: '2026-11-21',
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('DEADLINE_TOO_EARLY');
      expect(res.body.error.message).toContain('22/11/2026');
      expect(prisma.task.update).not.toHaveBeenCalled();
    });

    it('allows updating status/progress on a legacy overdue task when startDate, deadline, and duration are unchanged', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK_LEGACY',
        status: 'In_Progress',
        progress: 50,
        startDate: new Date('2026-11-10T00:00:00.000Z'),
        createdAt: new Date('2026-11-10T02:00:00.000Z'),
        duration: 24, // would normally require 2026-11-13
        deadline: new Date('2026-11-11T00:00:00.000Z'), // legacy deadline < minDeadline
        assignee: 'BLC-002',
        supervisor: null,
        createdBy: 'BLC-001',
        collaborators: [],
      });
      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'DEV' });
      prisma.task.update.mockResolvedValueOnce({
        ...sampleTaskRow,
        id: 'TSK_LEGACY',
        status: 'Completed',
        progress: 100,
        collaborators: [],
      });
      const expectedCounts = mockTabCounts({
        all: 12,
        urgentDue: 3,
        inProgress: 4,
        pending: 3,
        completed: 5,
      });

      const res = await request(app)
        .put('/api/v1/tasks/TSK_LEGACY')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Legacy overdue task completed',
          type: 'DEV',
          startDate: '2026-11-10',
          deadline: '2026-11-11',
          duration: 24,
          status: 'Completed',
          progress: 100,
        });

      expect(res.status).toBe(200);
      expect(res.body.meta).toEqual({ counts: expectedCounts });
      expect(prisma.task.update).toHaveBeenCalledTimes(1);
    });

    it('returns 404 TASK_NOT_FOUND when updating non-existent task', async () => {
      const token = createToken();
      mockActiveUser();
      prisma.task.findUnique.mockResolvedValueOnce(null);

      const res = await request(app)
        .put('/api/v1/tasks/TSK_MISSING')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Valid title',
          type: 'DEV',
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('TASK_NOT_FOUND');
    });

    it('blocks updating a Completed (100%) task with 409 TASK_LOCKED even for BoD', async () => {
      const token = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK_DONE_LOCKED',
        status: 'Completed',
        progress: 100,
        startDate: new Date('2026-11-20T00:00:00.000Z'),
        createdAt: new Date('2026-11-20T02:00:00.000Z'),
        duration: 8,
        deadline: new Date('2026-11-22T00:00:00.000Z'),
        assignee: 'BLC-002',
        supervisor: 'BLC-001',
        createdBy: 'BLC-001',
        collaborators: [],
      });

      const res = await request(app)
        .put('/api/v1/tasks/TSK_DONE_LOCKED')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Cố sửa task đã hoàn thành',
          type: 'DEV',
          status: 'In_Progress',
          progress: 50,
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('TASK_LOCKED');
      expect(prisma.task.update).not.toHaveBeenCalled();
    });

    it('sanitizes rich HTML description and converts empty HTML to null on PUT /api/v1/tasks/:id', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK202611230900ABC',
        status: 'Draft',
        accepted: false,
        progress: 0,
        startDate: null,
        createdAt: new Date('2026-11-23T02:00:00.000Z'),
        duration: null,
        deadline: null,
        assignee: 'BLC-002',
        supervisor: null,
        createdBy: 'BLC-001',
        collaborators: [],
      });
      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'DEV' });
      prisma.task.update.mockImplementationOnce(async ({ data }) => ({
        ...sampleTaskRow,
        ...data,
        collaborators: [],
      }));
      mockTabCounts();

      const resHtml = await request(app)
        .put('/api/v1/tasks/TSK202611230900ABC')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Sanitize on update',
          type: 'DEV',
          description: '<p style="mso-spacerun:yes">An toàn</p><script>alert(1)</script>',
        });

      expect(resHtml.status).toBe(200);
      expect(prisma.task.update.mock.calls[0][0].data.description).toBe('<p>An toàn</p>');

      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });
      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK202611230900ABC',
        status: 'Draft',
        accepted: false,
        progress: 0,
        startDate: null,
        createdAt: new Date('2026-11-23T02:00:00.000Z'),
        duration: null,
        deadline: null,
        assignee: 'BLC-002',
        supervisor: null,
        createdBy: 'BLC-001',
        collaborators: [],
      });
      prisma.taskType.findUnique.mockResolvedValueOnce({ typeId: 'DEV' });
      prisma.task.update.mockImplementationOnce(async ({ data }) => ({
        ...sampleTaskRow,
        ...data,
        collaborators: [],
      }));
      mockTabCounts();

      const resEmpty = await request(app)
        .put('/api/v1/tasks/TSK202611230900ABC')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Clear description on update',
          type: 'DEV',
          description: '<p> <br> </p>',
        });

      expect(resEmpty.status).toBe(200);
      expect(prisma.task.update.mock.calls[1][0].data.description).toBeNull();
    });

    it('strips unclosed XSS tags, avoids orphan target/rel on bad links, and preserves plain-text emails', async () => {
      const { sanitizeTaskDescription } = await import('../../src/modules/tasks/tasks.service.js');

      expect(sanitizeTaskDescription('<img src=x onerror=alert(1)')).toBeNull();
      expect(sanitizeTaskDescription('<script src=//evil.com/x.js')).toBeNull();
      expect(sanitizeTaskDescription('Contact: Admin <admin@blc.vn>')).toBe(
        'Contact: Admin <admin@blc.vn>'
      );

      const cleanedLinks = sanitizeTaskDescription(
        '<p><a href="javascript:alert(1)">Bad</a> <a href="/rel">Rel</a> <a href="https://vietqr.vn">Ok</a></p>'
      );
      expect(cleanedLinks).toBe(
        '<p><a>Bad</a> <a>Rel</a> <a href="https://vietqr.vn" target="_blank" rel="noopener noreferrer">Ok</a></p>'
      );
    });
  });

  describe('DELETE /api/v1/tasks/:id', () => {
    it('allows BoD to delete an In_Progress task (200) and returns updated meta.counts', async () => {
      const token = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK202611230900ABC',
        createdBy: 'BLC-002',
        status: 'In_Progress',
        accepted: true,
        progress: 20,
      });
      prisma.task.delete.mockResolvedValueOnce({ id: 'TSK202611230900ABC' });
      const expectedCounts = mockTabCounts({
        all: 11,
        urgentDue: 3,
        inProgress: 4,
        pending: 3,
        completed: 4,
      });

      const res = await request(app)
        .delete('/api/v1/tasks/TSK202611230900ABC')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        success: true,
        data: { message: 'Xóa công việc thành công', id: 'TSK202611230900ABC' },
        meta: { counts: expectedCounts },
      });
      expect(prisma.task.delete).toHaveBeenCalledWith({ where: { id: 'TSK202611230900ABC' } });
    });

    it('allows creator Dev to delete their own task (200) with mine=true scoped counts', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK202611230900ABC',
        createdBy: 'BLC-002',
        status: 'Draft',
        accepted: false,
        progress: 0,
      });
      prisma.task.delete.mockResolvedValueOnce({ id: 'TSK202611230900ABC' });
      const expectedCounts = mockTabCounts({
        all: 3,
        urgentDue: 1,
        inProgress: 1,
        pending: 1,
        completed: 1,
      });

      const res = await request(app)
        .delete('/api/v1/tasks/TSK202611230900ABC?mine=true')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe('TSK202611230900ABC');
      expect(res.body.meta).toEqual({ counts: expectedCounts });
      expect(prisma.task.count.mock.calls[0][0].where).toEqual(
        combineWhere(buildVisibleTaskWhere('BLC-002'), buildMineWhere('BLC-002'))
      );
    });

    it('returns 404 TASK_NOT_FOUND when an unrelated user (including BoD) tries to delete another user Draft task', async () => {
      const bodToken = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK_PRIVATE_DRAFT',
        createdBy: 'BLC-002',
        assignee: 'BLC-002',
        supervisor: 'BLC-003',
        collaborators: [],
        status: 'Draft',
        accepted: false,
        progress: 0,
      });

      const res = await request(app)
        .delete('/api/v1/tasks/TSK_PRIVATE_DRAFT')
        .set('Authorization', `Bearer ${bodToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('TASK_NOT_FOUND');
      expect(prisma.task.delete).not.toHaveBeenCalled();
    });

    it('blocks deleting a To_Do (accepted=false) task with 409 TASK_PENDING_APPROVAL even for BoD and creator', async () => {
      for (const actor of [
        { id: 'BLC-001', role: 'BoD' },
        { id: 'BLC-002', role: 'Dev' },
      ]) {
        mockActiveUser({ id: actor.id, role: actor.role, status: 'Active' });
        const token = createToken({ id: actor.id, email: 'u@vietqr.vn', role: actor.role, dept: 'IT' });

        prisma.task.findUnique.mockResolvedValueOnce({
          id: 'TSK_TODO_PENDING',
          createdBy: 'BLC-002',
          assignee: 'BLC-002',
          supervisor: 'BLC-001',
          collaborators: [],
          status: 'To_Do',
          accepted: false,
          progress: 0,
        });

        const res = await request(app)
          .delete('/api/v1/tasks/TSK_TODO_PENDING')
          .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe('TASK_PENDING_APPROVAL');
      }
      expect(prisma.task.delete).not.toHaveBeenCalled();
    });

    it('blocks non-creator Dev from deleting another user task with 403 FORBIDDEN', async () => {
      const token = createToken({ id: 'BLC-002', email: 'dev@vietqr.vn', role: 'Dev', dept: 'IT' });
      mockActiveUser({ id: 'BLC-002', role: 'Dev', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK202611230900ABC',
        createdBy: 'BLC-001',
        status: 'In_Progress',
        accepted: true,
        progress: 20,
      });

      const res = await request(app)
        .delete('/api/v1/tasks/TSK202611230900ABC')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(prisma.task.delete).not.toHaveBeenCalled();
    });

    it('returns 404 TASK_NOT_FOUND when deleting non-existent task', async () => {
      const token = createToken();
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce(null);

      const res = await request(app)
        .delete('/api/v1/tasks/TSK_NOT_FOUND')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('TASK_NOT_FOUND');
    });

    it('blocks deleting a Completed (100%) task with 409 TASK_LOCKED even for BoD or creator', async () => {
      const token = createToken({ id: 'BLC-001', email: 'thinh@vietqr.vn', role: 'BoD', dept: 'BoD' });
      mockActiveUser({ id: 'BLC-001', role: 'BoD', status: 'Active' });

      prisma.task.findUnique.mockResolvedValueOnce({
        id: 'TSK_DONE_LOCKED',
        createdBy: 'BLC-001',
        status: 'Completed',
        progress: 100,
      });

      const res = await request(app)
        .delete('/api/v1/tasks/TSK_DONE_LOCKED')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('TASK_LOCKED');
      expect(prisma.task.delete).not.toHaveBeenCalled();
    });
  });
});
