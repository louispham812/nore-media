const rawSiteUrl =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SITE_URL) ||
  'https://noreagency.com';

export const SITE_URL = String(rawSiteUrl).replace(/\/+$/, '');

function upsertMetaTag(attrName, attrValue, content) {
  if (typeof document === 'undefined' || !content) return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href) {
  if (typeof document === 'undefined' || !href) return;
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function buildCanonicalUrl(pathname = '/') {
  const cleanPath = pathname && pathname.startsWith('/') ? pathname : `/${pathname || ''}`;
  if (cleanPath === '/' || cleanPath === '/index') {
    return `${SITE_URL}/`;
  }
  return `${SITE_URL}${cleanPath}`;
}

export function updatePageMeta({ title, description, canonicalPath = '/', noindex = false }) {
  if (typeof document === 'undefined') return;

  if (title) {
    document.title = title;
    upsertMetaTag('property', 'og:title', title);
    upsertMetaTag('name', 'twitter:title', title);
  }

  if (description) {
    upsertMetaTag('name', 'description', description);
    upsertMetaTag('property', 'og:description', description);
    upsertMetaTag('name', 'twitter:description', description);
  }

  upsertMetaTag('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');

  const canonicalUrl = buildCanonicalUrl(canonicalPath);
  upsertCanonicalLink(canonicalUrl);
  upsertMetaTag('property', 'og:url', canonicalUrl);
}
