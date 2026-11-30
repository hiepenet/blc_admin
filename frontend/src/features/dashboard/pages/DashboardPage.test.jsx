import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import DashboardPage from './DashboardPage.jsx';
import { useAuth } from '../../../app/AuthContext.jsx';
import {
  getDashboardSummaryApi,
  approveDashboardTaskApi,
} from '../api/dashboardApi.js';
import {
  getTaskByIdApi,
  getTaskTypesApi,
  getTaskEmployeesApi,
} from '../../tasks/api/tasksApi.js';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('../../../app/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../api/dashboardApi.js', () => ({
  getDashboardSummaryApi: vi.fn(),
  approveDashboardTaskApi: vi.fn(),
}));

vi.mock('../../tasks/api/tasksApi.js', () => ({
  getTaskByIdApi: vi.fn(),
  getTaskTypesApi: vi.fn(),
  getTaskEmployeesApi: vi.fn(),
  createTaskApi: vi.fn(),
  updateTaskApi: vi.fn(),
}));

const MOCK_SUMMARY = {
  kpis: {
    unresolvedIssues: 8,
    inProgressTasks: 16,
    highPriorityTasks: 357,
    completedTasks: 1050,
  },
  projectStats: [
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
      typeId: 'Bill',
      typeName: 'Hoá đơn',
      typeDescription: 'Hạng mục mới chưa có việc',
      total: 0,
      inProgress: 0,
      pending: 0,
      completed: 0,
    },
  ],
  weeklyStatus: [
    { weekStart: '2026-10-19', weekEnd: '2026-10-25', label: '19/10 - 25/10', created: 30, completed: 16 },
    { weekStart: '2026-10-26', weekEnd: '2026-11-01', label: '26/10 - 01/11', created: 25, completed: 15 },
    { weekStart: '2026-11-02', weekEnd: '2026-11-08', label: '02/11 - 08/11', created: 24, completed: 20 },
    { weekStart: '2026-11-09', weekEnd: '2026-11-15', label: '09/11 - 15/11', created: 22, completed: 24 },
    { weekStart: '2026-11-16', weekEnd: '2026-11-22', label: '16/11 - 22/11', created: 17, completed: 24 },
  ],
  pendingApprovals: {
    total: 2,
    items: [
      {
        id: 'TSK_APPROVE_1',
        title: 'Thêm xử lý gửi call back giao dịch vãng lai',
        createdAt: '2026-11-05T01:53:39.000Z',
        status: 'To_Do',
        accepted: false,
        supervisor: 'BLC-001',
        creatorUser: {
          id: 'BLC-002',
          name: 'Duy Anh',
          firstName: 'Anh',
        },
        canApprove: true,
      },
      {
        id: 'TSK_APPROVE_2',
        title: 'Tối ưu báo cáo đối soát cuối tháng',
        createdAt: '2026-11-05T02:10:00.000Z',
        status: 'To_Do',
        accepted: false,
        supervisor: 'BLC-009',
        creatorUser: null,
        canApprove: false,
      },
    ],
  },
  topPerformers: [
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
      userId: 'BLC-004',
      name: 'Hiệp Nguyễn',
      firstName: 'Hiệp',
      avatarLabel: 'Nguyễn',
      completedCount: 98,
    },
  ],
  leaveSummary: {
    usedThisYear: 0,
    maxOffDays: 12,
    usedThisMonth: 0,
  },
};

