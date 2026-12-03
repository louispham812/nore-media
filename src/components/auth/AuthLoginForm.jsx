import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { usePortalTheme } from '../../hooks/usePortalTheme.js';
import BrandLogo from './BrandLogo.jsx';
import PortalLangToggle from './PortalLangToggle.jsx';
import PortalThemeToggle from './PortalThemeToggle.jsx';
import { validateLoginFields } from '../../utils/authUtils.js';
import '../../styles/portal-theme.css';
import '../../styles/auth.css';

const DEFAULT_COVER_IMAGE =
  'https://pub-c58cdc739b3e41f093d0676c704c7618.r2.dev/Photography/Brand/01_KhachSan_Resort_PortHospitality/01_Lasiesta_Saigon_WineCellar_Dining_large.webp';

const EXPO_EASE = [0.16, 1, 0.3, 1];

const cinemaBottomVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.12,
      delayChildren: 0.14,
    },
  },
};

const cinemaItemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: EXPO_EASE },
  },
};

const formContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.09,
      delayChildren: 0.12,
    },
  },
};

const fieldVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.48, ease: EXPO_EASE },
  },
};

function EyeIcon({ open }) {
  if (open) {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/**
 * Editorial Cinema split-screen authentication shell shared by /login, /admin login, and /tien-do gateway.
 */
export function AuthPortalShell({
  title,
  subtitle,
  panelCaption,
  coverImage = DEFAULT_COVER_IMAGE,
  coverEyebrow,
  coverHeadline,
  coverCredit,
  roleTabs,
  footerLeft,
  footerRightSlot,
  children,
}) {
  const { t } = useTranslation();
  const { theme, toggleTheme } = usePortalTheme();
  const shellId = useId();

  const resolvedCaption = panelCaption ?? t('auth.common.agencyPortal');
  const resolvedEyebrow = coverEyebrow ?? t('auth.common.eyebrowAgency');
  const resolvedHeadline = coverHeadline ?? t('auth.login.coverHeadline');
  const resolvedCredit = coverCredit ?? t('auth.login.coverCredit');
  const resolvedFooterLeft = footerLeft ?? { to: '/', label: t('auth.common.backHome') };

  const handleTabKeyDown = (e, idx) => {
    if (!roleTabs?.tabs?.length) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      const next = (idx + dir + roleTabs.tabs.length) % roleTabs.tabs.length;
      roleTabs.onChange(roleTabs.tabs[next].id);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="auth-shell" data-portal-theme={theme}>
        <aside className="auth-cinema" aria-label={t('auth.common.showcaseAria')}>
          <div className="auth-cinema-img-wrap" aria-hidden="true">
            <motion.img
              className="auth-cinema-img"
              src={coverImage}
              alt=""
              aria-hidden="true"
              initial={{ scale: 1.09, opacity: 0.68 }}
              animate={{ scale: 1.01, opacity: 1 }}
              transition={{ duration: 1.1, ease: EXPO_EASE }}
            />
          </div>
          <div className="auth-cinema-scrim" aria-hidden="true" />

          <motion.div
            className="auth-cinema-top"
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.75, ease: EXPO_EASE }}
          >
            <BrandLogo to="/" onDarkMedia size="lg" />
          </motion.div>

          <motion.div
            className="auth-cinema-bottom"
            variants={cinemaBottomVariants}
            initial="hidden"
            animate="visible"
          >
            {resolvedEyebrow && (
              <motion.div variants={cinemaItemVariants}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={resolvedEyebrow}
                    className="auth-cinema-eyebrow"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.22, ease: EXPO_EASE }}
                  >
                    {resolvedEyebrow}
                  </motion.p>
                </AnimatePresence>
              </motion.div>
            )}
            {resolvedHeadline && (
              <motion.h2 className="auth-cinema-headline" variants={cinemaItemVariants}>
                {resolvedHeadline}
              </motion.h2>
            )}
            {resolvedCredit && (
              <motion.p className="auth-cinema-credit" variants={cinemaItemVariants}>
                {resolvedCredit}
              </motion.p>
            )}
          </motion.div>
        </aside>

        <div className="auth-panel">
          <motion.header
            className="auth-panel-top"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EXPO_EASE }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={resolvedCaption}
                className="auth-panel-caption"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EXPO_EASE }}
              >
                {resolvedCaption}
              </motion.span>
            </AnimatePresence>
            <div className="auth-panel-controls">
              <PortalLangToggle />
              <PortalThemeToggle theme={theme} onToggle={toggleTheme} />
            </div>
          </motion.header>

          <main className="auth-stage">
            <motion.div
              className="auth-box"
              initial={{ opacity: 0, y: 24, scale: 0.975 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.65, ease: EXPO_EASE }}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={roleTabs?.activeRole || title}
                  className="auth-header"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: EXPO_EASE }}
                >
                  <h1 className="auth-title">{title}</h1>
                  {subtitle && <p className="auth-subtitle">{subtitle}</p>}
                </motion.div>
              </AnimatePresence>

              {roleTabs && (
                <div className="auth-tabs" role="tablist" aria-label={t('auth.common.roleTabsAria')}>
                  {roleTabs.tabs.map((tab, idx) => {
                    const isSelected = roleTabs.activeRole === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        className={`auth-tab${isSelected ? ' is-active' : ''}`}
                        onClick={() => roleTabs.onChange(tab.id)}
                        onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId={`auth-role-pill-${shellId}`}
                            className="auth-tab-pill"
                            transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                            aria-hidden="true"
                          />
                        )}
                        <span className="auth-tab-label">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {children}

              <motion.footer
                className="auth-footer"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.22, ease: EXPO_EASE }}
              >
                <Link to={resolvedFooterLeft.to} className="auth-footer-link">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <line x1="19" y1="12" x2="5" y2="12" />
                    <polyline points="12 19 5 12 12 5" />
                  </svg>
                  <span>{resolvedFooterLeft.label}</span>
                </Link>
                {footerRightSlot || <span>© {new Date().getFullYear()} NORE MEDIA</span>}
              </motion.footer>
            </motion.div>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}

