import React, { useState, useEffect, useMemo } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Bug,
  X,
  Loader2,
  AlertCircle,
  Clock,
  User,
  Lock,
  Check,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { issueFormSchema } from '../schemas/issueSchemas.js';
import { getIssueByIdApi, createIssueApi, updateIssueApi } from '../api/issuesApi.js';
import {
  ISSUE_SEVERITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
  normalizeIssueStatus,
  formatDateTimeHM_DMY,
  isUserRelatedToIssue,
} from '../constants/issueOptions.js';
import { IssueImageUploader } from './IssueImageUploader.jsx';
import { SearchableSelect } from '../../../components/ui/SearchableSelect.jsx';
import { MultiSearchableSelect } from '../../../components/ui/MultiSearchableSelect.jsx';
import { RichTextEditor } from '../../../components/ui/RichTextEditor.jsx';
import { ModalPortal } from '../../../components/ui/ModalPortal.jsx';
import { normalizeDescriptionForEditor, isRichTextEmpty } from '../../../utils/richText.js';

function buildCreateDefaults(currentUser) {
  return {
    title: '',
    description: '',
    system: '',
    severity: 'Medium',
    status: 'Open',
    assignee: currentUser?.id || '',
    supervisor: '',
    collaborators: [],
    slaHours: 24,
    imageUrls: [],
  };
}

