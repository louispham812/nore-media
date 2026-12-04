import { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';

const STATUS_COLORS = {
  // Payment statuses
  'Chưa thanh toán': 'var(--p-red)',
  'Chờ tạm ứng': 'var(--p-accent)',
  'Đã đặt cọc 50%': 'var(--p-accent)',
  'Đã tạm ứng 50%': 'var(--p-accent)',
  'Đã đặt cọc 70%': 'var(--p-accent)',
  'Đã tạm ứng 70%': 'var(--p-accent)',
  'Đã thanh toán 100%': 'var(--p-green)',
  // Production stages
  'Đề xuất / Pitching': 'var(--p-text-muted)',
  'Đang đàm phán': 'var(--p-text-muted)',
  'Tiền kỳ': 'var(--p-text-muted)',
  'Đang sản xuất': 'var(--p-accent)',
  'Hậu kỳ': 'var(--p-accent)',
  'Chỉnh sửa / Feedback': 'var(--p-accent)',
  'Hoàn thành': 'var(--p-green)',
  all: 'var(--p-text-muted)',
};

function getStatusColor(val) {
  if (!val) return null;
  if (STATUS_COLORS[val]) return STATUS_COLORS[val];
  const lower = String(val).toLowerCase();
  // Payment fallbacks
  if (lower.includes('100%') || lower.includes('đã thanh toán')) return 'var(--p-green)';
  if (lower.includes('70%') || lower.includes('50%') || lower.includes('đặt cọc') || lower.includes('tạm ứng')) return 'var(--p-accent)';
  if (lower.includes('chưa')) return 'var(--p-red)';
  // Stage fallbacks
  if (lower.includes('hoàn thành')) return 'var(--p-green)';
  if (lower.includes('chỉnh sửa') || lower.includes('feedback') || lower.includes('hậu kỳ') || lower.includes('sản xuất')) return 'var(--p-accent)';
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
  const [popoverStyle, setPopoverStyle] = useState({
    top: 0,
    left: 0,
    minWidth: 180,
    maxWidth: 320,
    openUp: false,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const dropdownRef = useRef(null);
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

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const gap = 4;
    const pad = 8;

    const maxViewportWidth = Math.max(180, window.innerWidth - pad * 2);
    const minWidth = Math.min(Math.max(rect.width, 180), maxViewportWidth);
    const maxWidth = Math.min(Math.max(rect.width, 320), maxViewportWidth);
    const effectiveWidth = Math.min(
      Math.max(dropdownRef.current?.offsetWidth || minWidth, minWidth),
      maxWidth
    );

    const rawLeft =
      rect.left + effectiveWidth > window.innerWidth - pad
        ? rect.right - effectiveWidth
        : rect.left;
    const maxLeft = Math.max(pad, window.innerWidth - effectiveWidth - pad);
    const left = Math.min(Math.max(pad, rawLeft), maxLeft);

    const height = dropdownRef.current?.offsetHeight || (allowCustom ? 276 : 228);
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    let openUp = false;
    if (direction === 'up') {
      openUp = rect.top - gap - height >= pad || spaceAbove > spaceBelow;
    } else if (direction === 'down') {
      openUp = spaceBelow < height + gap && spaceAbove > spaceBelow;
    } else {
      openUp = !(spaceBelow >= height + gap || spaceBelow >= spaceAbove);
    }

    const rawTop = openUp ? rect.top - gap - height : rect.bottom + gap;
    const maxTop = Math.max(pad, window.innerHeight - height - pad);
    const top = Math.min(Math.max(pad, rawTop), maxTop);

    setPopoverStyle({ top, left, minWidth, maxWidth, openUp });
  }, [direction, allowCustom]);

  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    updatePosition();
    const rafId = requestAnimationFrame(updatePosition);
    window.addEventListener('scroll', updatePosition, { capture: true, passive: true });
    window.addEventListener('resize', updatePosition, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', updatePosition, { capture: true });
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, updatePosition, filteredOptions.length, searchQuery]);

  const handleToggle = useCallback(() => {
    if (disabled) return;
    const nextOpen = !isOpen;
    if (nextOpen) {
      setSearchQuery('');
      if (allowCustom) {
        requestAnimationFrame(() => {
          setTimeout(() => searchInputRef.current?.focus(), 20);
        });
      }
    }
    setIsOpen(nextOpen);
  }, [disabled, isOpen, allowCustom]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      const inContainer = containerRef.current && containerRef.current.contains(e.target);
      const inDropdown = dropdownRef.current && dropdownRef.current.contains(e.target);
      if (!inContainer && !inDropdown) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen]);

  const handleSelect = (val) => {
    onChange?.(val);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const activeTheme =
    typeof document !== 'undefined'
      ? document.documentElement.dataset.portalTheme || 'dark'
      : 'dark';

  const dropdownNode = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="adm-select-dropdown"
          ref={dropdownRef}
          data-portal-theme={activeTheme}
          className={`adm-select-dropdown ${popoverStyle.openUp ? 'open-up' : 'open-down'}`}
          role="listbox"
          style={{
            position: 'fixed',
            top: popoverStyle.top,
            left: popoverStyle.left,
            minWidth: popoverStyle.minWidth,
            maxWidth: popoverStyle.maxWidth,
            zIndex: 200,
          }}
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, y: popoverStyle.openUp ? 4 : -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: popoverStyle.openUp ? 4 : -4 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        >
          {allowCustom && (
            <div className="adm-select-search">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
  );

  return (
    <div
      ref={containerRef}
      className={`adm-select-wrap ${pill ? 'is-pill' : ''} ${isOpen ? 'is-open' : ''} ${className}`}
      style={{ position: 'relative' }}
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
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {typeof document !== 'undefined' ? createPortal(dropdownNode, document.body) : dropdownNode}
    </div>
  );
}
