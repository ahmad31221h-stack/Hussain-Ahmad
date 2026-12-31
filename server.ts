import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral signing key fallback if SESSION_SECRET is not provided in environment.
const SIGNING_KEY: Buffer = (() => {
  const envKey = process.env.SESSION_SECRET?.trim();
  if (envKey && envKey.length >= 16) {
    return crypto.createHash('sha256').update(envKey).digest();
  }
  return crypto.randomBytes(32);
})();

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_FAILED_ATTEMPTS = 8;
const MAX_TRACKED_IPS = 5000;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 60;

interface StoredCredential {
  adminName: string;
  saltHex: string;
  hashHex: string;
  updatedAt: string;
}

interface SessionPayload {
  sub: string;
  adminName: string;
  jti: string;
  exp: number;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

// Runtime credential hash store (non-plaintext scrypt hash only).
let savedCredential: StoredCredential | null = null;
const revokedTokens = new Map<string, number>();
const failedAttempts = new Map<string, RateBucket>();

function getEnvCredential(): { adminName: string; password: string } | null {
  const envPassword = process.env.ADMIN_PASSWORD;
  if (typeof envPassword !== 'string' || envPassword.length === 0) {
    return null;
  }
  const envName = (process.env.ADMIN_USERNAME || 'Admin').trim();
  return {
    adminName: envName.length >= MIN_NAME_LENGTH ? envName : 'Admin',
    password: envPassword,
  };
}

function constantTimeEqualsText(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hb = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(ha, hb);
}

function hashPassword(password: string, saltHex?: string): { saltHex: string; hashHex: string } {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64);
  return {
    saltHex: salt.toString('hex'),
    hashHex: derived.toString('hex'),
  };
}

function verifyPasswordAgainstStored(password: string, stored: StoredCredential): boolean {
  const salt = Buffer.from(stored.saltHex, 'hex');
  const expected = Buffer.from(stored.hashHex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function verifyCredential(
  rawName: string,
  rawPassword: string
): { ok: boolean; adminName: string; envOverride: boolean } {
  const envCred = getEnvCredential();
  if (envCred) {
    const nameOk = constantTimeEqualsText(
      rawName.trim().toLowerCase(),
      envCred.adminName.toLowerCase()
    );
    const passOk = constantTimeEqualsText(rawPassword, envCred.password);
    return {
      ok: nameOk && passOk,
      adminName: envCred.adminName,
      envOverride: true,
    };
  }
  if (!savedCredential) {
    return { ok: false, adminName: '', envOverride: false };
  }
  const nameOk = constantTimeEqualsText(
    rawName.trim().toLowerCase(),
    savedCredential.adminName.toLowerCase()
  );
  const passOk = verifyPasswordAgainstStored(rawPassword, savedCredential);
  return {
    ok: nameOk && passOk,
    adminName: savedCredential.adminName,
    envOverride: false,
  };
}

function verifyPasswordOnly(rawPassword: string): { ok: boolean; envOverride: boolean } {
  const envCred = getEnvCredential();
  if (envCred) {
    return {
      ok: constantTimeEqualsText(rawPassword, envCred.password),
      envOverride: true,
    };
  }
  if (!savedCredential) {
    return { ok: false, envOverride: false };
  }
  return {
    ok: verifyPasswordAgainstStored(rawPassword, savedCredential),
    envOverride: false,
  };
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  const padded = pad ? normalized + '='.repeat(4 - pad) : normalized;
  return Buffer.from(padded, 'base64');
}

function signToken(adminName: string): { token: string; expiresAt: number } {
  const now = Date.now();
  const payload: SessionPayload = {
    sub: 'mesapro-admin-lock',
    adminName,
    jti: crypto.randomBytes(16).toString('hex'),
    exp: now + TOKEN_TTL_MS,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = crypto
    .createHmac('sha256', SIGNING_KEY)
    .update(encodedPayload)
    .digest();
  return {
    token: `${encodedPayload}.${base64UrlEncode(signature)}`,
    expiresAt: payload.exp,
  };
}

function pruneRevokedTokens(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now) {
      revokedTokens.delete(jti);
    }
  }
}

function verifyBearerToken(authHeader: string | undefined): SessionPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, encodedSig] = parts;
  if (!encodedPayload || !encodedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SIGNING_KEY)
    .update(encodedPayload)
    .digest();
  let actualSig: Buffer;
  try {
    actualSig = base64UrlDecode(encodedSig);
  } catch {
    return null;
  }
  if (expectedSig.length !== actualSig.length) return null;
  if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

  let payload: SessionPayload;
  try {
    payload = JSON.parse(base64UrlDecode(encodedPayload).toString('utf8')) as SessionPayload;
  } catch {
    return null;
  }

  if (
    payload.sub !== 'mesapro-admin-lock' ||
    typeof payload.jti !== 'string' ||
    typeof payload.adminName !== 'string' ||
    typeof payload.exp !== 'number'
  ) {
    return null;
  }

  pruneRevokedTokens();
  if (payload.exp <= Date.now() || revokedTokens.has(payload.jti)) {
    return null;
  }
  return payload;
}

