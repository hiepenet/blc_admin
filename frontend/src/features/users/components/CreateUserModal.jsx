import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserPlus, X, Loader2, AlertCircle, Info } from 'lucide-react';
import { toast } from 'sonner';
import { createUserSchema } from '../schemas/userSchemas.js';
import { createUserApi, getNextUserIdApi } from '../api/usersApi.js';
import { DEPT_OPTIONS, ROLE_OPTIONS, STATUS_OPTIONS } from '../constants/userOptions.js';
import { SearchableSelect } from '../../../components/ui/SearchableSelect.jsx';

const DEFAULT_VALUES = {
  name: '',
  email: '',
  phone: '',
  dept: 'IT',
  role: 'Staff',
  status: 'Active',
};

export function CreateUserModal({ isOpen, onClose, onSuccess }) {
  const [nextId, setNextId] = useState('');
  const [isLoadingId, setIsLoadingId] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createUserSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const watchedDept = watch('dept');
  const watchedRole = watch('role');
  const watchedStatus = watch('status');

  useEffect(() => {
    if (!isOpen) {
      reset(DEFAULT_VALUES);
      setServerError('');
      setNextId('');
      setIsLoadingId(false);
      return;
    }

    let cancelled = false;
    setIsLoadingId(true);
    setServerError('');

    getNextUserIdApi()
      .then((id) => {
        if (!cancelled) {
          setNextId(id || '');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNextId('Tự động tạo');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingId(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, reset]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) {
    return null;
  }

  const onSubmit = async (data) => {
    setServerError('');
    try {
      const createdUser = await createUserApi({
        name: data.name.trim(),
        email: data.email.trim(),
        phone: data.phone.trim(),
        dept: data.dept,
        role: data.role,
        status: data.status,
      });
      onSuccess?.(createdUser);
      onClose();
    } catch (err) {
      const errMessage = err.message || 'Không thể tạo tài khoản nhân viên. Vui lòng thử lại.';
      setServerError(errMessage);
      toast.error(errMessage);
    }
  };

  const inputClass = (hasError) =>
    `w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 text-sm transition-all focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
        : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-user-modal-title"
        className="w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 id="create-user-modal-title" className="text-base font-bold text-slate-900">
                Thêm nhân viên mới
              </h2>
              <p className="text-xs text-slate-500">Thông tin tài khoản và phân quyền</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng"
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-5" noValidate>
          {serverError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-700 text-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <span>{serverError}</span>
            </div>
          )}

          {/* Row 1: Employee ID (read-only) & Full Name */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="create-user-id"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5"
              >
                MÃ NHÂN VIÊN
              </label>
              <input
                id="create-user-id"
                type="text"
                readOnly
                value={isLoadingId ? 'Đang tải...' : nextId}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-600 font-mono text-sm font-semibold cursor-not-allowed focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="create-user-name"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5"
              >
                HỌ VÀ TÊN <span className="text-red-500">*</span>
              </label>
              <input
                id="create-user-name"
                type="text"
                placeholder="VD: Nguyễn Văn A"
                {...register('name')}
                className={inputClass(Boolean(errors.name))}
              />
              {errors.name && (
                <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>
              )}
            </div>
          </div>

          {/* Row 2: Email & Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="create-user-email"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5"
              >
                EMAIL <span className="text-red-500">*</span>
              </label>
              <input
                id="create-user-email"
                type="email"
                placeholder="name@vietqr.vn"
                {...register('email')}
                className={inputClass(Boolean(errors.email))}
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="create-user-phone"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5"
              >
                SỐ ĐIỆN THOẠI <span className="text-red-500">*</span>
              </label>
              <input
                id="create-user-phone"
                type="tel"
                placeholder="0901234567"
                {...register('phone')}
                className={inputClass(Boolean(errors.phone))}
              />
              {errors.phone && (
                <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>
              )}
            </div>
          </div>

          {/* Row 3: Dept, Role, Status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="create-user-dept"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5"
              >
                BỘ PHẬN (DEPT)
              </label>
              <SearchableSelect
                id="create-user-dept"
                ariaLabel="Bộ phận"
                options={DEPT_OPTIONS}
                value={watchedDept || 'IT'}
                onChange={(nextVal) =>
                  setValue('dept', nextVal || 'IT', { shouldValidate: true, shouldDirty: true })
                }
                searchPlaceholder="Tìm nhanh bộ phận..."
                emptyText="Không tìm thấy bộ phận"
                error={Boolean(errors.dept)}
              />
              {errors.dept && (
                <p className="mt-1 text-xs text-red-600">{errors.dept.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="create-user-role"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5"
              >
                CHỨC VỤ (ROLE)
              </label>
              <SearchableSelect
                id="create-user-role"
                ariaLabel="Chức vụ"
                options={ROLE_OPTIONS}
                value={watchedRole || 'Staff'}
                onChange={(nextVal) =>
                  setValue('role', nextVal || 'Staff', { shouldValidate: true, shouldDirty: true })
                }
                searchPlaceholder="Tìm nhanh chức vụ..."
                emptyText="Không tìm thấy chức vụ"
                error={Boolean(errors.role)}
              />
              {errors.role && (
                <p className="mt-1 text-xs text-red-600">{errors.role.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="create-user-status"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5"
              >
                TRẠNG THÁI
              </label>
              <SearchableSelect
                id="create-user-status"
                ariaLabel="Trạng thái"
                options={STATUS_OPTIONS}
                value={watchedStatus || 'Active'}
                onChange={(nextVal) =>
                  setValue('status', nextVal || 'Active', {
                    shouldValidate: true,
                    shouldDirty: true,
                  })
                }
                searchPlaceholder="Tìm nhanh trạng thái..."
                emptyText="Không tìm thấy trạng thái"
                error={Boolean(errors.status)}
              />
              {errors.status && (
                <p className="mt-1 text-xs text-red-600">{errors.status.message}</p>
              )}
            </div>
          </div>

          {/* Subtle Default Password Policy Note */}
          <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-100 flex items-center gap-2.5 text-blue-700 text-xs">
            <Info className="w-4 h-4 shrink-0 text-blue-500" />
            <span>Mật khẩu mặc định của tài khoản mới là Số điện thoại nhân viên.</span>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors flex items-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang tạo...
                </>
              ) : (
                'Tạo tài khoản'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateUserModal;
