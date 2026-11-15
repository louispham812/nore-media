import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AuthLoginForm, { AuthPortalShell } from '../components/auth/AuthLoginForm.jsx';
import { setAuthSession, useAuth } from '../hooks/useAdminAuth.js';
import { parseApiResponse, sanitizeRedirectPath } from '../utils/authUtils.js';
import '../styles/admin.css';

const LOGIN_SHOWCASE_METRICS = [
  { label: 'QUY TRÌNH STUDIO', value: '5 Giai đoạn', caption: 'Tiền kỳ → Master Final' },
  { label: 'ĐỒNG BỘ DỮ LIỆU', value: 'Thời gian thực', caption: 'Milestones & Bản nháp Demo' },
  { label: 'BẢO MẬT PHIÊN', value: 'PIN 6 số · JWT', caption: 'Phân tách Khách & Quản trị' },
];

const LOGIN_SHOWCASE_FEATURES = [
  {
    index: '01',
    title: 'Dành cho Khách hàng',
    desc: 'Nhập Mã Dự Án (VD: NR-001) và mã PIN 6 số để xem tiến độ & nghiệm thu sản phẩm.',
  },
  {
    index: '02',
    title: 'Dành cho Quản trị viên',
    desc: 'Đăng nhập bằng Email công việc để điều phối lịch trình, nhân sự và dữ liệu khách hàng.',
  },
  {
    index: '03',
    title: 'Bảo mật & Đồng bộ trực tiếp',
    desc: 'Phiên đăng nhập phân tách quyền theo vai trò, cập nhật dữ liệu dự án theo thời gian thực.',
  },
];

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

  const handleUseDemo = (demoId, demoPin) => {
    setIdentifier(demoId);
    setPassword(demoPin);
    setError('');
    setResetValidationKey((prev) => prev + 1);
  };

  const isClientTab = loginRole === 'client';

  const handleRoleTabChange = (nextRole) => {
    setLoginRole(nextRole);
    setError('');
    setResetValidationKey((prev) => prev + 1);
  };

  const devDemoSlot = import.meta.env.DEV && isClientTab ? (
    <div className="admin-demo-box">
      <div className="admin-demo-header">
        <span className="admin-demo-label">Tài khoản demo (Dev)</span>
        <span className="admin-demo-hint">Điền nhanh</span>
      </div>
      <div className="admin-demo-actions">
        <button
          type="button"
          className="admin-demo-chip"
          onClick={() => handleUseDemo('NR-001', '123456')}
        >
          <span className="admin-demo-chip-code">NR-001</span>
          <span>Khách hàng 1</span>
        </button>
        <button
          type="button"
          className="admin-demo-chip"
          onClick={() => handleUseDemo('NR-002', '123456')}
        >
          <span className="admin-demo-chip-code">NR-002</span>
          <span>Khách hàng 2</span>
        </button>
      </div>
    </div>
  ) : null;

  return (
    <AuthPortalShell
      showcaseAriaLabel="Giới thiệu cổng truy cập NORE MEDIA"
      showcaseTag="STUDIO PORTAL"
      showcaseStatus="LIVE SYNC"
      eyebrow="CREATIVE PRODUCTION HOUSE"
      heading="Không gian làm việc & theo dõi dự án trực tuyến."
      description="Truy cập tiến độ sản xuất thời gian thực, duyệt bản nháp demo, tải file bàn giao gốc hoặc vận hành hệ thống studio."
      metrics={LOGIN_SHOWCASE_METRICS}
      features={LOGIN_SHOWCASE_FEATURES}
      footerRight="TP. Hồ Chí Minh, Việt Nam"
      badge="CỔNG ĐĂNG NHẬP CHUNG"
      title="Đăng nhập hệ thống"
      subtitle={
        isClientTab
          ? 'Nhập Mã Dự Án (VD: NR-001) và mã PIN 6 số để theo dõi tiến độ.'
          : 'Sử dụng tài khoản Email quản trị NORE MEDIA để vào bảng điều khiển.'
      }
      roleTabs={{
        activeRole: loginRole,
        onChange: handleRoleTabChange,
        tabs: ROLE_TABS,
      }}
      topSlot={devDemoSlot}
    >
      <AuthLoginForm
        identifierId="login-identifier"
        passwordId="login-password"
        identifier={identifier}
        onIdentifierChange={setIdentifier}
        password={password}
        onPasswordChange={setPassword}
        identifierLabel={isClientTab ? 'Mã dự án hoặc Email' : 'Email quản trị'}
        identifierHint={isClientTab ? 'Khách hàng' : 'Tài khoản nội bộ'}
        identifierPlaceholder={isClientTab ? 'VD: NR-001 hoặc email quản trị' : 'admin@noreagency.com'}
        identifierInputMode={isClientTab ? 'text' : 'email'}
        passwordLabel={isClientTab ? 'Mã PIN hoặc Mật khẩu' : 'Mật khẩu'}
        passwordHint={isClientTab ? '6 số PIN' : 'Khóa bảo mật'}
        passwordPlaceholder={isClientTab ? 'Nhập 6 số PIN' : 'Nhập mật khẩu quản trị'}
        submitLabel={isClientTab ? 'Tiếp tục' : 'Đăng nhập Quản trị'}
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