function getClientKey(req: Request): string {
  return (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 80);
}

function isRateLimited(ipKey: string): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  const bucket = failedAttempts.get(ipKey);
  if (!bucket) return { limited: false, retryAfterSec: 0 };
  if (bucket.resetAt <= now) {
    failedAttempts.delete(ipKey);
    return { limited: false, retryAfterSec: 0 };
  }
  if (bucket.count >= MAX_FAILED_ATTEMPTS) {
    return {
      limited: true,
      retryAfterSec: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  return { limited: false, retryAfterSec: 0 };
}

function recordFailedAttempt(ipKey: string): void {
  const now = Date.now();
  if (failedAttempts.size >= MAX_TRACKED_IPS) {
    for (const [key, bucket] of failedAttempts.entries()) {
      if (bucket.resetAt <= now) failedAttempts.delete(key);
    }
    if (failedAttempts.size >= MAX_TRACKED_IPS) {
      const oldestKey = failedAttempts.keys().next().value;
      if (typeof oldestKey === 'string') failedAttempts.delete(oldestKey);
    }
  }
  const existing = failedAttempts.get(ipKey);
  if (!existing || existing.resetAt <= now) {
    failedAttempts.set(ipKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  } else {
    existing.count += 1;
  }
}

function clearFailedAttempts(ipKey: string): void {
  failedAttempts.delete(ipKey);
}

function isValidAdminName(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length >= MIN_NAME_LENGTH && trimmed.length <= MAX_NAME_LENGTH;
}

function isValidPassword(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return value.length >= MIN_PASSWORD_LENGTH && value.length <= MAX_PASSWORD_LENGTH;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, service: 'mesapro' });
  });

  app.use('/api/admin-auth', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Check whether admin lock is configured and whether caller has a valid session token.
  app.get('/api/admin-auth/status', (req: Request, res: Response) => {
    const envCred = getEnvCredential();
    const session = verifyBearerToken(req.headers.authorization);
    const configured = Boolean(envCred || savedCredential);
    const currentName = envCred ? envCred.adminName : savedCredential?.adminName || null;

    res.json({
      configured,
      envOverride: Boolean(envCred),
      unlocked: Boolean(session),
      adminName: session ? currentName : null,
      updatedAt: envCred ? null : savedCredential?.updatedAt || null,
      minPasswordLength: MIN_PASSWORD_LENGTH,
    });
  });

  // One-time first-run setup when ADMIN_PASSWORD is not set and no credential hash exists yet.
  app.post('/api/admin-auth/setup', (req: Request, res: Response) => {
    const envCred = getEnvCredential();
    if (envCred || savedCredential) {
      res.status(409).json({
        error: 'Admin credentials are already configured. Please sign in instead.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawName = body?.adminName;
    const rawPassword = body?.password;

    if (!isValidAdminName(rawName)) {
      res.status(400).json({
        error: `Admin name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`,
      });
      return;
    }
    if (!isValidPassword(rawPassword)) {
      res.status(400).json({
        error: `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
      });
      return;
    }

    const adminName = rawName.trim();
    const { saltHex, hashHex } = hashPassword(rawPassword);
    savedCredential = {
      adminName,
      saltHex,
      hashHex,
      updatedAt: new Date().toISOString(),
    };

    const { token, expiresAt } = signToken(adminName);
    res.status(201).json({
      token,
      adminName,
      expiresAt,
      envOverride: false,
    });
  });

  // Verify admin name and password strictly on the server.
  app.post('/api/admin-auth/login', (req: Request, res: Response) => {
    const ipKey = getClientKey(req);
    const rate = isRateLimited(ipKey);
    if (rate.limited) {
      res.status(429).json({
        error: `Too many failed attempts. Please wait ${Math.ceil(rate.retryAfterSec / 60)} minute(s) and try again.`,
      });
      return;
    }

    const envCred = getEnvCredential();
    if (!envCred && !savedCredential) {
      res.status(409).json({
        error: 'Admin login is not configured yet. Please complete first-time setup.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawName = body?.adminName;
    const rawPassword = body?.password;

    if (typeof rawName !== 'string' || typeof rawPassword !== 'string') {
      res.status(400).json({ error: 'Admin name and password are required.' });
      return;
    }
    if (rawName.trim().length === 0 || rawPassword.length === 0) {
      res.status(400).json({ error: 'Please enter both admin name and password.' });
      return;
    }
    if (rawName.length > 100 || rawPassword.length > MAX_PASSWORD_LENGTH) {
      recordFailedAttempt(ipKey);
      res.status(401).json({ error: 'Invalid admin name or password.' });
      return;
    }

    const check = verifyCredential(rawName, rawPassword);
    if (!check.ok) {
      recordFailedAttempt(ipKey);
      res.status(401).json({ error: 'Invalid admin name or password.' });
      return;
    }

    clearFailedAttempts(ipKey);
    const { token, expiresAt } = signToken(check.adminName);
    res.json({
      token,
      adminName: check.adminName,
      expiresAt,
      envOverride: check.envOverride,
    });
  });

  // Change admin name and/or password (requires valid Bearer token + current password).
  app.post('/api/admin-auth/change', (req: Request, res: Response) => {
    const ipKey = getClientKey(req);
    const rate = isRateLimited(ipKey);
    if (rate.limited) {
      res.status(429).json({
        error: `Too many failed attempts. Please wait ${Math.ceil(rate.retryAfterSec / 60)} minute(s) and try again.`,
      });
      return;
    }

    const session = verifyBearerToken(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Admin session expired. Please unlock again.' });
      return;
    }

    const envCred = getEnvCredential();
    if (envCred) {
      res.status(409).json({
        error:
          'Admin credentials are managed via environment secrets (ADMIN_USERNAME / ADMIN_PASSWORD). Update them in Settings → Secrets.',
      });
      return;
    }

    if (!savedCredential) {
      res.status(409).json({ error: 'No admin credentials found. Please complete setup first.' });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const currentPassword = body?.currentPassword;
    const newAdminNameRaw = body?.newAdminName;
    const newPasswordRaw = body?.newPassword;

    if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
      res.status(400).json({ error: 'Current password is required.' });
      return;
    }

    const currentCheck = verifyPasswordOnly(currentPassword);
    if (!currentCheck.ok) {
      recordFailedAttempt(ipKey);
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const nextName =
      typeof newAdminNameRaw === 'string' && newAdminNameRaw.trim().length > 0
        ? newAdminNameRaw.trim()
        : savedCredential.adminName;

    if (!isValidAdminName(nextName)) {
      res.status(400).json({
        error: `Admin name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`,
      });
      return;
    }

    const wantsPasswordChange =
      typeof newPasswordRaw === 'string' && newPasswordRaw.length > 0;
    if (wantsPasswordChange && !isValidPassword(newPasswordRaw)) {
      res.status(400).json({
        error: `New password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
      });
      return;
    }

    const hashed = wantsPasswordChange
      ? hashPassword(newPasswordRaw as string)
      : { saltHex: savedCredential.saltHex, hashHex: savedCredential.hashHex };

    savedCredential = {
      adminName: nextName,
      saltHex: hashed.saltHex,
      hashHex: hashed.hashHex,
      updatedAt: new Date().toISOString(),
    };

    clearFailedAttempts(ipKey);
    // Revoke previous token and issue a fresh token with the updated admin name.
    revokedTokens.set(session.jti, session.exp);
    const { token, expiresAt } = signToken(nextName);

    res.json({
      token,
      adminName: nextName,
      expiresAt,
      updatedAt: savedCredential.updatedAt,
      envOverride: false,
    });
  });

  // Revoke current Bearer token.
  app.post('/api/admin-auth/logout', (req: Request, res: Response) => {
    const session = verifyBearerToken(req.headers.authorization);
    if (session) {
      revokedTokens.set(session.jti, session.exp);
    }
    res.json({ ok: true });
  });

  // Mount Vite middleware in development, or serve built dist/ assets in production.
  if (!IS_PROD) {
    process.env.DISABLE_HMR = 'true';
    // In HMR-disabled preview mode, Vite still injects /@vite/client which tries
    // to connect to ws://<host>:24678. Serve the required style/hot helpers without
    // opening a WebSocket so no "WebSocket closed without opened." errors occur.
    const viteClientStub = [
      'const sheetsMap = new Map();',
      'export function updateStyle(id, content) {',
      '  let style = sheetsMap.get(id);',
      '  if (!style) {',
      '    style = document.createElement("style");',
      '    style.setAttribute("type", "text/css");',
      '    style.setAttribute("data-vite-dev-id", id);',
      '    style.textContent = content;',
      '    document.head.appendChild(style);',
      '    sheetsMap.set(id, style);',
      '  } else {',
      '    style.textContent = content;',
      '  }',
      '}',
      'export function removeStyle(id) {',
      '  const style = sheetsMap.get(id);',
      '  if (style) {',
      '    document.head.removeChild(style);',
      '    sheetsMap.delete(id);',
      '  }',
      '}',
      'export function injectQuery(url, queryToInject) {',
      '  if (url[0] !== "." && url[0] !== "/") return url;',
      '  const [pathname, search] = url.split("?");',
      '  return `${pathname}?${queryToInject}${search ? `&${search}` : ""}`;',
      '}',
      'export function createHotContext() {',
      '  return {',
      '    data: {},',
      '    accept() {},',
      '    acceptExports() {},',
      '    dispose() {},',
      '    prune() {},',
      '    invalidate() {},',
      '    on() {},',
      '    off() {},',
      '    send() {},',
      '  };',
      '}',
      'export class ErrorOverlay extends HTMLElement {}',
    ].join('\n');
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(viteClientStub);
    });

    const { createServer } = await import('vite');
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const noCacheFiles = new Set([
      '/index.html',
      '/sw.js',
      '/registerSW.js',
      '/manifest.webmanifest',
    ]);
    if (fs.existsSync(distDir)) {
      const assetsDir = path.join(distDir, 'assets');
      if (fs.existsSync(assetsDir)) {
        app.use(
          '/assets',
          express.static(assetsDir, {
            maxAge: '1y',
            immutable: true,
          })
        );
      }
      app.use((req: Request, res: Response, next: NextFunction) => {
        if (noCacheFiles.has(req.path)) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
        next();
      });
      app.use(express.static(distDir, { index: false }));
      app.use((req: Request, res: Response, next: NextFunction) => {
        if (req.method !== 'GET' || req.path.startsWith('/api/')) {
          next();
          return;
        }
        const indexPath = path.join(distDir, 'index.html');
        if (fs.existsSync(indexPath)) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.sendFile(indexPath);
        } else {
          next();
        }
      });
    }
  }

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.info(`MesaPro server listening on http://localhost:${PORT}`);
  });
}

void startServer();
