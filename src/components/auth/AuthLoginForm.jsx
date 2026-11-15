import { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { usePortalTheme } from '../../hooks/usePortalTheme.js';
import PortalThemeToggle from './PortalThemeToggle.jsx';
import { validateLoginFields } from '../../utils/authUtils.js';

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
 * Shared split-screen showcase + card wrapper for /login, /admin, and /tien-do.
 */
export function AuthPortalShell({
  showcaseAriaLabel,
  showcaseTag,
  showcaseStatus,
  eyebrow,
  heading,
  description,
  metrics = [],
  features = [],
  footerRight,
  badge,
  title,
  subtitle,
  roleTabs,
  topSlot,
  footerLeft = { to: '/', label: 'Quay về trang chủ' },
  footerRightSlot,
  children,
}) {
  const { theme, toggleTheme } = usePortalTheme();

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
    <div className="admin-layout admin-login-layout" data-portal-theme={theme}>
      <div className="admin-login-shell">
        <aside className="admin-login-showcase" aria-label={showcaseAriaLabel}>
          <div className="admin-login-showcase-top">
            <Link to="/" className="admin-login-showcase-brand">
              <img src="/logo.jpg" alt="NORE MEDIA" className="admin-login-logo-img" />
              <div className="admin-login-showcase-brand-text">
                <span className="admin-login-showcase-name">NORE MEDIA</span>
                <span className="admin-login-showcase-tag">{showcaseTag}</span>
              </div>
            </Link>
            {showcaseStatus && (
              <span className="admin-login-status-pill">
                <span className="admin-login-status-dot" aria-hidden="true" />
                <span>{showcaseStatus}</span>
              </span>
            )}
          </div>

          <div className="admin-login-showcase-body">
            <span className="admin-login-eyebrow">{eyebrow}</span>
            <h2 className="admin-login-showcase-heading">{heading}</h2>
            <p className="admin-login-showcase-desc">{description}</p>

            {metrics.length > 0 && (
              <div className="admin-login-metrics-grid" aria-label="Thông số hệ thống studio">
                {metrics.map((metric) => (
                  <div className="admin-login-metric-card" key={metric.label}>
                    <span className="admin-login-metric-kicker">{metric.label}</span>
                    <strong className="admin-login-metric-value">{metric.value}</strong>
                    <span className="admin-login-metric-sub">{metric.caption}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="admin-login-feature-list">
              {features.map((item) => (
                <div className="admin-login-feature-item" key={item.index}>
                  <span className="admin-login-feature-index">{item.index}</span>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="admin-login-showcase-footer">
            <div className="admin-login-showcase-meta">
              <span>© {new Date().getFullYear()} NORE MEDIA</span>
              <span className="admin-login-dot-sep">·</span>
              <span>{footerRight}</span>
            </div>
            <span className="admin-login-pipeline-tag">Tiền kỳ · Sản xuất · Hậu kỳ · Bàn giao</span>
          </div>
        </aside>

        <div className="admin-login-wrapper">
          <div className="admin-login-theme-bar">
            <PortalThemeToggle theme={theme} onToggle={toggleTheme} />
          </div>
          <motion.div
            className="admin-login-card"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            <div className="admin-login-brand">
              <div className="admin-login-brand-row">
                <Link to="/" className="admin-login-logo-glow" title="Về trang chủ NORE MEDIA">
                  <img src="/logo.jpg" alt="NORE MEDIA" className="admin-login-logo-img" />
                </Link>
                <div>
                  <span className="admin-login-badge">{badge}</span>
                  <h1 className="admin-login-title">{title}</h1>
                </div>
              </div>
              <p className="admin-login-subtitle">{subtitle}</p>
            </div>

            {roleTabs && (
              <div className="admin-role-tabs" role="tablist" aria-label="Chọn loại tài khoản đăng nhập">
                {roleTabs.tabs.map((tab, idx) => {
                  const isSelected = roleTabs.activeRole === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      className={`admin-role-tab${isSelected ? ' is-active' : ''}`}
                      onClick={() => roleTabs.onChange(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="admin-login-card-body">
              {topSlot}
              {children}
            </div>

            <div className="admin-login-footer">
              <Link to={footerLeft.to} className="admin-link-back">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <line x1="19" y1="12" x2="5" y2="12" />
                  <polyline points="12 19 5 12 12 5" />
                </svg>
                <span>{footerLeft.label}</span>
              </Link>
              {footerRightSlot || (
                <div className="admin-login-security-tag">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <span>Kết nối bảo mật SSL/TLS</span>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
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
  loadingLabel = 'Đang xác thực...',
  loading = false,
  externalError = '',
  externalErrorKey = 0,
  onClearExternalError,
  onSubmit,
  passwordInputRef,
  resetValidationKey = 0,
  showSubmitArrow = true,
}) {
  const autoId = useId();
  const resolvedIdentifierId = identifierId || `${autoId}-identifier`;
  const resolvedPasswordId = passwordId || `${autoId}-password`;
  const identifierErrorId = `${resolvedIdentifierId}-error`;
  const passwordErrorId = `${resolvedPasswordId}-error`;

  const [showPassword, setShowPassword] = useState(false);
  const [clientError, setClientError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({ identifier: '', password: '' });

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
  }, [resetValidationKey]);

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
    });
    setFieldErrors((prev) => ({ ...prev, [field]: check.errors[field] }));
  };

  const handleIdentifierInput = (e) => {
    const nextVal = autoUppercaseIdentifier ? e.target.value.toUpperCase() : e.target.value;
    onIdentifierChange(nextVal);
    setClientError('');
    onClearExternalError?.();
    if (fieldErrors.identifier) {
      const check = validateLoginFields(nextVal, password, { identifierLabel, passwordLabel });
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
      const check = validateLoginFields(identifier, nextVal, { identifierLabel, passwordLabel });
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
    });

    if (!check.valid) {
      setFieldErrors(check.errors);
      setClientError(check.summary);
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
    ? `Ẩn ${passwordLabel.toLowerCase()}`
    : `Hiện ${passwordLabel.toLowerCase()}`;

  return (
    <>
      {bannerError && (
        <div
          ref={alertRef}
          className="admin-alert-error"
          role="alert"
          tabIndex={-1}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{bannerError}</span>
        </div>
      )}

      <form
        className="admin-login-form"
        onSubmit={handleFormSubmit}
        noValidate
      >
        <div className="admin-form-group">
          <label htmlFor={resolvedIdentifierId} className="admin-form-label">
            <span>{identifierLabel}</span>
            {identifierHint && <span className="admin-label-hint">{identifierHint}</span>}
          </label>
          <div className={`admin-input-wrap${fieldErrors.identifier ? ' is-invalid' : ''}`}>
            <span className="admin-input-icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </span>
            <input
              ref={identifierRef}
              id={resolvedIdentifierId}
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
          {fieldErrors.identifier && (
            <p id={identifierErrorId} className="admin-field-error">
              {fieldErrors.identifier}
            </p>
          )}
        </div>

        <div className="admin-form-group">
          <label htmlFor={resolvedPasswordId} className="admin-form-label">
            <span>{passwordLabel}</span>
            {passwordHint && <span className="admin-label-hint">{passwordHint}</span>}
          </label>
          <div className={`admin-input-wrap has-toggle${fieldErrors.password ? ' is-invalid' : ''}`}>
            <span className="admin-input-icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </span>
            <input
              ref={setMergedPasswordRef}
              id={resolvedPasswordId}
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
              className="admin-toggle-pwd"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={toggleLabel}
              aria-pressed={showPassword}
              title={toggleLabel}
            >
              <EyeIcon open={showPassword} />
            </button>
          </div>
          {fieldErrors.password && (
            <p id={passwordErrorId} className="admin-field-error">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <button type="submit" className="admin-btn-login" disabled={loading}>
          {loading ? (
            <>
              <span className="admin-spinner-circle admin-spinner-sm" aria-hidden="true" />
              <span>{loadingLabel}</span>
            </>
          ) : (
            <>
              <span>{submitLabel}</span>
              {showSubmitArrow && (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              )}
            </>
          )}
        </button>
      </form>
    </>
  );
}
