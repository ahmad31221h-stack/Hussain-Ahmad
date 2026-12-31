export const DEFAULT_PUBLIC_SITE_URL = 'https://regal-pegasus-589cfb.netlify.app';

const PUBLIC_SITE_URL_STORAGE_KEY = 'mesapro_public_site_url_v1';

export function isPreviewOrLocalHost(hostname?: string): boolean {
  const host = (
    hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '')
  ).toLowerCase();
  if (!host) return true;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host.startsWith('ais-dev-') ||
    host.startsWith('ais-pre-') ||
    host.endsWith('.run.app')
  );
}

export function normalizeSiteBaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

export function getPublicSiteBaseUrl(): string {
  try {
    const saved = localStorage.getItem(PUBLIC_SITE_URL_STORAGE_KEY);
    if (saved) {
      const normalized = normalizeSiteBaseUrl(saved);
      if (normalized) return normalized;
    }
  } catch {
    // ignore storage access errors
  }

  if (typeof window !== 'undefined' && !isPreviewOrLocalHost(window.location.hostname)) {
    return window.location.origin;
  }

  return DEFAULT_PUBLIC_SITE_URL;
}

export function savePublicSiteBaseUrl(raw: string): string {
  const normalized = normalizeSiteBaseUrl(raw);
  if (!normalized) return '';
  try {
    localStorage.setItem(PUBLIC_SITE_URL_STORAGE_KEY, normalized);
  } catch {
    // ignore storage access errors
  }
  return normalized;
}

export function clearPublicSiteBaseUrl(): string {
  try {
    localStorage.removeItem(PUBLIC_SITE_URL_STORAGE_KEY);
  } catch {
    // ignore storage access errors
  }
  return getPublicSiteBaseUrl();
}

export function getWorkerFormUrl(baseUrl?: string): string {
  const base = normalizeSiteBaseUrl(baseUrl || '') || getPublicSiteBaseUrl();
  return `${base}/?meal-form=1`;
}

export function getAdminPortalUrl(baseUrl?: string): string {
  const base = normalizeSiteBaseUrl(baseUrl || '') || getPublicSiteBaseUrl();
  return `${base}/`;
}
