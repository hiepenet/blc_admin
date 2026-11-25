import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import OffRequestsPage from './OffRequestsPage.jsx';
import { calculateClientEffectiveOffDays, formatOffDays } from '../constants/offRequestOptions.js';
import { useAuth } from '../../../app/AuthContext.jsx';
import {
  getOffRequestsApi,
  createOffRequestApi,
  approveOffRequestApi,
  rejectOffRequestApi,
  cancelOffRequestApi,
  getHolidaysApi,
  createHolidayApi,
  deleteHolidayApi,
} from '../api/offRequestsApi.js';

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

vi.mock('../api/offRequestsApi.js', () => ({
  getOffRequestsApi: vi.fn(),
  createOffRequestApi: vi.fn(),
  approveOffRequestApi: vi.fn(),
  rejectOffRequestApi: vi.fn(),
  cancelOffRequestApi: vi.fn(),
  getHolidaysApi: vi.fn(),
  createHolidayApi: vi.fn(),
  deleteHolidayApi: vi.fn(),
}));

const MOCK_HOLIDAYS = [
  {
    id: 'OFF202611270900ABC',
    name: 'Ngày nghỉ lễ công ty',
    fromDate: '2026-11-27',
    toDate: '2026-11-27',
    createdBy: 'BLC-001',
    createdAt: '2026-11-20T02:00:00.000Z',
  },
];

const MOCK_ITEMS = [
  {
    offId: '20261125093012AAA',
    userId: 'BLC-002',
    deptId: 'IT',
    offFromDatetime: '2026-11-26T00:00:00.000Z',
    offToDatetime: '2026-11-26T00:00:00.000Z',
    offDatetime: 'Morning',
    offType: 'Nghỉ phép',
    reason: 'Khám chữa bệnh',
    createdBy: 'BLC-002',
    createdAt: '2026-11-25T02:30:12.000Z',
    status: 'Waiting',
    approvedBy: null,
    approvedAt: null,
    effectiveDays: 0.5,
    requiresBoDApproval: false,
    canApprove: true,
    canCancel: false,
    requesterUser: {
      id: 'BLC-002',
      name: 'Nguyễn Hoàng Hiệp',
      firstName: 'Hiệp',
      dept: 'IT',
      role: 'Dev',
    },
    approverUser: null,
  },
  {
    offId: '20261125093500BBB',
    userId: 'BLC-003',
    deptId: 'IT',
    offFromDatetime: '2026-11-30T00:00:00.000Z',
    offToDatetime: '2026-12-02T00:00:00.000Z',
    offDatetime: 'Multi',
    offType: 'Nghỉ phép',
    reason: 'Việc cá nhân/gia đình',
    createdBy: 'BLC-003',
    createdAt: '2026-11-25T02:35:00.000Z',
    status: 'Waiting',
    approvedBy: null,
    approvedAt: null,
    effectiveDays: 3,
    requiresBoDApproval: true,
    canApprove: false,
    canCancel: false,
    requesterUser: {
      id: 'BLC-003',
      name: 'Đào Xuân Trường',
      firstName: 'Trường',
      dept: 'IT',
      role: 'Dev',
    },
    approverUser: null,
  },
  {
    offId: '20261125094000CCC',
    userId: 'BLC-010',
    deptId: 'IT',
    offFromDatetime: '2026-11-26T00:00:00.000Z',
    offToDatetime: '2026-11-26T00:00:00.000Z',
    offDatetime: 'Full',
    offType: 'Nghỉ phép',
    reason: 'Khác: Giải quyết giấy tờ nhà đất',
    createdBy: 'BLC-010',
    createdAt: '2026-11-25T02:40:00.000Z',
    status: 'Waiting',
    approvedBy: null,
    approvedAt: null,
    effectiveDays: 1,
    requiresBoDApproval: false,
    canApprove: false,
    canCancel: true,
    requesterUser: {
      id: 'BLC-010',
      name: 'Lê Quản Lý IT',
      firstName: 'Lê',
      dept: 'IT',
      role: 'Manager',
    },
    approverUser: null,
  },
];

