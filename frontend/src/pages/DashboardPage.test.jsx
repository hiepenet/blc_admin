import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout.jsx';
import DashboardPage from './DashboardPage.jsx';
import { useAuth } from '../app/AuthContext.jsx';

import {
  getDashboardSummaryApi,
  getDashboardNotificationsApi,
} from '../features/dashboard/api/dashboardApi.js';

vi.mock('../app/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../features/dashboard/api/dashboardApi.js', () => ({
  getDashboardSummaryApi: vi.fn(() => new Promise(() => {})),
  approveDashboardTaskApi: vi.fn(),
  getDashboardNotificationsApi: vi.fn(() => Promise.resolve({ items: [], total: 0 })),
}));

function renderDashboardInLayout() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/tasks" element={<div>Tasks Page</div>} />
          <Route path="/issues" element={<div>Issues Page</div>} />
          <Route path="/off-requests" element={<div>Off Requests Page</div>} />
          <Route path="/users" element={<div>Users Page</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

describe('DashboardPage & MainLayout', () => {
  const mockLogout = vi.fn();
  const mockBodUser = {
    id: 'BLC-001',
    name: 'Thinh Nguyen',
    firstName: 'Thinh',
    role: 'BoD',
    dept: 'BoD',
    phone: '0901234567',
    email: 'thinh@vietqr.vn',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      user: mockBodUser,
      logout: mockLogout,
      isAuthenticated: true,
      isLoading: false,
    });
  });

  it('displays the user avatar icon trigger with user name, role, and initial letter and renders the red sidebar Đăng xuất button under the user card', () => {
    renderDashboardInLayout();

    const trigger = screen.getByRole('button', { name: /Menu tài khoản/i });
    expect(trigger).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    expect(within(trigger).getByText('Thinh Nguyen')).toBeInTheDocument();
    expect(within(trigger).getByText('BoD')).toBeInTheDocument();
    expect(within(trigger).getByText('T')).toBeInTheDocument();

    const sidebarLogoutBtn = screen.getByRole('button', { name: /Đăng xuất/i });
    expect(sidebarLogoutBtn).toBeInTheDocument();
    expect(sidebarLogoutBtn.className).toMatch(/bg-red-600/);

    expect(screen.queryByRole('menuitem', { name: /Đăng xuất/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(sidebarLogoutBtn);
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  it('opens the dropdown with Đổi mật khẩu and Đăng xuất when clicking the user avatar icon', () => {
    renderDashboardInLayout();

    const trigger = screen.getByRole('button', { name: /Menu tài khoản/i });
    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu', { name: /Tùy chọn tài khoản/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Đổi mật khẩu/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Đăng xuất/i })).toBeInTheDocument();
  });

  it('opens the Change Password dialog when clicking Đổi mật khẩu', () => {
    const { container } = renderDashboardInLayout();

    fireEvent.click(screen.getByRole('button', { name: /Menu tài khoản/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Đổi mật khẩu/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: /Đổi mật khẩu/i })).toBeInTheDocument();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    const header = container.querySelector('header');
    const aside = container.querySelector('aside');
    expect(header.contains(dialog)).toBe(false);
    expect(aside.contains(dialog)).toBe(false);
    expect(dialog.parentElement?.parentElement).toBe(document.body);
  });

  it('calls logout() when clicking Đăng xuất', () => {
    renderDashboardInLayout();

    fireEvent.click(screen.getByRole('button', { name: /Menu tài khoản/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Đăng xuất/i }));

    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('shows sidebar links in exact order (Dashboard, Danh sách công việc, Báo cáo lỗi & Sự cố, Năng suất, Nhân viên, Yêu cầu - Đề nghị, Cài đặt) and hides Khách hàng when user is BLC-001 (BoD)', () => {
    renderDashboardInLayout();

    const nav = screen.getByRole('navigation', { name: /Điều hướng chính/i });
    const navLinks = within(nav).getAllByRole('link');
    expect(navLinks.map((link) => link.textContent.trim())).toEqual([
      'Dashboard',
      'Danh sách công việc',
      'Báo cáo lỗi & Sự cố',
      'Năng suất',
      'Nhân viên',
      'Yêu cầu - Đề nghị',
      'Cài đặt',
    ]);

    expect(navLinks[0]).toHaveAttribute('href', '/');
    expect(navLinks[1]).toHaveAttribute('href', '/tasks');
    expect(navLinks[2]).toHaveAttribute('href', '/issues');
    expect(navLinks[3]).toHaveAttribute('href', '/productivity');
    expect(navLinks[4]).toHaveAttribute('href', '/users');
    expect(navLinks[5]).toHaveAttribute('href', '/off-requests');
    expect(navLinks[6]).toHaveAttribute('href', '/settings');
    expect(within(nav).queryByRole('link', { name: /Khách hàng/i })).not.toBeInTheDocument();
  });

  it('shows Danh sách công việc (/tasks), Báo cáo lỗi & Sự cố (/issues), Yêu cầu - Đề nghị (/off-requests), and Cài đặt (/settings) and hides Năng suất, Khách hàng, and Nhân viên sidebar links when user role is Dev', () => {
    useAuth.mockReturnValue({
      user: {
        ...mockBodUser,
        id: 'BLC-002',
        name: 'Duc Nguyen',
        firstName: 'Duc',
        role: 'Dev',
        dept: 'IT',
      },
      logout: mockLogout,
      isAuthenticated: true,
      isLoading: false,
    });

    renderDashboardInLayout();

    expect(screen.getByRole('link', { name: /Dashboard/i })).toBeInTheDocument();
    const tasksLink = screen.getByRole('link', { name: /Danh sách công việc/i });
    expect(tasksLink).toBeInTheDocument();
    expect(tasksLink).toHaveAttribute('href', '/tasks');
    const issuesLink = screen.getByRole('link', { name: /Báo cáo lỗi & Sự cố/i });
    expect(issuesLink).toBeInTheDocument();
    expect(issuesLink).toHaveAttribute('href', '/issues');
    const offRequestsLink = screen.getByRole('link', { name: /Yêu cầu - Đề nghị/i });
    expect(offRequestsLink).toBeInTheDocument();
    expect(offRequestsLink).toHaveAttribute('href', '/off-requests');
    const settingsLink = screen.getByRole('link', { name: /^Cài đặt$/i });
    expect(settingsLink).toBeInTheDocument();
    expect(settingsLink).toHaveAttribute('href', '/settings');
    expect(screen.queryByRole('link', { name: /^Năng suất$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Khách hàng$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^Nhân viên$/i })).not.toBeInTheDocument();
  });

  it('replaces fake header search input with contextual breadcrumb and Vietnam date badge, while keeping user profile dropdown', () => {
    renderDashboardInLayout();

    expect(
      screen.queryByPlaceholderText(/Tìm kiếm tài nguyên, người dùng/i)
    ).not.toBeInTheDocument();
    expect(screen.getByText('Hệ thống BLC')).toBeInTheDocument();
    expect(screen.getByText('Tổng quan Dashboard')).toBeInTheDocument();
    expect(screen.getByTestId('header-vn-date')).toHaveTextContent(/\d{2}\/\d{2}\/\d{4}/);
    expect(
      screen.getByText(/CÔNG TY CỔ PHẦN BLUECOM VIỆT NAM © 2026/i)
    ).toBeInTheDocument();

    // User profile dropdown remains intact on right side of header
    const trigger = screen.getByRole('button', { name: /Menu tài khoản/i });
    expect(within(trigger).getByText('Thinh Nguyen')).toBeInTheDocument();
    expect(within(trigger).getByText('BoD')).toBeInTheDocument();
  });

  it('displays real unread notification count on bell, filters notifications by category tabs, marks all as read, and navigates on click', async () => {
    window.localStorage.clear();
    getDashboardNotificationsApi.mockResolvedValueOnce({
      total: 3,
      items: [
        {
          id: 'pending_approval:TSK-101',
          category: 'pending_approval',
          entityType: 'task',
          entityId: 'TSK-101',
          title: 'Duyệt cổng thanh toán QR',
          subtitle: 'Chờ bạn phê duyệt • Tạo bởi: Duy Anh',
          badgeLabel: 'Cần duyệt',
          severity: 'high',
          targetPath: '/tasks?tab=pending',
          timestamp: '2026-11-25T02:00:00.000Z',
        },
        {
          id: 'issue_unresolved:IBS-202',
          category: 'issue_unresolved',
          entityType: 'issue',
          entityId: 'IBS-202',
          title: 'Lỗi kết nối hoá đơn VAT',
          subtitle: 'Mức độ: Critical • Hệ thống: E_Invoice',
          badgeLabel: 'Bug chưa xử lý',
          severity: 'critical',
          targetPath: '/issues?statusGroup=unresolved',
          timestamp: '2026-11-25T03:00:00.000Z',
        },
        {
          id: 'task_urgent:TSK-303',
          category: 'task_urgent',
          entityType: 'task',
          entityId: 'TSK-303',
          title: 'Triển khai server dự phòng',
          subtitle: 'Độ ưu tiên: Urgent • Hạn: 26/11/2026',
          badgeLabel: 'Gấp / Đến hạn',
          severity: 'high',
          targetPath: '/tasks?tab=urgentDue&mine=true',
          timestamp: '2026-11-25T04:00:00.000Z',
        },
      ],
    });

    renderDashboardInLayout();

    const bellBtn = screen.getByRole('button', { name: /Thông báo/i });
    const badge = await screen.findByTestId('notification-unread-badge');
    expect(badge).toHaveTextContent('3');

    fireEvent.click(bellBtn);

    const panel = screen.getByRole('region', { name: /Trung tâm thông báo/i });
    expect(within(panel).getByText('Duyệt cổng thanh toán QR')).toBeInTheDocument();
    expect(within(panel).getByText('Lỗi kết nối hoá đơn VAT')).toBeInTheDocument();
    expect(within(panel).getByText('Triển khai server dự phòng')).toBeInTheDocument();

    // Filter by Bug / Sự cố tab
    fireEvent.click(within(panel).getByRole('button', { name: /Bug \/ Sự cố/i }));
    expect(within(panel).getByText('Lỗi kết nối hoá đơn VAT')).toBeInTheDocument();
    expect(within(panel).queryByText('Duyệt cổng thanh toán QR')).not.toBeInTheDocument();

    // Switch back to Tất cả and mark all as read
    fireEvent.click(within(panel).getByRole('button', { name: /Tất cả/i }));
    fireEvent.click(within(panel).getByRole('button', { name: /Đánh dấu đã đọc/i }));

    expect(screen.queryByTestId('notification-unread-badge')).not.toBeInTheDocument();

    // Click an issue notification -> navigates to /issues and closes dropdown
    fireEvent.click(within(panel).getByText('Lỗi kết nối hoá đơn VAT'));
    expect(screen.queryByRole('region', { name: /Trung tâm thông báo/i })).not.toBeInTheDocument();
    expect(await screen.findByText('Issues Page')).toBeInTheDocument();
  });

  it('renders the Top Header Tạo mới quick-create button next to the notification bell and opens Task or Issue creation modals', async () => {
    const { container } = renderDashboardInLayout();

    const quickCreateBtn = screen.getByRole('button', { name: /Tạo mới nhanh/i });
    expect(quickCreateBtn).toBeInTheDocument();
    expect(quickCreateBtn).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(quickCreateBtn);
    expect(quickCreateBtn).toHaveAttribute('aria-expanded', 'true');

    const menu = screen.getByRole('menu');
    const createTaskItem = within(menu).getByRole('menuitem', { name: /Tạo công việc mới/i });
    const createIssueItem = within(menu).getByRole('menuitem', { name: /Báo cáo lỗi \/ Sự cố/i });
    expect(createTaskItem).toBeInTheDocument();
    expect(createIssueItem).toBeInTheDocument();

    // Click Tạo công việc mới -> opens TaskFormModal dialog
    fireEvent.click(createTaskItem);
    const taskDialog = await screen.findByRole('dialog');
    expect(within(taskDialog).getByRole('heading', { name: /Tạo công việc mới/i })).toBeInTheDocument();

    const header = container.querySelector('header');
    const aside = container.querySelector('aside');
    expect(header.contains(taskDialog)).toBe(false);
    expect(aside.contains(taskDialog)).toBe(false);
    expect(taskDialog.closest('header')).toBeNull();
    expect(taskDialog.parentElement?.parentElement).toBe(document.body);

    fireEvent.click(within(taskDialog).getByRole('button', { name: /^Hủy$/i }));

    // Re-open menu and click Báo cáo lỗi / Sự cố -> opens IssueFormModal dialog
    fireEvent.click(quickCreateBtn);
    fireEvent.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: /Báo cáo lỗi \/ Sự cố/i }));
    const issueDialog = await screen.findByRole('dialog');
    expect(within(issueDialog).getByRole('heading', { name: /Báo cáo Issue \/ Bug/i })).toBeInTheDocument();

    expect(header.contains(issueDialog)).toBe(false);
    expect(aside.contains(issueDialog)).toBe(false);
    expect(issueDialog.closest('header')).toBeNull();
    expect(issueDialog.parentElement?.parentElement).toBe(document.body);
  });
});
