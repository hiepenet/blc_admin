import React, { useState, useEffect, useMemo } from 'react';
import { X, Info, AlertCircle, Loader2, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { DateInputVN, isValidYmd } from '../../../components/ui/DateInputVN.jsx';
import {
  OFF_DATETIME_OPTIONS,
  OFF_REASON_OPTIONS,
  calculateClientEffectiveOffDays,
  formatOffDays,
  getTodayVnYmd,
} from '../constants/offRequestOptions.js';

export function CreateOffRequestModal({
  isOpen,
  onClose,
  onSubmit,
  leaveSummary = {},
  holidays = [],
  isSubmitting = false,
}) {
  const todayYmd = useMemo(() => getTodayVnYmd(), []);
  const [offDatetime, setOffDatetime] = useState('Full');
  const [fromDate, setFromDate] = useState(todayYmd);
  const [toDate, setToDate] = useState(todayYmd);
  const [reasonCategory, setReasonCategory] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (isOpen) {
      const currentToday = getTodayVnYmd();
      setOffDatetime('Full');
      setFromDate(currentToday);
      setToDate(currentToday);
      setReasonCategory('');
      setCustomReason('');
      setFormError('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  const effectiveToDate = offDatetime === 'Multi' ? toDate : fromDate;

  const effectiveDays = useMemo(
    () =>
      calculateClientEffectiveOffDays(
        {
          offDatetime,
          fromDate,
          toDate: effectiveToDate,
        },
        holidays
      ),
    [offDatetime, fromDate, effectiveToDate, holidays]
  );

  if (!isOpen) return null;

  const usedThisYear = formatOffDays(leaveSummary?.usedThisYear ?? 0);
  const maxOffDays = leaveSummary?.maxOffDays ?? 12;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    if (!isValidYmd(fromDate)) {
      setFormError('Vui lòng chọn ngày nghỉ hợp lệ (dd/mm/yyyy).');
      return;
    }

    if (offDatetime === 'Multi') {
      if (!isValidYmd(toDate)) {
        setFormError('Vui lòng chọn ngày kết thúc hợp lệ (dd/mm/yyyy).');
        return;
      }
      if (toDate < fromDate) {
        setFormError('Đến ngày phải lớn hơn hoặc bằng Từ ngày.');
        return;
      }
    }

    if (effectiveDays <= 0) {
      setFormError('Khoảng thời gian đã chọn trùng ngày nghỉ cuối tuần hoặc ngày lễ (0 ngày tính phép).');
      return;
    }

    if (!reasonCategory) {
      setFormError('Vui lòng chọn lý do nghỉ.');
      return;
    }

    if (reasonCategory === 'Khác' && !customReason.trim()) {
      setFormError('Vui lòng nhập chi tiết lý do nghỉ khi chọn mục Khác.');
      return;
    }

    await onSubmit?.({
      offDatetime,
      fromDate,
      toDate: offDatetime === 'Multi' ? toDate : fromDate,
      reasonCategory,
      customReason: reasonCategory === 'Khác' ? customReason.trim() : '',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose?.();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-off-request-title"
        className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 id="create-off-request-title" className="text-lg font-bold text-slate-900">
            Tạo yêu cầu mới
          </h2>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Light-blue Quota Info Banner */}
          <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-sm flex items-start gap-2.5">
            <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="font-medium">
              {`Quỹ phép của bạn: Bạn đã nghỉ ${usedThisYear} / ${maxOffDays} ngày.`}
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {/* Field: Loại thời gian */}
          <div className="space-y-1.5">
            <label
              htmlFor="off-datetime-type"
              className="block text-sm font-semibold text-slate-700"
            >
              Loại thời gian
            </label>
            <select
              id="off-datetime-type"
              value={offDatetime}
              disabled={isSubmitting}
              onChange={(e) => {
                const nextType = e.target.value;
                setOffDatetime(nextType);
                if (nextType !== 'Multi') {
                  setToDate(fromDate);
                } else if (!toDate || toDate < fromDate) {
                  setToDate(fromDate);
                }
              }}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              {OFF_DATETIME_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Date Fields */}
          {offDatetime !== 'Multi' ? (
            <div className="space-y-1.5">
              <label
                htmlFor="off-single-date"
                className="block text-sm font-semibold text-slate-700"
              >
                Chọn ngày *
              </label>
              <DateInputVN
                id="off-single-date"
                value={fromDate}
                disabled={isSubmitting}
                onChange={(nextYmd) => {
                  setFromDate(nextYmd);
                  setToDate(nextYmd);
                }}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="off-from-date"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Từ ngày *
                </label>
                <DateInputVN
                  id="off-from-date"
                  value={fromDate}
                  disabled={isSubmitting}
                  onChange={(nextYmd) => setFromDate(nextYmd)}
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="off-to-date"
                  className="block text-sm font-semibold text-slate-700"
                >
                  Đến ngày *
                </label>
                <DateInputVN
                  id="off-to-date"
                  value={toDate}
                  min={isValidYmd(fromDate) ? fromDate : ''}
                  disabled={isSubmitting}
                  onChange={(nextYmd) => setToDate(nextYmd)}
                />
              </div>
            </div>
          )}

          {/* Live Calculation Preview Badge */}
          <div
            className={`p-3 rounded-xl border text-xs font-medium flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
              effectiveDays <= 0
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-1.5 font-bold">
              {effectiveDays <= 0 ? (
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              )}
              <span>{`Số ngày nghỉ tính phép: ${formatOffDays(effectiveDays)} ngày`}</span>
            </div>

            <div>
              {effectiveDays >= 2 ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-semibold">
                  Cần BoD phê duyệt (&gt;= 2 ngày)
                </span>
              ) : effectiveDays > 0 ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-semibold">
                  Manager bộ phận / BoD phê duyệt
                </span>
              ) : (
                <span className="text-amber-700 font-semibold">
                  Trùng ngày nghỉ cuối tuần / ngày lễ
                </span>
              )}
            </div>
          </div>

          {/* Field: Lý do nghỉ * */}
          <div className="space-y-1.5">
            <label
              htmlFor="off-reason-category"
              className="block text-sm font-semibold text-slate-700"
            >
              Lý do nghỉ *
            </label>
            <select
              id="off-reason-category"
              value={reasonCategory}
              disabled={isSubmitting}
              onChange={(e) => setReasonCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              <option value="">Chọn lý do nghỉ...</option>
              {OFF_REASON_OPTIONS.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
          </div>

          {/* Conditional Field: Chi tiết lý do * when Khác is selected */}
          {reasonCategory === 'Khác' && (
            <div className="space-y-1.5">
              <label
                htmlFor="off-custom-reason"
                className="block text-sm font-semibold text-slate-700"
              >
                Chi tiết lý do *
              </label>
              <textarea
                id="off-custom-reason"
                rows={3}
                value={customReason}
                disabled={isSubmitting}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Nhập lý do nghỉ cụ thể..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Đang gửi...</span>
                </>
              ) : (
                <span>Gửi yêu cầu</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateOffRequestModal;
