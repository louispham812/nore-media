import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import CustomSelect from './CustomSelect.jsx';
import DatePicker from './DatePicker.jsx';
import BrandLogo from '../auth/BrandLogo.jsx';
import PortalThemeToggle from '../auth/PortalThemeToggle.jsx';
import { usePortalTheme } from '../../hooks/usePortalTheme.js';
import {
  checkProgressConsistency,
  hasFormUnsavedChanges,
  isProjectOverdue,
  computeMilestoneSync,
} from '../../utils/progressLogic.js';
import { parseApiResponse, sanitizeExternalUrl } from '../../utils/authUtils.js';

function generateRandomPin() {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return String(100000 + (buf[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function formatTime(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleTimeString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatDateTime(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return isoString;
  }
}

function parseCurrencyNumber(str) {
  if (!str) return 0;
  const num = parseInt(String(str).replace(/[^\d]/g, ''), 10);
  return isNaN(num) ? 0 : num;
}

const STAGE_OPTIONS = [
  'Đề xuất / Pitching',
  'Đang đàm phán',
  'Tiền kỳ',
  'Đang sản xuất',
  'Hậu kỳ',
  'Hoàn thành',
];

const PAYMENT_OPTIONS = [
  'Chưa thanh toán',
  'Đã đặt cọc 50%',
  'Đã thanh toán 100%',
];

const SERVICE_SUGGESTIONS = [
  'TVC Quảng cáo',
  'Viral Video',
  'MV Ca nhạc',
  'Photoshoot',
];

const PROGRESS_STAGES = [
  'Tiền kỳ',
  'Đang sản xuất',
  'Hậu kỳ',
  'Chỉnh sửa / Feedback',
  'Hoàn thành',
];

const DEFAULT_PROGRESS_MILESTONES = [
  { id: 'm-1', title: 'Họp Kick-off & Moodboard', status: 'completed' },
  { id: 'm-2', title: 'Kịch bản phân cảnh & Storyboard', status: 'in_progress' },
  { id: 'm-3', title: 'Tiền kỳ & Chuẩn bị bối cảnh', status: 'pending' },
  { id: 'm-4', title: 'Sản xuất & Ghi hình on-set', status: 'pending' },
  { id: 'm-5', title: 'Dựng phim, Màu sắc & Âm thanh', status: 'pending' },
  { id: 'm-6', title: 'Duyệt bản Master & Bàn giao', status: 'pending' },
];

export default function AdminPortal({ admin, data, loading, refreshing, globalError, onRefresh, onLogout, token }) {
  const { theme, toggleTheme } = usePortalTheme();
  const [activeTab, setActiveTab] = useState('dashboard');

  // Projects filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStage, setSelectedStage] = useState('all');
  const [selectedPayment, setSelectedPayment] = useState('all');

  // Leads search
  const [formSearchQuery, setFormSearchQuery] = useState('');

  // Progress filters & PIN visibility
  const [progressSearchQuery, setProgressSearchQuery] = useState('');
  const [progressSelectedStage, setProgressSelectedStage] = useState('all');
  const [visiblePins, setVisiblePins] = useState(new Set());
  const [copiedPinCode, setCopiedPinCode] = useState(null);

  // Focus & Modal refs
  const lastTriggerElementRef = useRef(null);
  const projectModalRef = useRef(null);
  const progressModalRef = useRef(null);

  // Progress Modal
  const [progressModalOpen, setProgressModalOpen] = useState(false);
  const [progressModalMode, setProgressModalMode] = useState('add');
  const [progressFormData, setProgressFormData] = useState({
    id: '',
    projectCode: '',
    pin: '',
    projectName: '',
    clientBrand: '',
    service: 'TVC Quảng cáo',
    assignee: '',
    stage: 'Tiền kỳ',
    progress: 25,
    startDate: '',
    dueDate: '',
    milestones: [],
    demoUrl: '',
    finalUrl: '',
    notes: '',
  });
  const [initialProgressFormData, setInitialProgressFormData] = useState(null);
  const [progressSaving, setProgressSaving] = useState(false);
  const [progressFormError, setProgressFormError] = useState('');

  // Delete Progress Confirm
  const [deleteProgressConfirmOpen, setDeleteProgressConfirmOpen] = useState(false);
  const [progressToDelete, setProgressToDelete] = useState(null);
  const [deletingProgress, setDeletingProgress] = useState(false);

  // Project Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [formData, setFormData] = useState({
    id: '',
    name: '',
    brand: '',
    service: '',
    assignee: '',
    stage: 'Đang đàm phán',
    value: '',
    paymentStatus: 'Chưa thanh toán',
    startDate: '',
    dueDate: '',
  });
  const [initialFormData, setInitialFormData] = useState(null);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Delete Project Confirm
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Toast
  const [toast, setToast] = useState(null);
  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const dashboard = data?.dashboard || { kpis: [], revenueByGenre: [], stageDistribution: [] };
  const projects = data?.projects || [];
  const formSubmissions = data?.formSubmissions || [];
  const projectProgress = data?.projectProgress || [];

  const togglePinVisibility = (code) => {
    setVisiblePins((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const handleCopyClientCredentials = async (item) => {
    const trackingUrl = `${window.location.origin}/tien-do?code=${encodeURIComponent(item.projectCode)}`;
    const text = `NORE MEDIA — THÔNG TIN THEO DÕI TIẾN ĐỘ DỰ ÁN\n` +
      `• Dự án: ${item.projectName}\n` +
      `• Khách hàng / Brand: ${item.clientBrand || 'Quý khách'}\n` +
      `• Đường dẫn tra cứu: ${trackingUrl}\n` +
      `• Mã Dự Án: ${item.projectCode}\n` +
      `• Mã PIN: ${item.pin}\n\n` +
      `Quý khách truy cập liên kết trên (đã tự động điền Mã Dự Án), chỉ cần nhập Mã PIN để xem tiến độ mới nhất từ NORE MEDIA.`;

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedPinCode(item.projectCode);
      setTimeout(() => {
        setCopiedPinCode((prev) => (prev === item.projectCode ? null : prev));
      }, 2500);
      showToast(`Đã sao chép thông tin đăng nhập (${item.projectCode}).`, 'success');
    } catch {
      showToast('Không thể sao chép vào bộ nhớ tạm.', 'error');
    }
  };

  const getStageBadgeClass = (stage) => {
    const s = (stage || '').toLowerCase();
    if (s.includes('hoàn thành')) return 'is-done';
    if (s.includes('đàm phán') || s.includes('chờ')) return 'is-warn';
    return '';
  };

  const progressStageFilterOptions = useMemo(() => [
    { value: 'all', label: `Tất cả giai đoạn (${projectProgress.length})` },
    ...PROGRESS_STAGES.map((s) => ({ value: s, label: s })),
  ], [projectProgress.length]);

  const projectQuickOptions = useMemo(() => [
    { value: '', label: '-- Chọn dự án có sẵn để tự điền --' },
    ...projects.map((p) => ({
      value: p.id,
      label: `#${p.id} - ${p.name} (${p.brand && p.brand !== '—' ? p.brand : 'Khách'})`,
    })),
  ], [projects]);

  const filteredProgress = useMemo(() => {
    return projectProgress.filter((p) => {
      const q = progressSearchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        p.projectName.toLowerCase().includes(q) ||
        p.clientBrand.toLowerCase().includes(q) ||
        p.projectCode.toLowerCase().includes(q) ||
        p.assignee.toLowerCase().includes(q) ||
        p.service.toLowerCase().includes(q);

      const matchStage = progressSelectedStage === 'all' || p.stage === progressSelectedStage;
      return matchQuery && matchStage;
    });
  }, [projectProgress, progressSearchQuery, progressSelectedStage]);

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.service.toLowerCase().includes(q) ||
        p.assignee.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q);

      const matchStage = selectedStage === 'all' || p.stage === selectedStage;
      const matchPayment = selectedPayment === 'all' || p.paymentStatus === selectedPayment;
      return matchQuery && matchStage && matchPayment;
    });
  }, [projects, searchQuery, selectedStage, selectedPayment]);

  const filteredSubmissions = useMemo(() => {
    return formSubmissions.filter((sub) => {
      const q = formSearchQuery.toLowerCase().trim();
      if (!q) return true;
      return (
        sub.name.toLowerCase().includes(q) ||
        sub.phone.toLowerCase().includes(q) ||
        sub.email.toLowerCase().includes(q) ||
        sub.message.toLowerCase().includes(q)
      );
    });
  }, [formSubmissions, formSearchQuery]);

  const serviceOptions = useMemo(() => {
    const fromApi = data?.dropdownOptions?.services;
    if (Array.isArray(fromApi) && fromApi.length > 0) return fromApi;
    const set = new Set(SERVICE_SUGGESTIONS);
    projects.forEach((p) => {
      if (p.service && p.service !== '—') set.add(p.service);
    });
    return Array.from(set).filter(Boolean);
  }, [data?.dropdownOptions?.services, projects]);

  const allStageOptions = useMemo(() => {
    const fromApi = data?.dropdownOptions?.stages;
    const set = new Set(Array.isArray(fromApi) && fromApi.length > 0 ? fromApi : STAGE_OPTIONS);
    projects.forEach((p) => {
      if (p.stage && p.stage !== '—') set.add(p.stage);
    });
    return Array.from(set).filter(Boolean);
  }, [data?.dropdownOptions?.stages, projects]);

  const allPaymentOptions = useMemo(() => {
    const fromApi = data?.dropdownOptions?.paymentStatuses;
    const set = new Set(Array.isArray(fromApi) && fromApi.length > 0 ? fromApi : PAYMENT_OPTIONS);
    projects.forEach((p) => {
      if (p.paymentStatus && p.paymentStatus !== '—') set.add(p.paymentStatus);
    });
    return Array.from(set).filter(Boolean);
  }, [data?.dropdownOptions?.paymentStatuses, projects]);

  const stageOptions = useMemo(
    () => Array.from(new Set(projects.map((p) => p.stage).filter(Boolean))),
    [projects]
  );

  const paymentOptions = useMemo(
    () => Array.from(new Set(projects.map((p) => p.paymentStatus).filter(Boolean))),
    [projects]
  );

  const maxGenreRevenue = useMemo(() => {
    let max = 0;
    dashboard.revenueByGenre.forEach((item) => {
      if (!item.isTotal) {
        const val = parseCurrencyNumber(item.revenue);
        if (val > max) max = val;
      }
    });
    return max || 1;
  }, [dashboard.revenueByGenre]);

  const progressConsistencyWarnings = useMemo(() => {
    if (!progressModalOpen) return [];
    return checkProgressConsistency(
      progressFormData.stage,
      progressFormData.progress,
      progressFormData.milestones
    );
  }, [progressModalOpen, progressFormData.stage, progressFormData.progress, progressFormData.milestones]);

  const isProjectDirty = useMemo(() => {
    if (!modalOpen || !initialFormData) return false;
    return hasFormUnsavedChanges(formData, initialFormData);
  }, [modalOpen, formData, initialFormData]);

  const isProgressDirty = useMemo(() => {
    if (!progressModalOpen || !initialProgressFormData) return false;
    return hasFormUnsavedChanges(progressFormData, initialProgressFormData);
  }, [progressModalOpen, progressFormData, initialProgressFormData]);

  useEffect(() => {
    const hasUnsaved = (modalOpen && isProjectDirty) || (progressModalOpen && isProgressDirty) || formSaving || progressSaving;
    if (!hasUnsaved) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [modalOpen, isProjectDirty, progressModalOpen, isProgressDirty, formSaving, progressSaving]);

  const handleRequestCloseProjectModal = useCallback(() => {
    if (formSaving) return;
    if (isProjectDirty) {
      const confirmed = window.confirm('Bạn có thay đổi chưa lưu trong dự án. Đóng mà không lưu?');
      if (!confirmed) return;
    }
    setModalOpen(false);
    lastTriggerElementRef.current?.focus?.();
  }, [formSaving, isProjectDirty]);

  const handleRequestCloseProgressModal = useCallback(() => {
    if (progressSaving) return;
    if (isProgressDirty) {
      const confirmed = window.confirm('Bạn có thay đổi chưa lưu trong tiến độ dự án. Đóng mà không lưu?');
      if (!confirmed) return;
    }
    setProgressModalOpen(false);
    lastTriggerElementRef.current?.focus?.();
  }, [progressSaving, isProgressDirty]);

  const handleCloseProjectModalRef = useRef(handleRequestCloseProjectModal);
  handleCloseProjectModalRef.current = handleRequestCloseProjectModal;
  const handleCloseProgressModalRef = useRef(handleRequestCloseProgressModal);
  handleCloseProgressModalRef.current = handleRequestCloseProgressModal;

  useEffect(() => {
    if (!modalOpen || !projectModalRef.current) return;
    const dialog = projectModalRef.current;
    const timer = setTimeout(() => {
      const firstEditable = dialog.querySelector('input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])');
      firstEditable?.focus();
    }, 40);
    return () => clearTimeout(timer);
  }, [modalOpen]);

  useEffect(() => {
    if (!modalOpen || !projectModalRef.current) return;
    const dialog = projectModalRef.current;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleCloseProjectModalRef.current?.();
        return;
      }
      if (e.key === 'Tab') {
        const focusable = Array.from(dialog.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !dialog.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !dialog.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen]);

  useEffect(() => {
    if (!progressModalOpen || !progressModalRef.current) return;
    const dialog = progressModalRef.current;
    const timer = setTimeout(() => {
      const firstEditable = dialog.querySelector('input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])');
      firstEditable?.focus();
    }, 40);
    return () => clearTimeout(timer);
  }, [progressModalOpen]);

  useEffect(() => {
    if (!progressModalOpen || !progressModalRef.current) return;
    const dialog = progressModalRef.current;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleCloseProgressModalRef.current?.();
        return;
      }
      if (e.key === 'Tab') {
        const focusable = Array.from(dialog.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !dialog.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !dialog.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [progressModalOpen]);

  const authorizedRequest = useCallback(async (url, options = {}) => {
    const res = await fetch(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
    if (res.status === 401) {
      onLogout?.();
      throw new Error('Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.');
    }
    return parseApiResponse(res);
  }, [token, onLogout]);

  const handleOpenAddModal = (e) => {
    lastTriggerElementRef.current = e?.currentTarget || document.activeElement;
    const existingIds = projects
      .map((p) => parseInt(String(p.id).trim(), 10))
      .filter((n) => !isNaN(n) && n > 0);
    const nextId = existingIds.length > 0 ? Math.max(...existingIds) + 1 : 1;

    const initial = {
      id: String(nextId),
      name: '',
      brand: '',
      service: serviceOptions[0] || 'TVC Quảng cáo',
      assignee: '',
      stage: allStageOptions[0] || 'Đang đàm phán',
      value: '',
      paymentStatus: allPaymentOptions[0] || 'Chưa thanh toán',
      startDate: new Date().toLocaleDateString('vi-VN'),
      dueDate: '',
    };
    setFormData(initial);
    setInitialFormData(initial);
    setFormError('');
    setModalMode('add');
    setModalOpen(true);
  };

  const handleOpenEditModal = (project, e) => {
    lastTriggerElementRef.current = e?.currentTarget || document.activeElement;
    const initial = {
      id: project.id,
      name: project.name,
      brand: project.brand === '—' ? '' : project.brand,
      service: project.service === '—' ? '' : project.service,
      assignee: project.assignee === '—' ? '' : project.assignee,
      stage: project.stage || 'Đang đàm phán',
      value: project.value || '',
      paymentStatus: project.paymentStatus || 'Chưa thanh toán',
      startDate: project.startDate === '—' ? '' : project.startDate,
      dueDate: project.dueDate === '—' ? '' : project.dueDate,
    };
    setFormData(initial);
    setInitialFormData(initial);
    setFormError('');
    setModalMode('edit');
    setModalOpen(true);
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    if (formSaving) return;
    if (!formData.name.trim()) {
      setFormError('Vui lòng nhập Tên khách hàng / Dự án.');
      return;
    }

    setFormSaving(true);
    setFormError('');
    try {
      const isEdit = modalMode === 'edit';
      const endpoint = isEdit ? `/api/admin/projects/${encodeURIComponent(formData.id)}` : '/api/admin/projects';
      await authorizedRequest(endpoint, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      setModalOpen(false);
      showToast(isEdit ? 'Đã cập nhật thông tin dự án.' : 'Đã thêm dự án mới.');
      onRefresh();
    } catch (err) {
      setFormError(err.message || 'Đã có lỗi xảy ra khi lưu dữ liệu.');
    } finally {
      setFormSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!projectToDelete || deleting) return;
    setDeleting(true);
    try {
      await authorizedRequest(`/api/admin/projects/${encodeURIComponent(projectToDelete.id)}`, {
        method: 'DELETE',
      });
      setDeleteConfirmOpen(false);
      setProjectToDelete(null);
      showToast('Đã xóa dự án.');
      onRefresh();
    } catch (err) {
      showToast(err.message || 'Lỗi khi xóa dự án.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenAddProgressModal = (e) => {
    lastTriggerElementRef.current = e?.currentTarget || document.activeElement;
    let maxNum = 0;
    for (const p of projectProgress) {
      const match = p.projectCode.match(/(\d+)$/);
      if (match) {
        const n = parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    const nextCode = `NR-${String(maxNum + 1).padStart(3, '0')}`;

    const initial = {
      id: nextCode,
      projectCode: nextCode,
      pin: generateRandomPin(),
      projectName: '',
      clientBrand: '',
      service: serviceOptions[0] || 'TVC Quảng cáo',
      assignee: '',
      stage: 'Tiền kỳ',
      progress: 25,
      startDate: new Date().toLocaleDateString('vi-VN'),
      dueDate: '',
      milestones: [...DEFAULT_PROGRESS_MILESTONES],
      demoUrl: '',
      finalUrl: '',
      notes: '',
    };

    setProgressFormData(initial);
    setInitialProgressFormData(initial);
    setProgressFormError('');
    setProgressModalMode('add');
    setProgressModalOpen(true);
  };

  const handleOpenEditProgressModal = (item, e) => {
    lastTriggerElementRef.current = e?.currentTarget || document.activeElement;
    const initial = {
      id: item.projectCode,
      projectCode: item.projectCode,
      pin: item.pin || '',
      projectName: item.projectName,
      clientBrand: item.clientBrand === '—' ? '' : item.clientBrand,
      service: item.service === '—' ? '' : item.service,
      assignee: item.assignee === '—' ? '' : item.assignee,
      stage: item.stage || 'Tiền kỳ',
      progress: item.progress || 0,
      startDate: item.startDate === '—' ? '' : item.startDate,
      dueDate: item.dueDate === '—' ? '' : item.dueDate,
      milestones: Array.isArray(item.milestones)
        ? JSON.parse(JSON.stringify(item.milestones))
        : [...DEFAULT_PROGRESS_MILESTONES],
      demoUrl: item.demoUrl || '',
      finalUrl: item.finalUrl || '',
      notes: item.notes || '',
    };

    setProgressFormData(initial);
    setInitialProgressFormData(initial);
    setProgressFormError('');
    setProgressModalMode('edit');
    setProgressModalOpen(true);
  };

  const handleQuickPickFromProjects = (projectId) => {
    if (!projectId) return;
    const found = projects.find((p) => String(p.id).trim() === String(projectId).trim());
    if (found) {
      setProgressFormData((prev) => ({
        ...prev,
        projectName: found.name !== 'Chưa đặt tên' ? found.name : prev.projectName,
        clientBrand: found.brand !== '—' ? found.brand : prev.clientBrand,
        service: found.service !== '—' ? found.service : prev.service,
        assignee: found.assignee !== '—' ? found.assignee : prev.assignee,
        startDate: found.startDate !== '—' ? found.startDate : prev.startDate,
        dueDate: found.dueDate !== '—' ? found.dueDate : prev.dueDate,
      }));
    }
  };

  const handleSyncMilestones = () => {
    const ms = progressFormData.milestones || [];
    if (ms.length === 0) return;
    const { progress: syncedProgress, stage: syncedStage } = computeMilestoneSync(ms, progressFormData.stage);
    setProgressFormData((prev) => ({
      ...prev,
      progress: syncedProgress,
      stage: syncedStage,
    }));
    showToast(`Đã đồng bộ: ${syncedProgress}% · ${syncedStage}`);
  };

  const handleModalAddMilestone = () => {
    setProgressFormData((prev) => ({
      ...prev,
      milestones: [
        ...(prev.milestones || []),
        { id: `m-${Date.now()}`, title: '', status: 'pending' },
      ],
    }));
  };

  const handleModalRemoveMilestone = (index) => {
    setProgressFormData((prev) => ({
      ...prev,
      milestones: prev.milestones.filter((_, i) => i !== index),
    }));
  };

  const handleModalMilestoneChange = (index, field, value) => {
    setProgressFormData((prev) => {
      const nextMilestones = [...prev.milestones];
      nextMilestones[index] = { ...nextMilestones[index], [field]: value };
      return { ...prev, milestones: nextMilestones };
    });
  };

  const handleSaveProgress = async (e) => {
    e.preventDefault();
    if (progressSaving) return;
    if (!progressFormData.projectName.trim()) {
      setProgressFormError('Vui lòng nhập Tên dự án.');
      return;
    }

    setProgressSaving(true);
    setProgressFormError('');
    try {
      const isEdit = progressModalMode === 'edit';
      const endpoint = isEdit
        ? `/api/admin/progress/${encodeURIComponent(progressFormData.projectCode)}`
        : '/api/admin/progress';

      await authorizedRequest(endpoint, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(progressFormData),
      });

      setProgressModalOpen(false);
      showToast(isEdit ? 'Đã cập nhật tiến độ dự án.' : 'Đã thêm tiến độ dự án mới.');
      onRefresh();
    } catch (err) {
      setProgressFormError(err.message || 'Lỗi khi lưu dữ liệu tiến độ.');
    } finally {
      setProgressSaving(false);
    }
  };

  const handleDeleteProgressConfirm = async () => {
    if (!progressToDelete || deletingProgress) return;
    setDeletingProgress(true);
    try {
      await authorizedRequest(`/api/admin/progress/${encodeURIComponent(progressToDelete.projectCode)}`, {
        method: 'DELETE',
      });
      setDeleteProgressConfirmOpen(false);
      setProgressToDelete(null);
      showToast('Đã xóa tiến độ dự án.');
      onRefresh();
    } catch (err) {
      showToast(err.message || 'Lỗi khi xóa tiến độ dự án.', 'error');
    } finally {
      setDeletingProgress(false);
    }
  };

  const navItems = [
    {
      id: 'dashboard',
      label: 'Tổng quan',
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="3" width="7" height="9" rx="1" />
          <rect x="14" y="3" width="7" height="5" rx="1" />
          <rect x="14" y="12" width="7" height="9" rx="1" />
          <rect x="3" y="16" width="7" height="5" rx="1" />
        </svg>
      ),
    },
    {
      id: 'projects',
      label: 'Dự án',
      count: projects.length,
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
      ),
    },
    {
      id: 'form_submissions',
      label: 'Liên hệ',
      count: formSubmissions.length,
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
          <polyline points="22,6 12,13 2,6" />
        </svg>
      ),
    },
    {
      id: 'project_progress',
      label: 'Tiến độ',
      count: projectProgress.length,
      icon: (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      ),
    },
  ];

  const pageMeta = {
    dashboard: { title: 'Tổng quan', sub: 'Số liệu đồng bộ từ Google Sheets' },
    projects: { title: 'Khách hàng & Dự án', sub: `${filteredProjects.length} / ${projects.length} dự án` },
    form_submissions: { title: 'Liên hệ từ website', sub: `${filteredSubmissions.length} / ${formSubmissions.length} yêu cầu` },
    project_progress: { title: 'Tiến độ dự án', sub: `${filteredProgress.length} / ${projectProgress.length} dự án` },
  }[activeTab];

  const selectTab = (tabId, el) => {
    setActiveTab(tabId);
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  };

  const handleTabKeyDown = (e, idx) => {
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % navItems.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + navItems.length) % navItems.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = navItems.length - 1;
    if (nextIdx === null) return;
    e.preventDefault();
    const nextItem = navItems[nextIdx];
    const buttons = e.currentTarget.parentElement?.querySelectorAll('[role="tab"]');
    const targetBtn = buttons?.[nextIdx];
    selectTab(nextItem.id, targetBtn);
    targetBtn?.focus();
  };

  return (
    <div className="adm-shell" data-portal-theme={theme}>
      <header className="adm-header">
        <div className="adm-header-top">
          <div className="adm-header-inner">
            <BrandLogo to="/admin" section="Agency Admin" title="Không gian điều hành NORE MEDIA" />

            <div className="adm-header-actions">
              <button
                type="button"
                className="adm-btn"
                onClick={onRefresh}
                disabled={refreshing || loading}
                title={data?.updatedAt ? `Đồng bộ lúc ${formatTime(data.updatedAt)}` : 'Làm mới dữ liệu'}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className={refreshing ? 'adm-spin' : ''}
                  aria-hidden="true"
                >
                  <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
                </svg>
                <span className="adm-sync-label">
                  {refreshing ? 'Đang tải...' : (data?.updatedAt ? formatTime(data.updatedAt) : 'Làm mới')}
                </span>
              </button>

              <Link to="/" className="adm-btn adm-site-link">
                <span>Trang chủ</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
              </Link>

              <PortalThemeToggle theme={theme} onToggle={toggleTheme} />

              <div className="adm-user-chip" title={admin?.email || 'admin@noreagency.com'}>
                <span className="adm-user-avatar">{(admin?.email || 'A')[0].toUpperCase()}</span>
                <span className="adm-user-name">{(admin?.email || 'admin').split('@')[0]}</span>
              </div>

              <button type="button" className="adm-btn adm-logout-btn" onClick={onLogout}>
                Đăng xuất
              </button>
            </div>
          </div>
        </div>

        <div className="adm-nav-bar">
          <nav className="adm-tabs" role="tablist" aria-label="Điều hướng quản trị">
            {navItems.map((item, idx) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  className={`adm-tab${active ? ' is-active' : ''}`}
                  onClick={(e) => selectTab(item.id, e.currentTarget)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {typeof item.count === 'number' && (
                    <span className="adm-tab-count">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <div className="adm-workspace">
        <main className="adm-content">
          <div className="adm-page-head">
            <div>
              <h1 className="adm-page-title">{pageMeta.title}</h1>
              <p className="adm-page-sub">{pageMeta.sub}</p>
            </div>

            <div className="adm-page-actions">
              {activeTab === 'projects' && (
                <button type="button" className="adm-btn adm-btn-primary" onClick={handleOpenAddModal}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  <span>Thêm dự án</span>
                </button>
              )}

              {activeTab === 'project_progress' && (
                <button type="button" className="adm-btn adm-btn-primary" onClick={handleOpenAddProgressModal}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  <span>Thêm tiến độ</span>
                </button>
              )}
            </div>
          </div>
          {globalError && (
            <div className="adm-error-banner" role="alert">
              <span>{globalError}</span>
              <button type="button" className="adm-btn adm-btn-sm" onClick={onRefresh}>
                Thử lại
              </button>
            </div>
          )}

          {loading ? (
            <div className="adm-empty">
              <div className="adm-spinner" style={{ margin: '0 auto 0.75rem' }} />
              <span>Đang đồng bộ dữ liệu...</span>
            </div>
          ) : (
            <>
              {/* TAB 1: DASHBOARD */}
              {activeTab === 'dashboard' && (
                <>
                  <div className="adm-kpi-strip">
                    {dashboard.kpis.length === 0 ? (
                      <div className="adm-kpi-cell" style={{ gridColumn: '1 / -1' }}>
                        <span className="adm-kpi-label">Chỉ số hệ thống</span>
                        <span className="adm-kpi-value">—</span>
                      </div>
                    ) : (
                      dashboard.kpis.map((kpi, idx) => (
                        <div key={kpi.key || idx} className="adm-kpi-cell">
                          <span className="adm-kpi-label">{kpi.title}</span>
                          <div className="adm-kpi-value">{kpi.value}</div>
                          {kpi.note && <p className="adm-kpi-note">{kpi.note}</p>}
                        </div>
                      ))
                    )}
                  </div>

                  <div className="adm-overview-grid">
                    <section className="adm-panel">
                      <div className="adm-panel-head">
                        <h2 className="adm-panel-title">Doanh thu theo thể loại</h2>
                      </div>
                      {dashboard.revenueByGenre.length === 0 ? (
                        <div className="adm-empty">Chưa có dữ liệu thể loại sản xuất</div>
                      ) : (
                        <table className="adm-list-table">
                          <thead>
                            <tr>
                              <th>Thể loại</th>
                              <th style={{ textAlign: 'center' }}>Số dự án</th>
                              <th style={{ textAlign: 'right' }}>Doanh thu</th>
                            </tr>
                          </thead>
                          <tbody>
                            {dashboard.revenueByGenre.map((item, i) => {
                              const revNum = parseCurrencyNumber(item.revenue);
                              const percent = maxGenreRevenue > 0 ? Math.min(100, Math.round((revNum / maxGenreRevenue) * 100)) : 0;
                              return (
                                <tr key={i} className={item.isTotal ? 'is-total' : ''}>
                                  <td>
                                    <div>{item.genre}</div>
                                    {!item.isTotal && revNum > 0 && (
                                      <div className="adm-bar-track">
                                        <div className="adm-bar-fill" style={{ width: `${percent}%` }} />
                                      </div>
                                    )}
                                  </td>
                                  <td style={{ textAlign: 'center' }}>{item.projectCount}</td>
                                  <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{item.revenue}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </section>

                    <section className="adm-panel">
                      <div className="adm-panel-head">
                        <h2 className="adm-panel-title">Phân bổ theo giai đoạn</h2>
                      </div>
                      {dashboard.stageDistribution.length === 0 ? (
                        <div className="adm-empty">Chưa có dữ liệu phân bổ giai đoạn</div>
                      ) : (
                        <table className="adm-list-table">
                          <thead>
                            <tr>
                              <th>Giai đoạn</th>
                              <th style={{ textAlign: 'center' }}>Số dự án</th>
                              <th style={{ textAlign: 'right' }}>Tỷ lệ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {dashboard.stageDistribution.map((item, i) => {
                              const pctValue = parseFloat((item.percentage || '').replace('%', '').replace(',', '.')) || 0;
                              return (
                                <tr key={i}>
                                  <td>
                                    <div>{item.stage}</div>
                                    <div className="adm-bar-track">
                                      <div className="adm-bar-fill" style={{ width: `${Math.min(100, pctValue)}%` }} />
                                    </div>
                                  </td>
                                  <td style={{ textAlign: 'center' }}>{item.projectCount}</td>
                                  <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{item.percentage}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      )}
                    </section>
                  </div>
                </>
              )}

              {/* TAB 2: PROJECTS */}
              {activeTab === 'projects' && (
                <>
                  <div className="adm-toolbar">
                    <div className="adm-search">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      </svg>
                      <input
                        type="text"
                        className="adm-search-input"
                        placeholder="Tìm khách hàng, thương hiệu, dịch vụ..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>

                    <div className="adm-filters">
                      {stageOptions.length > 0 && (
                        <CustomSelect
                          pill
                          direction="down"
                          value={selectedStage}
                          onChange={(val) => setSelectedStage(val)}
                          options={[
                            { value: 'all', label: 'Tất cả giai đoạn' },
                            ...stageOptions.map((stg) => ({ value: stg, label: stg })),
                          ]}
                        />
                      )}

                      {paymentOptions.length > 0 && (
                        <CustomSelect
                          pill
                          direction="down"
                          value={selectedPayment}
                          onChange={(val) => setSelectedPayment(val)}
                          options={[
                            { value: 'all', label: 'Tất cả thanh toán' },
                            ...paymentOptions.map((pmt) => ({ value: pmt, label: pmt })),
                          ]}
                        />
                      )}

                      {(searchQuery || selectedStage !== 'all' || selectedPayment !== 'all') && (
                        <button
                          type="button"
                          className="adm-btn"
                          onClick={() => {
                            setSearchQuery('');
                            setSelectedStage('all');
                            setSelectedPayment('all');
                          }}
                        >
                          Xóa bộ lọc
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Desktop Table */}
                  <div
                    className="adm-table-wrap"
                    tabIndex={0}
                    role="region"
                    aria-label="Danh sách dự án và khách hàng"
                  >
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th style={{ width: '28%' }}>Dự án & Khách hàng</th>
                          <th style={{ width: '22%' }}>Dịch vụ & Phụ trách</th>
                          <th style={{ width: '20%' }}>Trạng thái</th>
                          <th style={{ width: '15%' }}>Thời hạn</th>
                          <th style={{ width: '15%', textAlign: 'right' }}>Giá trị</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProjects.length === 0 ? (
                          <tr>
                            <td colSpan={5}>
                              <div className="adm-empty">
                                {projects.length === 0
                                  ? 'Chưa có dữ liệu dự án trong hệ thống.'
                                  : 'Không tìm thấy dự án phù hợp.'}
                              </div>
                            </td>
                          </tr>
                        ) : (
                          filteredProjects.map((p) => {
                            const paymentLower = (p.paymentStatus || '').toLowerCase();
                            const isPaid = paymentLower.includes('đã thanh toán');
                            const isDeposit = paymentLower.includes('50%') || paymentLower.includes('cọc');
                            const paymentBadgeClass = isPaid ? 'is-done' : isDeposit ? 'is-warn' : 'is-danger';
                            return (
                              <tr key={p.id}>
                                <td>
                                  <div className="adm-cell-stack">
                                    <div className="adm-cell-title">
                                      <span className="adm-code">#{p.id}</span>
                                      <span className="adm-name">{p.name}</span>
                                    </div>
                                    <div className="adm-sub">
                                      <span>{p.brand || 'Khách cá nhân'}</span>
                                    </div>
                                  </div>
                                </td>

                                <td>
                                  <div className="adm-cell-stack">
                                    <span style={{ fontWeight: 500, color: 'var(--p-text)' }}>{p.service}</span>
                                    <span className="adm-sub">{p.assignee || 'Chưa phân công'}</span>
                                  </div>
                                </td>

                                <td>
                                  <div className="adm-badge-stack">
                                    <span className={`adm-badge ${getStageBadgeClass(p.stage)}`}>
                                      <span className="adm-badge-dot" />
                                      {p.stage}
                                    </span>
                                    <span className={`adm-badge ${paymentBadgeClass}`}>
                                      <span className="adm-badge-dot" />
                                      {p.paymentStatus}
                                    </span>
                                  </div>
                                </td>

                                <td>
                                  <div className="adm-dates">
                                    <span>{p.startDate || '—'}</span>
                                    <span style={{ color: 'var(--p-text-3)' }}>→ {p.dueDate || '—'}</span>
                                  </div>
                                </td>

                                <td style={{ textAlign: 'right' }}>
                                  <div className="adm-cell-stack" style={{ alignItems: 'flex-end', gap: '0.45rem' }}>
                                    <span className="adm-amount">{p.value}</span>
                                    <div className="adm-actions">
                                      <button
                                        type="button"
                                        className="adm-icon-btn"
                                        onClick={(e) => handleOpenEditModal(p, e)}
                                        title="Chỉnh sửa dự án"
                                      >
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                        </svg>
                                      </button>
                                      <button
                                        type="button"
                                        className="adm-icon-btn is-danger"
                                        onClick={() => {
                                          setProjectToDelete(p);
                                          setDeleteConfirmOpen(true);
                                        }}
                                        title="Xóa dự án"
                                      >
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                          <polyline points="3 6 5 6 21 6" />
                                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                        </svg>
                                      </button>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="adm-mobile-list">
                    {filteredProjects.length === 0 ? (
                      <div className="adm-mcard">
                        <div className="adm-empty">
                          {projects.length === 0 ? 'Chưa có dữ liệu dự án.' : 'Không tìm thấy kết quả phù hợp.'}
                        </div>
                      </div>
                    ) : (
                      filteredProjects.map((p) => {
                        const paymentLower = (p.paymentStatus || '').toLowerCase();
                        const isPaid = paymentLower.includes('đã thanh toán');
                        const isDeposit = paymentLower.includes('50%') || paymentLower.includes('cọc');
                        const paymentBadgeClass = isPaid ? 'is-done' : isDeposit ? 'is-warn' : 'is-danger';
                        return (
                          <div key={p.id} className="adm-mcard">
                            <div className="adm-mcard-top">
                              <span className="adm-code">#{p.id}</span>
                              <div className="adm-links">
                                <span className={`adm-badge ${getStageBadgeClass(p.stage)}`}>{p.stage}</span>
                                <span className={`adm-badge ${paymentBadgeClass}`}>{p.paymentStatus}</span>
                              </div>
                            </div>
                            <div className="adm-mcard-title">{p.name}</div>
                            <div className="adm-sub">
                              <span>{p.brand || 'Khách cá nhân'}</span>
                              {p.service && <><span className="adm-dot-sep">·</span><span>{p.service}</span></>}
                              {p.assignee && <><span className="adm-dot-sep">·</span><span>{p.assignee}</span></>}
                            </div>
                            <div className="adm-sub">
                              <span>{p.startDate || '—'} → {p.dueDate || '—'}</span>
                            </div>
                            <div className="adm-mcard-foot">
                              <span className="adm-amount">{p.value}</span>
                              <div className="adm-actions">
                                <button type="button" className="adm-icon-btn" onClick={(e) => handleOpenEditModal(p, e)} title="Sửa">
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                  </svg>
                                </button>
                                <button
                                  type="button"
                                  className="adm-icon-btn is-danger"
                                  onClick={() => {
                                    setProjectToDelete(p);
                                    setDeleteConfirmOpen(true);
                                  }}
                                  title="Xóa"
                                >
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                  </svg>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}

              {/* TAB 3: FORM SUBMISSIONS */}
              {activeTab === 'form_submissions' && (
                <>
                  <div className="adm-toolbar">
                    <div className="adm-search">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      </svg>
                      <input
                        type="text"
                        className="adm-search-input"
                        placeholder="Tìm theo tên, số điện thoại, email, nội dung..."
                        value={formSearchQuery}
                        onChange={(e) => setFormSearchQuery(e.target.value)}
                      />
                    </div>

                    {formSearchQuery && (
                      <button type="button" className="adm-btn" onClick={() => setFormSearchQuery('')}>
                        Xóa tìm kiếm
                      </button>
                    )}
                  </div>

                  {filteredSubmissions.length === 0 ? (
                    <div className="adm-panel">
                      <div className="adm-empty">
                        {formSubmissions.length === 0
                          ? 'Chưa có thông tin gửi form nào từ website.'
                          : 'Không tìm thấy liên hệ phù hợp.'}
                      </div>
                    </div>
                  ) : (
                    <div className="adm-leads-grid">
                      {filteredSubmissions.map((sub, idx) => {
                        const cleanPhone = (sub.phone || '').replace(/[^\d+]/g, '');
                        return (
                          <article key={sub.id || idx} className="adm-lead-card">
                            <div className="adm-lead-head">
                              <div className="adm-lead-person">
                                <span className="adm-lead-avatar" aria-hidden="true">
                                  {(sub.name || 'K')[0].toUpperCase()}
                                </span>
                                <div>
                                  <div className="adm-lead-name">{sub.name}</div>
                                  <div className="adm-lead-source">{sub.source || 'Website'}</div>
                                </div>
                              </div>
                              <span className="adm-lead-time">{formatDateTime(sub.submittedAt)}</span>
                            </div>

                            <div className="adm-lead-contacts">
                              {sub.phone && (
                                <>
                                  <a href={`tel:${cleanPhone}`} className="adm-contact-pill">
                                    <span>Gọi {sub.phone}</span>
                                  </a>
                                  <a
                                    href={`https://zalo.me/${cleanPhone.replace('+', '')}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="adm-contact-pill"
                                  >
                                    <span>Zalo</span>
                                  </a>
                                </>
                              )}
                              {sub.email && (
                                <a href={`mailto:${sub.email}`} className="adm-contact-pill">
                                  <span>{sub.email}</span>
                                </a>
                              )}
                            </div>

                            <p className="adm-lead-msg">{sub.message || '—'}</p>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* TAB 4: PROJECT PROGRESS */}
              {activeTab === 'project_progress' && (
                <>
                  <div className="adm-toolbar">
                    <div className="adm-search">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                      </svg>
                      <input
                        type="text"
                        className="adm-search-input"
                        placeholder="Tìm mã dự án, tên dự án, khách hàng..."
                        value={progressSearchQuery}
                        onChange={(e) => setProgressSearchQuery(e.target.value)}
                      />
                    </div>

                    <div className="adm-filters">
                      <CustomSelect
                        pill
                        direction="down"
                        value={progressSelectedStage}
                        onChange={(val) => setProgressSelectedStage(val)}
                        options={progressStageFilterOptions}
                        placeholder="Tất cả giai đoạn"
                      />
                      {(progressSearchQuery || progressSelectedStage !== 'all') && (
                        <button
                          type="button"
                          className="adm-btn"
                          onClick={() => {
                            setProgressSearchQuery('');
                            setProgressSelectedStage('all');
                          }}
                        >
                          Xóa bộ lọc
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Desktop Table */}
                  <div
                    className="adm-table-wrap"
                    tabIndex={0}
                    role="region"
                    aria-label="Bảng theo dõi tiến độ dự án"
                  >
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th style={{ width: '28%' }}>Dự án & Khách hàng</th>
                          <th style={{ width: '20%' }}>Mã PIN & Truy cập</th>
                          <th style={{ width: '22%' }}>Giai đoạn & Tiến độ</th>
                          <th style={{ width: '20%' }}>Tài liệu & Ghi chú</th>
                          <th style={{ width: '10%', textAlign: 'right' }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProgress.length === 0 ? (
                          <tr>
                            <td colSpan={5}>
                              <div className="adm-empty">
                                {projectProgress.length === 0
                                  ? 'Chưa có dự án nào trong bảng Tiến Độ.'
                                  : 'Không tìm thấy kết quả phù hợp.'}
                              </div>
                            </td>
                          </tr>
                        ) : (
                          filteredProgress.map((item) => {
                            const isPinShown = visiblePins.has(item.projectCode);
                            const isItemOverdue = isProjectOverdue(item.dueDate, item.stage, item.progress, item.milestones);
                            const doneMs = (item.milestones || []).filter((m) => m.status === 'completed').length;
                            const totalMs = (item.milestones || []).length;
                            const pct = Math.min(100, Math.max(0, Number(item.progress) || 0));
                            const safeDemoUrl = sanitizeExternalUrl(item.demoUrl);
                            const safeFinalUrl = sanitizeExternalUrl(item.finalUrl);

                            return (
                              <tr key={item.projectCode}>
                                <td>
                                  <div className="adm-cell-stack">
                                    <div className="adm-cell-title">
                                      <span className="adm-code">{item.projectCode}</span>
                                      <span className="adm-name">{item.projectName}</span>
                                    </div>
                                    <div className="adm-sub">
                                      <span>{item.clientBrand || 'Khách cá nhân'}</span>
                                      {item.service && <><span className="adm-dot-sep">·</span><span>{item.service}</span></>}
                                      {item.assignee && <><span className="adm-dot-sep">·</span><span>{item.assignee}</span></>}
                                    </div>
                                  </div>
                                </td>

                                <td>
                                  <div className="adm-cell-stack" style={{ gap: '0.4rem' }}>
                                    <div className="adm-pin-box">
                                      <span style={{ color: 'var(--p-text-3)', fontSize: '0.7rem' }}>PIN</span>
                                      <span style={{ fontWeight: 600, letterSpacing: isPinShown ? '0.06em' : '0.14em' }}>
                                        {isPinShown ? item.pin : '••••••'}
                                      </span>
                                      <button
                                        type="button"
                                        className="adm-pin-eye"
                                        onClick={() => togglePinVisibility(item.projectCode)}
                                        title={isPinShown ? 'Ẩn mã PIN' : 'Hiện mã PIN'}
                                      >
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                          {isPinShown ? (
                                            <>
                                              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                                              <line x1="1" y1="1" x2="23" y2="23" />
                                            </>
                                          ) : (
                                            <>
                                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                              <circle cx="12" cy="12" r="3" />
                                            </>
                                          )}
                                        </svg>
                                      </button>
                                    </div>

                                    <button
                                      type="button"
                                      className={`adm-copy-btn${copiedPinCode === item.projectCode ? ' is-copied' : ''}`}
                                      onClick={() => handleCopyClientCredentials(item)}
                                    >
                                      <span>{copiedPinCode === item.projectCode ? 'Đã sao chép' : 'Sao chép link & PIN'}</span>
                                    </button>
                                  </div>
                                </td>

                                <td>
                                  <div className="adm-cell-stack" style={{ gap: '0.45rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem' }}>
                                      <span className={`adm-badge ${getStageBadgeClass(item.stage)}`}>
                                        <span className="adm-badge-dot" />
                                        {item.stage}
                                      </span>
                                      <span style={{ fontSize: '0.73rem', color: 'var(--p-text-3)', fontVariantNumeric: 'tabular-nums' }}>
                                        {doneMs}/{totalMs} mốc
                                      </span>
                                    </div>
                                    <div>
                                      <div className="adm-progress-row">
                                        <span>Hoàn thành</span>
                                        <strong style={{ color: 'var(--p-text)' }}>{pct}%</strong>
                                      </div>
                                      <div className="adm-bar-track">
                                        <div
                                          className={`adm-bar-fill${pct === 100 ? ' is-done' : ''}`}
                                          style={{ width: `${pct}%` }}
                                        />
                                      </div>
                                    </div>
                                  </div>
                                </td>

                                <td>
                                  <div className="adm-cell-stack" style={{ gap: '0.35rem' }}>
                                    <div className="adm-links">
                                      {safeDemoUrl && (
                                        <a href={safeDemoUrl} target="_blank" rel="noopener noreferrer" className="adm-link-tag">
                                          Demo
                                        </a>
                                      )}
                                      {safeFinalUrl && (
                                        <a href={safeFinalUrl} target="_blank" rel="noopener noreferrer" className="adm-link-tag is-final">
                                          Final
                                        </a>
                                      )}
                                      {!safeDemoUrl && !safeFinalUrl && (
                                        <span style={{ fontSize: '0.74rem', color: 'var(--p-text-3)' }}>Chưa có link</span>
                                      )}
                                    </div>

                                    {item.notes && (
                                      <div className="adm-notes-preview" title={item.notes}>
                                        {item.notes}
                                      </div>
                                    )}

                                    <div className="adm-sub">
                                      <span>{item.startDate || '—'} → {item.dueDate || '—'}</span>
                                      {isItemOverdue && <span className="adm-overdue-text">Quá hạn</span>}
                                    </div>
                                  </div>
                                </td>

                                <td style={{ textAlign: 'right' }}>
                                  <div className="adm-actions">
                                    <button
                                      type="button"
                                      className="adm-icon-btn"
                                      onClick={(e) => handleOpenEditProgressModal(item, e)}
                                      title="Chỉnh sửa tiến độ"
                                    >
                                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                      </svg>
                                    </button>
                                    <button
                                      type="button"
                                      className="adm-icon-btn is-danger"
                                      onClick={() => {
                                        setProgressToDelete(item);
                                        setDeleteProgressConfirmOpen(true);
                                      }}
                                      title="Xóa tiến độ"
                                    >
                                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <polyline points="3 6 5 6 21 6" />
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                      </svg>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards */}
                  <div className="adm-mobile-list">
                    {filteredProgress.length === 0 ? (
                      <div className="adm-mcard">
                        <div className="adm-empty">
                          {projectProgress.length === 0
                            ? 'Chưa có dự án nào trong bảng Tiến Độ.'
                            : 'Không tìm thấy kết quả phù hợp.'}
                        </div>
                      </div>
                    ) : (
                      filteredProgress.map((item) => {
                        const isPinShown = visiblePins.has(item.projectCode);
                        const isItemOverdue = isProjectOverdue(item.dueDate, item.stage, item.progress, item.milestones);
                        const doneMs = (item.milestones || []).filter((m) => m.status === 'completed').length;
                        const totalMs = (item.milestones || []).length;
                        const pct = Math.min(100, Math.max(0, Number(item.progress) || 0));
                        const safeDemoUrl = sanitizeExternalUrl(item.demoUrl);
                        const safeFinalUrl = sanitizeExternalUrl(item.finalUrl);

                        return (
                          <div key={item.projectCode} className="adm-mcard">
                            <div className="adm-mcard-top">
                              <span className="adm-code">{item.projectCode}</span>
                              <div className="adm-pin-box">
                                <span style={{ color: 'var(--p-text-3)', fontSize: '0.7rem' }}>PIN</span>
                                <span>{isPinShown ? item.pin : '••••••'}</span>
                                <button
                                  type="button"
                                  className="adm-pin-eye"
                                  onClick={() => togglePinVisibility(item.projectCode)}
                                >
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                    <circle cx="12" cy="12" r="3" />
                                  </svg>
                                </button>
                              </div>
                              <span className={`adm-badge ${getStageBadgeClass(item.stage)}`}>{item.stage}</span>
                            </div>

                            <div className="adm-mcard-title">{item.projectName}</div>

                            <div className="adm-sub">
                              <span>{item.clientBrand || 'Khách cá nhân'}</span>
                              {item.service && <><span className="adm-dot-sep">·</span><span>{item.service}</span></>}
                              {item.assignee && <><span className="adm-dot-sep">·</span><span>{item.assignee}</span></>}
                            </div>

                            <div>
                              <div className="adm-progress-row">
                                <span>{doneMs}/{totalMs} mốc</span>
                                <strong style={{ color: 'var(--p-text)' }}>{pct}%</strong>
                              </div>
                              <div className="adm-bar-track">
                                <div className={`adm-bar-fill${pct === 100 ? ' is-done' : ''}`} style={{ width: `${pct}%` }} />
                              </div>
                            </div>

                            <div className="adm-sub">
                              <span>{item.startDate || '—'} → {item.dueDate || '—'}</span>
                              {isItemOverdue && <span className="adm-overdue-text">Quá hạn</span>}
                            </div>

                            {(safeDemoUrl || safeFinalUrl) && (
                              <div className="adm-links">
                                {safeDemoUrl && (
                                  <a href={safeDemoUrl} target="_blank" rel="noopener noreferrer" className="adm-link-tag">
                                    Demo
                                  </a>
                                )}
                                {safeFinalUrl && (
                                  <a href={safeFinalUrl} target="_blank" rel="noopener noreferrer" className="adm-link-tag is-final">
                                    Final
                                  </a>
                                )}
                              </div>
                            )}

                            <div className="adm-mcard-foot">
                              <button
                                type="button"
                                className={`adm-copy-btn${copiedPinCode === item.projectCode ? ' is-copied' : ''}`}
                                onClick={() => handleCopyClientCredentials(item)}
                              >
                                {copiedPinCode === item.projectCode ? 'Đã sao chép' : 'Sao chép link & PIN'}
                              </button>
                              <div className="adm-actions">
                                <button type="button" className="adm-icon-btn" onClick={(e) => handleOpenEditProgressModal(item, e)} title="Sửa">
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                  </svg>
                                </button>
                                <button
                                  type="button"
                                  className="adm-icon-btn is-danger"
                                  onClick={() => {
                                    setProgressToDelete(item);
                                    setDeleteProgressConfirmOpen(true);
                                  }}
                                  title="Xóa"
                                >
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                  </svg>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </main>
      </div>

      {/* TOAST */}
      {toast && (
        <div className={`adm-toast ${toast.type === 'error' ? 'is-error' : 'is-success'}`} role="status">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            {toast.type === 'error' ? (
              <>
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </>
            ) : (
              <polyline points="20 6 9 17 4 12" />
            )}
          </svg>
          <span>{toast.message}</span>
        </div>
      )}

      {/* MODAL: ADD / EDIT PROJECT */}
      {modalOpen && (
        <div
          className="adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          onClick={handleRequestCloseProjectModal}
        >
          <div ref={projectModalRef} className="adm-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <h3 id="project-modal-title" className="adm-modal-title">
                {modalMode === 'edit' ? `Chỉnh sửa dự án #${formData.id}` : 'Thêm dự án mới'}
              </h3>
              <button
                type="button"
                className="adm-modal-close"
                onClick={handleRequestCloseProjectModal}
                disabled={formSaving}
                aria-label="Đóng"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveProject} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div className="adm-modal-body">
                {formError && <div className="adm-alert-error">{formError}</div>}

                <div className="adm-modal-grid">
                  <div className="adm-field">
                    <label>Mã KH / Dự án</label>
                    <input
                      type="text"
                      className="adm-input"
                      value={formData.id}
                      onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                      required
                    />
                  </div>
                  <div className="adm-field">
                    <label>Tên khách hàng *</label>
                    <input
                      type="text"
                      className="adm-input"
                      placeholder="VD: Nguyễn Văn A"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="adm-modal-grid">
                  <div className="adm-field">
                    <label>Thương hiệu</label>
                    <input
                      type="text"
                      className="adm-input"
                      placeholder="VD: ACTS, Nore..."
                      value={formData.brand}
                      onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                    />
                  </div>
                  <div className="adm-field">
                    <label>Dịch vụ / Thể loại</label>
                    <CustomSelect
                      direction="auto"
                      value={formData.service}
                      onChange={(val) => setFormData({ ...formData, service: val })}
                      options={serviceOptions}
                      allowCustom
                      placeholder="Chọn hoặc nhập thể loại"
                    />
                  </div>
                </div>

                <div className="adm-modal-grid">
                  <div className="adm-field">
                    <label>Người phụ trách</label>
                    <input
                      type="text"
                      className="adm-input"
                      placeholder="VD: Vũ Thành"
                      value={formData.assignee}
                      onChange={(e) => setFormData({ ...formData, assignee: e.target.value })}
                    />
                  </div>
                  <div className="adm-field">
                    <label>Giá trị hợp đồng</label>
                    <input
                      type="text"
                      className="adm-input"
                      placeholder="VD: 15.000.000 ₫"
                      value={formData.value}
                      onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                    />
                  </div>
                </div>

                <div className="adm-modal-grid">
                  <div className="adm-field">
                    <label>Giai đoạn dự án</label>
                    <CustomSelect
                      direction="up"
                      value={formData.stage}
                      onChange={(val) => setFormData({ ...formData, stage: val })}
                      options={allStageOptions}
                    />
                  </div>
                  <div className="adm-field">
                    <label>Trạng thái thanh toán</label>
                    <CustomSelect
                      direction="up"
                      value={formData.paymentStatus}
                      onChange={(val) => setFormData({ ...formData, paymentStatus: val })}
                      options={allPaymentOptions}
                    />
                  </div>
                </div>

                <div className="adm-modal-grid">
                  <div className="adm-field">
                    <label>Ngày bắt đầu</label>
                    <DatePicker
                      value={formData.startDate}
                      onChange={(val) => setFormData({ ...formData, startDate: val })}
                      direction="up"
                    />
                  </div>
                  <div className="adm-field">
                    <label>Hạn hoàn thành</label>
                    <DatePicker
                      value={formData.dueDate}
                      onChange={(val) => setFormData({ ...formData, dueDate: val })}
                      direction="up"
                    />
                  </div>
                </div>
              </div>

              <div className="adm-modal-footer">
                <button type="button" className="adm-btn" onClick={handleRequestCloseProjectModal} disabled={formSaving}>
                  Hủy
                </button>
                <button type="submit" className="adm-btn adm-btn-primary" disabled={formSaving}>
                  {formSaving ? 'Đang lưu...' : (modalMode === 'edit' ? 'Lưu thay đổi' : 'Thêm dự án')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE PROJECT */}
      {deleteConfirmOpen && projectToDelete && (
        <div
          className="adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => !deleting && setDeleteConfirmOpen(false)}
        >
          <div className="adm-modal-dialog" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <h3 className="adm-modal-title">Xác nhận xóa dự án</h3>
              <button
                type="button"
                className="adm-modal-close"
                onClick={() => setDeleteConfirmOpen(false)}
                disabled={deleting}
              >
                ×
              </button>
            </div>
            <div className="adm-modal-body" style={{ fontSize: '0.88rem', color: 'var(--p-text-2)' }}>
              <p style={{ margin: 0 }}>
                Bạn có chắc muốn xóa dự án <strong style={{ color: 'var(--p-text)' }}>#{projectToDelete.id} — {projectToDelete.name}</strong>?
              </p>
              <p style={{ margin: 0, color: 'var(--p-red)', fontSize: '0.8rem' }}>
                Thao tác này sẽ xóa vĩnh viễn dữ liệu khỏi Google Sheets.
              </p>
            </div>
            <div className="adm-modal-footer">
              <button type="button" className="adm-btn" onClick={() => setDeleteConfirmOpen(false)} disabled={deleting}>
                Hủy
              </button>
              <button type="button" className="adm-btn adm-btn-danger" onClick={handleDeleteConfirm} disabled={deleting}>
                {deleting ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT PROJECT PROGRESS */}
      {progressModalOpen && (
        <div
          className="adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="progress-modal-title"
          onClick={handleRequestCloseProgressModal}
        >
          <div
            ref={progressModalRef}
            className="adm-modal-dialog"
            style={{ maxWidth: '660px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="adm-modal-header">
              <h3 id="progress-modal-title" className="adm-modal-title">
                {progressModalMode === 'edit'
                  ? `Chỉnh sửa tiến độ #${progressFormData.projectCode}`
                  : 'Thêm tiến độ dự án mới'}
              </h3>
              <button
                type="button"
                className="adm-modal-close"
                onClick={handleRequestCloseProgressModal}
                disabled={progressSaving}
                aria-label="Đóng"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveProgress} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
              <div className="adm-modal-body">
                {progressFormError && <div className="adm-alert-error">{progressFormError}</div>}

                {progressConsistencyWarnings.length > 0 && (
                  <div className="adm-alert-warn">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.35rem' }}>
                      <strong>Cảnh báo nhất quán dữ liệu</strong>
                      {(progressFormData.milestones || []).length > 0 && (
                        <button type="button" className="adm-btn adm-btn-sm" onClick={handleSyncMilestones}>
                          Đồng bộ theo Milestones
                        </button>
                      )}
                    </div>
                    <ul style={{ margin: 0, paddingLeft: '1.15rem', lineHeight: 1.45 }}>
                      {progressConsistencyWarnings.map((warn, wIdx) => (
                        <li key={wIdx}>{warn}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {progressModalMode === 'add' && projects.length > 0 && (
                  <div className="adm-form-section">
                    <div className="adm-field">
                      <label>Điền nhanh từ danh sách Dự án</label>
                      <CustomSelect
                        value=""
                        onChange={(val) => handleQuickPickFromProjects(val)}
                        options={projectQuickOptions}
                        placeholder="-- Chọn dự án có sẵn --"
                      />
                    </div>
                  </div>
                )}

                <div className="adm-form-section">
                  <div className="adm-form-section-title">1. Thông tin dự án & kế hoạch</div>
                  <div className="adm-modal-grid">
                    <div className="adm-field" style={{ gridColumn: '1 / -1' }}>
                      <label>Tên dự án *</label>
                      <input
                        type="text"
                        className="adm-input"
                        placeholder="VD: TVC Summer Collection"
                        value={progressFormData.projectName}
                        onChange={(e) => setProgressFormData({ ...progressFormData, projectName: e.target.value })}
                        required
                      />
                    </div>
                    <div className="adm-field">
                      <label>Khách hàng / Thương hiệu</label>
                      <input
                        type="text"
                        className="adm-input"
                        placeholder="VD: ACTS"
                        value={progressFormData.clientBrand}
                        onChange={(e) => setProgressFormData({ ...progressFormData, clientBrand: e.target.value })}
                      />
                    </div>
                    <div className="adm-field">
                      <label>Dịch vụ</label>
                      <CustomSelect
                        direction="up"
                        value={progressFormData.service}
                        onChange={(val) => setProgressFormData({ ...progressFormData, service: val })}
                        options={serviceOptions}
                        allowCustom
                      />
                    </div>
                    <div className="adm-field">
                      <label>Người phụ trách</label>
                      <input
                        type="text"
                        className="adm-input"
                        value={progressFormData.assignee}
                        onChange={(e) => setProgressFormData({ ...progressFormData, assignee: e.target.value })}
                      />
                    </div>
                    <div className="adm-field">
                      <label>Ngày bắt đầu</label>
                      <DatePicker
                        value={progressFormData.startDate}
                        onChange={(val) => setProgressFormData({ ...progressFormData, startDate: val })}
                        direction="up"
                      />
                    </div>
                    <div className="adm-field">
                      <label>Hạn hoàn thành</label>
                      <DatePicker
                        value={progressFormData.dueDate}
                        onChange={(val) => setProgressFormData({ ...progressFormData, dueDate: val })}
                        direction="up"
                      />
                    </div>
                  </div>
                </div>

                <div className="adm-form-section">
                  <div className="adm-form-section-title">2. Truy cập cổng khách hàng</div>
                  <div className="adm-modal-grid">
                    <div className="adm-field">
                      <label>Mã dự án *</label>
                      <input
                        type="text"
                        className="adm-input"
                        value={progressFormData.projectCode}
                        onChange={(e) => setProgressFormData({ ...progressFormData, projectCode: e.target.value })}
                        required
                      />
                    </div>
                    <div className="adm-field">
                      <label>Mã PIN (6 số) *</label>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <input
                          type="text"
                          className="adm-input"
                          value={progressFormData.pin}
                          onChange={(e) => setProgressFormData({ ...progressFormData, pin: e.target.value })}
                          required
                          maxLength={10}
                        />
                        <button
                          type="button"
                          className="adm-btn"
                          onClick={() => setProgressFormData({ ...progressFormData, pin: generateRandomPin() })}
                        >
                          PIN mới
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="adm-form-section">
                  <div className="adm-form-section-title">3. Giai đoạn, tiến độ & mốc công việc</div>
                  <div className="adm-modal-grid">
                    <div className="adm-field" style={{ gridColumn: '1 / -1' }}>
                      <label>Giai đoạn hiện tại</label>
                      <CustomSelect
                        direction="up"
                        value={progressFormData.stage}
                        onChange={(val) => setProgressFormData({ ...progressFormData, stage: val })}
                        options={PROGRESS_STAGES}
                      />
                    </div>

                    <div className="adm-field" style={{ gridColumn: '1 / -1' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                        <label>Tiến độ: {progressFormData.progress}%</label>
                        <button type="button" className="adm-btn adm-btn-sm" onClick={handleSyncMilestones}>
                          Đồng bộ theo Milestones
                        </button>
                      </div>
                      <div className="adm-slider-row">
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="5"
                          className="adm-slider"
                          value={progressFormData.progress}
                          onChange={(e) => setProgressFormData({ ...progressFormData, progress: Number(e.target.value) })}
                        />
                        <input
                          type="number"
                          min="0"
                          max="100"
                          className="adm-input"
                          style={{ width: '74px', textAlign: 'center' }}
                          value={progressFormData.progress}
                          onChange={(e) => setProgressFormData({ ...progressFormData, progress: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
                        />
                      </div>
                      <div className="adm-preset-row">
                        {[0, 25, 50, 75, 100].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            className={`adm-preset-btn${Number(progressFormData.progress) === pct ? ' is-active' : ''}`}
                            onClick={() => setProgressFormData({ ...progressFormData, progress: pct })}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="adm-field" style={{ gridColumn: '1 / -1' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label>Mốc công việc ({progressFormData.milestones?.length || 0})</label>
                        <button
                          type="button"
                          className="adm-btn adm-btn-sm"
                          onClick={() => setProgressFormData({ ...progressFormData, milestones: [...DEFAULT_PROGRESS_MILESTONES] })}
                        >
                          Tạo 6 mốc chuẩn
                        </button>
                      </div>

                      <div className="adm-ms-editor">
                        {(progressFormData.milestones || []).map((m, idx) => (
                          <div key={m.id || idx} className="adm-ms-row">
                            <span style={{ fontSize: '0.74rem', color: 'var(--p-text-3)', width: '18px', textAlign: 'center', flexShrink: 0 }}>
                              {idx + 1}.
                            </span>
                            <input
                              type="text"
                              className="adm-ms-input"
                              placeholder="Tên mốc công việc..."
                              value={m.title}
                              onChange={(e) => handleModalMilestoneChange(idx, 'title', e.target.value)}
                            />
                            <div className="adm-ms-seg">
                              <button
                                type="button"
                                className={`adm-ms-seg-btn pending${m.status === 'pending' ? ' is-active' : ''}`}
                                onClick={() => handleModalMilestoneChange(idx, 'status', 'pending')}
                              >
                                Chờ
                              </button>
                              <button
                                type="button"
                                className={`adm-ms-seg-btn in_progress${m.status === 'in_progress' ? ' is-active' : ''}`}
                                onClick={() => handleModalMilestoneChange(idx, 'status', 'in_progress')}
                              >
                                Làm
                              </button>
                              <button
                                type="button"
                                className={`adm-ms-seg-btn completed${m.status === 'completed' ? ' is-active' : ''}`}
                                onClick={() => handleModalMilestoneChange(idx, 'status', 'completed')}
                              >
                                Xong
                              </button>
                            </div>
                            <button
                              type="button"
                              className="adm-icon-btn is-danger"
                              onClick={() => handleModalRemoveMilestone(idx)}
                              title="Xóa mốc"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <div>
                          <button type="button" className="adm-btn adm-btn-sm" onClick={handleModalAddMilestone}>
                            + Thêm mốc
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="adm-form-section">
                  <div className="adm-form-section-title">4. Tài liệu & ghi chú</div>
                  <div className="adm-modal-grid">
                    <div className="adm-field">
                      <label>Link Demo / Bản nháp</label>
                      <input
                        type="url"
                        className="adm-input"
                        placeholder="https://..."
                        value={progressFormData.demoUrl}
                        onChange={(e) => setProgressFormData({ ...progressFormData, demoUrl: e.target.value })}
                      />
                    </div>
                    <div className="adm-field">
                      <label>Link bàn giao Final</label>
                      <input
                        type="url"
                        className="adm-input"
                        placeholder="https://..."
                        value={progressFormData.finalUrl}
                        onChange={(e) => setProgressFormData({ ...progressFormData, finalUrl: e.target.value })}
                      />
                    </div>
                    <div className="adm-field" style={{ gridColumn: '1 / -1' }}>
                      <label>Ghi chú cho khách hàng</label>
                      <textarea
                        className="adm-input"
                        rows={2}
                        placeholder="Ghi chú tiến độ..."
                        value={progressFormData.notes}
                        onChange={(e) => setProgressFormData({ ...progressFormData, notes: e.target.value })}
                        style={{ resize: 'vertical' }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="adm-modal-footer">
                <button type="button" className="adm-btn" onClick={handleRequestCloseProgressModal} disabled={progressSaving}>
                  Hủy
                </button>
                <button type="submit" className="adm-btn adm-btn-primary" disabled={progressSaving}>
                  {progressSaving ? 'Đang lưu...' : (progressModalMode === 'edit' ? 'Lưu thay đổi' : 'Thêm tiến độ')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE PROGRESS */}
      {deleteProgressConfirmOpen && progressToDelete && (
        <div
          className="adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => !deletingProgress && setDeleteProgressConfirmOpen(false)}
        >
          <div className="adm-modal-dialog" style={{ maxWidth: '420px' }} onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <h3 className="adm-modal-title">Xác nhận xóa tiến độ</h3>
              <button
                type="button"
                className="adm-modal-close"
                onClick={() => setDeleteProgressConfirmOpen(false)}
                disabled={deletingProgress}
              >
                ×
              </button>
            </div>
            <div className="adm-modal-body" style={{ fontSize: '0.88rem', color: 'var(--p-text-2)' }}>
              <p style={{ margin: 0 }}>
                Bạn có chắc muốn xóa tiến độ của <strong style={{ color: 'var(--p-text)' }}>{progressToDelete.projectName}</strong> (<code>{progressToDelete.projectCode}</code>)?
              </p>
              <p style={{ margin: 0, color: 'var(--p-red)', fontSize: '0.8rem' }}>
                Khách hàng sẽ không thể dùng mã này để tra cứu tiến độ nữa.
              </p>
            </div>
            <div className="adm-modal-footer">
              <button type="button" className="adm-btn" onClick={() => setDeleteProgressConfirmOpen(false)} disabled={deletingProgress}>
                Hủy
              </button>
              <button type="button" className="adm-btn adm-btn-danger" onClick={handleDeleteProgressConfirm} disabled={deletingProgress}>
                {deletingProgress ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
