import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { toast } from 'sonner';
import UsersPage from './UsersPage.jsx';
import { useAuth } from '../../../app/AuthContext.jsx';
import {
  getUsersApi,
  getNextUserIdApi,
  getUserByIdApi,
  createUserApi,
  updateUserApi,
  updateUserStatusApi,
} from '../api/usersApi.js';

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

vi.mock('../api/usersApi.js', () => ({
  getUsersApi: vi.fn(),
  getNextUserIdApi: vi.fn(),
  getUserByIdApi: vi.fn(),
  createUserApi: vi.fn(),
  updateUserApi: vi.fn(),
  updateUserStatusApi: vi.fn(),
}));

const mockUsers = [
  {
    id: 'BLC-001',
    name: 'Thinh Nguyen',
    firstName: 'Thinh',
    email: 'thinh@vietqr.vn',
    phone: '0901234567',
    dept: 'BoD',
    role: 'BoD',
    status: 'Active',
  },
  {
    id: 'BLC-002',
    name: 'Duc Tran',
    firstName: 'Duc',
    email: 'duc@vietqr.vn',
    phone: '0902345678',
    dept: 'IT',
    role: 'IT_Support',
    status: 'Active',
  },
  {
    id: 'BLC-003',
    name: 'Linh Le',
    firstName: 'Linh',
    email: 'linh@vietqr.vn',
    phone: '0903456789',
    dept: 'Sale',
    role: 'Sale',
    status: 'Locked',
  },
];

