import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ClipboardList,
  X,
  Loader2,
  AlertCircle,
  Calendar,
  Clock,
  User,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { buildTaskFormSchema, buildMinDeadlineErrorMessage } from '../schemas/taskSchemas.js';
import { getTaskByIdApi, createTaskApi, updateTaskApi } from '../api/tasksApi.js';
import {
  TASK_PRIORITY_OPTIONS,
  getTodayVNYmd,
  toDateInputValue,
  toVNDateYmd,
  computeMinDeadlineYmd,
  isValidYmd,
  formatYmdToDMY,
  formatDateTimeHM_DMY,
  getStatusForProgress,
  getProgressForStatus,
  isUserRelatedToTask,
  isPendingApprovalTask,
  getAvailableTaskStatusOptions,
} from '../constants/taskOptions.js';
import { SearchableSelect } from '../../../components/ui/SearchableSelect.jsx';
import { MultiSearchableSelect } from '../../../components/ui/MultiSearchableSelect.jsx';
import { DateInputVN } from '../../../components/ui/DateInputVN.jsx';
import { RichTextEditor } from '../../../components/ui/RichTextEditor.jsx';
import { ModalPortal } from '../../../components/ui/ModalPortal.jsx';
import { normalizeDescriptionForEditor, isRichTextEmpty } from '../../../utils/richText.js';

function buildCreateDefaults(currentUser) {
  const todayVN = getTodayVNYmd();
  return {
    title: '',
    type: '',
    priority: 'Medium',
    description: '',
    assignee: currentUser?.id || '',
    supervisor: '',
    collaborators: [],
    startDate: todayVN,
    deadline: computeMinDeadlineYmd(todayVN, 8),
    duration: 8,
    status: 'To_Do',
    progress: 0,
  };
}

