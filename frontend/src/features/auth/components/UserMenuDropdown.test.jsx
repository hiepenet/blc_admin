import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { UserMenuDropdown } from './UserMenuDropdown.jsx';

describe('UserMenuDropdown Component', () => {
  const mockUser = {
    id: 'BLC-001',
    name: 'Thinh Nguyen',
    firstName: 'Thinh',
    role: 'BoD',
    email: 'thinh@vietqr.vn',
  };

  it('renders user name, role, and circular initial avatar with menu closed by default', () => {
    render(
      <UserMenuDropdown
        user={mockUser}
        onOpenChangePassword={vi.fn()}
        onLogout={vi.fn()}
      />
    );

    expect(screen.getByText('Thinh Nguyen')).toBeInTheDocument();
    expect(screen.getByText('BoD')).toBeInTheDocument();
    expect(screen.getByText('T')).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Đổi mật khẩu/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Đăng xuất/i })).not.toBeInTheDocument();
  });

  it('opens dropdown showing Đổi mật khẩu and Đăng xuất when clicking avatar trigger', () => {
    render(
      <UserMenuDropdown
        user={mockUser}
        onOpenChangePassword={vi.fn()}
        onLogout={vi.fn()}
      />
    );

    const trigger = screen.getByRole('button', { name: /Menu tài khoản/i });
    fireEvent.click(trigger);

    expect(screen.getByRole('menuitem', { name: /Đổi mật khẩu/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Đăng xuất/i })).toBeInTheDocument();
  });

  it('invokes onOpenChangePassword and closes dropdown when clicking Đổi mật khẩu', () => {
    const onOpenChangePassword = vi.fn();
    render(
      <UserMenuDropdown
        user={mockUser}
        onOpenChangePassword={onOpenChangePassword}
        onLogout={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Menu tài khoản/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Đổi mật khẩu/i }));

    expect(onOpenChangePassword).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menuitem', { name: /Đổi mật khẩu/i })).not.toBeInTheDocument();
  });

  it('invokes onLogout and closes dropdown when clicking Đăng xuất', () => {
    const onLogout = vi.fn();
    render(
      <UserMenuDropdown
        user={mockUser}
        onOpenChangePassword={vi.fn()}
        onLogout={onLogout}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Menu tài khoản/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Đăng xuất/i }));

    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menuitem', { name: /Đăng xuất/i })).not.toBeInTheDocument();
  });

  it('closes dropdown when pressing Escape or clicking outside', () => {
    render(
      <div>
        <div data-testid="outside">Outside Area</div>
        <UserMenuDropdown
          user={mockUser}
          onOpenChangePassword={vi.fn()}
          onLogout={vi.fn()}
        />
      </div>
    );

    const trigger = screen.getByRole('button', { name: /Menu tài khoản/i });
    fireEvent.click(trigger);
    expect(screen.getByRole('menuitem', { name: /Đổi mật khẩu/i })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menuitem', { name: /Đổi mật khẩu/i })).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByRole('menuitem', { name: /Đổi mật khẩu/i })).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByTestId('outside'));
    expect(screen.queryByRole('menuitem', { name: /Đổi mật khẩu/i })).not.toBeInTheDocument();
  });
});