describe('UsersPage', () => {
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

    getUsersApi.mockResolvedValue({
      items: mockUsers,
      meta: {
        page: 1,
        limit: 10,
        total: 3,
        totalPages: 1,
      },
    });
    getNextUserIdApi.mockResolvedValue('BLC-009');
    getUserByIdApi.mockResolvedValue(mockUsers[1]);
    createUserApi.mockResolvedValue({
      id: 'BLC-009',
      name: 'Minh Pham',
      firstName: 'Minh',
      email: 'minh@vietqr.vn',
      phone: '0912345678',
      dept: 'IT',
      role: 'Dev',
      status: 'Active',
    });
    updateUserApi.mockResolvedValue({
      ...mockUsers[1],
      name: 'Duc Tran Updated',
    });
    updateUserStatusApi.mockResolvedValue({
      ...mockUsers[1],
      status: 'Locked',
    });
  });

  it('fetches users sorted by id asc by default and displays list, badges, and pagination summary', async () => {
    render(<UsersPage />);

    expect(screen.getByRole('heading', { name: /Quản lý Nhân viên/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Thêm nhân viên/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(getUsersApi).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          limit: 10,
          sortBy: 'id',
          sortOrder: 'asc',
        })
      );
    });

    expect(await screen.findByText('BLC-001')).toBeInTheDocument();
    expect(screen.getByText('Thinh Nguyen')).toBeInTheDocument();
    expect(screen.getByText('duc@vietqr.vn')).toBeInTheDocument();
    expect(screen.getByText('IT Support')).toBeInTheDocument();
    expect(screen.getAllByText('ACTIVE').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('LOCKED')).toBeInTheDocument();
    expect(screen.getByText(/Hiển thị 1 đến 3 trong tổng số 3 dòng/i)).toBeInTheDocument();
  });

  it('opens CreateUserModal with BLC-009 preview, no random password box, validates, and submits createUserApi', async () => {
    render(<UsersPage />);
    await screen.findByText('BLC-001');

    fireEvent.click(screen.getByRole('button', { name: /Thêm nhân viên/i }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /Thêm nhân viên mới/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(getNextUserIdApi).toHaveBeenCalledTimes(1);
      expect(within(dialog).getByDisplayValue('BLC-009')).toBeInTheDocument();
    });

    // Must NOT have random temporary password box
    expect(within(dialog).queryByText(/MẬT KHẨU TẠM THỜI/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Tạo lại/i)).not.toBeInTheDocument();
    expect(
      within(dialog).getByText(/Mật khẩu mặc định của tài khoản mới là Số điện thoại nhân viên/i)
    ).toBeInTheDocument();

    // Validation on empty submit
    fireEvent.click(within(dialog).getByRole('button', { name: /Tạo tài khoản/i }));
    expect(await within(dialog).findByText(/Vui lòng nhập họ và tên/i)).toBeInTheDocument();
    expect(createUserApi).not.toHaveBeenCalled();

    // Fill valid values and submit
    fireEvent.change(within(dialog).getByLabelText(/Họ và tên/i), {
      target: { value: 'Minh Pham' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Email/i), {
      target: { value: 'minh@vietqr.vn' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Số điện thoại/i), {
      target: { value: '0912345678' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Bộ phận/i), {
      target: { value: 'IT' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Chức vụ/i), {
      target: { value: 'Dev' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Trạng thái/i), {
      target: { value: 'Active' },
    });

    fireEvent.click(within(dialog).getByRole('button', { name: /Tạo tài khoản/i }));

    await waitFor(() => {
      expect(createUserApi).toHaveBeenCalledWith({
        name: 'Minh Pham',
        email: 'minh@vietqr.vn',
        phone: '0912345678',
        dept: 'IT',
        role: 'Dev',
        status: 'Active',
      });
    });

    // Refreshes list after creating and triggers Sonner toast
    await waitFor(() => {
      expect(getUsersApi).toHaveBeenCalledTimes(2);
      expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/Minh Pham.*BLC-009/i));
    });
  });

  it('clicks Eye icon to fetch getUserByIdApi, opens UpdateUserModal, and submits updateUserApi', async () => {
    render(<UsersPage />);
    await screen.findByText('Duc Tran');

    const ducRow = screen.getByText('Duc Tran').closest('tr');
    const viewBtn = within(ducRow).getByRole('button', { name: /Xem chi tiết và cập nhật/i });
    fireEvent.click(viewBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /Cập nhật nhân viên/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(getUserByIdApi).toHaveBeenCalledWith('BLC-002');
      expect(within(dialog).getByDisplayValue('Duc Tran')).toBeInTheDocument();
    });

    fireEvent.change(within(dialog).getByLabelText(/Họ và tên/i), {
      target: { value: 'Duc Tran Updated' },
    });

    fireEvent.click(within(dialog).getByRole('button', { name: /^Cập nhật$/i }));

    await waitFor(() => {
      expect(updateUserApi).toHaveBeenCalledWith('BLC-002', {
        name: 'Duc Tran Updated',
        email: 'duc@vietqr.vn',
        phone: '0902345678',
        dept: 'IT',
        role: 'IT_Support',
        status: 'Active',
      });
    });

    await waitFor(() => {
      expect(getUsersApi).toHaveBeenCalledTimes(2);
      expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/Duc Tran Updated.*BLC-002/i));
    });
  });

  it('disables Lock button on current BoD self row and confirms Lock action on another employee', async () => {
    render(<UsersPage />);
    await screen.findByText('Thinh Nguyen');

    // Self row Lock button disabled
    const selfRow = screen.getByText('Thinh Nguyen').closest('tr');
    const selfLockBtn = within(selfRow).getByRole('button', { name: /Khóa tài khoản/i });
    expect(selfLockBtn).toBeDisabled();

    // Another employee row Lock button enabled -> opens confirm modal
    const ducRow = screen.getByText('Duc Tran').closest('tr');
    const ducLockBtn = within(ducRow).getByRole('button', { name: /Khóa tài khoản/i });
    expect(ducLockBtn).not.toBeDisabled();
    fireEvent.click(ducLockBtn);

    const confirmDialog = await screen.findByRole('dialog');
    expect(within(confirmDialog).getByText(/Duc Tran/i)).toBeInTheDocument();

    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Xác nhận khóa/i }));

    await waitFor(() => {
      expect(updateUserStatusApi).toHaveBeenCalledWith('BLC-002', 'Locked');
    });

    await waitFor(() => {
      expect(getUsersApi).toHaveBeenCalledTimes(2);
      expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/Đã khóa tài khoản Duc Tran/i));
    });
  });

  it('calls toast.error when toggling user status fails', async () => {
    updateUserStatusApi.mockRejectedValueOnce(new Error('Lỗi cập nhật trạng thái'));

    render(<UsersPage />);
    await screen.findByText('Duc Tran');

    const ducRow = screen.getByText('Duc Tran').closest('tr');
    fireEvent.click(within(ducRow).getByRole('button', { name: /Khóa tài khoản/i }));

    const confirmDialog = await screen.findByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Xác nhận khóa/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith('Lỗi cập nhật trạng thái');
    });
  });

  it('filters by department and searches with debounce calling getUsersApi', async () => {
    render(<UsersPage />);
    await screen.findByText('BLC-001');

    // Department filter
    const deptSelect = screen.getByLabelText(/Lọc theo bộ phận/i);
    fireEvent.change(deptSelect, { target: { value: 'IT' } });

    await waitFor(() => {
      expect(getUsersApi).toHaveBeenCalledWith(
        expect.objectContaining({
          dept: 'IT',
          page: 1,
          sortBy: 'id',
          sortOrder: 'asc',
        })
      );
    });

    // Search input (debounced 250ms)
    const searchInput = screen.getByPlaceholderText(/Tìm theo tên, email, SĐT hoặc ID/i);
    fireEvent.change(searchInput, { target: { value: 'duc' } });

    await waitFor(
      () => {
        expect(getUsersApi).toHaveBeenCalledWith(
          expect.objectContaining({
            search: 'duc',
            dept: 'IT',
            page: 1,
          })
        );
      },
      { timeout: 1500 }
    );
  });

  it('disables role and status selects in UpdateUserModal when editing current BoD self account', async () => {
    getUserByIdApi.mockResolvedValueOnce(mockUsers[0]);

    render(<UsersPage />);
    await screen.findByText('Thinh Nguyen');

    const selfRow = screen.getByText('Thinh Nguyen').closest('tr');
    fireEvent.click(within(selfRow).getByRole('button', { name: /Xem chi tiết và cập nhật/i }));

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getByDisplayValue('Thinh Nguyen')).toBeInTheDocument();
    });

    expect(within(dialog).getByLabelText(/Chức vụ/i)).toBeDisabled();
    expect(within(dialog).getByLabelText(/Trạng thái/i)).toBeDisabled();
    expect(
      within(dialog).getByText(/Bạn không thể tự thay đổi chức vụ hoặc trạng thái/i)
    ).toBeInTheDocument();
  });
});
