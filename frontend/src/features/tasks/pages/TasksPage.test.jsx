import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import TasksPage from './TasksPage.jsx';
import {
  configureToastDurations,
  TOAST_SUCCESS_DURATION_MS,
  TOAST_ERROR_DURATION_MS,
} from '../../../utils/toastConfig.js';
import { useAuth } from '../../../app/AuthContext.jsx';
import {
  getTodayVNYmd,
  addDaysToYmd,
  formatYmdToDMY,
  TASK_DEPT_OPTIONS,
  isTopWorkloadBoDUser,
} from '../constants/taskOptions.js';
import {
  getTasksApi,
  getTaskTypesApi,
  getTaskEmployeesApi,
  getTaskByIdApi,
  createTaskApi,
  updateTaskApi,
  deleteTaskApi,
} from '../api/tasksApi.js';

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

vi.mock('../api/tasksApi.js', () => ({
  getTasksApi: vi.fn(),
  getTaskTypesApi: vi.fn(),
  getTaskEmployeesApi: vi.fn(),
  getTaskByIdApi: vi.fn(),
  createTaskApi: vi.fn(),
  updateTaskApi: vi.fn(),
  deleteTaskApi: vi.fn(),
}));

const MOCK_TASK_TYPES = [
  { typeId: '1', typeName: 'Hoá đơn', typeDescription: 'Xuất hoá đơn VAT', typePriority: 'P1' },
  { typeId: '2', typeName: 'Triển khai hệ thống', typeDescription: 'Deploy prod', typePriority: 'P0' },
  { typeId: '3', typeName: 'Hỗ trợ khách hàng', typeDescription: 'CSKH', typePriority: 'P1' },
];

const MOCK_EMPLOYEES = [
  { id: 'BLC-001', name: 'Thinh Nguyen', firstName: 'Thinh', dept: 'BoD', role: 'BoD' },
  { id: 'BLC-002', name: 'Hiệp Nguyễn', firstName: 'Hiệp', dept: 'IT', role: 'Dev' },
  { id: 'BLC-003', name: 'Duy Anh', firstName: 'Duy', dept: 'Sale', role: 'Sale' },
  { id: 'BLC-004', name: 'Trường Đào', firstName: 'Trường', dept: 'IT', role: 'Manager' },
];

const MOCK_TASKS = [
  {
    id: 'TSK202605020907D9K',
    title: 'Tích hợp cổng thanh toán QR',
    description: 'Hoàn thiện webhook thanh toán',
    type: '2',
    taskType: { typeId: '2', typeName: 'Triển khai hệ thống', typePriority: 'P0' },
    priority: 'Urgent',
    status: 'In_Progress',
    assignee: 'BLC-002',
    assigneeUser: { id: 'BLC-002', name: 'Hiệp Nguyễn', firstName: 'Hiệp' },
    createdBy: 'BLC-001',
    creatorUser: { id: 'BLC-001', name: 'Thinh Nguyen', firstName: 'Thinh' },
    collaborators: ['BLC-003', 'BLC-004'],
    collaboratorUsers: [
      { id: 'BLC-003', name: 'Duy Anh', firstName: 'Duy' },
      { id: 'BLC-004', name: 'Trường Đào', firstName: 'Trường' },
    ],
    supervisor: 'BLC-001',
    supervisorUser: { id: 'BLC-001', name: 'Thinh Nguyen', firstName: 'Thinh' },
    createdAt: '2026-05-02T02:07:00.000Z',
    updatedAt: '2026-05-02T03:00:00.000Z',
    accepted: true,
    startDate: '2026-05-02T00:00:00.000Z',
    deadline: '2026-05-05T00:00:00.000Z',
    duration: 16,
    progress: 60,
  },
  {
    id: 'TSK202605031120ABC',
    title: 'Kiểm tra xuất hoá đơn tháng 5',
    description: 'Đối soát số liệu',
    type: '1',
    taskType: { typeId: '1', typeName: 'Hoá đơn', typePriority: 'P1' },
    priority: 'Medium',
    status: 'To_Do',
    assignee: 'BLC-003',
    assigneeUser: { id: 'BLC-003', name: 'Duy Anh', firstName: 'Duy' },
    createdBy: 'BLC-002',
    creatorUser: { id: 'BLC-002', name: 'Hiệp Nguyễn', firstName: 'Hiệp' },
    collaborators: [],
    collaboratorUsers: [],
    supervisor: null,
    supervisorUser: null,
    createdAt: '2026-05-03T04:20:00.000Z',
    updatedAt: '2026-05-03T04:20:00.000Z',
    accepted: false,
    startDate: '2026-05-03T00:00:00.000Z',
    deadline: '2026-05-10T00:00:00.000Z',
    duration: 4,
    progress: 0,
  },
];

const MOCK_COUNTS = {
  all: 12,
  urgentDue: 4,
  inProgress: 5,
  pending: 3,
  completed: 4,
};