function renderPage() {
  return render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>
  );
}

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      user: {
        id: 'BLC-001',
        name: 'Thinh Nguyen',
        firstName: 'Thinh',
        role: 'BoD',
        dept: 'BoD',
      },
      isAuthenticated: true,
      isLoading: false,
    });
    getDashboardSummaryApi.mockResolvedValue(MOCK_SUMMARY);
    getTaskTypesApi.mockResolvedValue([
      { typeId: 'SysOps', typeName: 'Hạ tầng - Vận hành', typeDescription: 'SysOps', typePriority: 'P1' },
    ]);
    getTaskEmployeesApi.mockResolvedValue([
      { id: 'BLC-001', name: 'Thinh Nguyen', firstName: 'Thinh', dept: 'BoD', role: 'BoD' },
    ]);
    getTaskByIdApi.mockResolvedValue({
      id: 'TSK_APPROVE_1',
      title: 'Thêm xử lý gửi call back giao dịch vãng lai',
      description: 'Chi tiết công việc chờ duyệt',
      type: 'SysOps',
      priority: 'High',
      status: 'To_Do',
      accepted: false,
      progress: 0,
      createdBy: 'BLC-002',
      creatorUser: { id: 'BLC-002', name: 'Duy Anh' },
      assignee: 'BLC-002',
      supervisor: 'BLC-001',
      collaborators: [],
      createdAt: '2026-11-05T01:53:39.000Z',
      startDate: '2026-11-05T00:00:00.000Z',
      deadline: '2026-11-08T00:00:00.000Z',
      duration: 8,
    });
  });

  it('renders loading skeleton initially and then displays all 5 dashboard sections without NaN', async () => {
    let resolveSummary;
    getDashboardSummaryApi.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSummary = resolve;
      })
    );

    const { container } = renderPage();
    expect(screen.getByTestId('dashboard-skeleton')).toBeInTheDocument();

    resolveSummary(MOCK_SUMMARY);

    // 1. 4 KPI cards
    expect(await screen.findByText('Lỗi chưa xử lý')).toBeInTheDocument();
    const kpiSection = screen.getByRole('region', { name: /Chỉ số tổng quan/i });
    expect(within(kpiSection).getByText('8')).toBeInTheDocument();
    expect(within(kpiSection).getByText('Task đang làm')).toBeInTheDocument();
    expect(within(kpiSection).getByText('16')).toBeInTheDocument();
    expect(within(kpiSection).getByText('357')).toBeInTheDocument();
    expect(within(kpiSection).getByText('1050')).toBeInTheDocument();

    // 2. Project stats grid (including 0 VIỆC safe division)
    expect(screen.getByText(/THỐNG KÊ THEO HẠNG MỤC - DỰ ÁN/i)).toBeInTheDocument();
    expect(screen.getByText('Hạ tầng - Vận hành')).toBeInTheDocument();
    expect(screen.getByText('206 VIỆC')).toBeInTheDocument();
    expect(screen.getByText('0 VIỆC')).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('NaN');

    // 3. Weekly task chart & Pending approval card
    expect(screen.getByRole('heading', { name: /Trạng thái công việc/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Chờ phê duyệt/i })).toBeInTheDocument();
    expect(screen.getByText('Thêm xử lý gửi call back giao dịch vãng lai')).toBeInTheDocument();
    expect(screen.getByText(/Yêu cầu bởi: Duy Anh/i)).toBeInTheDocument();
    expect(screen.getByText(/Yêu cầu bởi: Không rõ/i)).toBeInTheDocument();

    // Item 1 (canApprove: true) has Duyệt button; Item 2 (canApprove: false) shows static Chờ duyệt badge
    const approveButtons = screen.getAllByRole('button', { name: /^Duyệt$/i });
    expect(approveButtons).toHaveLength(1);
    expect(screen.getByText('Chờ duyệt')).toBeInTheDocument();

    // 4. Top performers section
    expect(screen.getByText(/XẾP HẠNG NĂNG SUẤT \(TOP 5\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Hạng 1')).toBeInTheDocument();
    expect(screen.getByText('Đào')).toBeInTheDocument();
    expect(screen.getByText('Trường Đào')).toBeInTheDocument();
    expect(screen.getByText('142 hoàn thành')).toBeInTheDocument();

    // 5. Leave stats section (footer is owned by MainLayout, not duplicated here)
    expect(screen.getByText(/THỐNG KÊ NGHỈ PHÉP/i)).toBeInTheDocument();
    expect(screen.getByText(/PHÉP NĂM CỦA TÔI/i)).toBeInTheDocument();
    expect(screen.getByText('0 / 12 ngày')).toBeInTheDocument();
    expect(screen.getByText('Tháng này: 0 ngày')).toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    expect(screen.queryByText(/CÔNG TY CỔ PHẦN BLUECOM VIỆT NAM/i)).not.toBeInTheDocument();
  });

  it('opens read-only TaskFormModal when clicking a pending approval task title', async () => {
    renderPage();
    const taskTitleBtn = await screen.findByRole('button', {
      name: /Thêm xử lý gửi call back giao dịch vãng lai/i,
    });

    fireEvent.click(taskTitleBtn);

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(getTaskByIdApi).toHaveBeenCalledWith('TSK_APPROVE_1');
      expect(getTaskTypesApi).toHaveBeenCalledTimes(1);
      expect(getTaskEmployeesApi).toHaveBeenCalledTimes(1);
      expect(within(dialog).getByRole('heading', { name: /Chi tiết công việc/i })).toBeInTheDocument();
    });
    expect(within(dialog).getByText(/Đang chờ phê duyệt · Chỉ xem/i)).toBeInTheDocument();
  });

  it('approves a pending task on Duyệt click, shows vivid toast.success, updates state and refreshes summary', async () => {
    let resolveApprove;
    approveDashboardTaskApi.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveApprove = resolve;
      })
    );

    const refreshedSummary = {
      ...MOCK_SUMMARY,
      kpis: {
        ...MOCK_SUMMARY.kpis,
        inProgressTasks: 17,
      },
      pendingApprovals: {
        total: 1,
        items: [MOCK_SUMMARY.pendingApprovals.items[1]],
      },
    };

    renderPage();
    const approveBtn = await screen.findByRole('button', { name: /^Duyệt$/i });

    getDashboardSummaryApi.mockResolvedValueOnce(refreshedSummary);

    fireEvent.click(approveBtn);
    expect(approveBtn).toBeDisabled();

    resolveApprove({
      id: 'TSK_APPROVE_1',
      status: 'In_Progress',
      progress: 0,
      accepted: true,
    });

    await waitFor(() => {
      expect(approveDashboardTaskApi).toHaveBeenCalledWith('TSK_APPROVE_1');
      expect(toast.success).toHaveBeenCalledWith(
        'Đã phê duyệt và chuyển công việc sang đang thực hiện'
      );
      expect(
        screen.queryByText('Thêm xử lý gửi call back giao dịch vãng lai')
      ).not.toBeInTheDocument();
    });
  });

  it('shows toast.error and preserves list when approveDashboardTaskApi fails', async () => {
    approveDashboardTaskApi.mockRejectedValueOnce(
      new Error('Bạn không có quyền phê duyệt công việc này')
    );

    renderPage();
    const approveBtn = await screen.findByRole('button', { name: /^Duyệt$/i });
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Bạn không có quyền phê duyệt công việc này');
    });
    expect(
      screen.getByText('Thêm xử lý gửi call back giao dịch vãng lai')
    ).toBeInTheDocument();
  });

  it('renders empty states when pendingApprovals and topPerformers are empty', async () => {
    getDashboardSummaryApi.mockResolvedValueOnce({
      ...MOCK_SUMMARY,
      pendingApprovals: { total: 0, items: [] },
      topPerformers: [],
    });

    renderPage();

    expect(
      await screen.findByText(/Không có công việc nào đang chờ phê duyệt/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Chưa có dữ liệu công việc hoàn thành/i)
    ).toBeInTheDocument();
  });

  it('renders error state with Thử lại button when initial load fails and retries on click', async () => {
    getDashboardSummaryApi.mockRejectedValueOnce(new Error('Không thể tải dữ liệu Dashboard'));

    renderPage();

    expect(await screen.findByText(/Không thể tải dữ liệu Dashboard/i)).toBeInTheDocument();
    const retryBtn = screen.getByRole('button', { name: /Thử lại/i });

    getDashboardSummaryApi.mockResolvedValueOnce(MOCK_SUMMARY);
    fireEvent.click(retryBtn);

    expect(await screen.findByText('Hạ tầng - Vận hành')).toBeInTheDocument();
    expect(getDashboardSummaryApi).toHaveBeenCalledTimes(2);
  });

  it('renders drill-down filter links on all 4 KPI cards and all project category cards (including special characters in typeId)', async () => {
    getDashboardSummaryApi.mockResolvedValueOnce({
      ...MOCK_SUMMARY,
      projectStats: [
        ...MOCK_SUMMARY.projectStats,
        {
          typeId: 'DevOps - CI/CD',
          typeName: 'Tự động hóa CI/CD',
          typeDescription: 'Pipeline triển khai',
          total: 12,
          inProgress: 4,
          pending: 2,
          completed: 6,
        },
      ],
    });

    renderPage();

    const unresolvedLink = (await screen.findByText('Lỗi chưa xử lý')).closest('a');
    const inProgressLink = screen.getByText('Task đang làm').closest('a');
    const highPriorityLink = screen.getByText('Độ ưu tiên cao').closest('a');
    const completedLink = screen.getByText('Đã hoàn thành').closest('a');

    expect(unresolvedLink).toHaveAttribute('href', '/issues?statusGroup=unresolved');
    expect(inProgressLink).toHaveAttribute('href', '/tasks?tab=inProgress');
    expect(highPriorityLink).toHaveAttribute('href', '/tasks?priorityGroup=high');
    expect(completedLink).toHaveAttribute('href', '/tasks?tab=completed');

    const sysOpsCardLink = screen.getByText('Hạ tầng - Vận hành').closest('a');
    const billCardLink = screen.getByText('Hoá đơn').closest('a');
    const devOpsCardLink = screen.getByText('Tự động hóa CI/CD').closest('a');

    expect(sysOpsCardLink).toHaveAttribute('href', '/tasks?type=SysOps');
    expect(billCardLink).toHaveAttribute('href', '/tasks?type=Bill');
    expect(devOpsCardLink).toHaveAttribute('href', '/tasks?type=DevOps%20-%20CI%2FCD');
  });

  it('hides XẾP HẠNG NĂNG SUẤT (TOP 5) section for non-BLC-001 users (including other BoD IDs and Dev users)', async () => {
    useAuth.mockReturnValue({
      user: {
        id: 'BLC-002',
        name: 'Hiệp Nguyễn',
        firstName: 'Hiệp',
        role: 'Dev',
        dept: 'IT',
      },
      isAuthenticated: true,
      isLoading: false,
    });

    const { unmount } = renderPage();
    expect(await screen.findByText('Lỗi chưa xử lý')).toBeInTheDocument();
    expect(screen.queryByText(/XẾP HẠNG NĂNG SUẤT \(TOP 5\)/i)).not.toBeInTheDocument();
    unmount();

    useAuth.mockReturnValue({
      user: {
        id: 'BLC-009',
        name: 'Other BoD',
        firstName: 'Other',
        role: 'BoD',
        dept: 'BoD',
      },
      isAuthenticated: true,
      isLoading: false,
    });

    renderPage();
    expect(await screen.findByText('Lỗi chưa xử lý')).toBeInTheDocument();
    expect(screen.queryByText(/XẾP HẠNG NĂNG SUẤT \(TOP 5\)/i)).not.toBeInTheDocument();
  });
});
