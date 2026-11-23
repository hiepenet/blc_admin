import React, { useState, useEffect, useRef } from 'react';
import { Calendar } from 'lucide-react';
import { twMerge } from 'tailwind-merge';
import { isValidYmd, formatYmdToDMY, parseDMYToYmd } from '../../utils/dateVN.js';

export { isValidYmd, formatYmdToDMY, parseDMYToYmd };

function toInitialText(value) {
  if (!value) return '';
  return isValidYmd(value) ? formatYmdToDMY(value) : String(value);
}

export function DateInputVN({
  id,
  value = '',
  onChange,
  min = '',
  max = '',
  placeholder = 'dd/mm/yyyy',
  disabled = false,
  error = false,
  inputClassName = '',
  ariaLabel,
  ariaDescribedBy,
}) {
  const [textValue, setTextValue] = useState(() => toInitialText(value));
  const textValueRef = useRef(textValue);
  const pickerRef = useRef(null);

  textValueRef.current = textValue;

  useEffect(() => {
    const normalizedExternal = value || '';
    if (normalizedExternal === '') {
      if (textValueRef.current !== '') {
        setTextValue('');
      }
      return;
    }

    if (isValidYmd(normalizedExternal)) {
      const parsedCurrent = textValueRef.current ? parseDMYToYmd(textValueRef.current) : null;
      if (parsedCurrent !== normalizedExternal) {
        setTextValue(formatYmdToDMY(normalizedExternal));
      }
      return;
    }

    if (textValueRef.current.trim() !== normalizedExternal) {
      setTextValue(normalizedExternal);
    }
  }, [value]);

  const handleTextChange = (event) => {
    const raw = event.target.value;
    setTextValue(raw);

    const trimmed = raw.trim();
    if (trimmed === '') {
      onChange?.('');
      return;
    }

    const parsedYmd = parseDMYToYmd(trimmed);
    if (parsedYmd) {
      onChange?.(parsedYmd);
      return;
    }

    // Propagate raw invalid/incomplete string so form validation blocks stale-date submission
    onChange?.(trimmed);
  };

  const handleBlur = () => {
    const trimmed = textValue.trim();
    if (trimmed === '') {
      setTextValue('');
      return;
    }

    const parsedYmd = parseDMYToYmd(trimmed);
    if (parsedYmd) {
      setTextValue(formatYmdToDMY(parsedYmd));
      return;
    }

    // Keep invalid text visible and propagated so user sees the error instead of silent revert
    setTextValue(trimmed);
    onChange?.(trimmed);
  };

  const handlePickerChange = (event) => {
    const nextYmd = event.target.value || '';
    setTextValue(formatYmdToDMY(nextYmd));
    onChange?.(nextYmd);
  };

  const handleOpenPicker = () => {
    if (disabled || !pickerRef.current) return;
    try {
      if (typeof pickerRef.current.showPicker === 'function') {
        pickerRef.current.showPicker();
        return;
      }
    } catch {
      // Fallback for browsers where showPicker is unsupported or blocked
    }
    pickerRef.current.focus();
    pickerRef.current.click();
  };

  const mergedInputClass = twMerge(
    'w-full px-3.5 py-2.5 pr-10 rounded-xl border text-sm transition-all focus:outline-none focus:ring-2',
    disabled
      ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
      : 'bg-slate-50 focus:bg-white text-slate-900 placeholder:text-slate-400 border-slate-200 focus:border-blue-500 focus:ring-blue-500/20',
    inputClassName,
    !disabled && error ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20' : ''
  );

  const safePickerValue = isValidYmd(value) ? value : '';

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        maxLength={10}
        value={textValue}
        onChange={handleTextChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={ariaDescribedBy || undefined}
        className={mergedInputClass}
      />

      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        data-testid={id ? `${id}-picker` : 'date-picker'}
        value={safePickerValue}
        min={isValidYmd(min) ? min : undefined}
        max={isValidYmd(max) ? max : undefined}
        disabled={disabled}
        onChange={handlePickerChange}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 opacity-0 pointer-events-none"
      />

      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        onClick={handleOpenPicker}
        aria-label="Chọn ngày từ lịch"
        className="absolute inset-y-0 right-0 pr-3 pl-2 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Calendar className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export default DateInputVN;
