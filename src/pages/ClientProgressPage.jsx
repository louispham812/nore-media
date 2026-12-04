import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  CLIENT_TOKEN_KEY,
  ADMIN_TOKEN_KEY,
  CLIENT_PROJECT_KEY,
  setAuthSession,
  useAuth,
} from '../hooks/useAdminAuth.js';
import { usePortalTheme } from '../hooks/usePortalTheme.js';
import BrandLogo from '../components/auth/BrandLogo.jsx';
import PortalLangToggle from '../components/auth/PortalLangToggle.jsx';
import PortalThemeToggle from '../components/auth/PortalThemeToggle.jsx';
import AuthLoginForm, { AuthPortalShell } from '../components/auth/AuthLoginForm.jsx';
import { parseApiResponse, sanitizeExternalUrl } from '../utils/authUtils.js';
import {
  STAGES_SEQUENCE,
  getStageIndex,
  isProjectCompleted,
  getStepStatus,
  getNextMilestone,
  isProjectOverdue,
  extractProjectCodeFromQuery,
} from '../utils/progressLogic.js';
import '../styles/portal-theme.css';
import '../styles/client-progress.css';

const DOSSIER_COVER_IMAGE =
  'https://pub-c58cdc739b3e41f093d0676c704c7618.r2.dev/Photography/Product/01_BaoBi_BanhTrungThu_LeMeridien/01_LeMeridien_Mooncake_ArchesWaterReflection_large.webp';

