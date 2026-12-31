import {
  changeLocalAdminLock,
  getLocalAdminLockStatus,
  MIN_PASSWORD_LENGTH,
  setupLocalAdminLock,
  verifyLocalAdminLock,
} from './adminLockLocal';

export type AdminAuthBackendMode = 'server' | 'local';

export interface AdminAuthStatus {
  mode: AdminAuthBackendMode;
  configured: boolean;
  envOverride: boolean;
  unlocked: boolean;
  adminName: string | null;
  updatedAt: string | null;
  minPasswordLength: number;
}

export interface AdminAuthSessionResponse {
  mode: AdminAuthBackendMode;
  token: string;
  adminName: string;
  expiresAt: number;
  updatedAt?: string;
  envOverride: boolean;
}

const ADMIN_AUTH_BASE = '/api/admin-auth';
const REQUEST_TIMEOUT_MS = 5000;
const LOCAL_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

// In-memory cache of detected hosting mode (Express server vs static Netlify/local).
let cachedMode: AdminAuthBackendMode | null = null;

function createInMemorySessionToken(): string {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  return `loc_${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')}`;
}

async function fetchServerResponse(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<{ status: number; ok: boolean; isJson: boolean; data: Record<string, unknown> }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (options.body) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.token && !options.token.startsWith('loc_')) {
      headers.Authorization = `Bearer ${options.token}`;
    }

    const res = await fetch(`${ADMIN_AUTH_BASE}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
      cache: 'no-store',
    });

    const contentType = res.headers.get('content-type') || '';
    const text = await res.text();
    let data: Record<string, unknown> = {};
    let isJson = contentType.toLowerCase().includes('application/json');

    if (text) {
      try {
        const parsed = JSON.parse(text) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          data = parsed as Record<string, unknown>;
          isJson = true;
        } else {
          isJson = false;
        }
      } catch {
        isJson = false;
      }
    }

    return { status: res.status, ok: res.ok, isJson, data };
  } finally {
    window.clearTimeout(timer);
  }
}

function isStaticFallbackResponse(res: {
  status: number;
  isJson: boolean;
  data: Record<string, unknown>;
}): boolean {
  // Static hosts (Netlify/Vercel/Cloudflare Pages) return 404/405 or index.html (non-JSON) for /api/*
  if (res.status === 404 || res.status === 405 || res.status === 501) return true;
  if (!res.isJson) return true;
  if (typeof res.data.configured !== 'boolean' && typeof res.data.error !== 'string') {
    return true;
  }
  return false;
}

function buildLocalStatus(token?: string | null): AdminAuthStatus {
  const local = getLocalAdminLockStatus();
  return {
    mode: 'local',
    configured: local.configured,
    envOverride: false,
    unlocked: Boolean(token && token.startsWith('loc_')),
    adminName: local.adminName,
    updatedAt: local.updatedAt,
    minPasswordLength: local.minPasswordLength,
  };
}

function isKnownStaticHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return (
    host.endsWith('.netlify.app') ||
    host.endsWith('.netlify.live') ||
    host.endsWith('.vercel.app') ||
    host.endsWith('.github.io') ||
    host.endsWith('.pages.dev')
  );
}

export async function getAdminAuthStatus(token?: string | null): Promise<AdminAuthStatus> {
  // Offline, known static hosting (Netlify/Vercel/etc.), or already detected static hosting: use instant local encrypted login!
  if (
    cachedMode === 'local' ||
    isKnownStaticHost() ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  ) {
    cachedMode = 'local';
    return buildLocalStatus(token);
  }

  try {
    const res = await fetchServerResponse('/status', { method: 'GET', token });
    if (!isStaticFallbackResponse(res) && res.ok && typeof res.data.configured === 'boolean') {
      cachedMode = 'server';
      return {
        mode: 'server',
        configured: Boolean(res.data.configured),
        envOverride: Boolean(res.data.envOverride),
        unlocked: Boolean(res.data.unlocked),
        adminName: typeof res.data.adminName === 'string' ? res.data.adminName : null,
        updatedAt: typeof res.data.updatedAt === 'string' ? res.data.updatedAt : null,
        minPasswordLength:
          typeof res.data.minPasswordLength === 'number'
            ? res.data.minPasswordLength
            : MIN_PASSWORD_LENGTH,
      };
    }
    cachedMode = 'local';
    return buildLocalStatus(token);
  } catch {
    cachedMode = 'local';
    return buildLocalStatus(token);
  }
}

export async function setupAdminCredentials(params: {
  adminName: string;
  password: string;
  mode: AdminAuthBackendMode;
}): Promise<AdminAuthSessionResponse> {
  if (params.mode === 'local' || cachedMode === 'local') {
    const created = await setupLocalAdminLock({
      adminName: params.adminName,
      password: params.password,
    });
    return {
      mode: 'local',
      token: createInMemorySessionToken(),
      adminName: created.adminName,
      expiresAt: Date.now() + LOCAL_SESSION_TTL_MS,
      updatedAt: created.updatedAt,
      envOverride: false,
    };
  }

  try {
    const res = await fetchServerResponse('/setup', {
      method: 'POST',
      body: JSON.stringify({
        adminName: params.adminName,
        password: params.password,
      }),
    });
    if (isStaticFallbackResponse(res)) {
      cachedMode = 'local';
      const created = await setupLocalAdminLock({
        adminName: params.adminName,
        password: params.password,
      });
      return {
        mode: 'local',
        token: createInMemorySessionToken(),
        adminName: created.adminName,
        expiresAt: Date.now() + LOCAL_SESSION_TTL_MS,
        updatedAt: created.updatedAt,
        envOverride: false,
      };
    }
    if (!res.ok || typeof res.data.token !== 'string') {
      const msg =
        typeof res.data.error === 'string' && res.data.error.trim().length > 0
          ? res.data.error
          : `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return {
      mode: 'server',
      token: res.data.token,
      adminName: String(res.data.adminName),
      expiresAt: Number(res.data.expiresAt),
      envOverride: Boolean(res.data.envOverride),
    };
  } catch (err) {
    if (err instanceof Error && !err.message.includes('fetch') && !err.message.includes('abort')) {
      throw err;
    }
    cachedMode = 'local';
    const created = await setupLocalAdminLock({
      adminName: params.adminName,
      password: params.password,
    });
    return {
      mode: 'local',
      token: createInMemorySessionToken(),
      adminName: created.adminName,
      expiresAt: Date.now() + LOCAL_SESSION_TTL_MS,
      updatedAt: created.updatedAt,
      envOverride: false,
    };
  }
}

