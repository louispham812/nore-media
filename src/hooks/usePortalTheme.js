import { useState, useEffect, useCallback } from 'react';

export const PORTAL_THEME_KEY = 'nore_portal_theme';
export const PORTAL_THEME_EVENT = 'nore_portal_theme_changed';

/**
 * Normalizes any theme input to 'light' or 'dark' (default Dark Slate).
 */
export function normalizePortalTheme(value) {
  return value === 'light' ? 'light' : 'dark';
}

/**
 * Reads persisted portal theme preference from localStorage safely.
 */
export function getStoredPortalTheme() {
  try {
    if (typeof localStorage === 'undefined') return 'dark';
    return normalizePortalTheme(localStorage.getItem(PORTAL_THEME_KEY));
  } catch {
    return 'dark';
  }
}

/**
 * Persists portal theme under `nore_portal_theme` and notifies mounted portals.
 */
export function setStoredPortalTheme(nextTheme) {
  const normalized = normalizePortalTheme(nextTheme);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PORTAL_THEME_KEY, normalized);
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }

  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.portalTheme = normalized;
    }
  } catch {
    // ignore
  }

  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new Event(PORTAL_THEME_EVENT));
    }
  } catch {
    // ignore
  }

  return normalized;
}

/**
 * Shared dark/light theme state synchronized across Auth, /tien-do, and AdminPortal.
 */
export function usePortalTheme({ syncDocument = true } = {}) {
  const [theme, setThemeState] = useState(() => getStoredPortalTheme());

  useEffect(() => {
    if (!syncDocument || typeof document === 'undefined' || !document.documentElement) {
      return undefined;
    }
    document.documentElement.dataset.portalTheme = theme;
    return () => {
      if (!document.querySelector('[data-portal-theme]')) {
        delete document.documentElement.dataset.portalTheme;
      }
    };
  }, [theme, syncDocument]);

  useEffect(() => {
    const syncTheme = () => {
      setThemeState(getStoredPortalTheme());
    };

    const handleStorage = (e) => {
      if (!e || e.key === null || e.key === PORTAL_THEME_KEY) {
        syncTheme();
      }
    };

    window.addEventListener(PORTAL_THEME_EVENT, syncTheme);
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener(PORTAL_THEME_EVENT, syncTheme);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setTheme = useCallback((nextTheme) => {
    const normalized = setStoredPortalTheme(nextTheme);
    setThemeState(normalized);
    return normalized;
  }, []);

  const toggleTheme = useCallback(() => {
    const next = theme === 'light' ? 'dark' : 'light';
    return setTheme(next);
  }, [theme, setTheme]);

  return {
    theme,
    isLight: theme === 'light',
    setTheme,
    toggleTheme,
  };
}