export function IssueFormModal({
  isOpen,
  mode = 'create',
  issueId = null,
  onlyMine = false,
  taskTypes = [],
  employees = [],
  currentUser = null,
  onClose,
  onSuccess,
}) {
  const isEdit = mode === 'edit';
  const [loadedIssue, setLoadedIssue] = useState(null);
  const [isLoadingIssue, setIsLoadingIssue] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [serverError, setServerError] = useState('');
  const [pendingCloseData, setPendingCloseData] = useState(null);
  const [isConfirmingClose, setIsConfirmingClose] = useState(false);
  const [isUploadingImages, setIsUploadingImages] = useState(false);

  const isClosedLocked = isEdit && Boolean(loadedIssue && loadedIssue.status === 'Closed');
  const hasEditPermission =
    !isEdit || !loadedIssue || isUserRelatedToIssue(loadedIssue, currentUser);
  const isReadOnly = isClosedLocked || !hasEditPermission;

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(issueFormSchema),
    defaultValues: buildCreateDefaults(currentUser),
  });

  const systemOptions = useMemo(() => {
    const byId = new Map();
    for (const t of taskTypes) {
      byId.set(String(t.typeId), t);
    }
    if (loadedIssue?.systemType?.typeId && !byId.has(String(loadedIssue.systemType.typeId))) {
      byId.set(String(loadedIssue.systemType.typeId), loadedIssue.systemType);
    }
    return [...byId.values()].map((t) => ({
      value: String(t.typeId),
      label: t.typeName,
      sublabel: t.typeDescription || undefined,
    }));
  }, [taskTypes, loadedIssue]);

  const employeeOptions = useMemo(() => {
    const byId = new Map();
    for (const emp of employees) {
      byId.set(emp.id, emp);
    }

    const fallbackUsers = [
      loadedIssue?.assigneeUser,
      loadedIssue?.supervisorUser,
      loadedIssue?.reporterUser,
      ...(Array.isArray(loadedIssue?.collaboratorUsers) ? loadedIssue.collaboratorUsers : []),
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
  }, [employees, loadedIssue]);

  useEffect(() => {
    if (!isOpen) {
      setLoadedIssue(null);
      setLoadError('');
      setServerError('');
      setPendingCloseData(null);
      setIsConfirmingClose(false);
      setIsLoadingIssue(false);
      return;
    }

    if (!isEdit) {
      setLoadedIssue(null);
      setLoadError('');
      setServerError('');
      setPendingCloseData(null);
      setIsConfirmingClose(false);
      setIsLoadingIssue(false);
      reset(buildCreateDefaults(currentUser));
      return;
    }

    if (!issueId) return;

    let cancelled = false;
    setLoadedIssue(null);
    setPendingCloseData(null);
    setIsConfirmingClose(false);
    setIsLoadingIssue(true);
    setLoadError('');
    setServerError('');

    getIssueByIdApi(issueId)
      .then((issueData) => {
        if (cancelled) return;
        const normalizedIssue = issueData
          ? { ...issueData, status: normalizeIssueStatus(issueData.status) }
          : null;
        setLoadedIssue(normalizedIssue);
        if (normalizedIssue) {
          reset({
            title: normalizedIssue.title || '',
            description: normalizedIssue.description || '',
            system: normalizedIssue.system ? String(normalizedIssue.system) : '',
            severity: normalizedIssue.severity || 'Medium',
            status: normalizedIssue.status || 'Open',
            assignee: normalizedIssue.assignee || '',
            supervisor: normalizedIssue.supervisor || '',
            collaborators: Array.isArray(normalizedIssue.collaborators)
              ? normalizedIssue.collaborators
              : [],
            slaHours:
              normalizedIssue.slaHours !== null && normalizedIssue.slaHours !== undefined
                ? Number(normalizedIssue.slaHours)
                : 24,
            imageUrls: Array.isArray(normalizedIssue.imageUrls) ? normalizedIssue.imageUrls : [],
          });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err.message || 'Không thể tải thông tin sự cố.');
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingIssue(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isEdit, issueId, currentUser?.id, reset]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (pendingCloseData) {
        if (!isConfirmingClose) {
          event.preventDefault();
          setPendingCloseData(null);
        }
        return;
      }
      if (!isSubmitting) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, isConfirmingClose, pendingCloseData, onClose]);

  if (!isOpen) {
    return null;
  }

  const currentStatus = normalizeIssueStatus(watch('status'));
  const currentStepIndex = Math.max(
    0,
    ISSUE_STATUS_OPTIONS.findIndex((opt) => opt.value === currentStatus)
  );

  const handleStatusSelect = (nextStatus) => {
    if (isReadOnly || isSubmitting) return;
    setValue('status', nextStatus, { shouldValidate: true, shouldDirty: true });
  };

  const executeSubmit = async (data) => {
    try {
      const normalizedDescription = normalizeDescriptionForEditor(data.description);
      const payload = {
        title: data.title.trim(),
        description: isRichTextEmpty(normalizedDescription) ? '' : normalizedDescription,
        system: data.system,
        severity: data.severity,
        status: data.status,
        assignee: data.assignee,
        supervisor: data.supervisor || null,
        collaborators: Array.isArray(data.collaborators) ? data.collaborators : [],
        slaHours: Number(data.slaHours ?? 24),
        imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls : [],
      };

      const result = isEdit
        ? await updateIssueApi(issueId, payload, { mine: onlyMine })
        : await createIssueApi(payload, { mine: onlyMine });

      setPendingCloseData(null);
      onSuccess?.(result, mode);
      onClose();
    } catch (err) {
      setPendingCloseData(null);
      const errMessage =
        err.message ||
        (isEdit
          ? 'Không thể cập nhật issue. Vui lòng thử lại.'
          : 'Không thể gửi báo cáo lỗi. Vui lòng thử lại.');
      setServerError(errMessage);
      toast.error(errMessage);
    }
  };

  const onSubmit = async (data) => {
    if (isReadOnly) return;
    setServerError('');

    if (data.status === 'Closed') {
      setPendingCloseData(data);
      return;
    }

    await executeSubmit(data);
  };

  const handleConfirmCloseIssue = async () => {
    if (!pendingCloseData || isConfirmingClose) return;
    setIsConfirmingClose(true);
    try {
      await executeSubmit(pendingCloseData);
    } finally {
      setIsConfirmingClose(false);
    }
  };

  const inputClass = (hasError) =>
    `w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 text-sm transition-all focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed ${
      hasError
        ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
        : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20'
    }`;

  const reporterName = loadedIssue?.reporterUser?.name || loadedIssue?.reporter || '—';
  const reportedAtLabel = formatDateTimeHM_DMY(loadedIssue?.reportedAt) || '—';

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (
          e.target === e.currentTarget &&
          !isSubmitting &&
          !isConfirmingClose &&
          !pendingCloseData
        ) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="issue-form-modal-title"
        className="w-full max-w-6xl max-h-[92vh] bg-white rounded-2xl shadow-xl border border-slate-200 flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                isClosedLocked
                  ? 'bg-emerald-50 text-emerald-600'
                  : isEdit
                    ? 'bg-blue-50 text-blue-600'
                    : 'bg-red-50 text-red-600'
              }`}
            >
              {isClosedLocked ? (
                <Lock className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Bug className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="issue-form-modal-title" className="text-base font-bold text-slate-900">
                  {isReadOnly ? 'Chi tiết Issue / Bug' : 'Báo cáo Issue / Bug'}
                </h2>
                {isEdit && loadedIssue?.id && (
                  <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-mono text-xs font-semibold border border-blue-100">
                    {loadedIssue.id}
                  </span>
                )}
                {isClosedLocked && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    Đã đóng · Đã khóa
                  </span>
                )}
              </div>

              {isEdit && loadedIssue ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                  <span className="inline-flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>Người tạo:</span>
                    <span className="font-semibold text-slate-700">{reporterName}</span>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                    <span>Ngày tạo:</span>
                    <span className="font-medium text-slate-700">{reportedAtLabel}</span>
                  </span>
                </div>
              ) : (
                <p className="text-xs text-slate-500 mt-0.5">
                  Mô tả chi tiết lỗi phát sinh và phân công người xử lý kịp thời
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
        {isLoadingIssue ? (
          <div className="p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600" aria-hidden="true" />
            <p className="text-sm">Đang tải thông tin sự cố...</p>
          </div>
        ) : loadError ? (
          <div className="p-6 space-y-4">
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-700 text-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" aria-hidden="true" />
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
            <div className="p-6 overflow-y-auto flex-1 space-y-5">
              {/* 5-Step Horizontal Status Stepper (Edit mode) */}
              {isEdit && (
                <nav
                  aria-label="Tiến trình trạng thái Issue"
                  className="px-4 py-3.5 rounded-xl bg-slate-50/90 border border-slate-200/80"
                >
                  <ol className="flex items-center justify-between w-full">
                    {ISSUE_STATUS_OPTIONS.map((step, idx) => {
                      const isDone = idx < currentStepIndex;
                      const isCurrent = idx === currentStepIndex;
                      const isLast = idx === ISSUE_STATUS_OPTIONS.length - 1;

                      return (
                        <li
                          key={step.value}
                          className={`flex items-center ${isLast ? 'shrink-0' : 'flex-1'}`}
                        >
                          <button
                            type="button"
                            disabled={isReadOnly || isSubmitting}
                            aria-current={isCurrent ? 'step' : undefined}
                            aria-label={`Trạng thái ${step.shortLabel}`}
                            onClick={() => handleStatusSelect(step.value)}
                            className={`flex flex-col items-center gap-1.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 rounded-lg px-1.5 py-0.5 ${
                              isReadOnly || isSubmitting ? 'cursor-default' : 'cursor-pointer'
                            }`}
                          >
                            <span
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                                isDone || isCurrent
                                  ? 'bg-blue-600 text-white shadow-sm'
                                  : 'bg-white text-slate-400 border-2 border-slate-200 group-hover:border-blue-300'
                              }`}
                            >
                              {isDone ? (
                                <Check className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                idx + 1
                              )}
                            </span>
                            <span
                              className={`text-[11px] whitespace-nowrap tracking-wide transition-colors ${
                                isCurrent
                                  ? 'font-bold text-blue-600'
                                  : isDone
                                    ? 'font-semibold text-blue-600'
                                    : 'font-medium text-slate-400 group-hover:text-slate-600'
                              }`}
                            >
                              {step.shortLabel}
                            </span>
                          </button>

                          {!isLast && (
                            <div
                              aria-hidden="true"
                              className={`h-0.5 flex-1 mx-2 -mt-5 rounded-full transition-colors ${
                                idx < currentStepIndex ? 'bg-blue-600' : 'bg-slate-200'
                              }`}
                            />
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </nav>
              )}

              {isClosedLocked && (
                <div
                  role="status"
                  className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-emerald-800 text-sm"
                >
                  <Lock className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" aria-hidden="true" />
                  <span>
                    Issue này đã đóng (Closed) và đã bị khóa. Bạn chỉ có thể xem thông tin (có thể
                    bấm <strong>Phóng to</strong> để đọc mô tả dài hoặc bấm vào ảnh để xem lớn),
                    không thể chỉnh sửa hoặc xóa.
                  </span>
                </div>
              )}

              {serverError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-700 text-sm"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" aria-hidden="true" />
                  <span>{serverError}</span>
                </div>
              )}

              {/* 2-Column Jira/Linear Layout */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column: Title + Rich Text Description + Image Uploader */}
                <div className="lg:col-span-7 flex flex-col gap-4 min-w-0">
                  <div>
                    <label
                      htmlFor="issue-title"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Tiêu đề lỗi <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="issue-title"
                      type="text"
                      disabled={isReadOnly}
                      placeholder="Nhập tiêu đề ngắn gọn mô tả lỗi..."
                      {...register('title')}
                      className={`${inputClass(Boolean(errors.title))} text-base font-medium`}
                    />
                    {errors.title && (
                      <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>
                    )}
                  </div>

                  <div className="flex flex-col min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="issue-description"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Mô tả hiện tượng lỗi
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
                          id="issue-description"
                          value={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly || isSubmitting}
                          error={Boolean(errors.description)}
                          minHeightClass="min-h-[240px]"
                          ariaLabel="Mô tả hiện tượng lỗi"
                          placeholder="Mô tả chi tiết lỗi, các bước tái hiện, kết quả mong đợi..."
                        />
                      )}
                    />
                    {errors.description && (
                      <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>
                    )}
                  </div>

                  <div>
                    <Controller
                      name="imageUrls"
                      control={control}
                      render={({ field }) => (
                        <IssueImageUploader
                          value={field.value}
                          onChange={field.onChange}
                          onUploadingChange={setIsUploadingImages}
                          disabled={isReadOnly || isSubmitting}
                        />
                      )}
                    />
                    {errors.imageUrls && (
                      <p className="mt-1 text-xs text-red-600">{errors.imageUrls.message}</p>
                    )}
                  </div>
                </div>

                {/* Right Column: Structured Attributes Panel */}
                <div className="lg:col-span-5 space-y-3.5 lg:border-l lg:border-slate-100 lg:pl-6 min-w-0">
                  {/* Hệ thống - Hạng mục */}
                  <div>
                    <label
                      htmlFor="issue-system"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Hệ thống - Hạng mục <span className="text-red-500">*</span>
                    </label>
                    <Controller
                      name="system"
                      control={control}
                      render={({ field }) => (
                        <SearchableSelect
                          id="issue-system"
                          ariaLabel="Hệ thống - Hạng mục"
                          options={systemOptions}
                          value={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly}
                          placeholder="Chọn hệ thống - hạng mục..."
                          searchPlaceholder="Tìm nhanh hệ thống..."
                          error={Boolean(errors.system)}
                        />
                      )}
                    />
                    {errors.system && (
                      <p className="mt-1 text-xs text-red-600">{errors.system.message}</p>
                    )}
                  </div>

                  {/* Trạng thái hiện tại & Mức độ nghiêm trọng */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="issue-status"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Trạng thái hiện tại
                      </label>
                      <select
                        id="issue-status"
                        disabled={isReadOnly}
                        value={currentStatus}
                        onChange={(e) => handleStatusSelect(e.target.value)}
                        className={inputClass(Boolean(errors.status))}
                      >
                        {ISSUE_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      {errors.status && (
                        <p className="mt-1 text-xs text-red-600">{errors.status.message}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="issue-severity"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Mức độ nghiêm trọng
                      </label>
                      <select
                        id="issue-severity"
                        disabled={isReadOnly}
                        {...register('severity')}
                        className={inputClass(Boolean(errors.severity))}
                      >
                        {ISSUE_SEVERITY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      {errors.severity && (
                        <p className="mt-1 text-xs text-red-600">{errors.severity.message}</p>
                      )}
                    </div>
                  </div>

                  {/* Người xử lý */}
                  <div>
                    <label
                      htmlFor="issue-assignee"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Người xử lý <span className="text-red-500">*</span>
                    </label>
                    <Controller
                      name="assignee"
                      control={control}
                      render={({ field }) => (
                        <SearchableSelect
                          id="issue-assignee"
                          ariaLabel="Người xử lý"
                          options={employeeOptions}
                          value={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly}
                          placeholder="Chọn người xử lý..."
                          searchPlaceholder="Tìm nhanh nhân viên..."
                          error={Boolean(errors.assignee)}
                        />
                      )}
                    />
                    {errors.assignee && (
                      <p className="mt-1 text-xs text-red-600">{errors.assignee.message}</p>
                    )}
                  </div>

                  {/* Người giám sát */}
                  <div>
                    <label
                      htmlFor="issue-supervisor"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Người giám sát
                    </label>
                    <Controller
                      name="supervisor"
                      control={control}
                      render={({ field }) => (
                        <SearchableSelect
                          id="issue-supervisor"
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
                      htmlFor="issue-collaborators"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Người phối hợp
                    </label>
                    <Controller
                      name="collaborators"
                      control={control}
                      render={({ field }) => (
                        <MultiSearchableSelect
                          id="issue-collaborators"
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

                  {/* SLA xử lý (Giờ) */}
                  <div>
                    <label
                      htmlFor="issue-sla-hours"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      SLA xử lý (Giờ)
                    </label>
                    <input
                      id="issue-sla-hours"
                      type="number"
                      min="0"
                      max="10000"
                      step="1"
                      disabled={isReadOnly}
                      placeholder="24"
                      {...register('slaHours')}
                      className={inputClass(Boolean(errors.slaHours))}
                    />
                    {errors.slaHours && (
                      <p className="mt-1 text-xs text-red-600">{errors.slaHours.message}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-between gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50/50 shrink-0">
              <div className="min-w-0">
                {isReadOnly && (
                  <p className="text-xs italic text-slate-500">
                    {isClosedLocked
                      ? '* Issue đã đóng và bị khóa — bạn chỉ có quyền xem.'
                      : '* Bạn chỉ có quyền xem issue này.'}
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
                      disabled={isSubmitting || isConfirmingClose}
                      className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting || isConfirmingClose || isUploadingImages}
                      className={`px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-60 disabled:cursor-not-allowed transition-colors flex items-center gap-2 cursor-pointer shadow-sm ${
                        isEdit
                          ? 'bg-blue-600 hover:bg-blue-700'
                          : 'bg-red-600 hover:bg-red-700'
                      }`}
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          Đang lưu...
                        </>
                      ) : isEdit ? (
                        'Lưu thay đổi'
                      ) : (
                        'Gửi báo cáo lỗi'
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Confirmation Dialog when setting status to Closed */}
      {pendingCloseData && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isConfirmingClose) {
              setPendingCloseData(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-close-issue-title"
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3
                    id="confirm-close-issue-title"
                    className="text-base font-bold text-slate-900"
                  >
                    Xác nhận đóng Issue
                  </h3>
                  <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                    Sau khi chuyển trạng thái sang <strong>Closed (Đã đóng)</strong>, issue{' '}
                    <span className="font-semibold text-slate-900">
                      {pendingCloseData.title?.trim()}
                    </span>{' '}
                    sẽ bị <strong>khóa vĩnh viễn</strong> và không thể chỉnh sửa hoặc xóa. Bạn có
                    chắc chắn muốn tiếp tục?
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isConfirmingClose}
                  onClick={() => setPendingCloseData(null)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  Quay lại
                </button>
                <button
                  type="button"
                  disabled={isConfirmingClose}
                  onClick={handleConfirmCloseIssue}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm"
                >
                  {isConfirmingClose ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      Đang lưu...
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" aria-hidden="true" />
                      Xác nhận đóng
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

export default IssueFormModal;