const MOCK_RESPONSE = {
  success: true,
  data: {
    items: MOCK_ITEMS,
    leaveSummary: {
      usedThisYear: 1.5,
      maxOffDays: 12,
      usedThisMonth: 0.5,
      pendingThisYear: 1,
    },
    holidays: MOCK_HOLIDAYS,
  },
  meta: {
    page: 1,
    limit: 10,
    total: 3,
    totalPages: 1,
  },
};

function renderOffRequestsPage(initialEntry = '/off-requests') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <OffRequestsPage />
    </MemoryRouter>
  );
}

describe('offRequestOptions pure helpers', () => {
  it('computes effective off days subtracting Saturday, Sunday, and overlapping holidays without double subtraction', () => {
    const overlappingHolidays = [
      { fromDate: '2026-11-27', toDate: '2026-11-29' }, // Fri 27, Sat 28, Sun 29
      { fromDate: '2026-11-27', toDate: '2026-11-28' }, // overlaps Fri 27 & Sat 28
    ];

    // Thu 26/11/2026 -> Mon 30/11/2026:
    // Thu 26 (working), Fri 27 (holiday), Sat 28 (weekend+holiday), Sun 29 (weekend+holiday), Mon 30 (working) => 2 working days
    expect(
      calculateClientEffectiveOffDays(
        {
          offDatetime: 'Multi',
          fromDate: '2026-11-26',
          toDate: '2026-11-30',
        },
        overlappingHolidays
      )
    ).toBe(2);

    // Single day Morning on working day Thu 26/11/2026 => 0.5
    expect(
      calculateClientEffectiveOffDays(
        { offDatetime: 'Morning', fromDate: '2026-11-26' },
        overlappingHolidays
      )
    ).toBe(0.5);

    // Single day Full on holiday Fri 27/11/2026 => 0
    expect(
      calculateClientEffectiveOffDays(
        { offDatetime: 'Full', fromDate: '2026-11-27' },
        overlappingHolidays
      )
    ).toBe(0);

    // Single day Afternoon on Saturday 28/11/2026 => 0
    expect(
      calculateClientEffectiveOffDays(
        { offDatetime: 'Afternoon', fromDate: '2026-11-28' },
        overlappingHolidays
      )
    ).toBe(0);

    expect(formatOffDays(0)).toBe('0');
    expect(formatOffDays(0.5)).toBe('0.5');
    expect(formatOffDays(1)).toBe('1');
    expect(formatOffDays(1.5)).toBe('1.5');
  });
});

