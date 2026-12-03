import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AuthLoginForm, { AuthPortalShell } from '../auth/AuthLoginForm.jsx';
import { setAuthSession } from '../../hooks/useAdminAuth.js';
import { parseApiResponse } from '../../utils/authUtils.js';

export default function AdminLogin({ onLoginSuccess }) {
  const { t, i18n } = useTranslation();
  const currentLang = (i18n.resolvedLanguage || i18n.language || 'vi').startsWith('en') ? 'en' : 'vi';

  const [loginRole, setLoginRole] = useState('admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorKey, setErrorKey] = useState(0);
  const [resetValidationKey, setResetValidationKey] = useState(0);
  const navigate = useNavigate();

  const isAdminTab = loginRole === 'admin';
  const roleTabs = [
    { id: 'client', label: t('auth.common.clientTab') },
    { id: 'admin', label: t('auth.common.adminTab') },
  ];

  const handleRoleChange = (nextRole) => {
    if (nextRole === loginRole) return;
    setLoginRole(nextRole);
    setEmail('');
    setPassword('');
    setError('');
    setResetValidationKey((prev) => prev + 1);
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: email.trim(), password }),
      });

      const data = await parseApiResponse(res, { lang: currentLang });

      setAuthSession({
        role: data.role,
        token: data.token,
        projectCode: data.projectCode,
      });

      if (data.role === 'admin') {
        onLoginSuccess(data.token, data.user || data.admin);
      } else if (data.role === 'client') {
        navigate('/tien-do', { replace: true });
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

  return (
    <AuthPortalShell
      title={isAdminTab ? t('auth.adminLogin.titleAdmin') : t('auth.adminLogin.titleClient')}
      subtitle={
        isAdminTab
          ? t('auth.adminLogin.subtitleAdmin')
          : t('auth.adminLogin.subtitleClient')
      }
      panelCaption={isAdminTab ? t('auth.common.adminPortal') : t('auth.common.clientPortal')}
      coverImage="https://pub-c58cdc739b3e41f093d0676c704c7618.r2.dev/Photography/Product/02_AmThuc_NhaHang_FB/01_Ussina77_Wagyu_SkyDining_large.webp"
      coverEyebrow={isAdminTab ? t('auth.common.eyebrowAdmin') : t('auth.common.eyebrowProgress')}
      coverHeadline={t('auth.adminLogin.coverHeadline')}
      coverCredit={t('auth.adminLogin.coverCredit')}
      roleTabs={{
        activeRole: loginRole,
        onChange: handleRoleChange,
        tabs: roleTabs,
      }}
    >
      <AuthLoginForm
        identifierId={isAdminTab ? 'admin-email' : 'admin-client-code'}
        passwordId={isAdminTab ? 'admin-password' : 'admin-client-pin'}
        identifier={email}
        onIdentifierChange={setEmail}
        password={password}
        onPasswordChange={setPassword}
        identifierLabel={isAdminTab ? t('auth.adminLogin.identifierAdmin') : t('auth.adminLogin.identifierClient')}
        identifierHint={!isAdminTab ? t('auth.common.hintProjectCode') : undefined}
        identifierPlaceholder={isAdminTab ? 'admin@noreagency.com' : 'NR-001'}
        identifierInputMode={isAdminTab ? 'email' : 'text'}
        autoUppercaseIdentifier={!isAdminTab}
        passwordLabel={isAdminTab ? t('auth.adminLogin.passwordAdmin') : t('auth.adminLogin.passwordClient')}
        passwordHint={!isAdminTab ? t('auth.common.hintPin') : undefined}
        passwordPlaceholder={isAdminTab ? t('auth.common.passwordPlaceholder') : '••••••'}
        passwordInputMode={isAdminTab ? undefined : 'numeric'}
        passwordMaxLength={isAdminTab ? undefined : 12}
        submitLabel={isAdminTab ? t('auth.adminLogin.submitAdmin') : t('auth.adminLogin.submitClient')}
        loading={loading}
        externalError={error}
        externalErrorKey={errorKey}
        onClearExternalError={() => setError('')}
        onSubmit={handleSubmit}
        resetValidationKey={resetValidationKey}
      />
    </AuthPortalShell>
  );
}
