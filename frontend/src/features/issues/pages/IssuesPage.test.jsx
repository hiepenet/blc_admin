import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import IssuesPage from './IssuesPage.jsx';
import { useAuth } from '../../../app/AuthContext.jsx';
import {
  getIssuesApi,
  getIssueByIdApi,
  createIssueApi,
  updateIssueApi,
  deleteIssueApi,
  uploadIssueImagesApi,
} from '../api/issuesApi.js';
import { getTaskTypesApi, getTaskEmployeesApi } from '../../tasks/api/tasksApi.js';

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

vi.mock('../api/issuesApi.js', () => ({
  getIssuesApi: vi.fn(),
  getIssueByIdApi: vi.fn(),
  createIssueApi: vi.fn(),
  updateIssueApi: vi.fn(),
  deleteIssueApi: vi.fn(),
  uploadIssueImagesApi: vi.fn(),
}));

vi.mock('../../tasks/api/tasksApi.js', () => ({
  getTaskTypesApi: vi.fn(),
  getTaskEmployeesApi: vi.fn(),
}));

const MOCK_TASK_TYPES = [
  { typeId: 'Core_1.0', typeName: 'Core 1.0', typeDescription: 'Hệ thống lõi 1.0' },
  { typeId: 'E_Invoice', typeName: 'Hoá đơn', typeDescription: 'Hoá đơn điện tử' },
  { typeId: 'Web', typeName: 'Web Portal', typeDescription: 'Cổng thông tin Web' },
];

const MOCK_EMPLOYEES = [
  { id: 'BLC-001', name: 'Thinh Nguyen', firstName: 'Thinh', dept: 'BoD', role: 'BoD' },
  { id: 'BLC-002', name: 'Hiệp Nguyễn', firstName: 'Hiệp', dept: 'IT', role: 'Dev' },
  { id: 'BLC-003', name: 'Duy Anh', firstName: 'Duy', dept: 'Sale', role: 'Sale' },
  { id: 'BLC-009', name: 'Nhân Viên Ngoài', firstName: 'Ngoài', dept: 'QA', role: 'Dev' },
];

const MOCK_STATUS_COUNTS = {
  all: 14,
  open: 5,
  inProgress: 4,
  resolved: 5,
};

const MOCK_MONTHLY_SYSTEM_COUNTS = {
  core: 4,
  eInvoice: 3,
  attendance: 2,
  mobileApp: 1,
  web: 4,
};

const MOCK_ISSUES = [
  {
    id: 'IBS202611230930A1B',
    title: 'Lỗi xuất hoá đơn VAT bị timeout',
    description: '<p>Khi xuất <strong>hơn 50 hoá đơn</strong> đồng thời hệ thống báo 504.</p>',
    system: 'E_Invoice',
    systemType: { typeId: 'E_Invoice', typeName: 'Hoá đơn' },
    severity: 'Critical',
    status: 'In_Progress',
    reporter: 'BLC-001',
    reporterUser: { id: 'BLC-001', name: 'Thinh Nguyen', firstName: 'Thinh' },
    reportedAt: '2026-11-23T02:30:00.000Z',
    assignee: 'BLC-002',
    assigneeUser: { id: 'BLC-002', name: 'Hiệp Nguyễn', firstName: 'Hiệp' },
    collaborators: ['BLC-003'],
    collaboratorUsers: [{ id: 'BLC-003', name: 'Duy Anh', firstName: 'Duy' }],
    supervisor: 'BLC-001',
    supervisorUser: { id: 'BLC-001', name: 'Thinh Nguyen', firstName: 'Thinh' },
    slaHours: 12,
    updatedAt: '2026-11-23T03:00:00.000Z',
    imageUrls: ['/api/v1/issues/uploads/proof-1.png'],
  },
  {
    id: 'IBS202611231015C2D',
    title: 'Sai màu nút đăng nhập trên Web',
    description: '<p>Nút đăng nhập bị lệch padding trên Safari.</p>',
    system: 'Web',
    systemType: { typeId: 'Web', typeName: 'Web Portal' },
    severity: 'Low',
    status: 'Open',
    reporter: 'BLC-002',
    reporterUser: { id: 'BLC-002', name: 'Hiệp Nguyễn', firstName: 'Hiệp' },
    reportedAt: '2026-11-23T03:15:00.000Z',
    assignee: 'BLC-002',
    assigneeUser: { id: 'BLC-002', name: 'Hiệp Nguyễn', firstName: 'Hiệp' },
    collaborators: [],
    collaboratorUsers: [],
    supervisor: null,
    supervisorUser: null,
    slaHours: 24,
    updatedAt: '2026-11-23T03:15:00.000Z',
    imageUrls: [],
  },
];

