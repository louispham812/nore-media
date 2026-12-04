import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { usePortalTheme } from '../../hooks/usePortalTheme.js';

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

/**
 * Accessible Light/Dark theme switcher shared across Auth, /tien-do, and AdminPortal.
 */
export default function PortalThemeToggle({ theme: controlledTheme, onToggle, className = '' }) {
  const { t } = useTranslation();
  const hookState = usePortalTheme({ syncDocument: false });
  const activeTheme = controlledTheme ?? hookState.theme;
  const handleToggle = onToggle ?? hookState.toggleTheme;
  const isLight = activeTheme === 'light';
  const targetLabel = isLight ? t('auth.common.switchToDark') : t('auth.common.switchToLight');

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.98 }}
      className={`portal-theme-toggle${className ? ` ${className}` : ''}`}
      onClick={handleToggle}
      aria-pressed={isLight}
      aria-label={targetLabel}
      title={targetLabel}
      data-testid="portal-theme-toggle"
    >
      <span className="portal-theme-toggle-icon" aria-hidden="true">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={isLight ? 'moon' : 'sun'}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
          >
            {isLight ? <MoonIcon /> : <SunIcon />}
          </motion.span>
        </AnimatePresence>
      </span>
      <span>{isLight ? t('auth.common.themeDark') : t('auth.common.themeLight')}</span>
    </motion.button>
  );
}
