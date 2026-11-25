import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import MainLayout from '../../../layouts/MainLayout.jsx';
import { TopPerformersSection } from '../../dashboard/components/TopPerformersSection.jsx';
import ProductivityPage from './ProductivityPage.jsx';
import { useAuth } from '../../../app/AuthContext.jsx';
import { getProductivityLeaderboardApi } from '../api/productivityApi.js';

vi.mock('../../../app/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../api/productivityApi.js', () => ({
  getProductivityLeaderboardApi: vi.fn(),
}));

vi.mock('../../dashboard/api/dashboardApi.js', () => ({
  getDashboardNotificationsApi: vi.fn(() => Promise.resolve({ items: [], total: 0 })),
}));

const MOCK_LEADERBOARD_DATA = {
  summary: {
    topPerformer: {
      userId: 'BLC-003',
      name: 'Đào Nhật Trường',
      dept: 'IT',
      ppiScore: 23.09,
    },
    averagePpi: 12.69,
    averageCompletionRate: 90.2,
    totalEvaluatedTasks: 830,
    windowDays: 30,
  },
  items: [
    {
      rank: 1,
      userId: 'BLC-003',
      name: 'Đào Nhật Trường',
      firstName: 'Trường',
      dept: 'IT',
      role: 'Manager',
      ppiScore: 23.09,
      completionRate: 96.3,
      offDays: 0,
      stats: {
        totalTasks: 54,
        completedTasks: 52,
        completedLast30Days: 14,
        inProgressTasks: 2,
        todoTasks: 0,
        overdueTasks: 0,
        onTimeCompletedTasks: 14,
      },
      breakdown: {
        completedPoints: 18.5,
        inProgressPoints: 1.59,
        onTimeBonus: 2.0,
        aiBonus: 1.0,
        overduePenalty: 0,
        leavePenalty: 0,
      },
    },
    {
      rank: 2,
      userId: 'BLC-004',
      name: 'Nguyễn Hoàng Hiệp',
      firstName: 'Hiệp',
      dept: 'IT',
      role: 'Dev',
      ppiScore: 22.8,
      completionRate: 95.3,
      offDays: 0,
      stats: {
        totalTasks: 43,
        completedTasks: 41,
        completedLast30Days: 11,
        inProgressTasks: 1,
        todoTasks: 1,
        overdueTasks: 0,
        onTimeCompletedTasks: 11,
      },
      breakdown: {
        completedPoints: 19.0,
        inProgressPoints: 0.8,
        onTimeBonus: 2.0,
        aiBonus: 1.0,
        overduePenalty: 0,
        leavePenalty: 0,
      },
    },
    {
      rank: 3,
      userId: 'BLC-005',
      name: 'Trần Văn Đức',
      firstName: 'Đức',
      dept: 'IT',
      role: 'Dev',
      ppiScore: 16.56,
      completionRate: 94.7,
      offDays: 1.5,
      stats: {
        totalTasks: 38,
        completedTasks: 36,
        completedLast30Days: 9,
        inProgressTasks: 1,
        todoTasks: 1,
        overdueTasks: 1,
        onTimeCompletedTasks: 8,
      },
      breakdown: {
        completedPoints: 20.06,
        inProgressPoints: 1.5,
        onTimeBonus: 2.0,
        aiBonus: 0.5,
        overduePenalty: 0,
        leavePenalty: 7.5,
      },
    },
    {
      rank: 4,
      userId: 'BLC-006',
      name: 'Phạm Hồng Ngọc',
      firstName: 'Ngọc',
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
    },
  ],
};

