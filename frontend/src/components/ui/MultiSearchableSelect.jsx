import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, Check, X } from 'lucide-react';
import { normalizeVietnamese } from './SearchableSelect.jsx';

export function MultiSearchableSelect({
  id,
  options = [],
  value = [],
  onChange,
  placeholder = 'Chọn...',
  searchPlaceholder = 'Tìm kiếm...',
  emptyText = 'Không tìm thấy kết quả',
  disabled = false,
  error = false,
  ariaLabel,
  className = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedSet = useMemo(() => new Set((value || []).map(String)), [value]);

  const selectedOptions = useMemo(
    () => options.filter((opt) => selectedSet.has(String(opt.value))),
    [options, selectedSet]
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

  const handleToggleOpen = () => {
    if (disabled) return;
    setIsOpen((prev) => {
      if (prev) {
        setQuery('');
      }
      return !prev;
    });
  };

  const handleToggleOption = (optValue) => {
    const key = String(optValue);
    const currentList = Array.isArray(value) ? value : [];
    const exists = currentList.some((v) => String(v) === key);
    const nextList = exists
      ? currentList.filter((v) => String(v) !== key)
      : [...currentList, optValue];
    onChange?.(nextList);
  };

  const handleRemoveChip = (event, optValue) => {
    event.stopPropagation();
    if (disabled) return;
    const key = String(optValue);
    const currentList = Array.isArray(value) ? value : [];
    onChange?.(currentList.filter((v) => String(v) !== key));
  };

  const borderClass = error
    ? 'border-red-300 focus-within:border-red-500 focus-within:ring-red-500/20'
    : 'border-slate-200 focus-within:border-blue-500 focus-within:ring-blue-500/20';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div
        onClick={handleToggleOpen}
        className={`w-full min-h-[42px] px-3 py-1.5 rounded-xl border text-sm flex items-center justify-between gap-2 transition-all focus-within:ring-2 ${
          disabled
            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
            : `bg-slate-50 hover:bg-white focus-within:bg-white cursor-pointer ${borderClass}`
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
          {selectedOptions.length === 0 ? (
            <span className="text-slate-400 py-1 px-0.5 truncate">{placeholder}</span>
          ) : (
            selectedOptions.map((opt) => (
              <span
                key={opt.value}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium"
              >
                <span className="truncate max-w-[160px]">{opt.label}</span>
                {!disabled && (
                  <button
                    type="button"
                    aria-label={`Xóa ${opt.label}`}
                    onClick={(e) => handleRemoveChip(e, opt.value)}
                    className="text-blue-500 hover:text-blue-800 rounded focus:outline-none cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))
          )}
        </div>

        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel || placeholder}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={(e) => {
            e.stopPropagation();
            handleToggleOpen();
          }}
          className="p-1 text-slate-400 hover:text-slate-600 rounded focus:outline-none shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {isOpen && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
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

          <ul
            role="listbox"
            aria-multiselectable="true"
            className="max-h-56 overflow-y-auto py-1"
          >
            {filteredOptions.length === 0 ? (
              <li className="px-3.5 py-4 text-center text-xs text-slate-400">{emptyText}</li>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = selectedSet.has(String(opt.value));
                return (
                  <li key={opt.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleToggleOption(opt.value)}
                      className={`w-full px-3.5 py-2 text-left text-sm flex items-center gap-2.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/70 text-blue-800 font-medium'
                          : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{opt.label}</div>
                        {opt.sublabel && (
                          <div className="text-xs text-slate-400 truncate">{opt.sublabel}</div>
                        )}
                      </div>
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

export default MultiSearchableSelect;
