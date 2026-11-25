import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { toast } from 'sonner';
import CustomersPage from './CustomersPage.jsx';
import { useAuth } from '../../../app/AuthContext.jsx';
import {
  getCustomersApi,
  getCustomerByBankAccountApi,
  createCustomerApi,
  updateCustomerApi,
  getCustomerSalesOptionsApi,
  getVietQRBanksApi,
} from '../api/customersApi.js';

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

vi.mock('../api/customersApi.js', () => ({
  getCustomersApi: vi.fn(),
  getCustomerByBankAccountApi: vi.fn(),
  createCustomerApi: vi.fn(),
  updateCustomerApi: vi.fn(),
  getCustomerSalesOptionsApi: vi.fn(),
  getVietQRBanksApi: vi.fn(),
}));

const mockCustomers = [
  {
    bankAccount: '9624739579',
    userBankName: 'CONG TY CO PHAN CONG NGHE VIETQR',
    bankName: 'BIDV',
    sales: 'BLC-003',
    salesUser: {
      id: 'BLC-003',
      name: 'Linh Le',
      firstName: 'Linh',
      dept: 'Sale',
      role: 'Sale',
    },
    corporate: 'Yes',
    status: 'Active',
    note: 'Khách hàng chiến lược',
    phoneNumber: '0901234567',
    email: 'contact@vietqr.vn',
    vso: 'VSO-001',
    services: ['API', 'Pro'],
    contactPerson: {
      name: 'Nguyen Van A',
      phone: '0909111222',
      email: 'vana@vietqr.vn',
      role: 'Kế toán trưởng',
      isRepresentative: true,
    },
    representative: {
      name: 'Nguyen Van A',
      phone: '0909111222',
      email: 'vana@vietqr.vn',
      role: 'Kế toán trưởng',
    },
    taxInfo: {
      taxCode: '0109998887',
      companyName: 'CONG TY CO PHAN CONG NGHE VIETQR',
      address: 'Hà Nội',
      invoiceEmail: 'accounting@vietqr.vn',
    },
  },
  {
    bankAccount: '038123456789',
    userBankName: 'TRAN MINH DUC',
    bankName: 'MBBank',
    sales: 'BLC-003',
    salesUser: {
      id: 'BLC-003',
      name: 'Linh Le',
      firstName: 'Linh',
      dept: 'Sale',
      role: 'Sale',
    },
    corporate: 'No',
    status: 'Active',
    note: '',
    phoneNumber: '0987654321',
    email: 'duc@gmail.com',
    vso: '',
    services: ['Plus'],
    contactPerson: null,
    representative: null,
    taxInfo: null,
  },
];

const mockSalesEmployees = [
  { id: 'BLC-001', name: 'Thinh Nguyen', firstName: 'Thinh', dept: 'BoD', role: 'BoD' },
  { id: 'BLC-003', name: 'Linh Le', firstName: 'Linh', dept: 'Sale', role: 'Sale' },
];

