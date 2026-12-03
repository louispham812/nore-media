import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthLoginForm, { AuthPortalShell } from '../auth/AuthLoginForm.jsx';
import { setAuthSession } from '../../hooks/useAdminAuth.js';
import { parseApiResponse } from '../../utils/authUtils.js';

const ROLE_TABS = [
  { id: 'client', label: 'Khách hàng' },
  { id: 'admin', label: 'Quản trị viên' },
];

export default function AdminLogin({ onLoginSuccess }) {
  const [loginRole, setLoginRole] = useState('admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorKey, setErrorKey] = useState(0);
  const [resetValidationKey, setResetValidationKey] = useState(0);
  const navigate = useNavigate();

  const isAdminTab = loginRole === 'admin';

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

      const data = await parseApiResponse(res);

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
        throw new Error('Loại tài khoản không xác định.');
      }
    } catch (err) {
      setError(err.message || 'Đã có lỗi xảy ra khi kết nối máy chủ.');
      setErrorKey((prev) => prev + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPortalShell
      title={isAdminTab ? 'Đăng nhập quản trị' : 'Tra cứu tiến độ dự án'}
      subtitle={
        isAdminTab
          ? 'Nhập tài khoản quản trị NORE MEDIA để mở không gian điều hành.'
          : 'Nhập mã dự án và mã PIN 6 số để xem hồ sơ sản xuất.'
      }
      panelCaption={isAdminTab ? 'Executive Desk' : 'Client Dossier'}
      coverImage="https://pub-c58cdc739b3e41f093d0676c704c7618.r2.dev/Photography/Product/02_AmThuc_NhaHang_FB/01_Ussina77_Wagyu_SkyDining_large.webp"
      coverEyebrow="NORE STUDIO · EXECUTIVE DESK"
      coverHeadline="Điều hành sản xuất, khách hàng và lịch trình trên một dòng chảy tinh gọn."
      coverCredit="Ussina Aging Beef & Bar — Culinary Campaign by NORE MEDIA"
      roleTabs={{
        activeRole: loginRole,
        onChange: handleRoleChange,
        tabs: ROLE_TABS,
      }}
    >
      <AuthLoginForm
        identifierId={isAdminTab ? 'admin-email' : 'admin-client-code'}
        passwordId={isAdminTab ? 'admin-password' : 'admin-client-pin'}
        identifier={email}
        onIdentifierChange={setEmail}
        password={password}
        onPasswordChange={setPassword}
        identifierLabel={isAdminTab ? 'Email quản trị' : 'Mã dự án'}
        identifierHint={!isAdminTab ? 'VD: NR-001' : undefined}
        identifierPlaceholder={isAdminTab ? 'admin@noreagency.com' : 'NR-001'}
        identifierInputMode={isAdminTab ? 'email' : 'text'}
        autoUppercaseIdentifier={!isAdminTab}
        passwordLabel={isAdminTab ? 'Mật khẩu' : 'Mã PIN'}
        passwordHint={!isAdminTab ? '6 chữ số' : undefined}
        passwordPlaceholder={isAdminTab ? 'Nhập mật khẩu' : '••••••'}
        passwordInputMode={isAdminTab ? undefined : 'numeric'}
        passwordMaxLength={isAdminTab ? undefined : 12}
        submitLabel={isAdminTab ? 'Đăng nhập' : 'Xem tiến độ'}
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