export function TaskFormModal({
  isOpen,
  mode = 'create',
  taskId = null,
  onlyMine = false,
  taskTypes = [],
  employees = [],
  currentUser = null,
  onClose,
  onSuccess,
}) {
  const isEdit = mode === 'edit';
  const [loadedTask, setLoadedTask] = useState(null);
  const [isLoadingTask, setIsLoadingTask] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [serverError, setServerError] = useState('');
  const [pendingCompletionData, setPendingCompletionData] = useState(null);
  const [isConfirmingComplete, setIsConfirmingComplete] = useState(false);

  const isCompletedLocked =
    isEdit &&
    Boolean(loadedTask && (loadedTask.status === 'Completed' || Number(loadedTask.progress) >= 100));
  const isPendingApprovalLocked = isEdit && isPendingApprovalTask(loadedTask);
  const hasEditPermission =
    !isEdit || !loadedTask || isUserRelatedToTask(loadedTask, currentUser);
  const isReadOnly = isCompletedLocked || isPendingApprovalLocked || !hasEditPermission;

  const loadedTaskRef = useRef(null);
  const scheduleTouchedRef = useRef(false);

  const dynamicResolver = useCallback(
    async (values, context, options) => {
      const validStart = isValidYmd(values.startDate) ? values.startDate : '';
      const baseYmd = isEdit
        ? validStart || toVNDateYmd(loadedTaskRef.current?.createdAt) || getTodayVNYmd()
        : getTodayVNYmd();
      const dynamicMin = computeMinDeadlineYmd(baseYmd, values.duration);
      const shouldEnforce = !isEdit || scheduleTouchedRef.current;
      const schema = buildTaskFormSchema(shouldEnforce ? dynamicMin : '', { isEdit });
      return zodResolver(schema)(values, context, options);
    },
    [isEdit]
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    getValues,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: dynamicResolver,
    defaultValues: buildCreateDefaults(currentUser),
  });

  const taskTypeOptions = useMemo(
    () =>
      taskTypes.map((t) => ({
        value: String(t.typeId),
        label: t.typeName,
        sublabel: t.typeDescription || undefined,
      })),
    [taskTypes]
  );

  const employeeOptions = useMemo(() => {
    const byId = new Map();
    for (const emp of employees) {
      byId.set(emp.id, emp);
    }

    const fallbackUsers = [
      loadedTask?.assigneeUser,
      loadedTask?.supervisorUser,
      ...(Array.isArray(loadedTask?.collaboratorUsers) ? loadedTask.collaboratorUsers : []),
    ].filter(Boolean);

    for (const u of fallbackUsers) {
      if (u?.id && !byId.has(u.id)) {
        byId.set(u.id, u);
      }
    }

    return [...byId.values()].map((emp) => ({
      value: emp.id,
      label: emp.name,
      sublabel: [emp.id, emp.dept].filter(Boolean).join(' • '),
      searchText: `${emp.firstName || ''} ${emp.id} ${emp.dept || ''} ${emp.role || ''}`,
    }));
  }, [employees, loadedTask]);

  useEffect(() => {
    if (!isOpen) {
      loadedTaskRef.current = null;
      scheduleTouchedRef.current = false;
      setLoadedTask(null);
      setLoadError('');
      setServerError('');
      setPendingCompletionData(null);
      setIsConfirmingComplete(false);
      setIsLoadingTask(false);
      return;
    }

    if (!isEdit) {
      loadedTaskRef.current = null;
      scheduleTouchedRef.current = false;
      setLoadedTask(null);
      setLoadError('');
      setServerError('');
      setPendingCompletionData(null);
      setIsConfirmingComplete(false);
      setIsLoadingTask(false);
      reset(buildCreateDefaults(currentUser));
      return;
    }

    if (!taskId) return;

    let cancelled = false;
    loadedTaskRef.current = null;
    setLoadedTask(null);
    scheduleTouchedRef.current = false;
    setPendingCompletionData(null);
    setIsConfirmingComplete(false);
    setIsLoadingTask(true);
    setLoadError('');
    setServerError('');

    getTaskByIdApi(taskId)
      .then((taskData) => {
        if (cancelled) return;
        loadedTaskRef.current = taskData;
        setLoadedTask(taskData);
        reset({
          title: taskData.title || '',
          type: taskData.type ? String(taskData.type) : '',
          priority: taskData.priority || 'Medium',
          description: taskData.description || '',
          assignee: taskData.assignee || '',
          supervisor: taskData.supervisor || '',
          collaborators: Array.isArray(taskData.collaborators) ? taskData.collaborators : [],
          startDate: toDateInputValue(taskData.startDate),
          deadline: toDateInputValue(taskData.deadline),
          duration:
            taskData.duration !== null && taskData.duration !== undefined ? taskData.duration : '',
          status: taskData.status || 'To_Do',
          progress: Number(taskData.progress ?? 0),
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err.message || 'Không thể tải thông tin công việc.');
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingTask(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isEdit, taskId, currentUser?.id, reset]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (pendingCompletionData) {
        if (!isConfirmingComplete) {
          event.preventDefault();
          setPendingCompletionData(null);
        }
        return;
      }
      if (!isSubmitting) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, isConfirmingComplete, pendingCompletionData, onClose]);

  if (!isOpen) {
    return null;
  }

  const currentStatus = watch('status');
  const currentProgress = Number(watch('progress') ?? 0);
  const availableStatusOptions = getAvailableTaskStatusOptions({
    isEdit,
    currentStatus: loadedTask?.status || currentStatus,
    isReadOnly,
  });
  const isPreApprovalStage = !isEdit || loadedTask?.status === 'Draft';
  const watchedStartDate = watch('startDate');
  const watchedDuration = watch('duration');

  const todayVN = getTodayVNYmd();
  const validWatchedStartDate = isValidYmd(watchedStartDate) ? watchedStartDate : '';
  const baseDateYmd = isEdit
    ? validWatchedStartDate || toVNDateYmd(loadedTask?.createdAt) || todayVN
    : todayVN;
  const minDeadlineYmd = computeMinDeadlineYmd(baseDateYmd, watchedDuration);
  const effectivePickerMinYmd =
    validWatchedStartDate && minDeadlineYmd && validWatchedStartDate > minDeadlineYmd
      ? validWatchedStartDate
      : minDeadlineYmd;

  const durationField = register('duration');

  const handleDurationChange = (event) => {
    if (isReadOnly) return;
    durationField.onChange(event);
    scheduleTouchedRef.current = true;

    const rawDuration = event.target.value;
    const rawStart = getValues('startDate');
    const validStart = isValidYmd(rawStart) ? rawStart : '';
    const nextBaseYmd = isEdit
      ? validStart || toVNDateYmd(loadedTask?.createdAt) || getTodayVNYmd()
      : getTodayVNYmd();
    const nextMinDeadline = computeMinDeadlineYmd(nextBaseYmd, rawDuration);
    if (!nextMinDeadline) return;

    const effectiveNextMin =
      validStart && validStart > nextMinDeadline ? validStart : nextMinDeadline;

    setValue('deadline', effectiveNextMin, { shouldValidate: true, shouldDirty: true });
    clearErrors('deadline');
  };

  const handleStatusChange = (event) => {
    if (isReadOnly) return;
    const nextStatus = event.target.value;
    const syncedProgress = getProgressForStatus(nextStatus, currentProgress);
    setValue('status', nextStatus, { shouldValidate: true, shouldDirty: true });
    setValue('progress', syncedProgress, { shouldValidate: true, shouldDirty: true });
  };

  const handleProgressChange = (event) => {
    if (isReadOnly || isPreApprovalStage) return;
    const nextProgress = Number(event.target.value);
    const syncedStatus = getStatusForProgress(nextProgress, currentStatus);
    setValue('progress', nextProgress, { shouldValidate: true, shouldDirty: true });
    setValue('status', syncedStatus, { shouldValidate: true, shouldDirty: true });
  };

  const executeSubmit = async (data) => {
    try {
      const normalizedDescription = normalizeDescriptionForEditor(data.description);
      const payload = {
        title: data.title.trim(),
        type: data.type,
        priority: data.priority,
        description: isRichTextEmpty(normalizedDescription) ? '' : normalizedDescription,
        assignee: data.assignee || null,
        supervisor: data.supervisor || null,
        collaborators: Array.isArray(data.collaborators) ? data.collaborators : [],
        startDate: data.startDate || null,
        deadline: data.deadline || null,
        duration:
          data.duration === '' || data.duration === null || Number.isNaN(Number(data.duration))
            ? null
            : Number(data.duration),
        status: data.status,
        progress: Number(data.progress ?? 0),
      };

      const result = isEdit
        ? await updateTaskApi(taskId, payload, { mine: onlyMine })
        : await createTaskApi(payload, { mine: onlyMine });

      setPendingCompletionData(null);
      onSuccess?.(result, mode);
      onClose();
    } catch (err) {
      setPendingCompletionData(null);
      const errMessage =
        err.message ||
        (isEdit
          ? 'Không thể cập nhật công việc. Vui lòng thử lại.'
          : 'Không thể tạo công việc mới. Vui lòng thử lại.');
      setServerError(errMessage);
      toast.error(errMessage);
    }
  };

  const onSubmit = async (data) => {
    if (isReadOnly) return;
    setServerError('');

    const shouldEnforceMin = !isEdit || scheduleTouchedRef.current;
    const validSubmitStart = isValidYmd(data.startDate) ? data.startDate : '';
    const submitBaseYmd = isEdit
      ? validSubmitStart || toVNDateYmd(loadedTask?.createdAt) || getTodayVNYmd()
      : getTodayVNYmd();
    const submitMinDeadline = computeMinDeadlineYmd(submitBaseYmd, data.duration);
    if (
      shouldEnforceMin &&
      data.deadline &&
      isValidYmd(data.deadline) &&
      submitMinDeadline &&
      data.deadline < submitMinDeadline
    ) {
      setError('deadline', {
        type: 'manual',
        message: buildMinDeadlineErrorMessage(submitMinDeadline, isEdit),
      });
      return;
    }

    const willComplete = data.status === 'Completed' || Number(data.progress) >= 100;
    if (willComplete) {
      setPendingCompletionData(data);
      return;
    }

    await executeSubmit(data);
  };

  const handleConfirmComplete = async () => {
    if (!pendingCompletionData || isConfirmingComplete) return;
    setIsConfirmingComplete(true);
    try {
      await executeSubmit(pendingCompletionData);
    } finally {
      setIsConfirmingComplete(false);
    }
  };

  const inputClass = (hasError) =>
    `w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 text-sm transition-all focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed ${
      hasError
        ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
        : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20'
    }`;

  const creatorName = loadedTask?.creatorUser?.name || loadedTask?.createdBy || '—';
  const createdAtLabel = formatDateTimeHM_DMY(loadedTask?.createdAt) || '—';

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (
          e.target === e.currentTarget &&
          !isSubmitting &&
          !isConfirmingComplete &&
          !pendingCompletionData
        ) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-form-modal-title"
        className="w-full max-w-6xl max-h-[92vh] bg-white rounded-2xl shadow-xl border border-slate-200 flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                isCompletedLocked ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'
              }`}
            >
              {isCompletedLocked ? (
                <Lock className="w-5 h-5" aria-hidden="true" />
              ) : (
                <ClipboardList className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="task-form-modal-title" className="text-base font-bold text-slate-900">
                  {isReadOnly
                    ? 'Chi tiết công việc'
                    : isEdit
                      ? 'Cập nhật công việc'
                      : 'Tạo công việc mới'}
                </h2>
                {isEdit && loadedTask?.id && (
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-mono text-xs font-semibold border border-blue-100">
                    {loadedTask.id}
                  </span>
                )}
                {isCompletedLocked && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    Đã hoàn thành · Đã khóa
                  </span>
                )}
                {isPendingApprovalLocked && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    Đang chờ phê duyệt · Chỉ xem
                  </span>
                )}
              </div>

              {isEdit && loadedTask ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                  <span className="inline-flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>Người tạo:</span>
                    <span className="font-semibold text-slate-700">{creatorName}</span>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>Ngày tạo:</span>
                    <span className="font-medium text-slate-700">{createdAtLabel}</span>
                  </span>
                </div>
              ) : (
                <p className="text-xs text-slate-500 mt-0.5">
                  Điền đầy đủ thông tin để phân công và theo dõi tiến độ công việc
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng"
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        {isLoadingTask ? (
          <div className="p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
            <p className="text-sm">Đang tải thông tin công việc...</p>
          </div>
        ) : loadError ? (
          <div className="p-6 space-y-4">
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-700 text-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <span>{loadError}</span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col min-h-0 flex-1" noValidate>
            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              {isCompletedLocked && (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-emerald-800 text-sm"
                >
                  <Lock className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" aria-hidden="true" />
                  <span>
                    Công việc này đã hoàn thành (100%) và đã bị khóa. Bạn chỉ có thể xem thông tin
                    (có thể bấm <strong>Phóng to</strong> để đọc mô tả dài), không thể chỉnh sửa
                    hoặc xóa.
                  </span>
                </div>
              )}

              {isPendingApprovalLocked && (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-amber-800 text-sm"
                >
                  <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
                  <span>
                    Công việc này đang ở trạng thái To Do (Chờ phê duyệt). Tất cả chỉ có quyền xem
                    cho đến khi được BoD hoặc Người giám sát phê duyệt sang In Progress.
                  </span>
                </div>
              )}

              {serverError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-700 text-sm"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                  <span>{serverError}</span>
                </div>
              )}

              {/* 2-Column Jira/Linear Layout */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Title + Rich Text Description */}
                <div className="lg:col-span-7 flex flex-col gap-4 min-w-0">
                  <div>
                    <label
                      htmlFor="task-title"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Tiêu đề công việc <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="task-title"
                      type="text"
                      disabled={isReadOnly}
                      placeholder="Nhập tiêu đề công việc..."
                      {...register('title')}
                      className={`${inputClass(Boolean(errors.title))} text-base font-medium`}
                    />
                    {errors.title && (
                      <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>
                    )}
                  </div>

                  <div className="flex flex-col flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="task-description"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Mô tả công việc
                      </label>
                      <span className="text-[11px] text-slate-400">
                        Hỗ trợ dán trực tiếp từ Word / Google Docs
                      </span>
                    </div>
                    <Controller
                      name="description"
                      control={control}
                      render={({ field }) => (
                        <RichTextEditor
                          id="task-description"
                          value={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly || isSubmitting}
                          error={Boolean(errors.description)}
                          minHeightClass="min-h-[360px]"
                          ariaLabel="Mô tả công việc"
                        />
                      )}
                    />
                    {errors.description && (
                      <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>
                    )}
                  </div>
                </div>

                {/* Right Column: Structured Attributes Panel */}
                <div className="lg:col-span-5 space-y-3.5 lg:border-l lg:border-slate-100 lg:pl-6 min-w-0">
                  {/* Loại công việc (Full width so long names never truncate) */}
                  <div>
                    <label
                      htmlFor="task-type"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Loại công việc <span className="text-red-500">*</span>
                    </label>
                    <Controller
                      name="type"
                      control={control}
                      render={({ field }) => (
                        <SearchableSelect
                          id="task-type"
                          ariaLabel="Loại công việc"
                          options={taskTypeOptions}
                          value={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly}
                          placeholder="Chọn loại công việc..."
                          searchPlaceholder="Tìm nhanh loại công việc..."
                          error={Boolean(errors.type)}
                        />
                      )}
                    />
                    {errors.type && (
                      <p className="mt-1 text-xs text-red-600">{errors.type.message}</p>
                    )}
                  </div>

                  {/* Người thực hiện (Full width so full Vietnamese names display completely) */}
                  <div>
                    <label
                      htmlFor="task-assignee"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Người thực hiện
                    </label>
                    <Controller
                      name="assignee"
                      control={control}
                      render={({ field }) => (
                        <SearchableSelect
                          id="task-assignee"
                          ariaLabel="Người thực hiện"
                          options={employeeOptions}
                          value={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly}
                          allowClear
                          clearLabel="Chưa phân công"
                          placeholder="Chọn người thực hiện..."
                          searchPlaceholder="Tìm nhanh nhân viên..."
                          error={Boolean(errors.assignee)}
                        />
                      )}
                    />
                  </div>

                  {/* Người giám sát (Full width) */}
                  <div>
                    <label
                      htmlFor="task-supervisor"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Người giám sát
                    </label>
                    <Controller
                      name="supervisor"
                      control={control}
                      render={({ field }) => (
                        <SearchableSelect
                          id="task-supervisor"
                          ariaLabel="Người giám sát"
                          options={employeeOptions}
                          value={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly}
                          allowClear
                          clearLabel="Không có"
                          placeholder="Không có"
                          searchPlaceholder="Tìm nhanh người giám sát..."
                          error={Boolean(errors.supervisor)}
                        />
                      )}
                    />
                  </div>

                  {/* Người phối hợp */}
                  <div>
                    <label
                      htmlFor="task-collaborators"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Người phối hợp
                    </label>
                    <Controller
                      name="collaborators"
                      control={control}
                      render={({ field }) => (
                        <MultiSearchableSelect
                          id="task-collaborators"
                          ariaLabel="Người phối hợp"
                          options={employeeOptions}
                          value={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly}
                          placeholder="Chọn người phối hợp..."
                          searchPlaceholder="Tìm nhanh người phối hợp..."
                          error={Boolean(errors.collaborators)}
                        />
                      )}
                    />
                  </div>

                  {/* Ngày bắt đầu thực hiện & Thời gian dự kiến (Giờ) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="task-start-date"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Ngày bắt đầu thực hiện
                      </label>
                      <Controller
                        name="startDate"
                        control={control}
                        render={({ field }) => (
                          <DateInputVN
                            id="task-start-date"
                            value={field.value}
                            disabled={isReadOnly}
                            onChange={(nextVal) => {
                              scheduleTouchedRef.current = true;
                              field.onChange(nextVal);
                              if (!nextVal || isValidYmd(nextVal)) {
                                clearErrors('startDate');
                              }
                            }}
                            error={Boolean(errors.startDate)}
                            ariaDescribedBy={errors.startDate ? 'task-start-date-error' : undefined}
                          />
                        )}
                      />
                      {errors.startDate && (
                        <p id="task-start-date-error" role="alert" className="mt-1 text-xs text-red-600">
                          {errors.startDate.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="task-duration"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Thời gian dự kiến (Giờ)
                      </label>
                      <input
                        id="task-duration"
                        type="number"
                        min="0"
                        max="100000"
                        step="0.5"
                        disabled={isReadOnly}
                        placeholder="8"
                        {...durationField}
                        onChange={handleDurationChange}
                        className={inputClass(Boolean(errors.duration))}
                      />
                      {errors.duration && (
                        <p className="mt-1 text-xs text-red-600">{errors.duration.message}</p>
                      )}
                    </div>
                  </div>

                  {/* Hạn hoàn thành (Deadline) */}
                  <div>
                    <label
                      htmlFor="task-deadline"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-600 mb-1.5"
                    >
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      Hạn hoàn thành (Deadline)
                    </label>
                    <Controller
                      name="deadline"
                      control={control}
                      render={({ field }) => (
                        <DateInputVN
                          id="task-deadline"
                          value={field.value}
                          min={effectivePickerMinYmd}
                          disabled={isReadOnly}
                          onChange={(nextVal) => {
                            scheduleTouchedRef.current = true;
                            field.onChange(nextVal);
                            if (nextVal && isValidYmd(nextVal) && minDeadlineYmd && nextVal < minDeadlineYmd) {
                              setError('deadline', {
                                type: 'manual',
                                message: buildMinDeadlineErrorMessage(minDeadlineYmd, isEdit),
                              });
                            } else if (
                              nextVal &&
                              isValidYmd(nextVal) &&
                              validWatchedStartDate &&
                              nextVal < validWatchedStartDate
                            ) {
                              setError('deadline', {
                                type: 'manual',
                                message: 'Hạn hoàn thành phải lớn hơn hoặc bằng ngày bắt đầu',
                              });
                            } else if (!nextVal || isValidYmd(nextVal)) {
                              clearErrors('deadline');
                            }
                          }}
                          error={Boolean(errors.deadline)}
                          ariaDescribedBy={errors.deadline ? 'task-deadline-error' : undefined}
                          inputClassName="bg-orange-50/40 focus:bg-white text-orange-600 font-bold border-orange-200 focus:border-orange-500 focus:ring-orange-500/20"
                        />
                      )}
                    />
                    {effectivePickerMinYmd && !isReadOnly && (
                      <p className="mt-1 text-xs text-slate-500">
                        Tối thiểu:{' '}
                        <span className="font-semibold text-slate-700">
                          {formatYmdToDMY(effectivePickerMinYmd)}
                        </span>
                      </p>
                    )}
                    {errors.deadline && (
                      <p id="task-deadline-error" role="alert" className="mt-1 text-xs text-red-600">
                        {errors.deadline.message}
                      </p>
                    )}
                  </div>

                  {/* Độ ưu tiên & Trạng thái hiện tại */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-start">
                    <div className="sm:col-span-5">
                      <label
                        htmlFor="task-priority"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Độ ưu tiên
                      </label>
                      <select
                        id="task-priority"
                        disabled={isReadOnly}
                        {...register('priority')}
                        className={inputClass(Boolean(errors.priority))}
                      >
                        {TASK_PRIORITY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      {errors.priority && (
                        <p className="mt-1 text-xs text-red-600">{errors.priority.message}</p>
                      )}
                    </div>

                    <div className="sm:col-span-7">
                      <label
                        htmlFor="task-status"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Trạng thái hiện tại
                      </label>
                      <select
                        id="task-status"
                        disabled={isReadOnly}
                        value={currentStatus}
                        onChange={handleStatusChange}
                        className={inputClass(Boolean(errors.status))}
                      >
                        {availableStatusOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Tiến độ (%) — 5-segment visual progress slider with dead-center 50% */}
                  <div className="pt-0.5">
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="task-progress"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Tiến độ (%)
                      </label>
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          currentProgress >= 100 ? 'text-emerald-600' : 'text-blue-600'
                        }`}
                      >
                        {currentProgress}%
                      </span>
                    </div>
                    <div className="pt-0.5">
                      <div className="relative h-6 flex items-center">
                        <div
                          aria-hidden="true"
                          className="w-full grid grid-cols-5 gap-1.5 pointer-events-none"
                        >
                          {[0, 1, 2, 3, 4].map((segIdx) => {
                            const segStart = segIdx * 20;
                            const segFill = Math.max(
                              0,
                              Math.min(100, ((currentProgress - segStart) / 20) * 100)
                            );
                            const fillColor =
                              currentProgress >= 100 ? 'bg-emerald-500' : 'bg-blue-600';
                            return (
                              <div
                                key={segIdx}
                                className="h-2.5 rounded-full bg-slate-200 overflow-hidden"
                              >
                                <div
                                  style={{ width: `${segFill}%` }}
                                  className={`h-full transition-all duration-100 ${fillColor}`}
                                />
                              </div>
                            );
                          })}
                        </div>
                        <input
                          id="task-progress"
                          type="range"
                          min="0"
                          max="100"
                          step="1"
                          disabled={isReadOnly || isPreApprovalStage}
                          value={currentProgress}
                          onChange={handleProgressChange}
                          className={`task-progress-range absolute inset-0 w-full h-full cursor-pointer disabled:cursor-not-allowed ${
                            currentProgress >= 100 ? 'is-complete' : ''
                          }`}
                        />
                      </div>
                      <div className="relative h-4 mt-1 text-[11px] font-medium select-none">
                        <span
                          className={`absolute left-0 ${
                            currentProgress === 0 ? 'text-blue-600 font-semibold' : 'text-slate-400'
                          }`}
                        >
                          0%
                        </span>
                        <span
                          className={`absolute left-1/2 -translate-x-1/2 tabular-nums ${
                            currentProgress === 50
                              ? 'text-blue-600 font-semibold'
                              : 'text-slate-400'
                          }`}
                        >
                          50%
                        </span>
                        <span
                          className={`absolute right-0 ${
                            currentProgress === 100
                              ? 'text-emerald-600 font-semibold'
                              : 'text-slate-400'
                          }`}
                        >
                          100%
                        </span>
                      </div>
                      {!isReadOnly && isPreApprovalStage && (
                        <p className="mt-1.5 text-[11px] text-slate-500">
                          Tiến độ sẽ mở khóa sau khi công việc được phê duyệt
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-between gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50/50 shrink-0">
              <div className="min-w-0">
                {isReadOnly && (
                  <p className="text-xs italic text-slate-500">
                    {isCompletedLocked
                      ? '* Công việc đã hoàn thành và bị khóa — bạn chỉ có quyền xem.'
                      : isPendingApprovalLocked
                        ? '* Công việc đang chờ phê duyệt — tất cả chỉ có quyền xem.'
                        : '* Bạn chỉ có quyền xem công việc này.'}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {isReadOnly ? (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Đóng
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onClose}
                      disabled={isSubmitting || isConfirmingComplete}
                      className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting || isConfirmingComplete}
                      className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          Đang lưu...
                        </>
                      ) : (
                        'Lưu công việc'
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Confirmation Dialog when marking a task 100% / Completed */}
      {pendingCompletionData && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isConfirmingComplete) {
              setPendingCompletionData(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-complete-task-title"
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3
                    id="confirm-complete-task-title"
                    className="text-base font-bold text-slate-900"
                  >
                    Xác nhận hoàn thành công việc (100%)
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Sau khi cập nhật tiến độ lên <strong>100% (Hoàn thành)</strong>, công việc{' '}
                    <span className="font-semibold text-slate-900">
                      {pendingCompletionData.title?.trim()}
                    </span>{' '}
                    sẽ bị <strong>khóa vĩnh viễn</strong> và không thể chỉnh sửa hoặc xóa. Bạn có
                    chắc chắn muốn tiếp tục?
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isConfirmingComplete}
                  onClick={() => setPendingCompletionData(null)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Quay lại
                </button>
                <button
                  type="button"
                  disabled={isConfirmingComplete}
                  onClick={handleConfirmComplete}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm"
                >
                  {isConfirmingComplete ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      Đang lưu...
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" aria-hidden="true" />
                      Xác nhận hoàn thành
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
    </ModalPortal>
  );
}

export default TaskFormModal;
