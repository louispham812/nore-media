import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthLoginForm, { AuthPortalShell } from '../auth/AuthLoginForm.jsx';
import { setAuthSession } from '../../hooks/useAdminAuth.js';
import { parseApiResponse } from '../../utils/authUtils.js';

const ADMIN_SHOWCASE_METRICS = [
  { label: 'ĐỒNG BỘ CRM', value: '2 Chiều', caption: 'Cập nhật Google Sheets' },
  { label: 'PHÂN HỆ STUDIO', value: '4 Module', caption: 'KPI · Dự án · Lead · Tiến độ' },
  { label: 'XÁC THỰC', value: 'JWT + Role', caption: 'Tách biệt nội bộ & Khách' },
];

const ADMIN_SHOWCASE_FEATURES = [
  {
    index: '01',
    title: 'Quản lý tiến độ & bàn giao',
    desc: 'Cập nhật giai đoạn sản xuất, mốc công việc (milestones), đường dẫn bản nháp và file nghiệm thu.',
  },
  {
    index: '02',
    title: 'Theo dõi doanh thu & khách hàng',
    desc: 'Kiểm soát giá trị hợp đồng, trạng thái thanh toán và phản hồi nhanh các yêu cầu liên hệ.',
  },
  {
    index: '03',
    title: 'Kiểm soát phiên & phân quyền',
    desc: 'Phân tách dữ liệu quản trị nội bộ với cổng tra cứu khách hàng thông qua xác thực phiên.',
  },
];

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
      showcaseAriaLabel="Giới thiệu hệ thống quản trị NORE MEDIA"
      showcaseTag="STUDIO ADMIN"
      showcaseStatus={isAdminTab ? 'ADMIN AUTH' : 'CLIENT ACCESS'}
      eyebrow="INTERNAL MANAGEMENT"
      heading="Hệ thống điều hành sản xuất & quản trị khách hàng."
      description="Đồng bộ thời gian thực với Google Sheets, quản lý danh mục dự án, cập nhật tiến độ sản xuất và xử lý yêu cầu tư vấn từ website."
      metrics={ADMIN_SHOWCASE_METRICS}
      features={ADMIN_SHOWCASE_FEATURES}
      footerRight="Bản quyền nội bộ Studio"
      badge={isAdminTab ? 'STUDIO ADMIN PORTAL' : 'CLIENT PORTAL'}
      title={isAdminTab ? 'Xác thực quản trị' : 'Tra Cứu Tiến Độ Dự Án'}
      subtitle={
        isAdminTab
          ? 'Đăng nhập bằng tài khoản quản trị viên để truy cập bảng điều khiển.'
          : 'Nhập Mã Dự Án (VD: NR-001) và mã PIN 6 số để mở trang tiến độ.'
      }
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
        identifierLabel={isAdminTab ? 'Email quản trị' : 'Mã Dự Án'}
        identifierHint={isAdminTab ? 'Tài khoản nội bộ' : 'VD: NR-001'}
        identifierPlaceholder={isAdminTab ? 'admin@noreagency.com' : 'VD: NR-001'}
        identifierInputMode={isAdminTab ? 'email' : 'text'}
        autoUppercaseIdentifier={!isAdminTab}
        passwordLabel={isAdminTab ? 'Mật khẩu' : 'Mã PIN Bảo Mật'}
        passwordHint={isAdminTab ? 'Khóa bảo mật' : '6 chữ số'}
        passwordPlaceholder={isAdminTab ? 'Nhập mật khẩu quản trị' : '••••••'}
        passwordInputMode={isAdminTab ? undefined : 'numeric'}
        passwordMaxLength={isAdminTab ? undefined : 12}
        submitLabel={isAdminTab ? 'Đăng nhập Quản trị' : 'Truy cập tiến độ dự án'}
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
