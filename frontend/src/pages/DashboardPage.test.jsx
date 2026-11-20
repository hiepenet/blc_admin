import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import React from 'react';
import DashboardPage from './DashboardPage.jsx';
import { useAuth } from '../app/AuthContext.jsx';

vi.mock('../app/AuthContext.jsx', () => ({
  useAuth: vi.fn(),
}));

describe('DashboardPage Component', () => {
  const mockLogout = vi.fn();
  const mockUser = {
    id: 'BLC-001',
    name: 'Thinh Nguyen',
    firstName: 'Thinh',
    role: 'BoD',
    dept: 'Executive',
    phone: '0901234567',
    email: 'thinh@vietqr.vn',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      user: mockUser,
      logout: mockLogout,
    });
  });

  it('displays the user avatar icon trigger with user name, role, and initial letter and does not display a standalone Đăng xuất button when closed', () => {
    render(<DashboardPage />);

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
    render(<DashboardPage />);

    const trigger = screen.getByRole('button', { name: /Menu tài khoản/i });
    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu', { name: /Tùy chọn tài khoản/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Đổi mật khẩu/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Đăng xuất/i })).toBeInTheDocument();
  });

  it('opens the Change Password dialog when clicking Đổi mật khẩu', () => {
    render(<DashboardPage />);

    fireEvent.click(screen.getByRole('button', { name: /Menu tài khoản/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Đổi mật khẩu/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: /Đổi mật khẩu/i })).toBeInTheDocument();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('calls logout() when clicking Đăng xuất', () => {
    render(<DashboardPage />);

    fireEvent.click(screen.getByRole('button', { name: /Menu tài khoản/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Đăng xuất/i }));

    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
