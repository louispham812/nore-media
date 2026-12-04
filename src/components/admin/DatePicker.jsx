import { useState, useRef, useEffect, useLayoutEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';

const FALLBACK_MONTH_NAMES = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
  'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
];

const FALLBACK_DAY_NAMES = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function parseDate(str) {
  if (!str || typeof str !== 'string') return null;
  const s = str.trim();
  if (!s || s === '—' || s === '-') return null;

  if (s.includes('/')) {
    const parts = s.split('/');
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const y = parseInt(parts[2], 10);
      if (!isNaN(d) && !isNaN(m) && !isNaN(y) && d >= 1 && d <= 31) {
        return new Date(y, m, d);
      }
    }
  }

  if (s.includes('-')) {
    const parts = s.split('-');
    if (parts.length === 3) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      if (!isNaN(d) && !isNaN(m) && !isNaN(y) && d >= 1 && d <= 31) {
        return new Date(y, m, d);
      }
    }
  }

  const parsed = new Date(s);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function formatDate(date) {
  if (!date || !(date instanceof Date) || isNaN(date.getTime())) return '';
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

function isSameDay(d1, d2) {
  if (!d1 || !d2) return false;
  return (
    d1.getDate() === d2.getDate() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getFullYear() === d2.getFullYear()
  );
}

export default function DatePicker({
  value = '',
  onChange,
  placeholder,
  direction = 'auto',
  disabled = false,
  className = '',
}) {
  const { t } = useTranslation();
  const translatedMonths = t('portal.datePicker.months', { returnObjects: true });
  const translatedDays = t('portal.datePicker.weekdays', { returnObjects: true });
  const monthNames = Array.isArray(translatedMonths) && translatedMonths.length === 12 ? translatedMonths : FALLBACK_MONTH_NAMES;
  const dayNames = Array.isArray(translatedDays) && translatedDays.length === 7 ? translatedDays : FALLBACK_DAY_NAMES;
  const resolvedPlaceholder = placeholder || t('portal.datePicker.placeholder');

  const [isOpen, setIsOpen] = useState(false);
  const [popoverStyle, setPopoverStyle] = useState({ top: 0, left: 0, openUp: false });
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const initialDate = useMemo(() => parseDate(value) || new Date(), [value]);
  const [viewYear, setViewYear] = useState(() => initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => initialDate.getMonth());

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = 280;
    const height = popoverRef.current?.offsetHeight || 320;
    const gap = 6;
    const pad = 8;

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

    const maxLeft = Math.max(pad, window.innerWidth - width - pad);
    const left = Math.min(Math.max(pad, rect.left), maxLeft);

    setPopoverStyle({ top, left, openUp });
  }, [direction]);

  useEffect(() => {
    if (isOpen) {
      const d = parseDate(value) || new Date();
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
  }, [isOpen, value]);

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
  }, [isOpen, updatePosition, viewYear, viewMonth]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      const inContainer = containerRef.current && containerRef.current.contains(e.target);
      const inPopover = popoverRef.current && popoverRef.current.contains(e.target);
      if (!inContainer && !inPopover) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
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

  const handlePrevMonth = (e) => {
    e.stopPropagation();
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((prev) => prev - 1);
    } else {
      setViewMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = (e) => {
    e.stopPropagation();
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((prev) => prev + 1);
    } else {
      setViewMonth((prev) => prev + 1);
    }
  };

  const handleSelectDay = (dayObj) => {
    const selected = new Date(dayObj.year, dayObj.month, dayObj.day);
    onChange?.(formatDate(selected));
    setIsOpen(false);
  };

  const handleSelectToday = () => {
    onChange?.(formatDate(new Date()));
    setIsOpen(false);
  };

  const handleClear = () => {
    onChange?.('');
    setIsOpen(false);
  };

  const calendarDays = useMemo(() => {
    const daysInCurrent = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrev = new Date(viewYear, viewMonth, 0).getDate();
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const startOffset = (firstDay + 6) % 7;

    const days = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      days.push({
        day: daysInPrev - i,
        month: viewMonth - 1,
        year: viewMonth === 0 ? viewYear - 1 : viewYear,
        isCurrentMonth: false,
      });
    }
    for (let i = 1; i <= daysInCurrent; i++) {
      days.push({
        day: i,
        month: viewMonth,
        year: viewYear,
        isCurrentMonth: true,
      });
    }
    const remaining = (7 - (days.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      days.push({
        day: i,
        month: viewMonth + 1,
        year: viewMonth === 11 ? viewYear + 1 : viewYear,
        isCurrentMonth: false,
      });
    }
    return days;
  }, [viewYear, viewMonth]);

  const selectedDateObj = useMemo(() => parseDate(value), [value]);
  const todayObj = useMemo(() => new Date(), []);
  const activeTheme = typeof document !== 'undefined' ? (document.documentElement.dataset.portalTheme || 'dark') : 'dark';

  const popoverNode = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="adm-dp-popover"
          ref={popoverRef}
          data-portal-theme={activeTheme}
          className={`adm-dp-popover ${popoverStyle.openUp ? 'open-up' : 'open-down'}`}
          style={{
            position: 'fixed',
            top: popoverStyle.top,
            left: popoverStyle.left,
            zIndex: 200,
          }}
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, y: popoverStyle.openUp ? 4 : -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: popoverStyle.openUp ? 4 : -4 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="adm-dp-header">
            <span className="adm-dp-title">
              {monthNames[viewMonth]} / {viewYear}
            </span>

            <div className="adm-dp-nav">
              <button
                type="button"
                className="adm-dp-nav-btn"
                onClick={handlePrevMonth}
                title={t('portal.datePicker.prevMonth')}
                aria-label={t('portal.datePicker.prevMonth')}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
              <button
                type="button"
                className="adm-dp-nav-btn"
                onClick={handleNextMonth}
                title={t('portal.datePicker.nextMonth')}
                aria-label={t('portal.datePicker.nextMonth')}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
          </div>

          <div className="adm-dp-weekdays">
            {dayNames.map((d) => (
              <span key={d} className="adm-dp-weekday">
                {d}
              </span>
            ))}
          </div>

          <div className="adm-dp-grid">
            {calendarDays.map((dObj, idx) => {
              const cellDate = new Date(dObj.year, dObj.month, dObj.day);
              const isSelected = selectedDateObj && isSameDay(cellDate, selectedDateObj);
              const isToday = isSameDay(cellDate, todayObj);

              return (
                <button
                  key={`${dObj.year}-${dObj.month}-${dObj.day}-${idx}`}
                  type="button"
                  className={`adm-dp-day ${!dObj.isCurrentMonth ? 'other-month' : ''} ${
                    isToday ? 'is-today' : ''
                  } ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => handleSelectDay(dObj)}
                >
                  {dObj.day}
                </button>
              );
            })}
          </div>

          <div className="adm-dp-footer">
            <button type="button" className="adm-dp-quick" onClick={handleSelectToday}>
              {t('portal.datePicker.today')}
            </button>
            <button type="button" className="adm-dp-quick is-danger" onClick={handleClear}>
              {t('portal.datePicker.clear')}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div
      ref={containerRef}
      className={`adm-dp-wrap ${className}`}
      style={{ position: 'relative' }}
    >
      <div ref={triggerRef} className="adm-dp-trigger">
        <input
          type="text"
          className="adm-input adm-dp-input"
          placeholder={resolvedPlaceholder}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          onClick={() => !disabled && setIsOpen(true)}
          disabled={disabled}
        />

        {value && !disabled && (
          <button
            type="button"
            className="adm-dp-clear"
            onClick={(e) => {
              e.stopPropagation();
              handleClear();
            }}
            title={t('portal.datePicker.clear')}
          >
            ×
          </button>
        )}

        <button
          type="button"
          className="adm-dp-cal-btn"
          onClick={() => !disabled && setIsOpen((prev) => !prev)}
          title={t('portal.datePicker.openCalendar')}
          disabled={disabled}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        </button>
      </div>

      {typeof document !== 'undefined' ? createPortal(popoverNode, document.body) : popoverNode}
    </div>
  );
}