describe('TasksPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({
      user: MOCK_EMPLOYEES[0], // BoD
      isAuthenticated: true,
      isLoading: false,
    });

    getTasksApi.mockResolvedValue({
      items: MOCK_TASKS,
      meta: {
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
        counts: MOCK_COUNTS,
      },
    });
    getTaskTypesApi.mockResolvedValue(MOCK_TASK_TYPES);
    getTaskEmployeesApi.mockResolvedValue(MOCK_EMPLOYEES);
    getTaskByIdApi.mockResolvedValue(MOCK_TASKS[0]);
    createTaskApi.mockResolvedValue({
      task: {
        ...MOCK_TASKS[1],
        id: 'TSK202605051000XYZ',
        title: 'Tạo hoá đơn khách hàng A',
      },
      counts: {
        all: 13,
        urgentDue: 5,
        inProgress: 6,
        pending: 3,
        completed: 4,
      },
    });
    updateTaskApi.mockResolvedValue({
      task: {
        ...MOCK_TASKS[0],
        title: 'Tích hợp cổng thanh toán QR v2',
        progress: 100,
        status: 'Completed',
      },
      counts: {
        all: 12,
        urgentDue: 3,
        inProgress: 4,
        pending: 3,
        completed: 5,
      },
    });
    deleteTaskApi.mockResolvedValue({
      message: 'Xóa công việc thành công',
      id: MOCK_TASKS[1].id,
      counts: {
        all: 11,
        urgentDue: 4,
        inProgress: 5,
        pending: 2,
        completed: 4,
      },
    });
  });

  it('renders header, 5 tabs with live counts, tasks list, and switches tabs calling getTasksApi', async () => {
    render(<TasksPage />);

    expect(screen.getByRole('heading', { name: /Danh sách công việc/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tạo công việc/i })).toBeInTheDocument();

    expect(await screen.findByText('TSK202605020907D9K')).toBeInTheDocument();
    expect(screen.getByText('Tích hợp cổng thanh toán QR')).toBeInTheDocument();
    expect(screen.getByText('Duy Anh, Trường Đào')).toBeInTheDocument();

    const tablist = screen.getByRole('tablist');
    expect(within(tablist).getByRole('tab', { name: /Toàn bộ.*12/i })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: /Gấp - Đến hạn.*4/i })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: /Đang làm.*5/i })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: /Chờ xử lý.*3/i })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: /Hoàn thành.*4/i })).toBeInTheDocument();

    fireEvent.click(within(tablist).getByRole('tab', { name: /Gấp - Đến hạn/i }));
    await waitFor(() => {
      expect(getTasksApi).toHaveBeenCalledWith(
        expect.objectContaining({
          tab: 'urgentDue',
          page: 1,
        })
      );
    });

    fireEvent.click(within(tablist).getByRole('tab', { name: /Đang làm/i }));
    await waitFor(() => {
      expect(getTasksApi).toHaveBeenCalledWith(
        expect.objectContaining({
          tab: 'inProgress',
          page: 1,
        })
      );
    });
  });

  it('opens Create Task modal with only Draft/To_Do statuses and disabled 0% progress slider, supports searchable dropdowns, and submits createTaskApi', async () => {
    render(<TasksPage />);
    await screen.findByText('TSK202605020907D9K');

    fireEvent.click(screen.getByRole('button', { name: /Tạo công việc/i }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /Tạo công việc mới/i })).toBeInTheDocument();

    // Verify 4 priority options
    const prioritySelect = within(dialog).getByLabelText(/Độ ưu tiên/i);
    expect(within(prioritySelect).getByRole('option', { name: /Thấp/i })).toBeInTheDocument();
    expect(within(prioritySelect).getByRole('option', { name: /Trung bình/i })).toBeInTheDocument();
    expect(within(prioritySelect).getByRole('option', { name: /Cao/i })).toBeInTheDocument();
    expect(within(prioritySelect).getByRole('option', { name: /Khẩn cấp/i })).toBeInTheDocument();

    // In Create mode: status only allows Draft & To_Do, progress slider is locked at 0%
    const statusSelect = within(dialog).getByLabelText(/Trạng thái hiện tại/i);
    const progressSlider = within(dialog).getByLabelText(/Tiến độ/i);

    expect(statusSelect).toHaveValue('To_Do');
    expect(within(statusSelect).getByRole('option', { name: /Draft \(Nháp\)/i })).toBeInTheDocument();
    expect(within(statusSelect).getByRole('option', { name: /To Do \(Chờ duyệt\)/i })).toBeInTheDocument();
    expect(within(statusSelect).queryByRole('option', { name: /In Progress/i })).not.toBeInTheDocument();
    expect(within(statusSelect).queryByRole('option', { name: /Completed/i })).not.toBeInTheDocument();

    expect(progressSlider).toBeDisabled();
    expect(progressSlider).toHaveValue('0');
    expect(
      within(dialog).getByText(/Tiến độ sẽ mở khóa sau khi công việc được phê duyệt/i)
    ).toBeInTheDocument();

    // Switch status to Draft and back to To_Do -> progress remains 0%
    fireEvent.change(statusSelect, { target: { value: 'Draft' } });
    expect(statusSelect).toHaveValue('Draft');
    expect(progressSlider).toHaveValue('0');

    fireEvent.change(statusSelect, { target: { value: 'To_Do' } });
    expect(statusSelect).toHaveValue('To_Do');
    expect(progressSlider).toHaveValue('0');

    // Fill title
    fireEvent.change(within(dialog).getByLabelText(/Tiêu đề công việc/i), {
      target: { value: 'Tạo hoá đơn khách hàng A' },
    });

    // Select Loại công việc via searchable filter ("hoa don" -> "Hoá đơn")
    fireEvent.click(within(dialog).getByRole('button', { name: /Loại công việc/i }));
    fireEvent.change(within(dialog).getByPlaceholderText(/Tìm.*loại công việc/i), {
      target: { value: 'hoa don' },
    });
    fireEvent.click(within(dialog).getByRole('option', { name: /Hoá đơn/i }));

    // Select Priority High
    fireEvent.change(prioritySelect, { target: { value: 'High' } });

    // Select Người phối hợp via multi-searchable filter
    fireEvent.click(within(dialog).getByRole('button', { name: /Người phối hợp/i }));
    fireEvent.change(within(dialog).getByPlaceholderText(/Tìm.*người phối hợp/i), {
      target: { value: 'hiep' },
    });
    fireEvent.click(within(dialog).getByRole('option', { name: /Hiệp Nguyễn/i }));
    fireEvent.keyDown(document, { key: 'Escape' });

    // Submit form
    fireEvent.click(within(dialog).getByRole('button', { name: /Lưu công việc/i }));

    await waitFor(() => {
      expect(createTaskApi).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Tạo hoá đơn khách hàng A',
          type: '1',
          priority: 'High',
          status: 'To_Do',
          progress: 0,
          collaborators: ['BLC-002'],
        }),
        { mine: false }
      );
      expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/Tạo công việc/i));
    });

    await waitFor(() => {
      expect(getTasksApi).toHaveBeenCalledTimes(2);
    });
  });

  it('clicks an In_Progress task row to open Update Task modal, supports 2-way progress/status sync (0%..99% stays In_Progress, 100% Completed, Completed -> In_Progress resets to 0%), and submits updateTaskApi', async () => {
    render(<TasksPage />);
    const titleCell = await screen.findByText('Tích hợp cổng thanh toán QR');

    fireEvent.click(titleCell.closest('tr'));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /Cập nhật công việc/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(getTaskByIdApi).toHaveBeenCalledWith('TSK202605020907D9K');
      expect(within(dialog).getByDisplayValue('Tích hợp cổng thanh toán QR')).toBeInTheDocument();
    });

    // Creator metadata shown in header
    const creatorLabel = within(dialog).getByText(/Người tạo:/i);
    expect(creatorLabel).toBeInTheDocument();
    expect(within(creatorLabel.parentElement).getByText('Thinh Nguyen')).toBeInTheDocument();
    expect(within(dialog).getByText(/Ngày tạo:/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/02\/05\/2026/)).toBeInTheDocument();

    // Status dropdown for In_Progress task only contains In_Progress and Completed
    const statusSelect = within(dialog).getByLabelText(/Trạng thái hiện tại/i);
    const progressSlider = within(dialog).getByLabelText(/Tiến độ/i);
    expect(progressSlider).not.toBeDisabled();
    expect(within(statusSelect).getByRole('option', { name: /In Progress/i })).toBeInTheDocument();
    expect(within(statusSelect).getByRole('option', { name: /Completed/i })).toBeInTheDocument();
    expect(within(statusSelect).queryByRole('option', { name: /Draft/i })).not.toBeInTheDocument();
    expect(within(statusSelect).queryByRole('option', { name: /To Do/i })).not.toBeInTheDocument();

    // Drag slider to 0 -> stays In_Progress (never downgrades approved task to To_Do)
    fireEvent.change(progressSlider, { target: { value: '0' } });
    expect(statusSelect).toHaveValue('In_Progress');
    expect(progressSlider).toHaveValue('0');

    // Drag slider to 40 -> stays In_Progress
    fireEvent.change(progressSlider, { target: { value: '40' } });
    expect(statusSelect).toHaveValue('In_Progress');

    // Switch status to Completed -> progress jumps to 100
    fireEvent.change(statusSelect, { target: { value: 'Completed' } });
    expect(progressSlider).toHaveValue('100');

    // Switch status from Completed back to In_Progress -> progress resets to 0%
    fireEvent.change(statusSelect, { target: { value: 'In_Progress' } });
    expect(progressSlider).toHaveValue('0');

    // Update title & set progress to 100 (syncs to Completed -> triggers confirmation dialog)
    fireEvent.change(within(dialog).getByLabelText(/Tiêu đề công việc/i), {
      target: { value: 'Tích hợp cổng thanh toán QR v2' },
    });
    fireEvent.change(progressSlider, {
      target: { value: '100' },
    });
    expect(statusSelect).toHaveValue('Completed');

    fireEvent.click(within(dialog).getByRole('button', { name: /Lưu công việc/i }));

    // Confirm 100% completion dialog must appear before calling updateTaskApi
    const confirmHeading = await screen.findByRole('heading', {
      name: /Xác nhận hoàn thành công việc \(100%\)/i,
    });
    const confirmDialog = confirmHeading.closest('[role="dialog"]');
    expect(updateTaskApi).not.toHaveBeenCalled();

    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Xác nhận hoàn thành/i }));

    await waitFor(() => {
      expect(updateTaskApi).toHaveBeenCalledWith(
        'TSK202605020907D9K',
        expect.objectContaining({
          title: 'Tích hợp cổng thanh toán QR v2',
          status: 'Completed',
          progress: 100,
        }),
        { mine: false }
      );
      expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/Cập nhật công việc/i));
    });
  });

  it('enforces delete button visibility on editable tasks (BoD sees all editable; Dev sees ONLY own createdBy editable rows; To_Do pending approval is locked for everyone) and stops propagation on delete click', async () => {
    const draftTaskByDev = {
      ...MOCK_TASKS[1],
      id: 'TSK_DRAFT_DEV',
      title: 'Bản nháp đối soát của Dev',
      status: 'Draft',
      accepted: false,
      createdBy: 'BLC-002',
    };
    getTasksApi.mockResolvedValue({
      items: [MOCK_TASKS[0], MOCK_TASKS[1], draftTaskByDev],
      meta: {
        page: 1,
        limit: 10,
        total: 3,
        totalPages: 1,
        counts: MOCK_COUNTS,
      },
    });
    deleteTaskApi.mockResolvedValue({
      message: 'Xóa công việc thành công',
      id: 'TSK_DRAFT_DEV',
      counts: {
        all: 11,
        urgentDue: 4,
        inProgress: 5,
        pending: 2,
        completed: 4,
      },
    });

    // 1. BoD sees delete button on In_Progress (row 1) and Draft (row 3), but NOT on To_Do pending approval (row 2)
    const { unmount } = render(<TasksPage />);
    await screen.findByText('TSK202605020907D9K');

    const bodRowInProgress = screen.getByText('Tích hợp cổng thanh toán QR').closest('tr');
    const bodRowToDo = screen.getByText('Kiểm tra xuất hoá đơn tháng 5').closest('tr');
    const bodRowDraft = screen.getByText('Bản nháp đối soát của Dev').closest('tr');
    expect(within(bodRowInProgress).getByRole('button', { name: /Xóa công việc/i })).toBeInTheDocument();
    expect(within(bodRowDraft).getByRole('button', { name: /Xóa công việc/i })).toBeInTheDocument();
    expect(within(bodRowToDo).queryByRole('button', { name: /Xóa công việc/i })).not.toBeInTheDocument();
    expect(within(bodRowToDo).queryByRole('button', { name: /Chỉnh sửa công việc/i })).not.toBeInTheDocument();
    expect(
      within(bodRowToDo).getByRole('button', {
        name: /Xem chi tiết công việc Kiểm tra xuất hoá đơn tháng 5/i,
      })
    ).toBeInTheDocument();
    unmount();

    // 2. Dev (BLC-002) sees delete button ONLY on own editable Draft task, NOT on BoD's In_Progress task or To_Do pending task
    useAuth.mockReturnValue({
      user: MOCK_EMPLOYEES[1], // Dev BLC-002
      isAuthenticated: true,
      isLoading: false,
    });

    render(<TasksPage />);
    await screen.findByText('TSK202605020907D9K');

    const devRowOther = screen.getByText('Tích hợp cổng thanh toán QR').closest('tr');
    const devRowToDo = screen.getByText('Kiểm tra xuất hoá đơn tháng 5').closest('tr');
    const devRowOwnDraft = screen.getByText('Bản nháp đối soát của Dev').closest('tr');

    expect(within(devRowOther).queryByRole('button', { name: /Xóa công việc/i })).not.toBeInTheDocument();
    expect(within(devRowToDo).queryByRole('button', { name: /Xóa công việc/i })).not.toBeInTheDocument();
    const ownDeleteBtn = within(devRowOwnDraft).getByRole('button', { name: /Xóa công việc/i });
    expect(ownDeleteBtn).toBeInTheDocument();

    // Clicking delete stops propagation -> does NOT call getTaskByIdApi, opens confirm modal instead
    fireEvent.click(ownDeleteBtn);

    expect(getTaskByIdApi).not.toHaveBeenCalled();

    const confirmDialog = await screen.findByRole('dialog');
    expect(within(confirmDialog).getByRole('heading', { name: /Xác nhận xóa công việc/i })).toBeInTheDocument();
    expect(within(confirmDialog).getByText(/Bản nháp đối soát của Dev/i)).toBeInTheDocument();

    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Xác nhận xóa/i }));

    await waitFor(() => {
      expect(deleteTaskApi).toHaveBeenCalledWith('TSK_DRAFT_DEV', { mine: false });
      expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/Đã xóa công việc/i));
    });
  });

  it('toggles "Công việc của tôi" checkbox calling getTasksApi with mine: true and mine: false', async () => {
    render(<TasksPage />);
    await screen.findByText('TSK202605020907D9K');

    const myTasksCheckbox = screen.getByRole('checkbox', { name: /Công việc của tôi/i });
    expect(myTasksCheckbox).not.toBeChecked();

    fireEvent.click(myTasksCheckbox);
    expect(myTasksCheckbox).toBeChecked();

    await waitFor(() => {
      expect(getTasksApi).toHaveBeenCalledWith(
        expect.objectContaining({
          mine: true,
          page: 1,
        })
      );
    });

    fireEvent.click(myTasksCheckbox);
    expect(myTasksCheckbox).not.toBeChecked();

    await waitFor(() => {
      expect(getTasksApi).toHaveBeenLastCalledWith(
        expect.objectContaining({
          mine: false,
          page: 1,
        })
      );
    });
  });

  it('displays dd/mm/yyyy dates, auto-updates Deadline when duration changes, and blocks Deadline earlier than minDeadline', async () => {
    render(<TasksPage />);
    await screen.findByText('TSK202605020907D9K');

    const todayVN = getTodayVNYmd();
    const plus1Ymd = addDaysToYmd(todayVN, 1);
    const plus3Ymd = addDaysToYmd(todayVN, 3);

    fireEvent.click(screen.getByRole('button', { name: /Tạo công việc/i }));
    const dialog = await screen.findByRole('dialog');

    const startDateInput = within(dialog).getByLabelText(/Ngày bắt đầu thực hiện/i);
    const durationInput = within(dialog).getByLabelText(/Thời gian dự kiến/i);
    const deadlineInput = within(dialog).getByLabelText(/Hạn hoàn thành/i);

    expect(startDateInput).toHaveValue(formatYmdToDMY(todayVN));
    expect(deadlineInput).toHaveValue(formatYmdToDMY(plus1Ymd));

    // Change duration from 8 to 24 -> Deadline auto-updates to today + 3 days
    fireEvent.change(durationInput, { target: { value: '24' } });
    expect(deadlineInput).toHaveValue(formatYmdToDMY(plus3Ymd));
    expect(within(dialog).getByTestId('task-deadline-picker')).toHaveAttribute('min', plus3Ymd);

    // Fill required fields
    fireEvent.change(within(dialog).getByLabelText(/Tiêu đề công việc/i), {
      target: { value: 'Công việc kiểm tra deadline' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Loại công việc/i }));
    fireEvent.click(within(dialog).getByRole('option', { name: /Hoá đơn/i }));

    // Type a Deadline earlier than today + 3 days (e.g. today + 1 day)
    fireEvent.change(deadlineInput, { target: { value: formatYmdToDMY(plus1Ymd) } });

    fireEvent.click(within(dialog).getByRole('button', { name: /Lưu công việc/i }));

    await waitFor(() => {
      expect(
        within(dialog).getByText(
          new RegExp(`Hạn hoàn thành không được nhỏ hơn ${formatYmdToDMY(plus3Ymd)}`, 'i')
        )
      ).toBeInTheDocument();
    });
    expect(createTaskApi).not.toHaveBeenCalled();
  });

  it('immediately syncs all 5 tab counts upon updateTaskApi response before refresh completes and shows toast.success', async () => {
    render(<TasksPage />);
    const titleCell = await screen.findByText('Tích hợp cổng thanh toán QR');

    // Keep the subsequent refresh request pending so we prove instant mutation sync
    getTasksApi.mockImplementationOnce(() => new Promise(() => {}));

    fireEvent.click(titleCell.closest('tr'));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getByDisplayValue('Tích hợp cổng thanh toán QR')).toBeInTheDocument();
    });

    fireEvent.change(within(dialog).getByLabelText(/Tiến độ/i), { target: { value: '100' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Lưu công việc/i }));

    const confirmHeading = await screen.findByRole('heading', {
      name: /Xác nhận hoàn thành công việc \(100%\)/i,
    });
    fireEvent.click(
      within(confirmHeading.closest('[role="dialog"]')).getByRole('button', {
        name: /Xác nhận hoàn thành/i,
      })
    );

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/Cập nhật công việc/i));
    });

    const tablist = screen.getByRole('tablist');
    expect(within(tablist).getByRole('tab', { name: /Toàn bộ.*12/i })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: /Gấp - Đến hạn.*3/i })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: /Đang làm.*4/i })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: /Chờ xử lý.*3/i })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: /Hoàn thành.*5/i })).toBeInTheDocument();
  });

  it('immediately syncs all 5 tab counts upon deleteTaskApi response with mine option and shows toast.success', async () => {
    deleteTaskApi.mockResolvedValue({
      message: 'Xóa công việc thành công',
      id: MOCK_TASKS[0].id,
      counts: {
        all: 11,
        urgentDue: 3,
        inProgress: 4,
        pending: 3,
        completed: 4,
      },
    });

    render(<TasksPage />);
    await screen.findByText('TSK202605020907D9K');

    // Enable Công việc của tôi
    fireEvent.click(screen.getByRole('checkbox', { name: /Công việc của tôi/i }));
    await waitFor(() => {
      expect(getTasksApi).toHaveBeenCalledWith(expect.objectContaining({ mine: true }));
    });

    // Keep refresh after delete pending to prove instant count sync
    getTasksApi.mockImplementationOnce(() => new Promise(() => {}));

    const targetRow = screen.getByText('Tích hợp cổng thanh toán QR').closest('tr');
    fireEvent.click(within(targetRow).getByRole('button', { name: /Xóa công việc/i }));

    const confirmDialog = await screen.findByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Xác nhận xóa/i }));

    await waitFor(() => {
      expect(deleteTaskApi).toHaveBeenCalledWith('TSK202605020907D9K', { mine: true });
      expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/Đã xóa công việc/i));
    });

    const tablist = screen.getByRole('tablist');
    expect(within(tablist).getByRole('tab', { name: /Toàn bộ.*11/i })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: /Gấp - Đến hạn.*3/i })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: /Đang làm.*4/i })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: /Chờ xử lý.*3/i })).toBeInTheDocument();
    expect(within(tablist).getByRole('tab', { name: /Hoàn thành.*4/i })).toBeInTheDocument();
  });

  it('locks To_Do (accepted: false) pending approval tasks in table (only Eye button even for BoD) and opens read-only detail modal with pending approval badge and footer notice', async () => {
    getTaskByIdApi.mockResolvedValue(MOCK_TASKS[1]); // To_Do, accepted: false

    render(<TasksPage />);
    const row = (await screen.findByText('Kiểm tra xuất hoá đơn tháng 5')).closest('tr');

    expect(within(row).queryByRole('button', { name: /Chỉnh sửa công việc/i })).not.toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Xóa công việc/i })).not.toBeInTheDocument();

    const viewBtn = within(row).getByRole('button', {
      name: /Xem chi tiết công việc Kiểm tra xuất hoá đơn tháng 5/i,
    });
    expect(viewBtn).toHaveAttribute('title', 'Xem chi tiết (Đang chờ phê duyệt · Chỉ xem)');

    fireEvent.click(viewBtn);

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getByDisplayValue('Kiểm tra xuất hoá đơn tháng 5')).toBeInTheDocument();
    });

    expect(within(dialog).getByRole('heading', { name: /Chi tiết công việc/i })).toBeInTheDocument();
    expect(within(dialog).getByText(/Đang chờ phê duyệt · Chỉ xem/i)).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        /Công việc này đang ở trạng thái To Do \(Chờ phê duyệt\)\. Tất cả chỉ có quyền xem cho đến khi được BoD hoặc Người giám sát phê duyệt sang In Progress\./i
      )
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Tiêu đề công việc/i)).toBeDisabled();
    expect(within(dialog).getByLabelText(/Tiến độ/i)).toBeDisabled();
    expect(within(dialog).getByLabelText(/Trạng thái hiện tại/i)).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: /Lưu công việc/i })).not.toBeInTheDocument();
    expect(
      within(dialog).getByText(/\* Công việc đang chờ phê duyệt — tất cả chỉ có quyền xem\./i)
    ).toBeInTheDocument();
  });

  it('allows related user to edit a Draft task and transition Draft -> To_Do while keeping progress slider locked at 0%', async () => {
    const draftTask = {
      ...MOCK_TASKS[1],
      id: 'TSK_DRAFT_EDIT',
      title: 'Bản nháp kế hoạch tuần',
      status: 'Draft',
      accepted: false,
      progress: 0,
      createdBy: 'BLC-002',
    };
    getTasksApi.mockResolvedValue({
      items: [draftTask],
      meta: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        counts: MOCK_COUNTS,
      },
    });
    getTaskByIdApi.mockResolvedValue(draftTask);
    updateTaskApi.mockResolvedValue({
      task: {
        ...draftTask,
        title: 'Kế hoạch tuần gửi duyệt',
        status: 'To_Do',
      },
      counts: MOCK_COUNTS,
    });

    useAuth.mockReturnValue({
      user: MOCK_EMPLOYEES[1], // Dev BLC-002 (creator)
      isAuthenticated: true,
      isLoading: false,
    });

    render(<TasksPage />);
    const row = (await screen.findByText('Bản nháp kế hoạch tuần')).closest('tr');
    const editBtn = within(row).getByRole('button', {
      name: /Chỉnh sửa công việc Bản nháp kế hoạch tuần/i,
    });
    fireEvent.click(editBtn);

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getByDisplayValue('Bản nháp kế hoạch tuần')).toBeInTheDocument();
    });

    const statusSelect = within(dialog).getByLabelText(/Trạng thái hiện tại/i);
    const progressSlider = within(dialog).getByLabelText(/Tiến độ/i);

    expect(statusSelect).toHaveValue('Draft');
    expect(within(statusSelect).getByRole('option', { name: /Draft \(Nháp\)/i })).toBeInTheDocument();
    expect(within(statusSelect).getByRole('option', { name: /To Do \(Chờ duyệt\)/i })).toBeInTheDocument();
    expect(within(statusSelect).queryByRole('option', { name: /In Progress/i })).not.toBeInTheDocument();
    expect(progressSlider).toBeDisabled();

    fireEvent.change(within(dialog).getByLabelText(/Tiêu đề công việc/i), {
      target: { value: 'Kế hoạch tuần gửi duyệt' },
    });
    fireEvent.change(statusSelect, { target: { value: 'To_Do' } });

    fireEvent.click(within(dialog).getByRole('button', { name: /Lưu công việc/i }));

    await waitFor(() => {
      expect(updateTaskApi).toHaveBeenCalledWith(
        'TSK_DRAFT_EDIT',
        expect.objectContaining({
          title: 'Kế hoạch tuần gửi duyệt',
          status: 'To_Do',
          progress: 0,
        }),
        { mine: false }
      );
    });
  });

  it('blocks submission with validation error when user types an invalid dd/mm/yyyy date and submits immediately without blurring', async () => {
    render(<TasksPage />);
    await screen.findByText('TSK202605020907D9K');

    fireEvent.click(screen.getByRole('button', { name: /Tạo công việc/i }));
    const dialog = await screen.findByRole('dialog');

    fireEvent.change(within(dialog).getByLabelText(/Tiêu đề công việc/i), {
      target: { value: 'Công việc ngày không hợp lệ' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /Loại công việc/i }));
    fireEvent.click(within(dialog).getByRole('option', { name: /Hoá đơn/i }));

    const deadlineInput = within(dialog).getByLabelText(/Hạn hoàn thành/i);
    fireEvent.change(deadlineInput, { target: { value: '31/02/2026' } });

    // Submit immediately without blurring first
    fireEvent.submit(deadlineInput.closest('form'));

    await waitFor(() => {
      expect(within(dialog).getByText(/Ngày không hợp lệ \(định dạng dd\/mm\/yyyy\)/i)).toBeInTheDocument();
    });
    expect(createTaskApi).not.toHaveBeenCalled();
  });

  it('recalculates Deadline downward when decreasing duration in BOTH Create mode (24 -> 8 -> 0) and Edit mode (24 -> 8)', async () => {
    render(<TasksPage />);
    await screen.findByText('TSK202605020907D9K');

    const todayVN = getTodayVNYmd();
    const plus1Ymd = addDaysToYmd(todayVN, 1);
    const plus3Ymd = addDaysToYmd(todayVN, 3);

    // 1. Create mode: 8 -> 24 -> 8 -> 0
    fireEvent.click(screen.getByRole('button', { name: /Tạo công việc/i }));
    const createDialog = await screen.findByRole('dialog');

    const createDuration = within(createDialog).getByLabelText(/Thời gian dự kiến/i);
    const createDeadline = within(createDialog).getByLabelText(/Hạn hoàn thành/i);

    fireEvent.change(createDuration, { target: { value: '24' } });
    expect(createDeadline).toHaveValue(formatYmdToDMY(plus3Ymd));

    fireEvent.change(createDuration, { target: { value: '8' } });
    expect(createDeadline).toHaveValue(formatYmdToDMY(plus1Ymd));

    fireEvent.change(createDuration, { target: { value: '0' } });
    expect(createDeadline).toHaveValue(formatYmdToDMY(todayVN));

    fireEvent.click(within(createDialog).getByRole('button', { name: /^Hủy$/i }));

    // 2. Edit mode: task has startDate 2026-05-02, duration 16, deadline 2026-05-05
    const titleCell = screen.getByText('Tích hợp cổng thanh toán QR');
    fireEvent.click(titleCell.closest('tr'));

    const editDialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(editDialog).getByDisplayValue('Tích hợp cổng thanh toán QR')).toBeInTheDocument();
    });

    const editDuration = within(editDialog).getByLabelText(/Thời gian dự kiến/i);
    const editDeadline = within(editDialog).getByLabelText(/Hạn hoàn thành/i);

    // Increase to 24h -> 2026-05-02 + 3 days = 05/05/2026
    fireEvent.change(editDuration, { target: { value: '24' } });
    expect(editDeadline).toHaveValue('05/05/2026');

    // Decrease from 24h -> 8h -> 2026-05-02 + 1 day = 03/05/2026
    fireEvent.change(editDuration, { target: { value: '8' } });
    expect(editDeadline).toHaveValue('03/05/2026');
  });

  it('shows Edit icon button for active employees and opens Update Task modal on click', async () => {
    useAuth.mockReturnValue({
      user: MOCK_EMPLOYEES[1], // Dev BLC-002 (NOT creator of task 0)
      isAuthenticated: true,
      isLoading: false,
    });

    render(<TasksPage />);
    await screen.findByText('TSK202605020907D9K');

    const rowOther = screen.getByText('Tích hợp cổng thanh toán QR').closest('tr');
    const editBtn = within(rowOther).getByRole('button', {
      name: /Chỉnh sửa công việc Tích hợp cổng thanh toán QR/i,
    });
    expect(editBtn).toBeInTheDocument();
    // Delete RBAC remains unchanged: Dev cannot delete BoD's task
    expect(within(rowOther).queryByRole('button', { name: /Xóa công việc/i })).not.toBeInTheDocument();

    fireEvent.click(editBtn);

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /Cập nhật công việc/i })).toBeInTheDocument();
    await waitFor(() => {
      expect(getTaskByIdApi).toHaveBeenCalledWith('TSK202605020907D9K');
    });
  });

  it('renders full-width table-fixed TasksTable without horizontal overflow wrapper', async () => {
    render(<TasksPage />);
    await screen.findByText('TSK202605020907D9K');

    const table = screen.getByRole('table');
    expect(table).toHaveClass('w-full', 'table-fixed');
    expect(table.parentElement).toHaveClass('w-full', 'max-w-full', 'overflow-hidden');
    expect(table.parentElement).not.toHaveClass('overflow-x-auto');
  });

  it('cancelling 100% completion confirmation does not call updateTaskApi and keeps modal open', async () => {
    render(<TasksPage />);
    const titleCell = await screen.findByText('Tích hợp cổng thanh toán QR');

    fireEvent.click(titleCell.closest('tr'));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getByDisplayValue('Tích hợp cổng thanh toán QR')).toBeInTheDocument();
    });

    fireEvent.change(within(dialog).getByLabelText(/Tiến độ/i), { target: { value: '100' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /Lưu công việc/i }));

    const confirmHeading = await screen.findByRole('heading', {
      name: /Xác nhận hoàn thành công việc \(100%\)/i,
    });
    const confirmDialog = confirmHeading.closest('[role="dialog"]');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Quay lại/i }));

    expect(
      screen.queryByRole('heading', { name: /Xác nhận hoàn thành công việc \(100%\)/i })
    ).not.toBeInTheDocument();
    expect(updateTaskApi).not.toHaveBeenCalled();
    expect(within(dialog).getByRole('heading', { name: /Cập nhật công việc/i })).toBeInTheDocument();
  });

  it('locks Completed (100%) tasks in table (hides Edit & Delete, shows View) and renders read-only detail modal without Save button', async () => {
    const completedTask = {
      ...MOCK_TASKS[0],
      id: 'TSK_COMPLETED_1',
      title: 'Báo cáo tài chính đã khóa',
      status: 'Completed',
      progress: 100,
    };
    getTasksApi.mockResolvedValue({
      items: [completedTask],
      meta: {
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
        counts: { all: 1, urgentDue: 0, inProgress: 0, pending: 0, completed: 1 },
      },
    });
    getTaskByIdApi.mockResolvedValue(completedTask);

    render(<TasksPage />);
    const row = (await screen.findByText('Báo cáo tài chính đã khóa')).closest('tr');

    // Even for BoD creator, Edit and Delete buttons must NOT be rendered on Completed tasks
    expect(within(row).queryByRole('button', { name: /Chỉnh sửa công việc/i })).not.toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Xóa công việc/i })).not.toBeInTheDocument();

    const viewBtn = within(row).getByRole('button', {
      name: /Xem chi tiết công việc Báo cáo tài chính đã khóa/i,
    });
    fireEvent.click(viewBtn);

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getByRole('heading', { name: /Chi tiết công việc/i })).toBeInTheDocument();
    });
    expect(within(dialog).getByText(/Đã hoàn thành · Đã khóa/i)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Tiêu đề công việc/i)).toBeDisabled();
    expect(within(dialog).getByLabelText(/Tiến độ/i)).toBeDisabled();
    expect(within(dialog).getByLabelText(/Trạng thái hiện tại/i)).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: /Lưu công việc/i })).not.toBeInTheDocument();
    expect(
      within(dialog).getByText(/\* Công việc đã hoàn thành và bị khóa — bạn chỉ có quyền xem\./i)
    ).toBeInTheDocument();
    expect(within(dialog).getAllByRole('button', { name: /^Đóng$/i }).length).toBeGreaterThanOrEqual(2);
  });

  it('enforces read-only mode for unrelated non-BoD user (Eye instead of Pencil, no Delete, disabled modal with bottom-left notice and no Save button)', async () => {
    useAuth.mockReturnValue({
      user: {
        id: 'BLC-009',
        name: 'Nhân Viên Ngoài',
        firstName: 'Ngoài',
        dept: 'QA',
        role: 'Dev',
      },
      isAuthenticated: true,
      isLoading: false,
    });

    render(<TasksPage />);
    const row = (await screen.findByText('Tích hợp cổng thanh toán QR')).closest('tr');

    // Unrelated user must NOT see Edit or Delete buttons, must see View (Eye) button
    expect(within(row).queryByRole('button', { name: /Chỉnh sửa công việc/i })).not.toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Xóa công việc/i })).not.toBeInTheDocument();

    const viewBtn = within(row).getByRole('button', {
      name: /Xem chi tiết công việc Tích hợp cổng thanh toán QR/i,
    });
    expect(viewBtn).toBeInTheDocument();

    fireEvent.click(viewBtn);

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => {
      expect(within(dialog).getByDisplayValue('Tích hợp cổng thanh toán QR')).toBeInTheDocument();
    });

    expect(within(dialog).getByRole('heading', { name: /Chi tiết công việc/i })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Tiêu đề công việc/i)).toBeDisabled();
    expect(within(dialog).getByLabelText(/Tiến độ/i)).toBeDisabled();
    expect(within(dialog).getByLabelText(/Trạng thái hiện tại/i)).toBeDisabled();
    expect(within(dialog).queryByRole('button', { name: /Lưu công việc/i })).not.toBeInTheDocument();
    expect(
      within(dialog).getByText(/\* Bạn chỉ có quyền xem công việc này\./i)
    ).toBeInTheDocument();
    expect(within(dialog).getAllByRole('button', { name: /^Đóng$/i }).length).toBeGreaterThanOrEqual(2);
  });

  it('initializes filters from URL query params (?tab=inProgress&type=1&priorityGroup=high&mine=true), shows active filter chips, and clears filters on click', async () => {
    render(
      <MemoryRouter initialEntries={['/tasks?tab=inProgress&type=1&priorityGroup=high&mine=true']}>
        <TasksPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(getTasksApi).toHaveBeenCalledWith(
        expect.objectContaining({
          tab: 'inProgress',
          type: '1',
          priorityGroup: 'high',
          mine: true,
          page: 1,
        })
      );
    });

    expect(await screen.findByText('Hạng mục: Hoá đơn')).toBeInTheDocument();
    expect(screen.getByText(/Độ ưu tiên cao \(Cao & Khẩn cấp\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xóa bộ lọc/i }));

    await waitFor(() => {
      const lastCallArgs = getTasksApi.mock.calls[getTasksApi.mock.calls.length - 1][0];
      expect(lastCallArgs.type).toBeUndefined();
      expect(lastCallArgs.priorityGroup).toBeUndefined();
      expect(lastCallArgs.tab).toBe('inProgress');
    });
  });

  it('configures toast.success duration to 1000ms (1s) and toast.error duration to 2000ms (2s)', () => {
    expect(TOAST_SUCCESS_DURATION_MS).toBe(1000);
    expect(TOAST_ERROR_DURATION_MS).toBe(2000);

    const rawSuccess = vi.fn();
    const rawError = vi.fn();
    const fakeToast = {
      success: rawSuccess,
      error: rawError,
    };

    configureToastDurations(fakeToast);
    fakeToast.success('Lưu thành công');
    fakeToast.error('Có lỗi xảy ra');

    expect(rawSuccess).toHaveBeenCalledWith('Lưu thành công', { duration: 1000 });
    expect(rawError).toHaveBeenCalledWith('Có lỗi xảy ra', { duration: 2000 });
  });

  it('validates isTopWorkloadBoDUser strictly for role BoD and exact id BLC-001 (rejecting BLC_001 and other IDs)', () => {
    expect(isTopWorkloadBoDUser({ id: 'BLC-001', role: 'BoD' })).toBe(true);
    expect(isTopWorkloadBoDUser({ id: ' BLC-001 ', role: 'BoD' })).toBe(true);
    expect(isTopWorkloadBoDUser({ id: 'BLC_001', role: 'BoD' })).toBe(false);
    expect(isTopWorkloadBoDUser({ id: 'BLC-009', role: 'BoD' })).toBe(false);
    expect(isTopWorkloadBoDUser({ id: 'BLC-001', role: 'Dev' })).toBe(false);
    expect(isTopWorkloadBoDUser(null)).toBe(false);
    expect(TASK_DEPT_OPTIONS.map((o) => o.value)).toEqual(['', 'IT', 'Sale', 'Finance', 'BoD']);
  });

  it('renders TOP 3 OVERLOADED (IT) and TOP 3 IDLE (IT) workload cards and dept/employee filters for BoD BLC-001, and supports click-to-filter by employee and auto-clearing incompatible assignee on dept change', async () => {
    getTasksApi.mockResolvedValue({
      items: MOCK_TASKS,
      meta: {
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
        counts: MOCK_COUNTS,
        workloadSummary: {
          overloaded: [
            {
              id: 'BLC-002',
              name: 'Hiệp Nguyễn',
              dept: 'IT',
              inProgressCount: 5,
              completedLast7DaysCount: 3,
            },
            {
              id: 'BLC-004',
              name: 'Trường Đào',
              dept: 'IT',
              inProgressCount: 1,
              completedLast7DaysCount: 4,
            },
          ],
          idle: [
            {
              id: 'BLC-004',
              name: 'Trường Đào',
              dept: 'IT',
              inProgressCount: 1,
              completedLast7DaysCount: 4,
            },
            {
              id: 'BLC-002',
              name: 'Hiệp Nguyễn',
              dept: 'IT',
              inProgressCount: 5,
              completedLast7DaysCount: 3,
            },
          ],
        },
      },
    });

    render(<TasksPage />);
    await screen.findByText('TSK202605020907D9K');

    // BoD filters and + Tạo công việc button are visible
    const deptSelect = screen.getByLabelText('Lọc theo bộ phận');
    const empSelect = screen.getByLabelText('Lọc theo nhân viên');
    expect(deptSelect).toBeInTheDocument();
    expect(empSelect).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tạo công việc/i })).toBeInTheDocument();

    // Top 3 Overloaded and Idle cards are rendered for BLC-001
    expect(screen.getByText('TOP 3 OVERLOADED (IT)')).toBeInTheDocument();
    expect(screen.getByText('TOP 3 IDLE (IT)')).toBeInTheDocument();
    expect(screen.getAllByText(/Hoàn thành 7 ngày:/i).length).toBeGreaterThanOrEqual(2);

    // Click #1 Overloaded employee (Hiệp Nguyễn - BLC-002) -> filters table by assignee: 'BLC-002'
    const overloadedHeading = screen.getByText('TOP 3 OVERLOADED (IT)');
    const overloadedCard = overloadedHeading.closest('div.bg-white');
    const hiepBtn = within(overloadedCard).getByRole('button', { name: /Hiệp Nguyễn/i });
    fireEvent.click(hiepBtn);

    await waitFor(() => {
      expect(getTasksApi).toHaveBeenLastCalledWith(
        expect.objectContaining({
          assignee: 'BLC-002',
          page: 1,
        })
      );
    });
    expect(empSelect).toHaveTextContent('Hiệp Nguyễn');
    expect(hiepBtn).toHaveAttribute('aria-pressed', 'true');

    // Click same employee again -> toggles assignee filter off
    fireEvent.click(hiepBtn);
    await waitFor(() => {
      const lastArgs = getTasksApi.mock.calls[getTasksApi.mock.calls.length - 1][0];
      expect(lastArgs.assignee).toBeUndefined();
    });
    expect(empSelect).toHaveTextContent('Tất cả nhân viên');

    // Test quick search inside "Lọc theo nhân viên" SearchableSelect
    fireEvent.click(empSelect);
    const empSearchInput = screen.getByPlaceholderText('Tìm nhanh nhân viên...');
    fireEvent.change(empSearchInput, { target: { value: 'hiep' } });
    fireEvent.click(screen.getByRole('option', { name: /Hiệp Nguyễn/i }));

    await waitFor(() => {
      expect(empSelect).toHaveTextContent('Hiệp Nguyễn');
      expect(getTasksApi).toHaveBeenLastCalledWith(
        expect.objectContaining({
          assignee: 'BLC-002',
        })
      );
    });

    // Switch department to Sale -> incompatible IT assignee is cleared
    fireEvent.change(deptSelect, { target: { value: 'Sale' } });
    await waitFor(() => {
      const lastArgs = getTasksApi.mock.calls[getTasksApi.mock.calls.length - 1][0];
      expect(lastArgs.dept).toBe('Sale');
      expect(lastArgs.assignee).toBeUndefined();
    });
    expect(empSelect).toHaveTextContent('Tất cả nhân viên');
  });

  it('hides TOP 3 OVERLOADED (IT) and TOP 3 IDLE (IT) cards for BoD with ID BLC_001 or BLC-009 and for Dev users', async () => {
    // 1. BoD with BLC_001: sees BoD filter dropdowns and + Tạo công việc, but NOT Top 3 cards
    useAuth.mockReturnValue({
      user: {
        id: 'BLC_001',
        name: 'BoD Alias',
        firstName: 'BoD',
        dept: 'BoD',
        role: 'BoD',
      },
      isAuthenticated: true,
      isLoading: false,
    });

    const { unmount } = render(<TasksPage />);
    await screen.findByText('TSK202605020907D9K');

    expect(screen.getByLabelText('Lọc theo bộ phận')).toBeInTheDocument();
    expect(screen.getByLabelText('Lọc theo nhân viên')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tạo công việc/i })).toBeInTheDocument();
    expect(screen.queryByText('TOP 3 OVERLOADED (IT)')).not.toBeInTheDocument();
    expect(screen.queryByText('TOP 3 IDLE (IT)')).not.toBeInTheDocument();
    unmount();

    // 2. Dev (BLC-002): neither BoD filter dropdowns nor Top 3 cards are rendered
    useAuth.mockReturnValue({
      user: MOCK_EMPLOYEES[1],
      isAuthenticated: true,
      isLoading: false,
    });

    render(<TasksPage />);
    await screen.findByText('TSK202605020907D9K');

    expect(screen.queryByLabelText('Lọc theo bộ phận')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Lọc theo nhân viên')).not.toBeInTheDocument();
    expect(screen.queryByText('TOP 3 OVERLOADED (IT)')).not.toBeInTheDocument();
    expect(screen.queryByText('TOP 3 IDLE (IT)')).not.toBeInTheDocument();
  });
});
