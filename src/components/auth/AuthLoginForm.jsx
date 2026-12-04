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

const EASE_OUT = [0.22, 1, 0.36, 1];

function EyeIcon({ open }) {
  if (open) {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
            <img
              className="auth-cinema-img"
              src={coverImage}
              alt=""
              aria-hidden="true"
            />
          </div>
          <div className="auth-cinema-scrim" aria-hidden="true" />

          <div className="auth-cinema-top">
            <BrandLogo to="/" onDarkMedia size="lg" />
          </div>

          <div className="auth-cinema-bottom">
            {resolvedEyebrow && (
              <p className="auth-cinema-eyebrow">{resolvedEyebrow}</p>
            )}
            {resolvedHeadline && (
              <h2 className="auth-cinema-headline">{resolvedHeadline}</h2>
            )}
            {resolvedCredit && (
              <p className="auth-cinema-credit">{resolvedCredit}</p>
            )}
          </div>
        </aside>

        <div className="auth-panel">
          <header className="auth-panel-top">
            <span className="auth-panel-caption">{resolvedCaption}</span>
            <div className="auth-panel-controls">
              <PortalLangToggle />
              <PortalThemeToggle theme={theme} onToggle={toggleTheme} />
            </div>
          </header>

          <main className="auth-stage">
            <motion.div
              className="auth-box"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: EASE_OUT }}
            >
              <div className="auth-header">
                <h1 className="auth-title">{title}</h1>
                {subtitle && <p className="auth-subtitle">{subtitle}</p>}
              </div>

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
                            transition={{ duration: 0.18, ease: EASE_OUT }}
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

              <footer className="auth-footer">
                <Link to={resolvedFooterLeft.to} className="auth-footer-link">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="19" y1="12" x2="5" y2="12" />
                    <polyline points="12 19 5 12 12 5" />
                  </svg>
                  <span>{resolvedFooterLeft.label}</span>
                </Link>
                {footerRightSlot || <span>© {new Date().getFullYear()} NORE MEDIA</span>}
              </footer>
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
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{bannerError}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <form
        className="auth-form"
        onSubmit={handleFormSubmit}
        noValidate
      >
        <div className="auth-field">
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
                transition={{ duration: 0.15, ease: EASE_OUT }}
              >
                {fieldErrors.identifier}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <div className="auth-field">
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
            <button
              type="button"
              className="auth-eye-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={toggleLabel}
              aria-pressed={showPassword}
              title={toggleLabel}
            >
              <EyeIcon open={showPassword} />
            </button>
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
                transition={{ duration: 0.15, ease: EASE_OUT }}
              >
                {fieldErrors.password}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <motion.button
          type="submit"
          className="auth-submit"
          disabled={loading}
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
      </form>
    </>
  );
}
