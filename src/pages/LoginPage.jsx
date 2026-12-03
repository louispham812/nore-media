import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AuthLoginForm, { AuthPortalShell } from '../components/auth/AuthLoginForm.jsx';
import { setAuthSession, useAuth } from '../hooks/useAdminAuth.js';
import { parseApiResponse, sanitizeRedirectPath } from '../utils/authUtils.js';

function getClientRedirect(rawRedirect) {
  const safe = sanitizeRedirectPath(rawRedirect, '/tien-do');
  return safe.startsWith('/admin') ? '/tien-do' : safe;
}

export default function LoginPage() {
  const { t, i18n } = useTranslation();
  const currentLang = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('en') ? 'en' : 'vi';

  const [loginRole, setLoginRole] = useState('client');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorKey, setErrorKey] = useState(0);
  const [resetValidationKey, setResetValidationKey] = useState(0);

  const passwordInputRef = useRef(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get('redirect');
  const { isAuthenticated, isAdmin, isClient, token, logout } = useAuth();

  useEffect(() => {
    document.title = t('auth.login.pageTitle');
  }, [t, currentLang]);

  // Pre-fill identifier and focus PIN if deep-link has ?code=
  useEffect(() => {
    const codeParam = searchParams.get('code') || searchParams.get('projectCode') || searchParams.get('project_code');
    if (codeParam) {
      setIdentifier(codeParam.trim().toUpperCase());
      const timer = setTimeout(() => {
        passwordInputRef.current?.focus();
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [searchParams]);

  // Verify stored token before auto-redirecting to prevent stale-token loops
  useEffect(() => {
    if (!isAuthenticated || !token) return undefined;

    if (isClient) {
      navigate(getClientRedirect(redirectPath), { replace: true });
      return undefined;
    }

    if (!isAdmin) return undefined;

    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch('/api/admin/me', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (res.ok) {
          navigate(sanitizeRedirectPath(redirectPath, '/admin'), { replace: true });
        } else if (res.status === 401) {
          logout();
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          // Keep user on /login if network check fails
        }
      }
    })();

    return () => controller.abort();
  }, [isAuthenticated, isAdmin, isClient, token, logout, navigate, redirectPath]);

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });

      const data = await parseApiResponse(res, { lang: currentLang });

      if (data.role === 'admin') {
        setAuthSession({ role: 'admin', token: data.token });
        navigate(sanitizeRedirectPath(redirectPath, '/admin'), { replace: true });
      } else if (data.role === 'client') {
        setAuthSession({
          role: 'client',
          token: data.token,
          projectCode: data.projectCode,
        });
        navigate(getClientRedirect(redirectPath), { replace: true });
      } else {
        throw new Error(t('auth.common.unknownRole'));
      }
    } catch (err) {
      setError(err.message || t('auth.common.serverConnectError'));
      setErrorKey((prev) => prev + 1);
    } finally {
      setLoading(false);
    }
  };

  const isClientTab = loginRole === 'client';
  const roleTabs = [
    { id: 'client', label: t('auth.common.clientTab') },
    { id: 'admin', label: t('auth.common.adminTab') },
  ];

  const handleRoleTabChange = (nextRole) => {
    setLoginRole(nextRole);
    setError('');
    setResetValidationKey((prev) => prev + 1);
  };

  return (
    <AuthPortalShell
      title={t('auth.login.title')}
      subtitle={
        isClientTab
          ? t('auth.login.subtitleClient')
          : t('auth.login.subtitleAdmin')
      }
      panelCaption={isClientTab ? t('auth.common.clientPortal') : t('auth.common.adminPortal')}
      coverImage="https://pub-c58cdc739b3e41f093d0676c704c7618.r2.dev/Photography/Brand/01_KhachSan_Resort_PortHospitality/01_Lasiesta_Saigon_WineCellar_Dining_large.webp"
      coverEyebrow={t('auth.common.eyebrowAgency')}
      coverHeadline={t('auth.login.coverHeadline')}
      coverCredit={t('auth.login.coverCredit')}
      roleTabs={{
        activeRole: loginRole,
        onChange: handleRoleTabChange,
        tabs: roleTabs,
      }}
    >
      <AuthLoginForm
        identifierId="login-identifier"
        passwordId="login-password"
        identifier={identifier}
        onIdentifierChange={setIdentifier}
        password={password}
        onPasswordChange={setPassword}
        identifierLabel={isClientTab ? t('auth.login.identifierClient') : t('auth.login.identifierAdmin')}
        identifierHint={isClientTab ? t('auth.common.hintProjectCode') : undefined}
        identifierPlaceholder={isClientTab ? 'NR-001' : 'admin@noreagency.com'}
        identifierInputMode={isClientTab ? 'text' : 'email'}
        passwordLabel={isClientTab ? t('auth.login.passwordClient') : t('auth.login.passwordAdmin')}
        passwordHint={isClientTab ? t('auth.common.hintPin') : undefined}
        passwordPlaceholder={isClientTab ? '••••••' : t('auth.common.passwordPlaceholder')}
        submitLabel={isClientTab ? t('auth.login.submitClient') : t('auth.login.submitAdmin')}
        loading={loading}
        externalError={error}
        externalErrorKey={errorKey}
        onClearExternalError={() => setError('')}
        onSubmit={handleSubmit}
        passwordInputRef={passwordInputRef}
        resetValidationKey={resetValidationKey}
      />
    </AuthPortalShell>
  );
}