function formatTime(dateObj, locale = 'vi-VN') {
  if (!dateObj) return '';
  try {
    return dateObj.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatDateTime(isoString, locale = 'vi-VN') {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString(locale, {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function resolveStageKey(stage = '') {
  const clean = String(stage || '').trim().toLowerCase();
  if (!clean) return '';
  if (clean.includes('hoàn thành')) return 'hoan-thanh';
  if (clean.includes('chỉnh sửa') || clean.includes('feedback')) return 'feedback';
  if (clean.includes('hậu kỳ')) return 'hau-ky';
  if (clean.includes('sản xuất')) return 'san-xuat';
  if (clean.includes('tiền kỳ')) return 'tien-ky';
  if (clean.includes('đàm phán')) return 'dam-phan';
  if (clean.includes('đề xuất') || clean.includes('pitching')) return 'de-xuat';
  return '';
}

export default function ClientProgressPage() {
  const { t, i18n } = useTranslation();
  const currentLang = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('en') ? 'en' : 'vi';
  const locale = currentLang === 'en' ? 'en-US' : 'vi-VN';

  const translateStage = useCallback((stage) => {
    const key = resolveStageKey(stage);
    return key ? t(`portal.stages.${key}`) : stage;
  }, [t]);

  const navigate = useNavigate();
  const { logout, isAdmin } = useAuth();
  const { theme, toggleTheme } = usePortalTheme();

  const [authToken, setAuthToken] = useState(() => {
    return localStorage.getItem(CLIENT_TOKEN_KEY) || localStorage.getItem(ADMIN_TOKEN_KEY) || '';
  });
  const [projectCodeInput, setProjectCodeInput] = useState(() => {
    const fromQuery = extractProjectCodeFromQuery(window.location.search);
    if (fromQuery) return fromQuery;
    return localStorage.getItem(CLIENT_PROJECT_KEY) || '';
  });
  const [pinInput, setPinInput] = useState('');
  const [gatewayRole, setGatewayRole] = useState('client');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authErrorKey, setAuthErrorKey] = useState(0);
  const [resetGatewayValidationKey, setResetGatewayValidationKey] = useState(0);
  const [needsProjectCode, setNeedsProjectCode] = useState(false);
  const [adminLookupInput, setAdminLookupInput] = useState('');
  const [adminLookupError, setAdminLookupError] = useState('');
  const pinInputRef = useRef(null);

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [refreshError, setRefreshError] = useState('');
  const [copied, setCopied] = useState(false);
  const [lastFetchedAt, setLastFetchedAt] = useState(null);

  useEffect(() => {
    document.title = t('auth.progressGateway.pageTitle');
  }, [t, currentLang]);

  useEffect(() => {
    const queryCode = extractProjectCodeFromQuery(window.location.search);
    if (queryCode) {
      setProjectCodeInput(queryCode);
      const currentToken = localStorage.getItem(CLIENT_TOKEN_KEY) || localStorage.getItem(ADMIN_TOKEN_KEY);
      if (!currentToken) {
        const timer = setTimeout(() => {
          pinInputRef.current?.focus();
        }, 120);
        return () => clearTimeout(timer);
      }
      localStorage.setItem(CLIENT_PROJECT_KEY, queryCode);
    }
  }, []);

  const fetchProgress = useCallback(async (isRefresh = false) => {
    const clientToken = localStorage.getItem(CLIENT_TOKEN_KEY);
    const adminToken = localStorage.getItem(ADMIN_TOKEN_KEY);
    const token = clientToken || adminToken;
    if (!token) {
      setAuthToken('');
      setNeedsProjectCode(false);
      setLoading(false);
      return;
    }

    const code = localStorage.getItem(CLIENT_PROJECT_KEY) || '';
    if (!clientToken && adminToken && (!code || code.startsWith('admin'))) {
      setNeedsProjectCode(true);
      setProject(null);
      setError('');
      setRefreshError('');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    setNeedsProjectCode(false);
    if (isRefresh) {
      setRefreshing(true);
      setRefreshError('');
    } else {
      setLoading(true);
      setError('');
    }

    try {
      const queryParams = new URLSearchParams();
      if (isRefresh) queryParams.set('refresh', 'true');
      if (code && !code.startsWith('admin')) queryParams.set('code', code);

      const res = await fetch(`/api/client/progress?${queryParams.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401 || res.status === 403) {
        logout();
        setAuthToken('');
        setProject(null);
        return;
      }

      const data = await parseApiResponse(res, { lang: currentLang });
      setProject(data.progress);
      setLastFetchedAt(new Date());
      setError('');
      setRefreshError('');
    } catch (err) {
      const msg = err.message || t('portal.progress.fetchError');
      if (isRefresh) {
        setRefreshError(msg);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [logout, currentLang, t]);

  useEffect(() => {
    if (authToken) {
      fetchProgress();
    }
  }, [authToken, fetchProgress]);

  const handleClientLogin = async () => {
    const cleanCode = projectCodeInput.trim();
    const cleanPin = pinInput.trim();

    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: cleanCode, password: cleanPin }),
      });
      const data = await parseApiResponse(res, { lang: currentLang });

      setAuthSession({
        role: data.role,
        token: data.token,
        projectCode: data.projectCode,
      });

      if (data.role === 'admin') {
        navigate('/admin', { replace: true });
        return;
      }

      if (data.role === 'client' && data.token) {
        setAuthToken(data.token);
        setNeedsProjectCode(false);
      } else {
        throw new Error(t('auth.common.invalidSession'));
      }
    } catch (err) {
      setAuthError(err.message || t('auth.common.pinVerifyError'));
      setAuthErrorKey((prev) => prev + 1);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminLookupSubmit = (e) => {
    e.preventDefault();
    const cleanCode = adminLookupInput.trim().toUpperCase();
    if (!cleanCode) {
      setAdminLookupError(t('auth.progressGateway.previewEmptyError'));
      return;
    }
    setAdminLookupError('');
    localStorage.setItem(CLIENT_PROJECT_KEY, cleanCode);
    setNeedsProjectCode(false);
    navigate(`/tien-do?code=${encodeURIComponent(cleanCode)}`, { replace: true });
    fetchProgress(false);
  };

  const handleCopyCode = async () => {
    if (!project?.projectCode) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(project.projectCode);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = project.projectCode;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleLogout = () => {
    logout();
    setAuthToken('');
    setProject(null);
    setNeedsProjectCode(false);
    setAuthError('');
  };

  const progressPercent = useMemo(
    () => Math.min(100, Math.max(0, Number(project?.progress) || 0)),
    [project?.progress]
  );
  const currentStageIdx = useMemo(() => getStageIndex(project?.stage), [project?.stage]);
  const isCompleted = useMemo(
    () => isProjectCompleted(project?.stage, progressPercent, project?.milestones),
    [project?.stage, progressPercent, project?.milestones]
  );
  const isOverdue = useMemo(
    () => isProjectOverdue(project?.dueDate, project?.stage, progressPercent, new Date(), project?.milestones),
    [project?.dueDate, project?.stage, progressPercent, project?.milestones]
  );
  const nextMilestone = useMemo(() => getNextMilestone(project?.milestones), [project?.milestones]);
  const studioUpdatedTimeFormatted = useMemo(
    () => (project?.updatedAt ? formatDateTime(project.updatedAt, locale) : ''),
    [project?.updatedAt, locale]
  );
  const safeDemoUrl = useMemo(() => sanitizeExternalUrl(project?.demoUrl), [project?.demoUrl]);
  const safeFinalUrl = useMemo(() => sanitizeExternalUrl(project?.finalUrl), [project?.finalUrl]);

  if (!authToken) {
    const isClientGatewayTab = gatewayRole === 'client';
    const roleTabs = [
      { id: 'client', label: t('auth.common.clientTab') },
      { id: 'admin', label: t('auth.common.adminTab') },
    ];
    const handleGatewayRoleChange = (nextRole) => {
      if (nextRole === gatewayRole) return;
      setGatewayRole(nextRole);
      setProjectCodeInput('');
      setPinInput('');
      setAuthError('');
      setResetGatewayValidationKey((prev) => prev + 1);
    };

    return (
      <AuthPortalShell
        title={isClientGatewayTab ? t('auth.progressGateway.titleClient') : t('auth.progressGateway.titleAdmin')}
        subtitle={
          isClientGatewayTab
            ? t('auth.progressGateway.subtitleClient')
            : t('auth.progressGateway.subtitleAdmin')
        }
        panelCaption={isClientGatewayTab ? t('auth.common.clientPortal') : t('auth.common.adminPortal')}
        coverImage={DOSSIER_COVER_IMAGE}
        coverEyebrow={isClientGatewayTab ? t('auth.common.eyebrowProgress') : t('auth.common.eyebrowAdmin')}
        coverHeadline={t('auth.progressGateway.coverHeadline')}
        coverCredit={t('auth.progressGateway.coverCredit')}
        roleTabs={{
          activeRole: gatewayRole,
          onChange: handleGatewayRoleChange,
          tabs: roleTabs,
        }}
        footerRightSlot={
          <Link to="/admin" className="auth-footer-link is-forward">
            <span>{t('auth.common.adminLink')}</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </Link>
        }
      >
        <AuthLoginForm
          identifierId={isClientGatewayTab ? 'client-gateway-code' : 'client-gateway-admin-email'}
          passwordId={isClientGatewayTab ? 'client-gateway-pin' : 'client-gateway-admin-password'}
          identifier={projectCodeInput}
          onIdentifierChange={setProjectCodeInput}
          password={pinInput}
          onPasswordChange={setPinInput}
          identifierLabel={isClientGatewayTab ? t('auth.progressGateway.identifierClient') : t('auth.progressGateway.identifierAdmin')}
          identifierHint={isClientGatewayTab ? t('auth.common.hintProjectCode') : undefined}
          identifierPlaceholder={isClientGatewayTab ? 'NR-001' : 'admin@noreagency.com'}
          identifierInputMode={isClientGatewayTab ? 'text' : 'email'}
          autoUppercaseIdentifier={isClientGatewayTab}
          passwordLabel={isClientGatewayTab ? t('auth.progressGateway.passwordClient') : t('auth.progressGateway.passwordAdmin')}
          passwordHint={isClientGatewayTab ? t('auth.common.hintPin') : undefined}
          passwordPlaceholder={isClientGatewayTab ? '••••••' : t('auth.common.passwordPlaceholder')}
          passwordInputMode={isClientGatewayTab ? 'numeric' : undefined}
          passwordMaxLength={isClientGatewayTab ? 12 : undefined}
          submitLabel={isClientGatewayTab ? t('auth.progressGateway.submitClient') : t('auth.progressGateway.submitAdmin')}
          loading={authLoading}
          externalError={authError}
          externalErrorKey={authErrorKey}
          onClearExternalError={() => setAuthError('')}
          onSubmit={handleClientLogin}
          passwordInputRef={pinInputRef}
          resetValidationKey={resetGatewayValidationKey}
        />
      </AuthPortalShell>
    );
  }

  if (needsProjectCode && !project) {
    return (
      <AuthPortalShell
        title={t('auth.progressGateway.previewTitle')}
        subtitle={t('auth.progressGateway.previewSubtitle')}
        panelCaption={t('auth.common.adminPreview')}
        coverImage={DOSSIER_COVER_IMAGE}
        coverEyebrow={t('auth.common.eyebrowProgress')}
        coverHeadline={t('auth.progressGateway.previewHeadline')}
        coverCredit={t('auth.progressGateway.coverCredit')}
        footerLeft={{ to: '/admin', label: t('auth.common.backAdmin') }}
        footerRightSlot={
          <button type="button" className="auth-footer-btn" onClick={handleLogout}>
            {t('auth.common.logout')}
          </button>
        }
      >
        <AnimatePresence initial={false}>
          {adminLookupError && (
            <motion.div
              key="admin-lookup-alert"
              className="auth-alert"
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{adminLookupError}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleAdminLookupSubmit} className="auth-form" noValidate>
          <div className="auth-field">
            <label htmlFor="admin-lookup-code" className="auth-label-row">
              <span>{t('auth.progressGateway.identifierClient')}</span>
              <span className="auth-label-hint">{t('auth.common.hintProjectCode')}</span>
            </label>
            <div className={`auth-input-wrap${adminLookupError ? ' is-invalid' : ''}`}>
              <input
                id="admin-lookup-code"
                className="auth-input"
                type="text"
                placeholder="NR-001"
                value={adminLookupInput}
                onChange={(e) => {
                  setAdminLookupInput(e.target.value.toUpperCase());
                  setAdminLookupError('');
                }}
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                aria-invalid={adminLookupError ? 'true' : 'false'}
              />
            </div>
          </div>
          <motion.button
            type="submit"
            className="auth-submit"
            whileTap={{ scale: 0.98 }}
          >
            <span>{t('auth.progressGateway.previewSubmit')}</span>
          </motion.button>
        </form>
      </AuthPortalShell>
    );
  }

  if (loading) {
    return (
      <div className="cp-root" data-portal-theme={theme}>
        <div className="cp-state-center">
          <div className="cp-spinner" />
          <p style={{ color: 'var(--p-text-2)', fontSize: '0.9rem', margin: 0 }}>
            {t('portal.progress.loadingText')}
          </p>
        </div>
      </div>
    );
  }

  if (error && !project) {
    return (
      <div className="cp-root" data-portal-theme={theme}>
        <div className="cp-state-center">
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>
            {t('portal.progress.errorTitle')}
          </h2>
          <p style={{ color: 'var(--p-text-2)', maxWidth: '400px', margin: 0, fontSize: '0.88rem' }}>
            {error || t('portal.progress.errorFallback')}
          </p>
          <div className="cp-state-actions">
            <button type="button" className="cp-btn" onClick={() => fetchProgress(false)}>
              {t('portal.progress.retry')}
            </button>
            {isAdmin && (
              <button
                type="button"
                className="cp-btn"
                onClick={() => {
                  localStorage.removeItem(CLIENT_PROJECT_KEY);
                  setError('');
                  setNeedsProjectCode(true);
                  navigate('/tien-do', { replace: true });
                }}
              >
                {t('portal.progress.chooseAnotherCode')}
              </button>
            )}
            <button type="button" className="cp-btn cp-btn-logout" onClick={handleLogout}>
              {t('portal.progress.logout')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!project) return null;

  const completedMilestonesCount = Array.isArray(project.milestones)
    ? project.milestones.filter((m) => m.status === 'completed').length
    : 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="cp-root" data-portal-theme={theme}>
        <header className="cp-topbar">
        <div className="cp-topbar-inner">
          <BrandLogo to="/" section={t('portal.progress.brandSection')} title={t('auth.common.backHomeTitle')} />

          <div className="cp-topbar-actions">
            {lastFetchedAt && (
              <span className="cp-sync-time" title={t('portal.progress.syncTimeTitle')}>
                {formatTime(lastFetchedAt, locale)}
              </span>
            )}

            <PortalLangToggle />
            <PortalThemeToggle theme={theme} onToggle={toggleTheme} />

            {isAdmin && (
              <Link to="/admin" className="cp-btn">
                {t('portal.progress.adminBtn')}
              </Link>
            )}

            <button
              type="button"
              className="cp-btn"
              onClick={() => fetchProgress(true)}
              disabled={refreshing}
              title={t('portal.progress.refreshTitle')}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={refreshing ? 'cp-spin' : ''}
                aria-hidden="true"
              >
                <path d="M23 4v6h-6" />
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
              </svg>
              <span>{refreshing ? t('portal.progress.refreshing') : t('portal.progress.refresh')}</span>
            </button>

            <button
              type="button"
              className="cp-btn cp-btn-logout"
              onClick={handleLogout}
            >
              {t('portal.progress.logout')}
            </button>
          </div>
        </div>
      </header>

      <motion.main
        className="cp-main"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      >
        <AnimatePresence initial={false}>
          {refreshError && (
            <motion.div
              key="cp-refresh-banner"
              className="cp-banner is-danger"
              role="status"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="cp-banner-left">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span>{t('portal.progress.refreshBanner', { error: refreshError })}</span>
              </div>
              <button type="button" className="cp-banner-btn" onClick={() => fetchProgress(true)}>
                {t('portal.progress.retry')}
              </button>
            </motion.div>
          )}

          {isOverdue && (
            <motion.div
              key="cp-overdue-banner"
              className="cp-banner is-amber"
              role="status"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="cp-banner-left">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <span>
                  {t('portal.progress.overdueBanner', { dueDate: project.dueDate })}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Project Overview */}
        <section className="cp-hero">
          <div className="cp-hero-content">
            <div className="cp-hero-top">
              <div>
                <div className="cp-hero-id-row">
                  <button
                    type="button"
                    className="cp-code-btn"
                    onClick={handleCopyCode}
                    title={t('portal.progress.copyCodeTitle')}
                  >
                    <span>{project.projectCode}</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    {copied && <span className="cp-copied">{t('portal.progress.copied')}</span>}
                  </button>

                  <span
                    className={`cp-status-tag${
                      isCompleted ? ' is-completed' : isOverdue ? ' is-overdue' : ''
                    }`}
                  >
                    <span className="cp-dot" aria-hidden="true" />
                    <span>
                      {isCompleted
                        ? t('portal.progress.statusCompleted')
                        : isOverdue
                          ? t('portal.progress.statusOverdue', {
                              stage: project.stage ? translateStage(project.stage) : t('portal.progress.statusProcessing'),
                            })
                          : (project.stage ? translateStage(project.stage) : t('portal.progress.statusUpdating'))}
                    </span>
                  </span>
                </div>

                <h1 className="cp-title">{project.projectName}</h1>
              </div>

              <div className="cp-percent-block">
                <span className="cp-percent-num">{progressPercent}%</span>
                <span className="cp-percent-label">{t('portal.progress.overallProgress')}</span>
              </div>
            </div>

            <div className="cp-bar-track" aria-label={t('portal.progress.progressBarAria', { percent: progressPercent })}>
              <motion.div
                className={`cp-bar-fill${isCompleted ? ' is-completed' : ''}`}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: progressPercent / 100 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>

            <div className="cp-meta-grid">
              <div className="cp-meta-cell">
                <span className="cp-meta-label">{t('portal.progress.metaClientLabel')}</span>
                <span className="cp-meta-value">
                  {project.clientBrand && project.clientBrand !== '—' ? project.clientBrand : t('portal.progress.metaClientFallback')}
                </span>
              </div>
              <div className="cp-meta-cell">
                <span className="cp-meta-label">{t('portal.progress.metaServiceLabel')}</span>
                <span className="cp-meta-value">{project.service || t('portal.progress.metaServiceFallback')}</span>
              </div>
              <div className="cp-meta-cell">
                <span className="cp-meta-label">{t('portal.progress.metaAssigneeLabel')}</span>
                <span className="cp-meta-value">{project.assignee || 'NORE MEDIA'}</span>
              </div>
              <div className="cp-meta-cell">
                <span className="cp-meta-label">{t('portal.progress.metaTimelineLabel')}</span>
                <span className={`cp-meta-value${isOverdue ? ' is-overdue' : ''}`}>
                  {project.startDate || '—'} → {project.dueDate || '—'}
                </span>
              </div>
            </div>

            <div className="cp-next-line">
              <span>
                {isCompleted ? (
                  <>{t('portal.progress.nextAllDoneLabel')} <strong>{t('portal.progress.nextAllDoneValue')}</strong></>
                ) : nextMilestone ? (
                  <>{t('portal.progress.nextMilestoneLabel')} <strong>{nextMilestone.title}</strong></>
                ) : (
                  t('portal.progress.nextSyncing')
                )}
              </span>
              {studioUpdatedTimeFormatted && (
                <span>{t('portal.progress.updatedAt', { time: studioUpdatedTimeFormatted })}</span>
              )}
            </div>
          </div>
        </section>

        {/* 5-Stage Stepper */}
        <section className="cp-card">
          <div className="cp-card-head">
            <h2 className="cp-card-title">{t('portal.progress.workflowTitle')}</h2>
            <span className="cp-card-meta">{t('portal.progress.workflowMeta')}</span>
          </div>

          <div className="cp-stepper">
            {STAGES_SEQUENCE.map((stageItem, idx) => {
              const { statusClass, isCompleted: stepDone, isActive } = getStepStatus(
                idx,
                currentStageIdx,
                isCompleted
              );
              const localizedStepStatus = stepDone
                ? t('portal.progress.stepCompleted')
                : isActive
                  ? t('portal.progress.stepActive')
                  : currentStageIdx === -1
                    ? t('portal.progress.stepNotUpdated')
                    : t('portal.progress.stepPending');

              return (
                <div key={stageItem.id} className={`cp-step ${statusClass}`}>
                  <div className="cp-step-circle">
                    {stepDone ? (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    ) : (
                      <span>{String(idx + 1).padStart(2, '0')}</span>
                    )}
                  </div>
                  <div className="cp-step-body">
                    <div className="cp-step-label">{t(`portal.stages.${stageItem.id}`)}</div>
                    <div className="cp-step-status">{localizedStepStatus}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Milestones & Deliverables */}
        <div className="cp-grid">
          <section className="cp-card">
            <div className="cp-card-head">
              <h2 className="cp-card-title">{t('portal.progress.milestonesTitle')}</h2>
              {Array.isArray(project.milestones) && project.milestones.length > 0 && (
                <span className="cp-card-meta">
                  {t('portal.progress.milestonesCount', { done: completedMilestonesCount, total: project.milestones.length })}
                </span>
              )}
            </div>

            {!Array.isArray(project.milestones) || project.milestones.length === 0 ? (
              <div className="cp-empty-inline">
                {t('portal.progress.milestonesEmpty')}
              </div>
            ) : (
              <div className="cp-milestones">
                {project.milestones.map((m, mIdx) => {
                  const isDone = m.status === 'completed';
                  const isDoing = m.status === 'in_progress';
                  const rowClass = isDone ? 'completed' : isDoing ? 'in_progress' : 'pending';
                  const stateLabel = isDone
                    ? t('portal.progress.milestoneDone')
                    : isDoing
                      ? t('portal.progress.milestoneDoing')
                      : t('portal.progress.milestonePending');

                  return (
                    <div key={m.id || mIdx} className={`cp-milestone-row ${rowClass}`}>
                      <div className="cp-milestone-left">
                        <span className="cp-milestone-icon" aria-hidden="true">
                          {isDone ? (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          ) : isDoing ? (
                            <span className="cp-milestone-dot" />
                          ) : (
                            <span>{String(mIdx + 1).padStart(2, '0')}</span>
                          )}
                        </span>
                        <span className="cp-milestone-title">{m.title || t('portal.progress.milestoneUntitled')}</span>
                      </div>
                      <span className="cp-milestone-state">{stateLabel}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <aside
            className="cp-rail"
            aria-label={t('portal.progress.deliverablesAria')}
          >
            <section className="cp-card">
              <div className="cp-card-head">
                <h2 className="cp-card-title">{t('portal.progress.deliverablesTitle')}</h2>
              </div>

              <div className="cp-dl-list">
                {safeDemoUrl ? (
                  <a
                    href={safeDemoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cp-dl-item"
                  >
                    <div className="cp-dl-left">
                      <span className="cp-dl-icon" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <polygon points="5 3 19 12 5 21 5 3" />
                        </svg>
                      </span>
                      <div>
                        <div className="cp-dl-title">{t('portal.progress.demoAvailableTitle')}</div>
                        <div className="cp-dl-desc">{t('portal.progress.demoAvailableDesc')}</div>
                      </div>
                    </div>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                      <polyline points="15 3 21 3 21 9" />
                      <line x1="10" y1="14" x2="21" y2="3" />
                    </svg>
                  </a>
                ) : (
                  <div className="cp-dl-item is-disabled">
                    <div className="cp-dl-left">
                      <span className="cp-dl-icon" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <polygon points="5 3 19 12 5 21 5 3" />
                        </svg>
                      </span>
                      <div>
                        <div className="cp-dl-title">{t('portal.progress.demoPendingTitle')}</div>
                        <div className="cp-dl-desc">{t('portal.progress.demoPendingDesc')}</div>
                      </div>
                    </div>
                  </div>
                )}

                {safeFinalUrl ? (
                  <a
                    href={safeFinalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cp-dl-item is-primary"
                  >
                    <div className="cp-dl-left">
                      <span className="cp-dl-icon" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="7 10 12 15 17 10" />
                          <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                      </span>
                      <div>
                        <div className="cp-dl-title">{t('portal.progress.finalAvailableTitle')}</div>
                        <div className="cp-dl-desc">{t('portal.progress.finalAvailableDesc')}</div>
                      </div>
                    </div>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                      <polyline points="15 3 21 3 21 9" />
                      <line x1="10" y1="14" x2="21" y2="3" />
                    </svg>
                  </a>
                ) : (
                  <div className="cp-dl-item is-disabled">
                    <div className="cp-dl-left">
                      <span className="cp-dl-icon" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="7 10 12 15 17 10" />
                          <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                      </span>
                      <div>
                        <div className="cp-dl-title">{t('portal.progress.finalPendingTitle')}</div>
                        <div className="cp-dl-desc">{t('portal.progress.finalPendingDesc')}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="cp-card">
              <div className="cp-card-head">
                <h2 className="cp-card-title">{t('portal.progress.notesTitle')}</h2>
              </div>

              <div className="cp-note-box">
                {project.notes
                  ? project.notes
                  : t('portal.progress.notesEmpty')}
              </div>

              <div className="cp-support">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                <span>
                  {t('portal.progress.supportLabel')} <a href="https://zalo.me/0935997174" target="_blank" rel="noopener noreferrer">Zalo 0935 997 174</a>
                </span>
              </div>
            </section>
          </aside>
        </div>
      </motion.main>
    </div>
    </MotionConfig>
  );
}
