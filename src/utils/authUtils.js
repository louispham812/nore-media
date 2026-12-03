/**
 * Shared authentication sanitization, validation, and safe API response helpers.
 */

const SAFE_REDIRECT_ORIGIN = 'https://nore.local';

/**
 * Ensures post-login redirects stay strictly inside same-origin app routes.
 */
export function sanitizeRedirectPath(rawPath, fallback = '/') {
  if (typeof rawPath !== 'string') return fallback;
  const trimmed = rawPath.trim();
  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return fallback;
  }
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, SAFE_REDIRECT_ORIGIN);
    if (parsed.origin !== SAFE_REDIRECT_ORIGIN || !parsed.pathname.startsWith('/')) {
      return fallback;
    }
    if (parsed.pathname === '/login') {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Allows only explicit http(s) URLs to prevent javascript:/data: XSS in dynamic links.
 */
export function sanitizeExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * Safely parses fetch responses even when proxies return HTML (502/504) or plain text (429).
 */
export async function parseApiResponse(res, { lang = 'vi' } = {}) {
  const isEn = String(lang).toLowerCase().startsWith('en');
  const text = await res.text();
  let data = null;

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const fallbackError = res.status === 429
      ? (isEn ? 'Too many attempts. Please try again in a few minutes.' : 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.')
      : (isEn ? `Server error (${res.status}). Please try again.` : `Lỗi máy chủ (${res.status}). Vui lòng thử lại.`);
    throw new Error(data?.error || fallbackError);
  }

  if (text && data === null) {
    throw new Error(isEn ? 'Unexpected response format from server.' : 'Phản hồi từ máy chủ không đúng định dạng.');
  }

  return data ?? {};
}

/**
 * Validates login form inputs and returns field-level messages plus a summary message.
 */
export function validateLoginFields(identifier, password, labels = {}) {
  const isEn = String(labels.lang || 'vi').toLowerCase().startsWith('en');
  const idLabel = labels.identifierLabel || (isEn ? 'Project Code / Email' : 'Mã Dự Án / Email');
  const pwdLabel = labels.passwordLabel || (isEn ? 'Password / PIN' : 'Mật khẩu / Mã PIN');

  const cleanId = typeof identifier === 'string' ? identifier.trim() : '';
  const hasPassword = typeof password === 'string' && password.trim().length > 0;

  const idError = cleanId ? '' : (isEn ? `Please enter ${idLabel}.` : `Vui lòng nhập ${idLabel}.`);
  const pwdError = hasPassword ? '' : (isEn ? `Please enter ${pwdLabel}.` : `Vui lòng nhập ${pwdLabel}.`);
  const valid = !idError && !pwdError;

  const summary = valid
    ? ''
    : !cleanId && !hasPassword
      ? (isEn ? `Please enter both ${idLabel} and ${pwdLabel}.` : `Vui lòng nhập đầy đủ ${idLabel} và ${pwdLabel}.`)
      : idError || pwdError;

  return {
    valid,
    errors: {
      identifier: idError,
      password: pwdError,
    },
    summary,
  };
}
