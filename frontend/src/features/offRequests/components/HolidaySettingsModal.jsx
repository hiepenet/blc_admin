import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Calendar, AlertCircle, Loader2 } from 'lucide-react';
import { DateInputVN, isValidYmd, formatYmdToDMY } from '../../../components/ui/DateInputVN.jsx';
import { extractVnYmd, getTodayVnYmd } from '../constants/offRequestOptions.js';

export function HolidaySettingsModal({
  isOpen,
  onClose,
  holidays = [],
  onCreateHoliday,
  onDeleteHoliday,
  isSaving = false,
  deletingId = null,
}) {
  const [name, setName] = useState('');
  const [fromDate, setFromDate] = useState(() => getTodayVnYmd());
  const [toDate, setToDate] = useState(() => getTodayVnYmd());
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (isOpen) {
      const today = getTodayVnYmd();
      setName('');
      setFromDate(today);
      setToDate(today);
      setFormError('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSaving && !deletingId) {
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, deletingId, onClose]);

  if (!isOpen) return null;

  const handleAddHoliday = async (event) => {
    event.preventDefault();
    setFormError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Vui lòng nhập tên kỳ nghỉ lễ.');
      return;
    }
    if (!isValidYmd(fromDate) || !isValidYmd(toDate)) {
      setFormError('Vui lòng chọn Từ ngày và Đến ngày hợp lệ (dd/mm/yyyy).');
      return;
    }
    if (toDate < fromDate) {
      setFormError('Đến ngày phải lớn hơn hoặc bằng Từ ngày.');
      return;
    }

    const ok = await onCreateHoliday?.({
      name: trimmedName,
      fromDate,
      toDate,
    });

    if (ok !== false) {
      setName('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSaving && !deletingId) {
          onClose?.();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="holiday-settings-title"
        className="w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 id="holiday-settings-title" className="text-lg font-bold text-slate-900">
              Cấu hình lịch nghỉ lễ
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Các ngày nằm trong lịch nghỉ lễ sẽ tự động được trừ khi nhân viên xin nghỉ nhiều ngày.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cấu hình lịch nghỉ lễ"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Add Holiday Form */}
          <form
            onSubmit={handleAddHoliday}
            className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3.5"
          >
            {formError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="holiday-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Tên kỳ nghỉ lễ *
                </label>
                <input
                  id="holiday-name"
                  type="text"
                  value={name}
                  disabled={isSaving}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Nghỉ Tết Nguyên Đán"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="holiday-from-date"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Từ ngày *
                </label>
                <DateInputVN
                  id="holiday-from-date"
                  value={fromDate}
                  disabled={isSaving}
                  onChange={setFromDate}
                  inputClassName="bg-white"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="holiday-to-date"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Đến ngày *
                </label>
                <DateInputVN
                  id="holiday-to-date"
                  value={toDate}
                  min={isValidYmd(fromDate) ? fromDate : ''}
                  disabled={isSaving}
                  onChange={setToDate}
                  inputClassName="bg-white"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Thêm kỳ nghỉ</span>
              </button>
            </div>
          </form>

          {/* Configured Holidays List */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Danh sách kỳ nghỉ lễ đã cấu hình ({holidays.length})
            </h3>

            {holidays.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-sm text-slate-500">
                Chưa có kỳ nghỉ lễ nào được cấu hình.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                {holidays.map((item) => {
                  const fromYmd = extractVnYmd(item.fromDate || item.from_date);
                  const toYmd = extractVnYmd(item.toDate || item.to_date || fromYmd);
                  const fromDMY = formatYmdToDMY(fromYmd) || fromYmd;
                  const toDMY = formatYmdToDMY(toYmd) || toYmd;
                  const isDeleting = deletingId === item.id;

                  return (
                    <div
                      key={item.id}
                      className="px-4 py-3 bg-white flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5 inline-flex items-center gap-1.5 tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                          <span>
                            {fromDMY === toDMY ? fromDMY : `${fromDMY} → ${toDMY}`}
                          </span>
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => onDeleteHoliday?.(item.id)}
                        aria-label={`Xóa kỳ nghỉ ${item.name}`}
                        className="p-2 rounded-lg text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default HolidaySettingsModal;
