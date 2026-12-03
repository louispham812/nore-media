import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';

const STATUS_COLORS = {
  // Payment statuses
  'Chưa thanh toán': 'var(--p-red)',
  'Chờ tạm ứng': 'var(--p-orange)',
  'Đã đặt cọc 50%': 'var(--p-amber)',
  'Đã tạm ứng 50%': 'var(--p-amber)',
  'Đã đặt cọc 70%': 'var(--p-teal)',
  'Đã tạm ứng 70%': 'var(--p-teal)',
  'Đã thanh toán 100%': 'var(--p-green)',
  // Production stages
  'Đề xuất / Pitching': 'var(--p-indigo)',
  'Đang đàm phán': 'var(--p-amber)',
  'Tiền kỳ': 'var(--p-sky)',
  'Đang sản xuất': 'var(--p-blue)',
  'Hậu kỳ': 'var(--p-purple)',
  'Chỉnh sửa / Feedback': 'var(--p-orange)',
  'Hoàn thành': 'var(--p-green)',
  all: 'var(--p-text-muted)',
};

function getStatusColor(val) {
  if (!val) return null;
  if (STATUS_COLORS[val]) return STATUS_COLORS[val];
  const lower = String(val).toLowerCase();
  // Payment fallbacks
  if (lower.includes('100%') || lower.includes('đã thanh toán')) return 'var(--p-green)';
  if (lower.includes('70%')) return 'var(--p-teal)';
  if (lower.includes('50%') || lower.includes('đặt cọc')) return 'var(--p-amber)';
  if (lower.includes('chờ tạm ứng') || lower.includes('tạm ứng')) return 'var(--p-orange)';
  if (lower.includes('chưa')) return 'var(--p-red)';
  // Stage fallbacks
  if (lower.includes('hoàn thành')) return 'var(--p-green)';
  if (lower.includes('chỉnh sửa') || lower.includes('feedback')) return 'var(--p-orange)';
  if (lower.includes('hậu kỳ')) return 'var(--p-purple)';
  if (lower.includes('sản xuất')) return 'var(--p-blue)';
  if (lower.includes('tiền kỳ')) return 'var(--p-sky)';
  if (lower.includes('đàm phán')) return 'var(--p-amber)';
  if (lower.includes('đề xuất') || lower.includes('pitching')) return 'var(--p-indigo)';
  return 'var(--p-text-muted)';
}

export default function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder,
  pill = false,
  direction = 'auto',
  className = '',
  disabled = false,
  allowCustom = false,
}) {
  const { t } = useTranslation();
  const resolvedPlaceholder = placeholder || t('portal.select.placeholder');
  const [isOpen, setIsOpen] = useState(false);
  const [openUpwards, setOpenUpwards] = useState(direction === 'up');
  const [alignRight, setAlignRight] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const searchInputRef = useRef(null);

  const normalizedOptions = useMemo(() => {
    return options.map((opt) => {
      if (typeof opt === 'object' && opt !== null) {
        return {
          value: opt.value,
          label: opt.label || opt.value,
          color: opt.color || getStatusColor(opt.value),
        };
      }
      return {
        value: opt,
        label: opt,
        color: getStatusColor(opt),
      };
    });
  }, [options]);

  const selectedOption = normalizedOptions.find((opt) => opt.value === value);
  const displayLabel = selectedOption ? selectedOption.label : (value || resolvedPlaceholder);
  const currentColor = selectedOption ? selectedOption.color : (value ? getStatusColor(value) : null);

  const filteredOptions = useMemo(() => {
    if (!allowCustom || !searchQuery.trim()) return normalizedOptions;
    const q = searchQuery.toLowerCase().trim();
    return normalizedOptions.filter((opt) =>
      String(opt.label).toLowerCase().includes(q)
    );
  }, [normalizedOptions, searchQuery, allowCustom]);

  const isExactMatch = useMemo(() => {
    if (!searchQuery.trim()) return false;
    const q = searchQuery.toLowerCase().trim();
    return normalizedOptions.some((opt) => String(opt.value).toLowerCase() === q);
  }, [normalizedOptions, searchQuery]);

  const handleToggle = useCallback(() => {
    if (disabled) return;
    if (!isOpen && triggerRef.current) {
      setSearchQuery('');
      const rect = triggerRef.current.getBoundingClientRect();
      setAlignRight(rect.left + 240 > window.innerWidth);

      if (direction === 'up') {
        setOpenUpwards(true);
      } else if (direction === 'down') {
        setOpenUpwards(false);
      } else {
        const scrollParent = triggerRef.current.closest('.adm-modal-body') || null;
        if (scrollParent) {
          const parentRect = scrollParent.getBoundingClientRect();
          setOpenUpwards(parentRect.bottom - rect.bottom < 220);
        } else {
          const spaceBelow = window.innerHeight - rect.bottom;
          setOpenUpwards(spaceBelow < 240 && rect.top > 240);
        }
      }

      if (allowCustom) {
        setTimeout(() => searchInputRef.current?.focus(), 40);
      }
    }
    setIsOpen((prev) => !prev);
  }, [disabled, isOpen, direction, allowCustom]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (val) => {
    onChange?.(val);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div
      ref={containerRef}
      className={`adm-select-wrap ${pill ? 'is-pill' : ''} ${isOpen ? 'is-open' : ''} ${className}`}
      style={{ position: 'relative', zIndex: isOpen ? 50 : 1 }}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`adm-select-trigger ${pill ? 'is-pill' : ''}`}
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        disabled={disabled}
      >
        <span className="adm-select-trigger-content">
          {currentColor && (
            <span
              className="adm-select-dot"
              style={{ backgroundColor: currentColor }}
            />
          )}
          <span className="adm-select-text">{displayLabel}</span>
        </span>

        <svg
          className={`adm-select-chevron ${isOpen ? 'is-rotated' : ''}`}
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="adm-select-dropdown"
            className={`adm-select-dropdown ${openUpwards ? 'open-up' : 'open-down'} ${alignRight ? 'align-right' : ''}`}
            role="listbox"
            initial={{ opacity: 0, y: openUpwards ? 6 : -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: openUpwards ? 4 : -4, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
          {allowCustom && (
            <div className="adm-select-search">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                className="adm-select-search-input"
                placeholder={t('portal.select.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (searchQuery.trim()) {
                      handleSelect(searchQuery.trim());
                    }
                  }
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="adm-select-clear"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  title={t('portal.select.clearSearch')}
                >
                  ×
                </button>
              )}
            </div>
          )}

          {allowCustom && searchQuery.trim() && !isExactMatch && (
            <button
              type="button"
              className="adm-select-add-custom"
              onClick={() => handleSelect(searchQuery.trim())}
            >
              <span>+</span>
              <span>
                {t('portal.select.useNewValue')} <strong>"{searchQuery.trim()}"</strong>
              </span>
            </button>
          )}

          <div className="adm-select-options">
            {filteredOptions.length === 0 && (
              <div className="adm-select-empty">{t('portal.select.empty')}</div>
            )}

            {filteredOptions.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  className={`adm-select-option ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => handleSelect(opt.value)}
                  role="option"
                  aria-selected={isSelected}
                >
                  <span className="adm-select-option-content">
                    {opt.color && (
                      <span
                        className="adm-select-dot"
                        style={{ backgroundColor: opt.color }}
                      />
                    )}
                    <span className="adm-select-option-label">{opt.label}</span>
                  </span>

                  {isSelected && (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>
              );
            })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