/**
 * Accessible login form shared by /login, /admin, and /tien-do gateway.
 */
export default function AuthLoginForm({
  identifierId,
  passwordId,
  identifier,
  onIdentifierChange,
  password,
  onPasswordChange,
  identifierLabel,
  identifierHint,
  identifierPlaceholder,
  identifierInputMode = 'text',
  identifierAutoComplete = 'username',
  autoUppercaseIdentifier = false,
  passwordLabel,
  passwordHint,
  passwordPlaceholder,
  passwordInputMode,
  passwordMaxLength,
  passwordAutoComplete = 'current-password',
  submitLabel,
  loadingLabel,
  loading = false,
  externalError = '',
  externalErrorKey = 0,
  onClearExternalError,
  onSubmit,
  passwordInputRef,
  resetValidationKey = 0,
}) {
  const { t, i18n } = useTranslation();
  const currentLang = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('en') ? 'en' : 'vi';
  const resolvedLoadingLabel = loadingLabel || t('auth.common.verifying');

  const autoId = useId();
  const resolvedIdentifierId = identifierId || `${autoId}-identifier`;
  const resolvedPasswordId = passwordId || `${autoId}-password`;
  const identifierErrorId = `${resolvedIdentifierId}-error`;
  const passwordErrorId = `${resolvedPasswordId}-error`;

  const [showPassword, setShowPassword] = useState(false);
  const [clientError, setClientError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({ identifier: '', password: '' });
  const [validationShakeKey, setValidationShakeKey] = useState(0);

  const identifierRef = useRef(null);
  const internalPasswordRef = useRef(null);
  const alertRef = useRef(null);

  const bannerError = externalError || clientError;

  const setMergedPasswordRef = (node) => {
    internalPasswordRef.current = node;
    if (typeof passwordInputRef === 'function') {
      passwordInputRef(node);
    } else if (passwordInputRef && typeof passwordInputRef === 'object') {
      passwordInputRef.current = node;
    }
  };

  useEffect(() => {
    setFieldErrors({ identifier: '', password: '' });
    setClientError('');
  }, [resetValidationKey, currentLang]);

  useEffect(() => {
    if (externalError && !loading) {
      requestAnimationFrame(() => {
        alertRef.current?.focus();
      });
    }
  }, [externalError, externalErrorKey, loading]);

  const validateSingleField = (field, nextIdentifier, nextPassword) => {
    const check = validateLoginFields(nextIdentifier, nextPassword, {
      identifierLabel,
      passwordLabel,
      lang: currentLang,
    });
    setFieldErrors((prev) => ({ ...prev, [field]: check.errors[field] }));
  };

  const handleIdentifierInput = (e) => {
    const nextVal = autoUppercaseIdentifier ? e.target.value.toUpperCase() : e.target.value;
    onIdentifierChange(nextVal);
    setClientError('');
    onClearExternalError?.();
    if (fieldErrors.identifier) {
      const check = validateLoginFields(nextVal, password, { identifierLabel, passwordLabel, lang: currentLang });
      if (!check.errors.identifier) {
        setFieldErrors((prev) => ({ ...prev, identifier: '' }));
      }
    }
  };

  const handlePasswordInput = (e) => {
    const nextVal = e.target.value;
    onPasswordChange(nextVal);
    setClientError('');
    onClearExternalError?.();
    if (fieldErrors.password) {
      const check = validateLoginFields(identifier, nextVal, { identifierLabel, passwordLabel, lang: currentLang });
      if (!check.errors.password) {
        setFieldErrors((prev) => ({ ...prev, password: '' }));
      }
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (loading) return;

    const check = validateLoginFields(identifier, password, {
      identifierLabel,
      passwordLabel,
      lang: currentLang,
    });

    if (!check.valid) {
      setFieldErrors(check.errors);
      setClientError(check.summary);
      setValidationShakeKey((prev) => prev + 1);
      requestAnimationFrame(() => {
        if (check.errors.identifier) {
          identifierRef.current?.focus();
        } else {
          internalPasswordRef.current?.focus();
        }
      });
      return;
    }

    setFieldErrors({ identifier: '', password: '' });
    setClientError('');
    onSubmit();
  };

  const toggleLabel = showPassword
    ? t('auth.common.hidePassword', { label: passwordLabel.toLowerCase() })
    : t('auth.common.showPassword', { label: passwordLabel.toLowerCase() });

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {bannerError && (
          <motion.div
            key={`auth-alert-${externalErrorKey}-${validationShakeKey}`}
            ref={alertRef}
            className="auth-alert"
            role="alert"
            tabIndex={-1}
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, x: [0, -6, 6, -4, 4, 0] }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.34, ease: EXPO_EASE }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{bannerError}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.form
        className="auth-form"
        onSubmit={handleFormSubmit}
        noValidate
        variants={formContainerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div className="auth-field" variants={fieldVariants}>
          <label htmlFor={resolvedIdentifierId} className="auth-label-row">
            <span>{identifierLabel}</span>
            {identifierHint && <span className="auth-label-hint">{identifierHint}</span>}
          </label>
          <div className={`auth-input-wrap${fieldErrors.identifier ? ' is-invalid' : ''}`}>
            <input
              ref={identifierRef}
              id={resolvedIdentifierId}
              className="auth-input"
              type="text"
              inputMode={identifierInputMode}
              placeholder={identifierPlaceholder}
              value={identifier}
              onChange={handleIdentifierInput}
              onBlur={() => validateSingleField('identifier', identifier, password)}
              autoComplete={identifierAutoComplete}
              autoCapitalize={autoUppercaseIdentifier ? 'characters' : 'none'}
              autoCorrect="off"
              spellCheck={false}
              aria-required="true"
              aria-invalid={fieldErrors.identifier ? 'true' : 'false'}
              aria-describedby={fieldErrors.identifier ? identifierErrorId : undefined}
            />
          </div>
          <AnimatePresence initial={false}>
            {fieldErrors.identifier && (
              <motion.p
                key="identifier-error"
                id={identifierErrorId}
                className="auth-field-error"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EXPO_EASE }}
              >
                {fieldErrors.identifier}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>

        <motion.div className="auth-field" variants={fieldVariants}>
          <label htmlFor={resolvedPasswordId} className="auth-label-row">
            <span>{passwordLabel}</span>
            {passwordHint && <span className="auth-label-hint">{passwordHint}</span>}
          </label>
          <div className={`auth-input-wrap has-toggle${fieldErrors.password ? ' is-invalid' : ''}`}>
            <input
              ref={setMergedPasswordRef}
              id={resolvedPasswordId}
              className="auth-input"
              type={showPassword ? 'text' : 'password'}
              inputMode={passwordInputMode}
              placeholder={passwordPlaceholder}
              maxLength={passwordMaxLength}
              value={password}
              onChange={handlePasswordInput}
              onBlur={() => validateSingleField('password', identifier, password)}
              autoComplete={passwordAutoComplete}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-required="true"
              aria-invalid={fieldErrors.password ? 'true' : 'false'}
              aria-describedby={fieldErrors.password ? passwordErrorId : undefined}
            />
            <motion.button
              type="button"
              className="auth-eye-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              whileTap={{ scale: 0.9 }}
              aria-label={toggleLabel}
              aria-pressed={showPassword}
              title={toggleLabel}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={showPassword ? 'open' : 'closed'}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.14, ease: EXPO_EASE }}
                >
                  <EyeIcon open={showPassword} />
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>
          <AnimatePresence initial={false}>
            {fieldErrors.password && (
              <motion.p
                key="password-error"
                id={passwordErrorId}
                className="auth-field-error"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EXPO_EASE }}
              >
                {fieldErrors.password}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>

        <motion.button
          type="submit"
          className="auth-submit"
          disabled={loading}
          variants={fieldVariants}
          whileHover={
            loading
              ? undefined
              : { y: -2, scale: 1.02, transition: { type: 'spring', stiffness: 360, damping: 22 } }
          }
          whileTap={loading ? undefined : { scale: 0.98 }}
        >
          {loading ? (
            <>
              <span className="auth-spinner" aria-hidden="true" />
              <span>{resolvedLoadingLabel}</span>
            </>
          ) : (
            <span>{submitLabel}</span>
          )}
        </motion.button>
      </motion.form>
    </>
  );
}
