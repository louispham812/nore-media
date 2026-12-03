import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AuthLoginForm, { AuthPortalShell } from '../components/auth/AuthLoginForm.jsx';
import { setAuthSession, useAuth } from '../hooks/useAdminAuth.js';
import { parseApiResponse, sanitizeRedirectPath } from '../utils/authUtils.js';

const ROLE_TABS = [
  { id: 'client', label: 'Khách hàng' },
  { id: 'admin', label: 'Quản trị viên' },
];

function getClientRedirect(rawRedirect) {
  const safe = sanitizeRedirectPath(rawRedirect, '/tien-do');
  return safe.startsWith('/admin') ? '/tien-do' : safe;
}

export default function LoginPage() {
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
    document.title = 'Đăng Nhập | NORE MEDIA';
  }, []);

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

      const data = await parseApiResponse(res);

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
        throw new Error('Loại tài khoản không xác định.');
      }
    } catch (err) {
      setError(err.message || 'Đã có lỗi xảy ra khi kết nối máy chủ.');
      setErrorKey((prev) => prev + 1);
    } finally {
      setLoading(false);
    }
  };

  const isClientTab = loginRole === 'client';

  const handleRoleTabChange = (nextRole) => {
    setLoginRole(nextRole);
    setError('');
    setResetValidationKey((prev) => prev + 1);
  };

  return (
    <AuthPortalShell
      title="Đăng nhập"
      subtitle={
        isClientTab
          ? 'Nhập Mã dự án và mã PIN 6 số để theo dõi tiến độ sản xuất.'
          : 'Sử dụng email quản trị để truy cập không gian điều hành.'
      }
      panelCaption={isClientTab ? 'Client Dossier' : 'Studio Workspace'}
      coverImage="https://pub-c58cdc739b3e41f093d0676c704c7618.r2.dev/Photography/Brand/01_KhachSan_Resort_PortHospitality/01_Lasiesta_Saigon_WineCellar_Dining_large.webp"
      coverEyebrow="NORE STUDIO · PRODUCTION HOUSE"
      coverHeadline="Kể chuyện thương hiệu bằng hình ảnh chuẩn mực."
      coverCredit="La Siesta Premium Saigon — Brand Photography by NORE MEDIA"
      roleTabs={{
        activeRole: loginRole,
        onChange: handleRoleTabChange,
        tabs: ROLE_TABS,
      }}
    >
      <AuthLoginForm
        identifierId="login-identifier"
        passwordId="login-password"
        identifier={identifier}
        onIdentifierChange={setIdentifier}
        password={password}
        onPasswordChange={setPassword}
        identifierLabel={isClientTab ? 'Mã dự án hoặc Email' : 'Email quản trị'}
        identifierHint={isClientTab ? 'VD: NR-001' : undefined}
        identifierPlaceholder={isClientTab ? 'NR-001' : 'admin@noreagency.com'}
        identifierInputMode={isClientTab ? 'text' : 'email'}
        passwordLabel={isClientTab ? 'Mã PIN hoặc Mật khẩu' : 'Mật khẩu'}
        passwordHint={isClientTab ? '6 chữ số' : undefined}
        passwordPlaceholder={isClientTab ? '••••••' : 'Nhập mật khẩu'}
        submitLabel={isClientTab ? 'Tiếp tục' : 'Đăng nhập'}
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
