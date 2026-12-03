import { useState, useEffect, useCallback } from 'react';
import AdminLogin from '../components/admin/AdminLogin.jsx';
import AdminPortal from '../components/admin/AdminPortal.jsx';
import { ADMIN_TOKEN_KEY, dispatchAuthChanged, setAuthSession } from '../hooks/useAdminAuth.js';
import { usePortalTheme } from '../hooks/usePortalTheme.js';
import { parseApiResponse } from '../utils/authUtils.js';
import '../styles/portal-theme.css';
import '../styles/admin.css';

const TOKEN_KEY = ADMIN_TOKEN_KEY;

export default function AdminPage() {
  const { theme } = usePortalTheme();
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '');
  const [admin, setAdmin] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [sheetsData, setSheetsData] = useState(null);
  const [loadingData, setLoadingData] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Admin Portal | NORE MEDIA';
  }, []);

  const fetchSheetsData = useCallback(async (authToken, isRefresh = false) => {
    if (!authToken) return;
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoadingData(true);
    }
    setError('');

    try {
      const url = `/api/admin/sheets-data${isRefresh ? '?refresh=true' : ''}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${authToken}` },
      });

      if (res.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        setToken('');
        setAdmin(null);
        dispatchAuthChanged();
        setError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
        return;
      }

      const data = await parseApiResponse(res);
      setSheetsData(data);
    } catch (err) {
      setError(err.message || 'Lỗi kết nối khi lấy dữ liệu hệ thống.');
    } finally {
      setLoadingData(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function checkAuth() {
      const savedToken = localStorage.getItem(TOKEN_KEY);
      if (!savedToken) {
        if (isMounted) setAuthChecking(false);
        return;
      }

      try {
        const res = await fetch('/api/admin/me', {
          headers: { Authorization: `Bearer ${savedToken}` },
        });
        const data = await parseApiResponse(res);
        if (isMounted) {
          setAdmin(data.admin || { email: 'admin' });
          setToken(savedToken);
          fetchSheetsData(savedToken);
        }
      } catch {
        if (isMounted) {
          localStorage.removeItem(TOKEN_KEY);
          setToken('');
          setAdmin(null);
          dispatchAuthChanged();
        }
      } finally {
        if (isMounted) setAuthChecking(false);
      }
    }

    checkAuth();

    return () => {
      isMounted = false;
    };
  }, [fetchSheetsData]);

  const handleLoginSuccess = (newToken, adminInfo) => {
    setAuthSession({ role: 'admin', token: newToken });
    setToken(newToken);
    setAdmin(adminInfo);
    fetchSheetsData(newToken);
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken('');
    setAdmin(null);
    setSheetsData(null);
    dispatchAuthChanged();
  };

  const handleRefresh = () => {
    if (token) {
      fetchSheetsData(token, true);
    }
  };

  if (authChecking) {
    return (
      <div className="adm-loading-screen" data-portal-theme={theme}>
        <div className="adm-spinner" />
        <p>Đang xác thực phiên quản trị...</p>
      </div>
    );
  }

  if (!token) {
    return <AdminLogin onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <AdminPortal
      admin={admin}
      data={sheetsData}
      loading={loadingData}
      refreshing={refreshing}
      globalError={error}
      onRefresh={handleRefresh}
      onLogout={handleLogout}
      token={token}
    />
  );
}