function renderProductivityPage() {
  return render(
    <MemoryRouter initialEntries={['/productivity']}>
      <Routes>
        <Route path="/productivity" element={<ProductivityPage />} />
        <Route path="/tasks" element={<div>Tasks Page Destination</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Productivity Leaderboard (/productivity), MainLayout & TopPerformersSection', () => {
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
      logout: vi.fn(),
      isAuthenticated: true,
      isLoading: false,
    });
    getProductivityLeaderboardApi.mockResolvedValue(MOCK_LEADERBOARD_DATA);
  });

  it('shows Bảng xếp hạng Năng suất sidebar link in MainLayout ONLY for BLC-001 (BoD) and hides it for BLC-009 (BoD), BLC_001 (BoD), and BLC-002 (Dev)', () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/productivity']}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/productivity" element={<div>Leaderboard Inner</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const nav = screen.getByRole('navigation', { name: /Điều hướng chính/i });
    const leaderboardLink = within(nav).getByRole('link', {
      name: /Bảng xếp hạng Năng suất/i,
    });
    expect(leaderboardLink).toBeInTheDocument();
    expect(leaderboardLink).toHaveAttribute('href', '/productivity');

    const breadcrumb = screen.getByRole('navigation', { name: /Breadcrumb/i });
    expect(within(breadcrumb).getByText('Bảng xếp hạng Năng suất')).toBeInTheDocument();
    unmount();

    const nonEligibleUsers = [
      { id: 'BLC-009', name: 'Other BoD', role: 'BoD', dept: 'BoD' },
      { id: 'BLC_001', name: 'Underscore BoD', role: 'BoD', dept: 'BoD' },
      { id: 'BLC-002', name: 'Duc Dev', role: 'Dev', dept: 'IT' },
    ];

    for (const candidate of nonEligibleUsers) {
      useAuth.mockReturnValue({
        user: candidate,
        logout: vi.fn(),
        isAuthenticated: true,
        isLoading: false,
      });

      const view = render(
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<div>Home</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      );

      expect(
        screen.queryByRole('link', { name: /Bảng xếp hạng Năng suất/i })
      ).not.toBeInTheDocument();
      view.unmount();
    }
  });

  it('links TopPerformersSection header and performer cards to /productivity', () => {
    render(
      <MemoryRouter>
        <TopPerformersSection
          performers={[
            {
              rank: 1,
              userId: 'BLC-003',
              name: 'Trường Đào',
              firstName: 'Trường',
              avatarLabel: 'Đào',
              completedCount: 142,
            },
          ]}
        />
      </MemoryRouter>
    );

    const headerLink = screen.getByRole('link', { name: /Xem bảng xếp hạng PPI/i });
    expect(headerLink).toHaveAttribute('href', '/productivity');

    const cardLink = screen.getByText('Trường Đào').closest('a');
    expect(cardLink).toHaveAttribute('href', '/productivity');
  });

  it('renders the 3 KPI summary cards, leaderboard rows, rank badges, PPI score pills, and leave days without NaN', async () => {
    const { container } = renderProductivityPage();

    expect(
      await screen.findByRole('heading', { name: /Bảng xếp hạng Năng suất/i })
    ).toBeInTheDocument();

    // KPI Card 1: TOP NĂNG SUẤT
    expect(screen.getByText('TOP NĂNG SUẤT')).toBeInTheDocument();
    expect(screen.getByText('Chỉ số PPI: 23.09')).toBeInTheDocument();

    // KPI Card 2: HIỆU SUẤT TRUNG BÌNH
    expect(screen.getByText('HIỆU SUẤT TRUNG BÌNH')).toBeInTheDocument();
    expect(screen.getByText('12.69')).toBeInTheDocument();
    expect(screen.getByText('Tăng trưởng ổn định')).toBeInTheDocument();

    // KPI Card 3: TỈ LỆ HOÀN THÀNH TB
    expect(screen.getByText('TỈ LỆ HOÀN THÀNH TB')).toBeInTheDocument();
    expect(screen.getByText('90.2%')).toBeInTheDocument();
    expect(screen.getByText('Dựa trên 830 công việc')).toBeInTheDocument();

    // Table rows
    expect(screen.getAllByText('Đào Nhật Trường').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Nguyễn Hoàng Hiệp')).toBeInTheDocument();
    expect(screen.getByText('Trần Văn Đức')).toBeInTheDocument();
    expect(screen.getByText('Phạm Hồng Ngọc')).toBeInTheDocument();

    // Formatted leave days
    expect(screen.getByText('1.5 ngày')).toBeInTheDocument();
    expect(screen.getAllByText('0 ngày').length).toBeGreaterThanOrEqual(3);

    expect(container.innerHTML).not.toContain('NaN');
  });

  it('filters rows by search input, department dropdown, and quick search, and supports column sorting', async () => {
    renderProductivityPage();
    await screen.findByText('Nguyễn Hoàng Hiệp');

    // Quick search client-side filter
    const quickSearchInput = screen.getByRole('textbox', {
      name: /Tìm nhanh trong bảng năng suất/i,
    });
    fireEvent.change(quickSearchInput, { target: { value: 'Ngọc' } });

    expect(screen.getByText('Phạm Hồng Ngọc')).toBeInTheDocument();
    expect(screen.queryByText('Nguyễn Hoàng Hiệp')).not.toBeInTheDocument();

    // Clear quick search
    fireEvent.change(quickSearchInput, { target: { value: '' } });
    expect(screen.getByText('Nguyễn Hoàng Hiệp')).toBeInTheDocument();

    // Filter by department dropdown
    const deptSelect = screen.getByRole('combobox', {
      name: /Lọc bộ phận năng suất/i,
    });
    fireEvent.change(deptSelect, { target: { value: 'Sale' } });

    await waitFor(() => {
      expect(getProductivityLeaderboardApi).toHaveBeenCalledWith(
        expect.objectContaining({ dept: 'Sale' })
      );
    });
    expect(screen.getByText('Phạm Hồng Ngọc')).toBeInTheDocument();
    expect(screen.queryByText('Nguyễn Hoàng Hiệp')).not.toBeInTheDocument();

    // Reset department filter
    fireEvent.change(deptSelect, { target: { value: '' } });

    // Sort by NGÀY NGHỈ descending
    const offDaysSortBtn = screen.getByRole('button', { name: /NGÀY NGHỈ/i });
    fireEvent.click(offDaysSortBtn); // asc
    fireEvent.click(offDaysSortBtn); // desc

    const rows = screen.getAllByRole('row');
    // First data row should now be Trần Văn Đức (1.5 ngày)
    expect(within(rows[1]).getByText('Trần Văn Đức')).toBeInTheDocument();
  });

  it('opens ProductivityDetailModal when clicking CHI TIẾT button on an employee row and links to /tasks?assignee=<userId>', async () => {
    renderProductivityPage();
    const detailBtn = await screen.findByRole('button', {
      name: /Xem chi tiết năng suất của Đào Nhật Trường/i,
    });

    fireEvent.click(detailBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Đào Nhật Trường')).toBeInTheDocument();
    expect(within(dialog).getByText(/BLC-003/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Hạng #1/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/PPI SCORE: 23\.09/i)).toBeInTheDocument();

    // Section 1: Task & leave stats
    expect(
      within(dialog).getByText(/Thống kê Công việc & Nghỉ phép \(30 ngày gần nhất\)/i)
    ).toBeInTheDocument();
    expect(within(dialog).getByText('52 việc')).toBeInTheDocument();
    expect(within(dialog).getByText(/30 ngày qua: 14 việc/i)).toBeInTheDocument();

    // Section 2: PPI component breakdown
    expect(
      within(dialog).getByText(/Chi tiết điểm thành phần PPI/i)
    ).toBeInTheDocument();
    expect(within(dialog).getByText('+18.50')).toBeInTheDocument();
    expect(within(dialog).getByText('+1.59')).toBeInTheDocument();
    expect(within(dialog).getByText('+2.00')).toBeInTheDocument();
    expect(within(dialog).getByText('+1.00')).toBeInTheDocument();

    // Link to tasks page filtered by assignee
    const viewTasksLink = within(dialog).getByRole('link', {
      name: /Xem danh sách công việc/i,
    });
    expect(viewTasksLink).toHaveAttribute('href', '/tasks?assignee=BLC-003');

    // Close modal
    const closeBtn = within(dialog).getByRole('button', { name: /^Đóng$/i });
    fireEvent.click(closeBtn);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
