import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, Check, X } from 'lucide-react';

export function normalizeVietnamese(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

export function SearchableSelect({
  id,
  options = [],
  value = '',
  onChange,
  placeholder = 'Chọn...',
  searchPlaceholder = 'Tìm kiếm...',
  emptyText = 'Không tìm thấy kết quả',
  allowClear = false,
  clearLabel = 'Không có',
  disabled = false,
  error = false,
  ariaLabel,
  role,
  className = '',
  leftIcon = null,
  triggerClassName = '',
  placeholderClassName = 'text-slate-400',
  dropdownClassName = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const el = triggerRef.current;
    if (!el) return undefined;
    const handleNativeChange = (event) => {
      if (disabled) return;
      const nextVal = event?.target?.value ?? '';
      onChange?.(nextVal);
      setIsOpen(false);
      setQuery('');
    };
    el.addEventListener('change', handleNativeChange);
    return () => el.removeEventListener('change', handleNativeChange);
  }, [disabled, onChange]);

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === String(value)) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const normalizedQuery = normalizeVietnamese(query);
    if (!normalizedQuery) return options;
    return options.filter((opt) => {
      const haystack = normalizeVietnamese(
        [opt.label, opt.sublabel, opt.searchText, opt.value].filter(Boolean).join(' ')
      );
      return haystack.includes(normalizedQuery);
    });
  }, [options, query]);

  useEffect(() => {
    if (!isOpen) return;

    // Auto-focus quick filter input when dropdown opens
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }

    const handleMouseDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        setQuery('');
      }
    };

    // Capture phase so Escape closes dropdown without closing parent modal
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setIsOpen(false);
        setQuery('');
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen]);

  const handleToggle = () => {
    if (disabled) return;
    setIsOpen((prev) => {
      if (prev) {
        setQuery('');
      }
      return !prev;
    });
  };

  const handleSelect = (nextValue) => {
    onChange?.(nextValue);
    setIsOpen(false);
    setQuery('');
  };

  const displayLabel = selectedOption
    ? selectedOption.label
    : allowClear && !placeholder
      ? clearLabel
      : placeholder;

  const isPlaceholderShown = !selectedOption;

  const triggerBorderClass = error
    ? 'border-red-300 focus:border-red-500 focus:ring-red-500/20'
    : 'border-slate-200 focus:border-blue-500 focus:ring-blue-500/20';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        {leftIcon && (
          <span
            className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 flex items-center"
            aria-hidden="true"
          >
            {leftIcon}
          </span>
        )}

        <button
          id={id}
          ref={triggerRef}
          type="button"
          role={role}
          value={value}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={handleToggle}
          className={`w-full ${leftIcon ? 'pl-8' : 'pl-3.5'} py-2.5 rounded-xl border text-sm text-left flex items-center transition-all focus:outline-none focus:ring-2 ${
            allowClear && selectedOption && !disabled ? 'pr-14' : 'pr-9'
          } ${
            disabled
              ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
              : `bg-slate-50 hover:bg-white focus:bg-white cursor-pointer ${triggerBorderClass}`
          } ${triggerClassName}`}
        >
          <span
            title={displayLabel}
            className={`truncate block w-full ${
              isPlaceholderShown ? placeholderClassName : 'text-slate-900 font-medium'
            }`}
          >
            {displayLabel}
          </span>
        </button>

        {allowClear && selectedOption && !disabled && (
          <button
            type="button"
            aria-label="Xóa lựa chọn"
            onClick={(e) => {
              e.stopPropagation();
              handleSelect('');
            }}
            className="absolute right-8 p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}

        <ChevronDown
          aria-hidden="true"
          className={`w-4 h-4 text-slate-400 transition-transform pointer-events-none absolute right-3 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </div>

      {isOpen && (
        <div
          className={`absolute left-0 right-0 mt-1.5 z-50 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden ${dropdownClassName}`}
        >
          <div className="p-2 border-b border-slate-100 bg-slate-50/70">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
            </div>
          </div>

          <ul role="listbox" className="max-h-56 overflow-y-auto py-1">
            {allowClear && !normalizeVietnamese(query) && (
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={!value}
                  onClick={() => handleSelect('')}
                  className={`w-full px-3.5 py-2 text-left text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    !value
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : 'text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{clearLabel}</span>
                  {!value && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                </button>
              </li>
            )}

            {filteredOptions.length === 0 ? (
              <li className="px-3.5 py-4 text-center text-xs text-slate-400">{emptyText}</li>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSelect(opt.value)}
                      className={`w-full px-3.5 py-2 text-left text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{opt.label}</div>
                        {opt.sublabel && (
                          <div className="text-xs text-slate-400 truncate">{opt.sublabel}</div>
                        )}
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export default SearchableSelect;