describe('OffRequestsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      user: {
        id: 'BLC-010',
        name: 'Lê Quản Lý IT',
        firstName: 'Lê',
        role: 'Manager',
        dept: 'IT',
      },
      isAuthenticated: true,
      isLoading: false,
    });
    getOffRequestsApi.mockResolvedValue(MOCK_RESPONSE);
    getHolidaysApi.mockResolvedValue(MOCK_HOLIDAYS);
  });

  it('renders leave summary card, status filter, and table with RBAC actions for Manager (< 2 days approvable, >= 2 days waiting for BoD, own request cancellable)', async () => {
    renderOffRequestsPage();

    expect(
      await screen.findByRole('heading', { name: /Yêu cầu - Đề nghị/i })
    ).toBeInTheDocument();
    expect(screen.getByText('1.5 / 12 ngày')).toBeInTheDocument();
    expect(screen.getByText('Đã nghỉ trong tháng: 0.5 ngày')).toBeInTheDocument();

    // Manager does not see BoD-only Lịch nghỉ lễ button
    expect(screen.queryByRole('button', { name: /Lịch nghỉ lễ/i })).not.toBeInTheDocument();

    // Row 1: 0.5 day request by Dev -> Manager sees Duyệt and Từ chối buttons
    const approveBtn = screen.getByRole('button', {
      name: /Phê duyệt yêu cầu của Nguyễn Hoàng Hiệp/i,
    });
    const rejectBtn = screen.getByRole('button', {
      name: /Từ chối yêu cầu của Nguyễn Hoàng Hiệp/i,
    });
    expect(approveBtn).toBeInTheDocument();
    expect(rejectBtn).toBeInTheDocument();
    expect(screen.getByText('Buổi sáng (0.5 ngày)')).toBeInTheDocument();

    // Row 2: 3 days request by Dev -> Manager cannot approve, sees static Chờ BoD duyệt badge
    expect(screen.getByText('Nhiều ngày (3 ngày)')).toBeInTheDocument();
    expect(screen.getByText('Chờ BoD duyệt')).toBeInTheDocument();

    // Row 3: Manager's own 1 day request -> Manager sees Huỷ button
    const cancelBtn = screen.getByRole('button', {
      name: /Huỷ yêu cầu nghỉ phép/i,
    });
    expect(cancelBtn).toBeInTheDocument();
  });

  it('calls approveOffRequestApi, rejectOffRequestApi, and cancelOffRequestApi when clicking action buttons', async () => {
    approveOffRequestApi.mockResolvedValueOnce({ request: { offId: '20261125093012AAA', status: 'Approved' } });
    rejectOffRequestApi.mockResolvedValueOnce({ request: { offId: '20261125093012AAA', status: 'Reject' } });
    cancelOffRequestApi.mockResolvedValueOnce({ request: { offId: '20261125094000CCC', status: 'Delete' } });

    renderOffRequestsPage();

    const approveBtn = await screen.findByRole('button', {
      name: /Phê duyệt yêu cầu của Nguyễn Hoàng Hiệp/i,
    });
    fireEvent.click(approveBtn);

    await waitFor(() => {
      expect(approveOffRequestApi).toHaveBeenCalledWith('20261125093012AAA');
      expect(toast.success).toHaveBeenCalled();
    });

    const rejectBtn = screen.getByRole('button', {
      name: /Từ chối yêu cầu của Nguyễn Hoàng Hiệp/i,
    });
    fireEvent.click(rejectBtn);

    await waitFor(() => {
      expect(rejectOffRequestApi).toHaveBeenCalledWith('20261125093012AAA');
    });

    const cancelBtn = screen.getByRole('button', {
      name: /Huỷ yêu cầu nghỉ phép/i,
    });
    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(cancelOffRequestApi).toHaveBeenCalledWith('20261125094000CCC');
    });
  });

  it('filters by status dropdown and syncs with URL search params', async () => {
    renderOffRequestsPage('/off-requests?status=Waiting');

    const statusSelect = await screen.findByRole('combobox', { name: /Trạng thái duyệt/i });
    expect(statusSelect).toHaveValue('Waiting');
    expect(getOffRequestsApi).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'Waiting' })
    );

    fireEvent.change(statusSelect, { target: { value: 'Approved' } });

    await waitFor(() => {
      expect(getOffRequestsApi).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'Approved' })
      );
    });
  });

  it('opens CreateOffRequestModal, previews effective days and approval routing, reveals custom reason when Khác is selected, and submits payload', async () => {
    createOffRequestApi.mockResolvedValueOnce({
      request: { offId: '20261125100000NEW' },
      leaveSummary: { usedThisYear: 1.5, maxOffDays: 12, usedThisMonth: 0.5 },
    });

    renderOffRequestsPage();

    const createBtn = await screen.findByRole('button', { name: /^Tạo yêu cầu$/i });
    expect(createBtn.textContent).toBe('Tạo yêu cầu');
    fireEvent.click(createBtn);

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('heading', { name: /Tạo yêu cầu mới/i })
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Quỹ phép của bạn: Bạn đã nghỉ 1.5 \/ 12 ngày\./i)
    ).toBeInTheDocument();

    // Switch type to Multi
    const typeSelect = within(dialog).getByLabelText(/Loại thời gian/i);
    fireEvent.change(typeSelect, { target: { value: 'Multi' } });

    const fromInput = within(dialog).getByLabelText(/Từ ngày/i);
    const toInput = within(dialog).getByLabelText(/Đến ngày/i);

    // 26/11/2026 (Thu) to 30/11/2026 (Mon) with 27/11/2026 as holiday in MOCK_HOLIDAYS => 2 working days
    fireEvent.change(fromInput, { target: { value: '26/11/2026' } });
    fireEvent.change(toInput, { target: { value: '30/11/2026' } });

    expect(
      within(dialog).getByText(/Số ngày nghỉ tính phép: 2 ngày/i)
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Cần BoD phê duyệt \(>= 2 ngày\)/i)
    ).toBeInTheDocument();

    // Select reason 'Khác' -> shows Chi tiết lý do *
    const reasonSelect = within(dialog).getByLabelText(/Lý do nghỉ/i);
    fireEvent.change(reasonSelect, { target: { value: 'Khác' } });

    const customReasonInput = within(dialog).getByPlaceholderText(
      /Nhập lý do nghỉ cụ thể\.\.\./i
    );
    fireEvent.change(customReasonInput, {
      target: { value: 'Đưa người nhà đi khám bệnh' },
    });

    const submitBtn = within(dialog).getByRole('button', { name: /Gửi yêu cầu/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(createOffRequestApi).toHaveBeenCalledWith({
        offDatetime: 'Multi',
        fromDate: '2026-11-26',
        toDate: '2026-11-30',
        reasonCategory: 'Khác',
        customReason: 'Đưa người nhà đi khám bệnh',
      });
      expect(toast.success).toHaveBeenCalled();
    });
  });

  it('shows Lịch nghỉ lễ button for BoD and allows adding and deleting a holiday in HolidaySettingsModal', async () => {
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

    createHolidayApi.mockResolvedValueOnce({
      holiday: {
        id: 'OFF202612300900NEW',
        name: 'Tết Dương lịch',
        fromDate: '2027-01-01',
        toDate: '2027-01-01',
      },
    });
    deleteHolidayApi.mockResolvedValueOnce({ deleted: true });

    renderOffRequestsPage();

    const holidayBtn = await screen.findByRole('button', { name: /Lịch nghỉ lễ/i });
    fireEvent.click(holidayBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Ngày nghỉ lễ công ty')).toBeInTheDocument();

    const nameInput = within(dialog).getByLabelText(/Tên kỳ nghỉ lễ/i);
    const fromInput = within(dialog).getByLabelText(/Từ ngày/i);
    const toInput = within(dialog).getByLabelText(/Đến ngày/i);

    fireEvent.change(nameInput, { target: { value: 'Tết Dương lịch' } });
    fireEvent.change(fromInput, { target: { value: '01/01/2027' } });
    fireEvent.change(toInput, { target: { value: '01/01/2027' } });

    const addBtn = within(dialog).getByRole('button', { name: /Thêm kỳ nghỉ/i });
    fireEvent.click(addBtn);

    await waitFor(() => {
      expect(createHolidayApi).toHaveBeenCalledWith({
        name: 'Tết Dương lịch',
        fromDate: '2027-01-01',
        toDate: '2027-01-01',
      });
      expect(toast.success).toHaveBeenCalled();
    });

    const deleteBtn = within(dialog).getByRole('button', {
      name: /Xóa kỳ nghỉ Ngày nghỉ lễ công ty/i,
    });
    fireEvent.click(deleteBtn);

    await waitFor(() => {
      expect(deleteHolidayApi).toHaveBeenCalledWith('OFF202611270900ABC');
    });
  });
});