describe('IssuesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      user: MOCK_EMPLOYEES[0], // BoD
      isAuthenticated: true,
      isLoading: false,
    });

    getIssuesApi.mockResolvedValue({
      items: MOCK_ISSUES,
      meta: {
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
        statusCounts: MOCK_STATUS_COUNTS,
        monthlySystemCounts: MOCK_MONTHLY_SYSTEM_COUNTS,
      },
    });
    getTaskTypesApi.mockResolvedValue(MOCK_TASK_TYPES);
    getTaskEmployeesApi.mockResolvedValue(MOCK_EMPLOYEES);
    getIssueByIdApi.mockResolvedValue(MOCK_ISSUES[0]);
    uploadIssueImagesApi.mockResolvedValue(['/api/v1/issues/uploads/new.png']);
    createIssueApi.mockResolvedValue({
      issue: {
        ...MOCK_ISSUES[0],
        id: 'IBS202611231500XYZ',
        title: 'Lỗi không đồng bộ công nợ Core 1.0',
      },
      statusCounts: { all: 15, open: 6, inProgress: 4, resolved: 5 },
      monthlySystemCounts: { core: 5, eInvoice: 3, attendance: 2, mobileApp: 1, web: 4 },
    });
    updateIssueApi.mockResolvedValue({
      issue: {
        ...MOCK_ISSUES[0],
        status: 'Closed',
      },
      statusCounts: { all: 14, open: 5, inProgress: 3, resolved: 6 },
      monthlySystemCounts: MOCK_MONTHLY_SYSTEM_COUNTS,
    });
    deleteIssueApi.mockResolvedValue({
      message: 'Xóa sự cố thành công',
      id: MOCK_ISSUES[1].id,
      statusCounts: { all: 13, open: 4, inProgress: 4, resolved: 5 },
      monthlySystemCounts: { core: 4, eInvoice: 3, attendance: 2, mobileApp: 1, web: 3 },
    });
  });

  it('renders 3 KPI status cards, 5 monthly system cards, full-width table, and toggles card & mine filters', async () => {
    render(<IssuesPage />);

    expect(screen.getByRole('heading', { name: /Báo cáo lỗi & Sự cố/i })).toBeInTheDocument();
    expect(screen.getByText(/ISSUE PHÁT SINH THEO HỆ THỐNG \(THÁNG NÀY\)/i)).toBeInTheDocument();

    expect(await screen.findByText('IBS202611230930A1B')).toBeInTheDocument();
    // Description HTML is stripped to clean plain text preview
    expect(
      screen.getByText('Khi xuất hơn 50 hoá đơn đồng thời hệ thống báo 504.')
    ).toBeInTheDocument();

    // Full-width table-fixed layout without overflow-x-auto
    const table = screen.getByRole('table');
    expect(table).toHaveClass('w-full', 'table-fixed');
    expect(table.parentElement).toHaveClass('w-full', 'max-w-full', 'overflow-hidden');
    expect(table.parentElement).not.toHaveClass('overflow-x-auto');

    // Verify 3 KPI status cards
    const openCard = screen.getByRole('button', { name: /CHỜ XỬ LÝ \(OPEN\).*5/i });
    const inProgressCard = screen.getByRole('button', { name: /ĐANG XỬ LÝ \(IN PROGRESS\).*4/i });
    const resolvedCard = screen.getByRole('button', { name: /ĐÃ XỬ LÝ \(FIX\/CLOSED\).*5/i });
    expect(openCard).toBeInTheDocument();
    expect(inProgressCard).toBeInTheDocument();
    expect(resolvedCard).toBeInTheDocument();

    // Verify 5 monthly system cards
    const coreCard = screen.getByRole('button', { name: /CORE \(1\.0 & 2\.0\).*4/i });
    const invoiceCard = screen.getByRole('button', { name: /HOÁ ĐƠN.*3/i });
    expect(coreCard).toBeInTheDocument();
    expect(invoiceCard).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ĐIỂM DANH.*2/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /MOBILE APP.*1/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /WEB.*4/i })).toBeInTheDocument();

    // Click Open KPI card -> filters statusGroup='open'
    fireEvent.click(openCard);
    await waitFor(() => {
      expect(getIssuesApi).toHaveBeenCalledWith(
        expect.objectContaining({ statusGroup: 'open', page: 1 })
      );
    });

    // Click HOÁ ĐƠN card -> filters systemGroup='eInvoice'
    fireEvent.click(invoiceCard);
    await waitFor(() => {
      expect(getIssuesApi).toHaveBeenCalledWith(
        expect.objectContaining({ statusGroup: 'open', systemGroup: 'eInvoice', page: 1 })
      );
    });

    // Click Xóa bộ lọc -> resets both back to 'all'
    fireEvent.click(screen.getByRole('button', { name: /Xóa bộ lọc/i }));
    await waitFor(() => {
      expect(getIssuesApi).toHaveBeenLastCalledWith(
        expect.objectContaining({ statusGroup: 'all', systemGroup: 'all', page: 1 })
      );
    });

    // Toggle Issue của tôi
    const myIssuesCheckbox = screen.getByRole('checkbox', { name: /Issue của tôi/i });
    expect(myIssuesCheckbox).not.toBeChecked();
    fireEvent.click(myIssuesCheckbox);
    expect(myIssuesCheckbox).toBeChecked();
    await waitFor(() => {
      expect(getIssuesApi).toHaveBeenLastCalledWith(
        expect.objectContaining({ mine: true, page: 1 })
      );
    });
  });

  it('creates an issue with SearchableSelect system & assignee, submits createIssueApi, immediately updates KPIs, and shows toast.success', async () => {
    render(<IssuesPage />);
    await screen.findByText('IBS202611230930A1B');

    // Keep post-create refresh pending to prove instant KPI sync from createIssueApi
    getIssuesApi.mockImplementationOnce(() => new Promise(() => {}));

    fireEvent.click(screen.getByRole('button', { name: /Báo cáo lỗi/i }));
    const dialog = await screen.findByRole('dialog');

    fireEvent.change(within(dialog).getByLabelText(/Tiêu đề lỗi/i), {
      target: { value: 'Lỗi không đồng bộ công nợ Core 1.0' },
    });

    // Select Hệ thống - Hạng mục via SearchableSelect
    fireEvent.click(within(dialog).getByRole('button', { name: /Hệ thống - Hạng mục/i }));
    fireEvent.click(within(dialog).getByRole('option', { name: /Core 1\.0/i }));

    // Select Người xử lý via SearchableSelect
    fireEvent.click(within(dialog).getByRole('button', { name: /Người xử lý/i }));
    fireEvent.click(within(dialog).getByRole('option', { name: /Hiệp Nguyễn/i }));

    // Change severity to High
    fireEvent.change(within(dialog).getByLabelText(/Mức độ nghiêm trọng/i), {
      target: { value: 'High' },
    });

    fireEvent.click(within(dialog).getByRole('button', { name: /Gửi báo cáo lỗi/i }));

    await waitFor(() => {
      expect(createIssueApi).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Lỗi không đồng bộ công nợ Core 1.0',
          system: 'Core_1.0',
          severity: 'High',
          status: 'Open',
          assignee: 'BLC-002',
          slaHours: 24,
        }),
        { mine: false }
      );
      expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/Báo cáo lỗi mới thành công/i));
    });

    // Instant KPI update: Open 5 -> 6, Core 4 -> 5
    expect(screen.getByRole('button', { name: /CHỜ XỬ LÝ \(OPEN\).*6/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /CORE \(1\.0 & 2\.0\).*5/i })).toBeInTheDocument();
  });

  it('opens Update modal with 5-step stepper synced 2-way with Status dropdown and triggers confirmation dialog when closing', async () => {
    render(<IssuesPage />);
    const titleCell = await screen.findByText('Lỗi xuất hoá đơn VAT bị timeout');

    fireEvent.click(titleCell.closest('tr'));
    const dialog = await screen.findByRole('dialog');

    await waitFor(() => {
      expect(getIssueByIdApi).toHaveBeenCalledWith('IBS202611230930A1B');
      expect(
        within(dialog).getByDisplayValue('Lỗi xuất hoá đơn VAT bị timeout')
      ).toBeInTheDocument();
    });

    // Reporter metadata in header
    const reporterLabel = within(dialog).getByText(/Người tạo:/i);
    expect(reporterLabel).toBeInTheDocument();
    expect(within(reporterLabel.parentElement).getByText('Thinh Nguyen')).toBeInTheDocument();
    expect(within(dialog).getByText(/Ngày tạo:/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/09:30 - 23\/11\/2026/)).toBeInTheDocument();

    // 5-step stepper present & synced with status dropdown
    const stepper = within(dialog).getByRole('navigation', { name: /Tiến trình trạng thái Issue/i });
    const statusSelect = within(dialog).getByLabelText(/Trạng thái hiện tại/i);
    expect(statusSelect).toHaveValue('In_Progress');
    expect(
      within(stepper).getByRole('button', { name: /Trạng thái IN PROGRESS/i })
    ).toHaveAttribute('aria-current', 'step');

    // Clicking step REVIEW updates dropdown
    fireEvent.click(within(stepper).getByRole('button', { name: /Trạng thái REVIEW/i }));
    expect(statusSelect).toHaveValue('Review');
    expect(
      within(stepper).getByRole('button', { name: /Trạng thái REVIEW/i })
    ).toHaveAttribute('aria-current', 'step');

    // Changing dropdown to Closed updates stepper to CLOSED
    fireEvent.change(statusSelect, { target: { value: 'Closed' } });
    expect(
      within(stepper).getByRole('button', { name: /Trạng thái CLOSED/i })
    ).toHaveAttribute('aria-current', 'step');

    // Submit triggers confirmation modal before calling updateIssueApi
    fireEvent.click(within(dialog).getByRole('button', { name: /Lưu thay đổi/i }));

    const confirmHeading = await screen.findByRole('heading', { name: /Xác nhận đóng Issue/i });
    const confirmDialog = confirmHeading.closest('[role="dialog"]');
    expect(updateIssueApi).not.toHaveBeenCalled();

    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Xác nhận đóng/i }));

    await waitFor(() => {
      expect(updateIssueApi).toHaveBeenCalledWith(
        'IBS202611230930A1B',
        expect.objectContaining({ status: 'Closed' }),
        { mine: false }
      );
      expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/Cập nhật issue thành công/i));
    });
  });

  it('enforces read-only mode for unrelated non-BoD user (Eye instead of Pencil, no Delete, bottom-left notice, no Save button)', async () => {
    useAuth.mockReturnValue({
      user: MOCK_EMPLOYEES[3], // Unrelated Dev BLC-009
      isAuthenticated: true,
      isLoading: false,
    });

    render(<IssuesPage />);
    const row = (await screen.findByText('Lỗi xuất hoá đơn VAT bị timeout')).closest('tr');

    expect(within(row).queryByRole('button', { name: /Chỉnh sửa issue/i })).not.toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Xóa issue/i })).not.toBeInTheDocument();

    const viewBtn = within(row).getByRole('button', {
      name: /Xem chi tiết issue Lỗi xuất hoá đơn VAT bị timeout/i,
    });
    fireEvent.click(viewBtn);

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(
        within(dialog).getByDisplayValue('Lỗi xuất hoá đơn VAT bị timeout')
      ).toBeInTheDocument();
    });

    expect(within(dialog).getByRole('heading', { name: /Chi tiết Issue \/ Bug/i })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Tiêu đề lỗi/i)).toBeDisabled();
    expect(within(dialog).getByLabelText(/Trạng thái hiện tại/i)).toBeDisabled();
    expect(within(dialog).getByLabelText(/Mức độ nghiêm trọng/i)).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: /Lưu thay đổi/i })).not.toBeInTheDocument();
    expect(within(dialog).getByText(/\* Bạn chỉ có quyền xem issue này\./i)).toBeInTheDocument();
    expect(within(dialog).getAllByRole('button', { name: /^Đóng$/i }).length).toBeGreaterThanOrEqual(2);
  });

  it('locks Closed issues even for BoD (hides Edit & Delete, shows Eye, opens locked read-only modal)', async () => {
    const closedIssue = {
      ...MOCK_ISSUES[0],
      id: 'IBS202611200800LCK',
      title: 'Sự cố đã xử lý hoàn tất',
      status: 'Closed',
    };
    getIssuesApi.mockResolvedValue({
      items: [closedIssue],
      meta: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        statusCounts: { all: 1, open: 0, inProgress: 0, resolved: 1 },
        monthlySystemCounts: MOCK_MONTHLY_SYSTEM_COUNTS,
      },
    });
    getIssueByIdApi.mockResolvedValue(closedIssue);

    render(<IssuesPage />);
    const row = (await screen.findByText('Sự cố đã xử lý hoàn tất')).closest('tr');

    expect(within(row).queryByRole('button', { name: /Chỉnh sửa issue/i })).not.toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Xóa issue/i })).not.toBeInTheDocument();

    const viewBtn = within(row).getByRole('button', {
      name: /Xem chi tiết issue Sự cố đã xử lý hoàn tất/i,
    });
    fireEvent.click(viewBtn);

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getByText(/Đã đóng · Đã khóa/i)).toBeInTheDocument();
    });

    expect(within(dialog).getByLabelText(/Tiêu đề lỗi/i)).toBeDisabled();
    expect(within(dialog).getByLabelText(/Trạng thái hiện tại/i)).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: /Lưu thay đổi/i })).not.toBeInTheDocument();
    expect(
      within(dialog).getByText(/\* Issue đã đóng và bị khóa — bạn chỉ có quyền xem\./i)
    ).toBeInTheDocument();
  });

  it('deletes issue via confirmation modal, passes mine option, syncs KPIs, and shows toast.success', async () => {
    render(<IssuesPage />);
    await screen.findByText('IBS202611231015C2D');

    const targetRow = screen.getByText('Sai màu nút đăng nhập trên Web').closest('tr');
    const deleteBtn = within(targetRow).getByRole('button', {
      name: /Xóa issue Sai màu nút đăng nhập trên Web/i,
    });

    getIssuesApi.mockImplementationOnce(() => new Promise(() => {}));

    fireEvent.click(deleteBtn);
    expect(getIssueByIdApi).not.toHaveBeenCalled();

    const confirmDialog = await screen.findByRole('dialog');
    expect(within(confirmDialog).getByRole('heading', { name: /Xác nhận xóa sự cố/i })).toBeInTheDocument();

    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Xác nhận xóa/i }));

    await waitFor(() => {
      expect(deleteIssueApi).toHaveBeenCalledWith('IBS202611231015C2D', { mine: false });
      expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/Đã xóa issue thành công/i));
    });

    // Instant KPI sync after delete: Open 5 -> 4, Web 4 -> 3
    expect(screen.getByRole('button', { name: /CHỜ XỬ LÝ \(OPEN\).*4/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /WEB.*3/i })).toBeInTheDocument();
  });

  it('initializes from URL /issues?statusGroup=unresolved&mine=true, highlights Open & In Progress cards, displays unresolved filter chip, and clears back to all', async () => {
    render(
      <MemoryRouter initialEntries={['/issues?statusGroup=unresolved&mine=true']}>
        <IssuesPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(getIssuesApi).toHaveBeenCalledWith(
        expect.objectContaining({
          statusGroup: 'unresolved',
          mine: true,
          page: 1,
        })
      );
    });

    expect(screen.getByText(/Lỗi chưa xử lý/i)).toBeInTheDocument();
    const openCard = screen.getByRole('button', { name: /CHỜ XỬ LÝ \(OPEN\)/i });
    const inProgressCard = screen.getByRole('button', { name: /ĐANG XỬ LÝ \(IN PROGRESS\)/i });
    expect(openCard).toHaveAttribute('aria-pressed', 'true');
    expect(inProgressCard).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: /Xóa bộ lọc/i }));

    await waitFor(() => {
      expect(getIssuesApi).toHaveBeenLastCalledWith(
        expect.objectContaining({
          statusGroup: 'all',
          systemGroup: 'all',
          page: 1,
        })
      );
    });
  });
});
