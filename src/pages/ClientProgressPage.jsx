import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CLIENT_TOKEN_KEY,
  ADMIN_TOKEN_KEY,
  CLIENT_PROJECT_KEY,
  setAuthSession,
  useAuth,
} from '../hooks/useAdminAuth.js';
import { usePortalTheme } from '../hooks/usePortalTheme.js';
import BrandLogo from '../components/auth/BrandLogo.jsx';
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

function formatTime(dateObj) {
  if (!dateObj) return '';
  try {
    return dateObj.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatDateTime(isoString) {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('vi-VN', {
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

export default function ClientProgressPage() {
  const { t, i18n } = useTranslation();
  const currentLang = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('en') ? 'en' : 'vi';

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

      const data = await parseApiResponse(res);
      setProject(data.progress);
      setLastFetchedAt(new Date());
      setError('');
      setRefreshError('');
    } catch (err) {
      const msg = err.message || 'Lỗi kết nối khi tải tiến độ.';
      if (isRefresh) {
        setRefreshError(msg);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [logout]);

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
    () => (project?.updatedAt ? formatDateTime(project.updatedAt) : ''),
    [project?.updatedAt]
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
          <Link to="/admin" className="auth-footer-link">
            {t('auth.common.adminLink')}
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
        {adminLookupError && (
          <div className="auth-alert" role="alert">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{adminLookupError}</span>
          </div>
        )}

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
          <button type="submit" className="auth-submit">
            <span>{t('auth.progressGateway.previewSubmit')}</span>
          </button>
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
            Đang tải dữ liệu tiến độ dự án...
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
            Không thể đọc dữ liệu tiến độ
          </h2>
          <p style={{ color: 'var(--p-text-2)', maxWidth: '400px', margin: 0, fontSize: '0.88rem' }}>
            {error || 'Chưa tìm thấy dự án được liên kết với tài khoản này.'}
          </p>
          <div className="cp-state-actions">
            <button type="button" className="cp-btn" onClick={() => fetchProgress(false)}>
              Thử lại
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
                Chọn mã khác
              </button>
            )}
            <button type="button" className="cp-btn cp-btn-logout" onClick={handleLogout}>
              Đăng xuất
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
    <div className="cp-root" data-portal-theme={theme}>
      <header className="cp-topbar">
        <div className="cp-topbar-inner">
          <BrandLogo to="/" section="Hồ Sơ Tiến Độ" title="Quay lại trang chủ NORE MEDIA" />

          <div className="cp-topbar-actions">
            {lastFetchedAt && (
              <span className="cp-sync-time" title="Thời điểm đồng bộ gần nhất">
                {formatTime(lastFetchedAt)}
              </span>
            )}

            <PortalThemeToggle theme={theme} onToggle={toggleTheme} />

            {isAdmin && (
              <Link to="/admin" className="cp-btn">
                Quản trị
              </Link>
            )}

            <button
              type="button"
              className="cp-btn"
              onClick={() => fetchProgress(true)}
              disabled={refreshing}
              title="Làm mới dữ liệu từ NORE MEDIA"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className={refreshing ? 'cp-spin' : ''}
                aria-hidden="true"
              >
                <path d="M23 4v6h-6" />
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
              </svg>
              <span>{refreshing ? 'Đang cập nhật...' : 'Làm mới'}</span>
            </button>

            <button
              type="button"
              className="cp-btn cp-btn-logout"
              onClick={handleLogout}
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      <main className="cp-main">
        {refreshError && (
          <div className="cp-banner is-danger" role="status">
            <div className="cp-banner-left">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>Không thể làm mới ({refreshError}). Đang hiển thị dữ liệu gần nhất.</span>
            </div>
            <button type="button" className="cp-banner-btn" onClick={() => fetchProgress(true)}>
              Thử lại
            </button>
          </div>
        )}

        {isOverdue && (
          <div className="cp-banner is-amber" role="status">
            <div className="cp-banner-left">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <span>
                Dự án đã qua hạn bàn giao dự kiến ({project.dueDate}). Đội ngũ NORE MEDIA đang ưu tiên hoàn thiện nghiệm thu sớm nhất.
              </span>
            </div>
          </div>
        )}

        {/* Project Overview */}
        <section className="cp-hero">
          <div className="cp-hero-backdrop" aria-hidden="true" />
          <div className="cp-hero-content">
            <div className="cp-hero-top">
              <div>
                <div className="cp-hero-id-row">
                  <button
                    type="button"
                    className="cp-code-btn"
                    onClick={handleCopyCode}
                    title="Sao chép mã dự án"
                  >
                    <span>{project.projectCode}</span>
                    {copied && <span className="cp-copied">Đã chép</span>}
                  </button>

                  <span
                    className={`cp-status-tag${
                      isCompleted ? ' is-completed' : isOverdue ? ' is-overdue' : ''
                    }`}
                  >
                    <span className="cp-dot" aria-hidden="true" />
                    <span>
                      {isCompleted
                        ? 'Đã hoàn tất'
                        : isOverdue
                          ? `${project.stage || 'Đang xử lý'} · Quá hạn`
                          : (project.stage || 'Đang cập nhật')}
                    </span>
                  </span>
                </div>

                <h1 className="cp-title">{project.projectName}</h1>
              </div>

              <div className="cp-percent-block">
                <span className="cp-percent-num">{progressPercent}%</span>
                <span className="cp-percent-label">Tiến độ tổng thể</span>
              </div>
            </div>

            <div className="cp-bar-track" aria-label={`Tiến độ ${progressPercent}%`}>
              <div
                className={`cp-bar-fill${isCompleted ? ' is-completed' : ''}`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="cp-meta-grid">
              <div className="cp-meta-cell">
                <span className="cp-meta-label">Khách hàng</span>
                <span className="cp-meta-value">
                  {project.clientBrand && project.clientBrand !== '—' ? project.clientBrand : 'Khách cá nhân'}
                </span>
              </div>
              <div className="cp-meta-cell">
                <span className="cp-meta-label">Dịch vụ</span>
                <span className="cp-meta-value">{project.service || 'Sản xuất hình ảnh / video'}</span>
              </div>
              <div className="cp-meta-cell">
                <span className="cp-meta-label">Phụ trách</span>
                <span className="cp-meta-value">{project.assignee || 'NORE MEDIA'}</span>
              </div>
              <div className="cp-meta-cell">
                <span className="cp-meta-label">Thời gian</span>
                <span className={`cp-meta-value${isOverdue ? ' is-overdue' : ''}`}>
                  {project.startDate || '—'} → {project.dueDate || '—'}
                </span>
              </div>
            </div>

            <div className="cp-next-line">
              <span>
                {isCompleted ? (
                  <>Trạng thái: <strong>Đã hoàn thành toàn bộ các mốc bàn giao</strong></>
                ) : nextMilestone ? (
                  <>Mốc tiếp theo: <strong>{nextMilestone.title}</strong></>
                ) : (
                  'Đang đồng bộ kế hoạch mốc công việc từ NORE MEDIA.'
                )}
              </span>
              {studioUpdatedTimeFormatted && (
                <span>Cập nhật: {studioUpdatedTimeFormatted}</span>
              )}
            </div>
          </div>
        </section>

        {/* 5-Stage Stepper */}
        <section className="cp-card">
          <div className="cp-card-head">
            <h2 className="cp-card-title">Quy trình sản xuất</h2>
            <span className="cp-card-meta">5 giai đoạn</span>
          </div>

          <div className="cp-stepper">
            {STAGES_SEQUENCE.map((stageItem, idx) => {
              const { statusClass, statusText, isCompleted: stepDone } = getStepStatus(
                idx,
                currentStageIdx,
                isCompleted
              );

              return (
                <div key={stageItem.id} className={`cp-step ${statusClass}`}>
                  <div className="cp-step-circle">
                    {stepDone ? (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                  </div>
                  <div className="cp-step-body">
                    <div className="cp-step-label">{stageItem.label}</div>
                    <div className="cp-step-status">{statusText}</div>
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
              <h2 className="cp-card-title">Các mốc công việc</h2>
              {Array.isArray(project.milestones) && project.milestones.length > 0 && (
                <span className="cp-card-meta">
                  {completedMilestonesCount} / {project.milestones.length} hoàn thành
                </span>
              )}
            </div>

            {!Array.isArray(project.milestones) || project.milestones.length === 0 ? (
              <div className="cp-empty-inline">
                Chưa có danh sách mốc công việc cụ thể cho dự án này.
              </div>
            ) : (
              <div className="cp-milestones">
                {project.milestones.map((m, mIdx) => {
                  const isDone = m.status === 'completed';
                  const isDoing = m.status === 'in_progress';
                  const rowClass = isDone ? 'completed' : isDoing ? 'in_progress' : 'pending';
                  const stateLabel = isDone ? 'Hoàn thành' : isDoing ? 'Đang làm' : 'Chờ';

                  return (
                    <div key={m.id || mIdx} className={`cp-milestone-row ${rowClass}`}>
                      <div className="cp-milestone-left">
                        <span className="cp-milestone-icon" aria-hidden="true">
                          {isDone ? (
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          ) : isDoing ? (
                            <span className="cp-milestone-dot" />
                          ) : (
                            <span>{mIdx + 1}</span>
                          )}
                        </span>
                        <span className="cp-milestone-title">{m.title || 'Mốc chưa đặt tên'}</span>
                      </div>
                      <span className="cp-milestone-state">{stateLabel}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="cp-rail" aria-label="Tài liệu và ghi chú dự án">
            <section className="cp-card">
              <div className="cp-card-head">
                <h2 className="cp-card-title">Tài liệu & Sản phẩm</h2>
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
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polygon points="5 3 19 12 5 21 5 3" />
                        </svg>
                      </span>
                      <div>
                        <div className="cp-dl-title">Xem bản nháp Demo</div>
                        <div className="cp-dl-desc">Bản xem trước & góp ý chỉnh sửa</div>
                      </div>
                    </div>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                      <polyline points="15 3 21 3 21 9" />
                      <line x1="10" y1="14" x2="21" y2="3" />
                    </svg>
                  </a>
                ) : (
                  <div className="cp-dl-item is-disabled">
                    <div className="cp-dl-left">
                      <span className="cp-dl-icon" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polygon points="5 3 19 12 5 21 5 3" />
                        </svg>
                      </span>
                      <div>
                        <div className="cp-dl-title">Bản nháp Demo</div>
                        <div className="cp-dl-desc">Đang xử lý, sẽ cập nhật sớm</div>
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
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="7 10 12 15 17 10" />
                          <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                      </span>
                      <div>
                        <div className="cp-dl-title">Tải file bàn giao Final</div>
                        <div className="cp-dl-desc">Bản Master độ phân giải cao</div>
                      </div>
                    </div>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                      <polyline points="15 3 21 3 21 9" />
                      <line x1="10" y1="14" x2="21" y2="3" />
                    </svg>
                  </a>
                ) : (
                  <div className="cp-dl-item is-disabled">
                    <div className="cp-dl-left">
                      <span className="cp-dl-icon" aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                          <polyline points="7 10 12 15 17 10" />
                          <line x1="12" y1="15" x2="12" y2="3" />
                        </svg>
                      </span>
                      <div>
                        <div className="cp-dl-title">File bàn giao Final</div>
                        <div className="cp-dl-desc">Sẵn sàng sau khi duyệt bản cuối</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="cp-card">
              <div className="cp-card-head">
                <h2 className="cp-card-title">Ghi chú từ NORE MEDIA</h2>
              </div>

              <div className="cp-note-box">
                {project.notes
                  ? project.notes
                  : 'Chưa có ghi chú mới từ NORE MEDIA. Thông tin cập nhật sẽ hiển thị tại đây.'}
              </div>

              <div className="cp-support">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                </svg>
                <span>
                  Hỗ trợ: <a href="https://zalo.me/0935997174" target="_blank" rel="noopener noreferrer">Zalo 0935 997 174</a>
                </span>
              </div>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
