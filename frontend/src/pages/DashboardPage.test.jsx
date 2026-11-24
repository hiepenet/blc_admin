import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout.jsx';
import DashboardPage from './DashboardPage.jsx';
import { useAuth } from '../app/AuthContext.jsx';

vi.mock('../app/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}));

function renderDashboardInLayout() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/tasks" element={<div>Tasks Page</div>} />
          <Route path="/issues" element={<div>Issues Page</div>} />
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

  it('displays the user avatar icon trigger with user name, role, and initial letter and does not display a standalone Đăng xuất button when closed', () => {
    renderDashboardInLayout();

    const trigger = screen.getByRole('button', { name: /Menu tài khoản/i });
    expect(trigger).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    expect(within(trigger).getByText('Thinh Nguyen')).toBeInTheDocument();
    expect(within(trigger).getByText('BoD')).toBeInTheDocument();
    expect(within(trigger).getByText('T')).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /Đăng xuất/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Đăng xuất/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Đăng xuất/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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
    renderDashboardInLayout();

    fireEvent.click(screen.getByRole('button', { name: /Menu tài khoản/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Đổi mật khẩu/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: /Đổi mật khẩu/i })).toBeInTheDocument();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('calls logout() when clicking Đăng xuất', () => {
    renderDashboardInLayout();

    fireEvent.click(screen.getByRole('button', { name: /Menu tài khoản/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Đăng xuất/i }));

    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('shows Danh sách công việc (/tasks), Báo cáo lỗi & Sự cố (/issues), and Quản lý Nhân viên (/users) sidebar links when user role is BoD', () => {
    renderDashboardInLayout();

    const tasksLink = screen.getByRole('link', { name: /Danh sách công việc/i });
    expect(tasksLink).toBeInTheDocument();
    expect(tasksLink).toHaveAttribute('href', '/tasks');

    const issuesLink = screen.getByRole('link', { name: /Báo cáo lỗi & Sự cố/i });
    expect(issuesLink).toBeInTheDocument();
    expect(issuesLink).toHaveAttribute('href', '/issues');

    const usersLink = screen.getByRole('link', { name: /Quản lý Nhân viên/i });
    expect(usersLink).toBeInTheDocument();
    expect(usersLink).toHaveAttribute('href', '/users');
  });

  it('shows Danh sách công việc (/tasks) and Báo cáo lỗi & Sự cố (/issues) and hides Quản lý Nhân viên sidebar link when user role is Dev', () => {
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
    expect(screen.queryByRole('link', { name: /Quản lý Nhân viên/i })).not.toBeInTheDocument();
  });
});
