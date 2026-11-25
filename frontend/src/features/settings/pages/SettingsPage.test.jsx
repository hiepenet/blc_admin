import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { toast } from 'sonner';
import SettingsPage from './SettingsPage.jsx';
import { useAuth } from '../../../app/AuthContext.jsx';
import {
  getHolidaysApi,
  createHolidayApi,
  deleteHolidayApi,
} from '../../offRequests/api/offRequestsApi.js';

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

vi.mock('../../offRequests/api/offRequestsApi.js', () => ({
  getHolidaysApi: vi.fn(),
  createHolidayApi: vi.fn(),
  deleteHolidayApi: vi.fn(),
}));

function renderSettingsPage() {
  return render(
    <MemoryRouter initialEntries={['/settings']}>
      <Routes>
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/users" element={<div>Users Management Page</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('SettingsPage (/settings)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      user: {
        id: 'BLC-001',
        name: 'Thinh Nguyen',
        firstName: 'Thinh',
        email: 'thinh@vietqr.vn',
        phone: '',
        role: 'BoD',
        dept: 'BoD',
      },
      isAuthenticated: true,
      isLoading: false,
    });
    getHolidaysApi.mockResolvedValue([
      {
        id: 1,
        name: 'Tết Dương Lịch 2027',
        fromDate: '2027-01-01',
        toDate: '2027-01-01',
      },
    ]);
    createHolidayApi.mockResolvedValue({
      id: 2,
      name: 'Giỗ Tổ Hùng Vương',
      fromDate: '2027-04-16',
      toDate: '2027-04-16',
    });
    deleteHolidayApi.mockResolvedValue({ deleted: true });
  });

  it('renders Cài đặt hệ thống header, 4 strictly read-only Thông tin cá nhân fields, and footer', () => {
    renderSettingsPage();

    expect(
      screen.getByRole('heading', { name: /Cài đặt hệ thống/i })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Quản lý tài khoản, phân quyền và cấu hình thông báo\./i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Thông tin cá nhân/i })
    ).toBeInTheDocument();

    const nameInput = screen.getByLabelText(/HỌ VÀ TÊN/i);
    const roleInput = screen.getByLabelText(/VAI TRÒ/i);
    const emailInput = screen.getByLabelText(/EMAIL/i);
    const phoneInput = screen.getByLabelText(/SỐ ĐIỆN THOẠI/i);

    expect(nameInput).toHaveValue('Thinh Nguyen');
    expect(roleInput).toHaveValue('BoD');
    expect(emailInput).toHaveValue('thinh@vietqr.vn');
    expect(phoneInput).toHaveValue('');

    // Must be read-only / disabled (cannot be edited)
    for (const input of [nameInput, roleInput, emailInput, phoneInput]) {
      expect(input).toHaveAttribute('readonly');
      expect(input).toBeDisabled();
    }

    expect(
      screen.getByText(/CÔNG TY CỔ PHẦN BLUECOM VIỆT NAM © 2026/i)
    ).toBeInTheDocument();
  });

  it('hides Quản trị & Hệ thống completely for all non-BoD roles (Dev, Sale, Finance, Manager, IT_Support)', () => {
    const nonBodUsers = [
      {
        id: 'BLC-002',
        name: 'Duc Tran',
        email: 'duc@vietqr.vn',
        phone: '0902345678',
        role: 'Dev',
        dept: 'IT',
      },
      {
        id: 'BLC-003',
        name: 'Linh Le',
        email: 'linh@vietqr.vn',
        phone: '0903456789',
        role: 'Sale',
        dept: 'Sale',
      },
      {
        id: 'BLC-004',
        name: 'Mai Pham',
        email: 'mai@vietqr.vn',
        phone: '0904567890',
        role: 'Finance',
        dept: 'Finance',
      },
      {
        id: 'BLC-005',
        name: 'Hung Vo',
        email: 'hung@vietqr.vn',
        phone: '0905678901',
        role: 'Manager',
        dept: 'IT',
      },
      {
        id: 'BLC-006',
        name: 'Tuan Hoang',
        email: 'tuan@vietqr.vn',
        phone: null,
        role: 'IT_Support',
        dept: 'IT',
      },
    ];

    for (const candidate of nonBodUsers) {
      useAuth.mockReturnValue({
        user: candidate,
        isAuthenticated: true,
        isLoading: false,
      });

      const view = renderSettingsPage();

      // Thông tin cá nhân is visible and read-only
      expect(
        screen.getByRole('heading', { name: /Thông tin cá nhân/i })
      ).toBeInTheDocument();
      expect(screen.getByLabelText(/HỌ VÀ TÊN/i)).toHaveValue(candidate.name);
      expect(screen.getByLabelText(/EMAIL/i)).toHaveValue(candidate.email);
      expect(screen.getByLabelText(/SỐ ĐIỆN THOẠI/i)).toHaveValue(candidate.phone || '');
      expect(screen.getByLabelText(/HỌ VÀ TÊN/i)).toBeDisabled();

      // Quản trị & Hệ thống and all 6 management cards must NOT be rendered
      expect(
        screen.queryByRole('heading', { name: /Quản trị & Hệ thống/i })
      ).not.toBeInTheDocument();
      expect(screen.queryByText('Nhân sự')).not.toBeInTheDocument();
      expect(screen.queryByText('Data Thu phí')).not.toBeInTheDocument();
      expect(screen.queryByText('Danh mục Doanh thu')).not.toBeInTheDocument();
      expect(screen.queryByText('Danh mục Chi phí')).not.toBeInTheDocument();
      expect(screen.queryByText('Thiết bị điểm danh')).not.toBeInTheDocument();
      expect(screen.queryByText('Ngày nghỉ')).not.toBeInTheDocument();

      view.unmount();
    }
  });

  it('shows Quản trị & Hệ thống with all 6 cards for BoD, navigates on Nhân sự, opens HolidaySettingsModal on Ngày nghỉ, and shows info toast on placeholder cards', async () => {
    renderSettingsPage();

    expect(
      screen.getByRole('heading', { name: /Quản trị & Hệ thống/i })
    ).toBeInTheDocument();

    expect(screen.getByText('Nhân sự')).toBeInTheDocument();
    expect(screen.getByText('Data Thu phí')).toBeInTheDocument();
    expect(screen.getByText('Danh mục Doanh thu')).toBeInTheDocument();
    expect(screen.getByText('Danh mục Chi phí')).toBeInTheDocument();
    expect(screen.getByText('Thiết bị điểm danh')).toBeInTheDocument();
    expect(screen.getByText('Ngày nghỉ')).toBeInTheDocument();

    // 1. Clicking placeholder cards triggers toast.info
    for (const cardTitle of [
      'Data Thu phí',
      'Danh mục Doanh thu',
      'Danh mục Chi phí',
      'Thiết bị điểm danh',
    ]) {
      fireEvent.click(screen.getByText(cardTitle));
      expect(toast.info).toHaveBeenCalledWith('Tính năng đang được phát triển.');
    }

    // 2. Clicking Ngày nghỉ fetches holidays and opens HolidaySettingsModal
    fireEvent.click(screen.getByText('Ngày nghỉ'));

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: /Cấu hình lịch nghỉ lễ/i })
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(getHolidaysApi).toHaveBeenCalledTimes(1);
    });
    expect(await within(dialog).findByText('Tết Dương Lịch 2027')).toBeInTheDocument();

    // Close HolidaySettingsModal
    fireEvent.click(
      within(dialog).getByRole('button', { name: /Đóng cấu hình lịch nghỉ lễ/i })
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // 3. Clicking Nhân sự navigates to /users
    fireEvent.click(screen.getByText('Nhân sự'));
    expect(await screen.findByText('Users Management Page')).toBeInTheDocument();
  });
});