export async function loginAdminCredentials(params: {
  adminName: string;
  password: string;
  mode: AdminAuthBackendMode;
}): Promise<AdminAuthSessionResponse> {
  if (params.mode === 'local' || cachedMode === 'local') {
    const verified = await verifyLocalAdminLock({
      adminName: params.adminName,
      password: params.password,
    });
    return {
      mode: 'local',
      token: createInMemorySessionToken(),
      adminName: verified.adminName,
      expiresAt: Date.now() + LOCAL_SESSION_TTL_MS,
      updatedAt: verified.updatedAt,
      envOverride: false,
    };
  }

  try {
    const res = await fetchServerResponse('/login', {
      method: 'POST',
      body: JSON.stringify({
        adminName: params.adminName,
        password: params.password,
      }),
    });
    if (isStaticFallbackResponse(res)) {
      cachedMode = 'local';
      const verified = await verifyLocalAdminLock({
        adminName: params.adminName,
        password: params.password,
      });
      return {
        mode: 'local',
        token: createInMemorySessionToken(),
        adminName: verified.adminName,
        expiresAt: Date.now() + LOCAL_SESSION_TTL_MS,
        updatedAt: verified.updatedAt,
        envOverride: false,
      };
    }
    if (!res.ok || typeof res.data.token !== 'string') {
      const msg =
        typeof res.data.error === 'string' && res.data.error.trim().length > 0
          ? res.data.error
          : `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return {
      mode: 'server',
      token: res.data.token,
      adminName: String(res.data.adminName),
      expiresAt: Number(res.data.expiresAt),
      envOverride: Boolean(res.data.envOverride),
    };
  } catch (err) {
    if (err instanceof Error && !err.message.includes('fetch') && !err.message.includes('abort')) {
      throw err;
    }
    cachedMode = 'local';
    const verified = await verifyLocalAdminLock({
      adminName: params.adminName,
      password: params.password,
    });
    return {
      mode: 'local',
      token: createInMemorySessionToken(),
      adminName: verified.adminName,
      expiresAt: Date.now() + LOCAL_SESSION_TTL_MS,
      updatedAt: verified.updatedAt,
      envOverride: false,
    };
  }
}

export async function changeAdminCredentials(params: {
  mode: AdminAuthBackendMode;
  token: string;
  currentPassword: string;
  newAdminName: string;
  newPassword?: string;
}): Promise<AdminAuthSessionResponse> {
  if (params.mode === 'local' || params.token.startsWith('loc_') || cachedMode === 'local') {
    const updated = await changeLocalAdminLock({
      currentPassword: params.currentPassword,
      newAdminName: params.newAdminName,
      newPassword: params.newPassword,
    });
    return {
      mode: 'local',
      token: createInMemorySessionToken(),
      adminName: updated.adminName,
      expiresAt: Date.now() + LOCAL_SESSION_TTL_MS,
      updatedAt: updated.updatedAt,
      envOverride: false,
    };
  }

  const res = await fetchServerResponse('/change', {
    method: 'POST',
    token: params.token,
    body: JSON.stringify({
      currentPassword: params.currentPassword,
      newAdminName: params.newAdminName,
      newPassword: params.newPassword || '',
    }),
  });
  if (!res.ok || typeof res.data.token !== 'string') {
    const msg =
      typeof res.data.error === 'string' && res.data.error.trim().length > 0
        ? res.data.error
        : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return {
    mode: 'server',
    token: res.data.token,
    adminName: String(res.data.adminName),
    expiresAt: Number(res.data.expiresAt),
    updatedAt: typeof res.data.updatedAt === 'string' ? res.data.updatedAt : undefined,
    envOverride: Boolean(res.data.envOverride),
  };
}

export async function logoutAdminCredentials(token?: string | null): Promise<void> {
  if (!token || token.startsWith('loc_') || cachedMode === 'local') return;
  try {
    await fetchServerResponse('/logout', {
      method: 'POST',
      token,
    });
  } catch {
    // Ignore logout transport errors; in-memory token is still cleared immediately.
  }
}
