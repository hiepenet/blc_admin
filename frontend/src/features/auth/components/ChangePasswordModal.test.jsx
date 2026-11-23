import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { toast } from 'sonner';
import { ChangePasswordModal } from './ChangePasswordModal.jsx';
import * as authApi from '../api/authApi.js';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('../api/authApi.js', () => ({
  changePasswordApi: vi.fn(),
}));

describe('ChangePasswordModal Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not render when isOpen is false', () => {
    render(<ChangePasswordModal isOpen={false} onClose={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders 3 password fields when isOpen is true and validates empty submit', async () => {
    render(<ChangePasswordModal isOpen={true} onClose={vi.fn()} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Nhập mật khẩu hiện tại/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Nhập mật khẩu mới/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Nhập lại mật khẩu mới/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Cập nhật mật khẩu/i }));

    await waitFor(() => {
      expect(screen.getByText(/Vui lòng nhập mật khẩu hiện tại/i)).toBeInTheDocument();
      expect(screen.getByText(/Mật khẩu mới phải có ít nhất 6 ký tự/i)).toBeInTheDocument();
      expect(screen.getByText(/Vui lòng xác nhận mật khẩu mới/i)).toBeInTheDocument();
    });
    expect(authApi.changePasswordApi).not.toHaveBeenCalled();
  });

  it('shows mismatch error when confirmPassword does not match newPassword', async () => {
    render(<ChangePasswordModal isOpen={true} onClose={vi.fn()} />);

    fireEvent.change(screen.getByPlaceholderText(/Nhập mật khẩu hiện tại/i), {
      target: { value: '0913552688' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Nhập mật khẩu mới/i), {
      target: { value: 'newpass123' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Nhập lại mật khẩu mới/i), {
      target: { value: 'otherpass123' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Cập nhật mật khẩu/i }));

    await waitFor(() => {
      expect(screen.getByText(/Mật khẩu xác nhận không khớp/i)).toBeInTheDocument();
    });
    expect(authApi.changePasswordApi).not.toHaveBeenCalled();
  });

  it('calls changePasswordApi, triggers toast.success, and resets form on success', async () => {
    authApi.changePasswordApi.mockResolvedValue({ message: 'Đổi mật khẩu thành công' });

    render(<ChangePasswordModal isOpen={true} onClose={vi.fn()} />);

    const currentInput = screen.getByPlaceholderText(/Nhập mật khẩu hiện tại/i);
    const newInput = screen.getByPlaceholderText(/Nhập mật khẩu mới/i);
    const confirmInput = screen.getByPlaceholderText(/Nhập lại mật khẩu mới/i);

    fireEvent.change(currentInput, { target: { value: '0913552688' } });
    fireEvent.change(newInput, { target: { value: 'newpass123' } });
    fireEvent.change(confirmInput, { target: { value: 'newpass123' } });

    fireEvent.click(screen.getByRole('button', { name: /Cập nhật mật khẩu/i }));

    await waitFor(() => {
      expect(authApi.changePasswordApi).toHaveBeenCalledWith({
        currentPassword: '0913552688',
        newPassword: 'newpass123',
        confirmPassword: 'newpass123',
      });
      expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/Đổi mật khẩu thành công/i));
    });

    expect(currentInput.value).toBe('');
    expect(newInput.value).toBe('');
    expect(confirmInput.value).toBe('');
  });

  it('triggers toast.error and shows error message when changePasswordApi rejects', async () => {
    authApi.changePasswordApi.mockRejectedValue(new Error('Mật khẩu hiện tại không chính xác'));

    render(<ChangePasswordModal isOpen={true} onClose={vi.fn()} />);

    fireEvent.change(screen.getByPlaceholderText(/Nhập mật khẩu hiện tại/i), {
      target: { value: 'wrongpass' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Nhập mật khẩu mới/i), {
      target: { value: 'newpass123' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Nhập lại mật khẩu mới/i), {
      target: { value: 'newpass123' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Cập nhật mật khẩu/i }));

    await waitFor(() => {
      expect(screen.getByText(/Mật khẩu hiện tại không chính xác/i)).toBeInTheDocument();
      expect(toast.error).toHaveBeenCalledWith('Mật khẩu hiện tại không chính xác');
    });
  });

  it('excludes password visibility eye toggle buttons from Tab order (tabIndex=-1)', () => {
    render(<ChangePasswordModal isOpen={true} onClose={vi.fn()} />);

    const eyeButtons = [
      screen.getByRole('button', { name: /Hiện mật khẩu hiện tại/i }),
      screen.getByRole('button', { name: /Hiện mật khẩu mới/i }),
      screen.getByRole('button', { name: /Hiện xác nhận mật khẩu/i }),
    ];

    for (const btn of eyeButtons) {
      expect(btn).toHaveAttribute('tabindex', '-1');
    }
  });
});
