import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserCog, X, Loader2, AlertCircle, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import { updateUserSchema } from '../schemas/userSchemas.js';
import { getUserByIdApi, updateUserApi } from '../api/usersApi.js';
import { DEPT_OPTIONS, ROLE_OPTIONS, STATUS_OPTIONS } from '../constants/userOptions.js';
import { SearchableSelect } from '../../../components/ui/SearchableSelect.jsx';

const EMPTY_VALUES = {
  name: '',
  email: '',
  phone: '',
  dept: 'IT',
  role: 'Staff',
  status: 'Active',
};

export function UpdateUserModal({ isOpen, userId, currentUserId, onClose, onSuccess }) {
  const [loadedUser, setLoadedUser] = useState(null);
  const [isLoadingUser, setIsLoadingUser] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [serverError, setServerError] = useState('');

  const isSelfEdit = Boolean(userId && currentUserId && userId === currentUserId);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(updateUserSchema),
    defaultValues: EMPTY_VALUES,
  });

  const watchedDept = watch('dept');
  const watchedRole = watch('role');
  const watchedStatus = watch('status');

  useEffect(() => {
    if (!isOpen || !userId) {
      reset(EMPTY_VALUES);
      setLoadedUser(null);
      setLoadError('');
      setServerError('');
      setIsLoadingUser(false);
      return;
    }

    let cancelled = false;
    setIsLoadingUser(true);
    setLoadError('');
    setServerError('');

    getUserByIdApi(userId)
      .then((userData) => {
        if (cancelled) return;
        setLoadedUser(userData);
        reset({
          name: userData.name || '',
          email: userData.email || '',
          phone: userData.phone || '',
          dept: userData.dept || 'IT',
          role: userData.role || 'Staff',
          status: userData.status || 'Active',
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err.message || 'Không thể tải thông tin nhân viên.');
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingUser(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, userId, reset]);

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
      const payload = {
        name: data.name.trim(),
        email: data.email.trim(),
        phone: data.phone.trim(),
        dept: data.dept,
        role: isSelfEdit && loadedUser ? loadedUser.role : data.role,
        status: isSelfEdit && loadedUser ? loadedUser.status : data.status,
      };
      const updatedUser = await updateUserApi(userId, payload);
      onSuccess?.(updatedUser);
      onClose();
    } catch (err) {
      const errMessage = err.message || 'Không thể cập nhật thông tin nhân viên. Vui lòng thử lại.';
      setServerError(errMessage);
      toast.error(errMessage);
    }
  };

  const inputClass = (hasError, disabled = false) =>
    `w-full px-3.5 py-2.5 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2 ${
      disabled
        ? 'border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed'
        : hasError
          ? 'bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 border-red-300 focus:border-red-500 focus:ring-red-500/20'
          : 'bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 border-slate-200 focus:border-blue-500 focus:ring-blue-500/20'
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
        aria-labelledby="update-user-modal-title"
        className="w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="update-user-modal-title" className="text-base font-bold text-slate-900">
                  Cập nhật nhân viên
                </h2>
                {loadedUser?.id && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono text-xs font-semibold">
                    {loadedUser.id}
                  </span>
                )}
              </div>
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

        {/* Body */}
        {isLoadingUser ? (
          <div className="p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
            <p className="text-sm">Đang tải thông tin nhân viên...</p>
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

            {/* Row 1: Full Name (full-width) */}
            <div>
              <label
                htmlFor="update-user-name"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5"
              >
                HỌ VÀ TÊN <span className="text-red-500">*</span>
              </label>
              <input
                id="update-user-name"
                type="text"
                placeholder="VD: Nguyễn Văn A"
                {...register('name')}
                className={inputClass(Boolean(errors.name))}
              />
              {errors.name && (
                <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>
              )}
            </div>

            {/* Row 2: Email & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="update-user-email"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5"
                >
                  EMAIL <span className="text-red-500">*</span>
                </label>
                <input
                  id="update-user-email"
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
                  htmlFor="update-user-phone"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5"
                >
                  SỐ ĐIỆN THOẠI <span className="text-red-500">*</span>
                </label>
                <input
                  id="update-user-phone"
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
                  htmlFor="update-user-dept"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5"
                >
                  BỘ PHẬN (DEPT)
                </label>
                <SearchableSelect
                  id="update-user-dept"
                  ariaLabel="Bộ phận"
                  options={DEPT_OPTIONS}
                  value={watchedDept || 'IT'}
                  onChange={(nextVal) =>
                    setValue('dept', nextVal || 'IT', {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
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
                  htmlFor="update-user-role"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5"
                >
                  CHỨC VỤ (ROLE)
                </label>
                <SearchableSelect
                  id="update-user-role"
                  ariaLabel="Chức vụ"
                  options={ROLE_OPTIONS}
                  value={watchedRole || 'Staff'}
                  disabled={isSelfEdit}
                  onChange={(nextVal) =>
                    setValue('role', nextVal || 'Staff', {
                      shouldValidate: true,
                      shouldDirty: true,
                    })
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
                  htmlFor="update-user-status"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5"
                >
                  TRẠNG THÁI
                </label>
                <SearchableSelect
                  id="update-user-status"
                  ariaLabel="Trạng thái"
                  options={STATUS_OPTIONS}
                  value={watchedStatus || 'Active'}
                  disabled={isSelfEdit}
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

            {isSelfEdit && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-amber-800 text-xs">
                <ShieldAlert className="w-4 h-4 shrink-0 text-amber-600" />
                <span>
                  Bạn không thể tự thay đổi chức vụ hoặc trạng thái tài khoản của chính mình.
                </span>
              </div>
            )}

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
                    Đang cập nhật...
                  </>
                ) : (
                  'Cập nhật'
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default UpdateUserModal;