const mockVietQRBanks = [
  { code: 'BIDV', shortName: 'BIDV', name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam', bin: '970418' },
  { code: 'MB', shortName: 'MBBank', name: 'Ngân hàng TMCP Quân đội', bin: '970422' },
  { code: 'VCB', shortName: 'Vietcombank', name: 'Ngân hàng TMCP Ngoại thương Việt Nam', bin: '970436' },
];

describe('CustomersPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      user: {
        id: 'BLC-003',
        name: 'Linh Le',
        firstName: 'Linh',
        role: 'Sale',
        dept: 'Sale',
      },
      isAuthenticated: true,
      isLoading: false,
    });

    getCustomersApi.mockResolvedValue({
      items: mockCustomers,
      meta: {
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
      },
    });
    getCustomerSalesOptionsApi.mockResolvedValue(mockSalesEmployees);
    getVietQRBanksApi.mockResolvedValue(mockVietQRBanks);
    getCustomerByBankAccountApi.mockImplementation(async (bankAccount) =>
      mockCustomers.find((item) => item.bankAccount === bankAccount) || mockCustomers[0]
    );
    createCustomerApi.mockResolvedValue({
      customer: {
        bankAccount: '1903888999',
        userBankName: 'CONG TY TNHH ABC',
        bankName: 'Vietcombank',
        corporate: 'Yes',
        sales: 'BLC-003',
        status: 'Active',
      },
    });
    updateCustomerApi.mockResolvedValue({
      customer: {
        ...mockCustomers[0],
        userBankName: 'CONG TY CO PHAN CONG NGHE VIETQR UPDATED',
      },
    });
  });

  it('renders customer list, VietQR bank filter SearchableSelect, customer type filter SearchableSelect, and table quick search', async () => {
    render(<CustomersPage />);

    expect(screen.getByRole('heading', { name: /Quản lý Khách hàng/i })).toBeInTheDocument();
    expect(
      screen.getByText(/Quản lý thông tin khách hàng và theo dõi dịch vụ triển khai/i)
    ).toBeInTheDocument();
    const createBtn = screen.getByRole('button', { name: /^Tạo mới$/i });
    expect(createBtn).toBeInTheDocument();
    expect(createBtn.textContent).toBe('Tạo mới');

    await waitFor(() => {
      expect(getCustomersApi).toHaveBeenCalledTimes(1);
      expect(getVietQRBanksApi).toHaveBeenCalledTimes(1);
      expect(getCustomerSalesOptionsApi).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByText('9624739579')).toBeInTheDocument();
    expect(screen.getByText('CONG TY CO PHAN CONG NGHE VIETQR')).toBeInTheDocument();
    expect(screen.getByText('VSO-001')).toBeInTheDocument();
    expect(screen.getByText('038123456789')).toBeInTheDocument();
    expect(screen.getByText('TRAN MINH DUC')).toBeInTheDocument();
    expect(screen.getByText('Tổ chức')).toBeInTheDocument();
    expect(screen.getByText('Cá nhân')).toBeInTheDocument();
    expect(screen.getAllByText('Linh Le').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Hiển thị 1 đến 2 trong tổng số 2 dòng/i)).toBeInTheDocument();

    // Filter by bank using SearchableSelect with quick search
    const bankFilterBtn = screen.getByRole('button', { name: /Lọc theo ngân hàng/i });
    fireEvent.click(bankFilterBtn);
    const bankSearchInput = screen.getByPlaceholderText(/Tìm nhanh ngân hàng/i);
    fireEvent.change(bankSearchInput, { target: { value: 'BIDV' } });
    const bidvOption = screen.getByRole('option', { name: /BIDV/i });
    fireEvent.click(bidvOption);

    await waitFor(() => {
      expect(getCustomersApi).toHaveBeenLastCalledWith(
        expect.objectContaining({
          bankName: 'BIDV',
          page: 1,
        })
      );
    });

    // Filter by customer type using SearchableSelect with quick search
    const typeFilterBtn = screen.getByRole('button', { name: /Lọc theo loại khách hàng/i });
    fireEvent.click(typeFilterBtn);
    const typeSearchInput = screen.getByPlaceholderText(/Tìm nhanh loại khách hàng/i);
    fireEvent.change(typeSearchInput, { target: { value: 'Tổ chức' } });
    fireEvent.click(screen.getByRole('option', { name: /Tổ chức/i }));

    await waitFor(() => {
      expect(getCustomersApi).toHaveBeenLastCalledWith(
        expect.objectContaining({
          bankName: 'BIDV',
          corporate: 'Yes',
          page: 1,
        })
      );
    });

    // Table quick search filters/searches customers
    const tableQuickSearch = screen.getByLabelText(/Tìm kiếm nhanh khách hàng trong bảng/i);
    fireEvent.change(tableQuickSearch, { target: { value: '9624739579' } });

    await waitFor(() => {
      expect(getCustomersApi).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: '9624739579',
        })
      );
    });
  });

  it('does not open Create modal when clicking Tạo mới (shows development info toast instead), and opens unified Chi tiết Khách hàng modal with all 6 sections when editing a row', async () => {
    render(<CustomersPage />);
    await screen.findByText('038123456789');

    // Clicking Tạo mới shows info toast and does not open any dialog
    fireEvent.click(screen.getByRole('button', { name: /^Tạo mới$/i }));
    expect(toast.info).toHaveBeenCalledWith(
      'Tính năng thêm mới khách hàng đang được phát triển.'
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Click Edit (<Pencil />) on individual customer TRAN MINH DUC (038123456789)
    const editDucBtn = screen.getByRole('button', {
      name: /Chỉnh sửa khách hàng TRAN MINH DUC/i,
    });
    fireEvent.click(editDucBtn);

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: /Chi tiết Khách hàng/i })
    ).toBeInTheDocument();

    // All 6 unified form sections from both screenshots are visible immediately
    expect(within(dialog).getByText('THÔNG TIN KHÁCH HÀNG')).toBeInTheDocument();
    expect(within(dialog).getByText('TÀI KHOẢN NGÂN HÀNG')).toBeInTheDocument();
    expect(within(dialog).getByText('DỊCH VỤ ĐANG SỬ DỤNG')).toBeInTheDocument();
    expect(within(dialog).getByText('THÔNG TIN NGƯỜI LIÊN HỆ')).toBeInTheDocument();
    expect(within(dialog).getByText('THÔNG TIN XUẤT HOÁ ĐƠN')).toBeInTheDocument();
    expect(within(dialog).getAllByText('(BẮT BUỘC CHO TỔ CHỨC)')).toHaveLength(2);
    expect(within(dialog).getByText('GHI CHÚ')).toBeInTheDocument();

    // Switch Loại khách hàng to Tổ chức via SearchableSelect
    const typeSelectBtn = within(dialog).getByRole('button', { name: /^Loại khách hàng$/i });
    fireEvent.click(typeSelectBtn);
    const typeQuickInput = within(dialog).getByPlaceholderText(/Tìm nhanh loại khách hàng/i);
    fireEvent.change(typeQuickInput, { target: { value: 'Tổ chức' } });
    fireEvent.click(within(dialog).getByRole('option', { name: /Tổ chức/i }));

    // Attempt submit without Họ và tên người liên hệ and Mã số thuế
    fireEvent.click(within(dialog).getByRole('button', { name: /^Cập nhật$/i }));

    expect(
      await within(dialog).findByText(
        /Họ và tên người liên hệ là bắt buộc đối với khách hàng Tổ chức/i
      )
    ).toBeInTheDocument();
    expect(updateCustomerApi).not.toHaveBeenCalled();

    // Fill Họ và tên người liên hệ, then test missing Mã số thuế
    fireEvent.change(within(dialog).getByLabelText(/Họ và tên người liên hệ/i), {
      target: { value: 'Lê Văn B' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /^Cập nhật$/i }));

    expect(
      await within(dialog).findByText(/Mã số thuế là bắt buộc đối với khách hàng Tổ chức/i)
    ).toBeInTheDocument();
    expect(updateCustomerApi).not.toHaveBeenCalled();

    // Fill remaining corporate fields & select bank/services
    const bankSelectBtn = within(dialog).getByRole('button', { name: /^Ngân hàng$/i });
    fireEvent.click(bankSelectBtn);
    const bankQuickInput = within(dialog).getByPlaceholderText(/Tìm nhanh ngân hàng/i);
    fireEvent.change(bankQuickInput, { target: { value: 'Vietcombank' } });
    fireEvent.click(within(dialog).getByRole('option', { name: /Vietcombank/i }));

    fireEvent.change(within(dialog).getByLabelText(/Mã số thuế/i), {
      target: { value: '0101234567' },
    });
    fireEvent.change(within(dialog).getByLabelText(/Tên công ty/i), {
      target: { value: 'CONG TY TNHH ABC' },
    });
    fireEvent.click(within(dialog).getByLabelText(/Đồng thời là người đại diện/i));
    fireEvent.click(within(dialog).getByLabelText('API'));

    fireEvent.click(within(dialog).getByRole('button', { name: /^Cập nhật$/i }));

    await waitFor(() => {
      expect(updateCustomerApi).toHaveBeenCalledWith(
        '038123456789',
        expect.objectContaining({
          bankAccount: '038123456789',
          bankName: 'Vietcombank',
          corporate: 'Yes',
          contactPerson: expect.objectContaining({
            name: 'Lê Văn B',
            isRepresentative: true,
          }),
          taxInfo: expect.objectContaining({
            taxCode: '0101234567',
            companyName: 'CONG TY TNHH ABC',
          }),
        })
      );
    });
  });

  it('opens View modal and Edit modal, switches to Phí - Thu phí placeholder tab, and submits updateCustomerApi', async () => {
    render(<CustomersPage />);
    await screen.findByText('9624739579');

    // Click View button (<Eye />)
    const viewBtn = screen.getByRole('button', {
      name: /Xem chi tiết khách hàng CONG TY CO PHAN CONG NGHE VIETQR/i,
    });
    fireEvent.click(viewBtn);

    let dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /Chi tiết Khách hàng/i })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Tên chủ tài khoản/i)).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: /^Cập nhật$/i })).not.toBeInTheDocument();

    // Close view modal
    fireEvent.click(within(dialog).getByRole('button', { name: /^Đóng$/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Click Edit button (<Pencil />)
    const editBtn = screen.getByRole('button', {
      name: /Chỉnh sửa khách hàng CONG TY CO PHAN CONG NGHE VIETQR/i,
    });
    fireEvent.click(editBtn);

    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /Chi tiết Khách hàng/i })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Tên chủ tài khoản/i)).not.toBeDisabled();

    // Switch to Tab 2: Phí - Thu phí
    fireEvent.click(within(dialog).getByRole('button', { name: /Phí - Thu phí/i }));
    expect(
      within(dialog).getByText(
        /Tính năng Phí - Thu phí đang được phát triển và sẽ cập nhật trong phiên bản tiếp theo/i
      )
    ).toBeInTheDocument();

    // Switch back to Tab 1: Thông tin KH
    fireEvent.click(within(dialog).getByRole('button', { name: /Thông tin KH/i }));

    fireEvent.change(within(dialog).getByLabelText(/Tên chủ tài khoản/i), {
      target: { value: 'CONG TY CO PHAN CONG NGHE VIETQR UPDATED' },
    });

    fireEvent.click(within(dialog).getByRole('button', { name: /^Cập nhật$/i }));

    await waitFor(() => {
      expect(updateCustomerApi).toHaveBeenCalledWith(
        '9624739579',
        expect.objectContaining({
          bankAccount: '9624739579',
          userBankName: 'CONG TY CO PHAN CONG NGHE VIETQR UPDATED',
          bankName: 'BIDV',
          corporate: 'Yes',
        })
      );
    });

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalled();
    });
  });
});
