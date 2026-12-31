const LOCAL_ADMIN_LOCK_KEY = 'mesapro_local_admin_lock_v1';
const PBKDF2_ITERATIONS = 120000;
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 60;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30 * 1000;

let failedCount = 0;
let lockedUntil = 0;

interface StoredLocalAdminLock {
  adminName: string;
  saltHex: string;
  hashHex: string;
  iterations: number;
  updatedAt: string;
}

export interface LocalAdminLockStatus {
  configured: boolean;
  adminName: string | null;
  updatedAt: string | null;
  minPasswordLength: number;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqualsBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function randomSaltBytes(): Uint8Array {
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
    return bytes;
  }
  throw new Error('Secure browser cryptography is unavailable.');
}

async function deriveHashHex(
  password: string,
  saltBytes: Uint8Array,
  iterations: number
): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Secure browser cryptography is unavailable. Please use HTTPS.');
  }
  const encoder = new TextEncoder();
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltCopy = new Uint8Array(saltBytes.length);
  saltCopy.set(saltBytes);
  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltCopy,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

function readStoredLock(): StoredLocalAdminLock | null {
  try {
    const raw = localStorage.getItem(LOCAL_ADMIN_LOCK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLocalAdminLock>;
    if (
      typeof parsed.adminName !== 'string' ||
      typeof parsed.saltHex !== 'string' ||
      typeof parsed.hashHex !== 'string' ||
      typeof parsed.iterations !== 'number'
    ) {
      return null;
    }
    if (parsed.saltHex.length !== 32 || parsed.hashHex.length !== 64) {
      return null;
    }
    return {
      adminName: parsed.adminName,
      saltHex: parsed.saltHex,
      hashHex: parsed.hashHex,
      iterations: parsed.iterations,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function writeStoredLock(record: StoredLocalAdminLock): void {
  try {
    localStorage.setItem(LOCAL_ADMIN_LOCK_KEY, JSON.stringify(record));
  } catch {
    throw new Error('Unable to save admin credentials in browser storage.');
  }
}

function assertNotLockedOut(): void {
  const now = Date.now();
  if (lockedUntil > now) {
    const secs = Math.ceil((lockedUntil - now) / 1000);
    throw new Error(`Too many wrong attempts. Please wait ${secs} second(s) and try again.`);
  }
}

function recordFailure(): void {
  failedCount += 1;
  if (failedCount >= MAX_FAILED_ATTEMPTS) {
    lockedUntil = Date.now() + LOCKOUT_MS;
    failedCount = 0;
  }
}

function clearFailures(): void {
  failedCount = 0;
  lockedUntil = 0;
}

export function getLocalAdminLockStatus(): LocalAdminLockStatus {
  const stored = readStoredLock();
  if (!stored) {
    return {
      configured: false,
      adminName: null,
      updatedAt: null,
      minPasswordLength: MIN_PASSWORD_LENGTH,
    };
  }
  return {
    configured: true,
    adminName: stored.adminName,
    updatedAt: stored.updatedAt,
    minPasswordLength: MIN_PASSWORD_LENGTH,
  };
}

export async function setupLocalAdminLock(params: {
  adminName: string;
  password: string;
}): Promise<{ adminName: string; updatedAt: string }> {
  const existing = readStoredLock();
  if (existing) {
    throw new Error('Admin credentials are already configured. Please sign in instead.');
  }

  const name = params.adminName.trim();
  if (name.length < MIN_NAME_LENGTH || name.length > MAX_NAME_LENGTH) {
    throw new Error(`Admin name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`);
  }
  if (params.password.length < MIN_PASSWORD_LENGTH || params.password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`);
  }

  const salt = randomSaltBytes();
  const saltHex = bytesToHex(salt);
  const hashHex = await deriveHashHex(params.password, salt, PBKDF2_ITERATIONS);
  const updatedAt = new Date().toISOString();

  writeStoredLock({
    adminName: name,
    saltHex,
    hashHex,
    iterations: PBKDF2_ITERATIONS,
    updatedAt,
  });
  clearFailures();
  return { adminName: name, updatedAt };
}

export async function verifyLocalAdminLock(params: {
  adminName: string;
  password: string;
}): Promise<{ adminName: string; updatedAt: string }> {
  assertNotLockedOut();

  const rawName = params.adminName.trim();
  if (!rawName || !params.password) {
    throw new Error('Please enter both admin name and password.');
  }

  const stored = readStoredLock();
  if (!stored) {
    throw new Error('Admin login is not configured yet. Please complete first-time setup.');
  }

  const saltBytes = hexToBytes(stored.saltHex);
  const expectedHashBytes = hexToBytes(stored.hashHex);
  const actualHashHex = await deriveHashHex(
    params.password,
    saltBytes,
    Number(stored.iterations) || PBKDF2_ITERATIONS
  );
  const actualHashBytes = hexToBytes(actualHashHex);

  const nameMatches = rawName.toLowerCase() === stored.adminName.trim().toLowerCase();
  const hashMatches = constantTimeEqualsBytes(expectedHashBytes, actualHashBytes);

  if (!nameMatches || !hashMatches) {
    recordFailure();
    throw new Error('Invalid admin name or password.');
  }

  clearFailures();
  return { adminName: stored.adminName, updatedAt: stored.updatedAt };
}

export async function changeLocalAdminLock(params: {
  currentPassword: string;
  newAdminName: string;
  newPassword?: string;
}): Promise<{ adminName: string; updatedAt: string }> {
  assertNotLockedOut();

  if (!params.currentPassword) {
    throw new Error('Current password is required.');
  }

  const stored = readStoredLock();
  if (!stored) {
    throw new Error('No admin credentials found. Please complete setup first.');
  }

  const saltBytes = hexToBytes(stored.saltHex);
  const expectedHashBytes = hexToBytes(stored.hashHex);
  const currentHashBytes = hexToBytes(
    await deriveHashHex(
      params.currentPassword,
      saltBytes,
      Number(stored.iterations) || PBKDF2_ITERATIONS
    )
  );
  if (!constantTimeEqualsBytes(expectedHashBytes, currentHashBytes)) {
    recordFailure();
    throw new Error('Current password is incorrect.');
  }

  const nextName = params.newAdminName.trim() || stored.adminName;
  if (nextName.length < MIN_NAME_LENGTH || nextName.length > MAX_NAME_LENGTH) {
    throw new Error(`Admin name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`);
  }

  const wantsPasswordChange = Boolean(params.newPassword && params.newPassword.length > 0);
  if (
    wantsPasswordChange &&
    (params.newPassword!.length < MIN_PASSWORD_LENGTH ||
      params.newPassword!.length > MAX_PASSWORD_LENGTH)
  ) {
    throw new Error(
      `New password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`
    );
  }

  let nextSaltHex = stored.saltHex;
  let nextHashHex = stored.hashHex;
  let nextIterations = Number(stored.iterations) || PBKDF2_ITERATIONS;

  if (wantsPasswordChange) {
    const newSalt = randomSaltBytes();
    nextSaltHex = bytesToHex(newSalt);
    nextHashHex = await deriveHashHex(params.newPassword!, newSalt, PBKDF2_ITERATIONS);
    nextIterations = PBKDF2_ITERATIONS;
  }

  const updatedAt = new Date().toISOString();
  writeStoredLock({
    adminName: nextName,
    saltHex: nextSaltHex,
    hashHex: nextHashHex,
    iterations: nextIterations,
    updatedAt,
  });
  clearFailures();
  return { adminName: nextName, updatedAt };
}
