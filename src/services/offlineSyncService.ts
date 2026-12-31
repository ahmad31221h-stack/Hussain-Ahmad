import { MealLog, MealRequest, WorkerPortalRequest } from '../types/catering';

const LOCAL_PHOTOS_KEY = 'mesapro_local_photos_v1';
const LOCAL_EID_PHOTOS_KEY = 'mesapro_local_eid_photos_v1';
const CACHED_MEAL_REQS_KEY = 'mesapro_cached_meal_requests_v1';
const CACHED_PORTAL_REQS_KEY = 'mesapro_cached_portal_requests_v1';
const CACHED_MEAL_LOGS_KEY = 'mesapro_cached_meal_logs_v1';
const OFFLINE_QUEUE_KEY = 'mesapro_offline_queue_v1';
const MAX_LOCAL_PHOTOS = 40;
const MAX_LOCAL_EID_PHOTOS = 25;
const MAX_CACHED_MEAL_LOGS = 400;

interface PhotoEntry {
  data: string;
  staffId?: string;
  savedAt: number;
}

interface EidPhotoEntry {
  front?: string;
  back?: string;
  staffId?: string;
  savedAt: number;
}

type PhotoMap = Record<string, PhotoEntry>;
type EidPhotoMap = Record<string, EidPhotoEntry>;

export interface QueuedMealRequest {
  kind: 'meal_request';
  id: string;
  /** Firestore payload WITHOUT photoData (photos stay ONLY in localStorage). */
  payload: Record<string, unknown>;
  /** Local preview copy WITHOUT photoData (hydrated from local photo store). */
  localRecord: MealRequest;
  queuedAt: number;
  attempts: number;
}

export interface QueuedPortalRequest {
  kind: 'worker_portal_request';
  id: string;
  payload: Record<string, unknown>;
  localRecord: WorkerPortalRequest;
  queuedAt: number;
  attempts: number;
}

export type OfflineQueueItem = QueuedMealRequest | QueuedPortalRequest;

export interface OfflineSyncState {
  online: boolean;
  pendingCount: number;
  syncing: boolean;
  lastSyncedAt: number | null;
}

// ---------------------------------------------------------------------------
// Local-only profile photos (NEVER sent to Firestore)
// ---------------------------------------------------------------------------
function readPhotoMap(): PhotoMap {
  try {
    const raw = localStorage.getItem(LOCAL_PHOTOS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as PhotoMap;
  } catch {
    return {};
  }
}

function writePhotoMap(map: PhotoMap): boolean {
  try {
    localStorage.setItem(LOCAL_PHOTOS_KEY, JSON.stringify(map));
    return true;
  } catch {
    // Quota hit: prune oldest photos iteratively until it fits
    const entries = Object.entries(map).sort((a, b) => a[1].savedAt - b[1].savedAt);
    while (entries.length > 0) {
      entries.shift();
      try {
        localStorage.setItem(LOCAL_PHOTOS_KEY, JSON.stringify(Object.fromEntries(entries)));
        return true;
      } catch {
        // continue pruning
      }
    }
    return false;
  }
}

export function saveLocalPhoto(requestId: string, dataUrl: string, staffId?: string): void {
  if (!requestId || !dataUrl) return;
  const map = readPhotoMap();
  map[requestId] = {
    data: dataUrl,
    staffId: staffId?.trim().toLowerCase() || undefined,
    savedAt: Date.now(),
  };

  // Enforce soft max count to keep localStorage fast
  const keys = Object.keys(map);
  if (keys.length > MAX_LOCAL_PHOTOS) {
    const sorted = keys.sort((a, b) => (map[a]?.savedAt || 0) - (map[b]?.savedAt || 0));
    for (let i = 0; i < keys.length - MAX_LOCAL_PHOTOS; i++) {
      delete map[sorted[i]];
    }
  }
  writePhotoMap(map);
}

export function getLocalPhoto(requestId: string, staffId?: string): string | undefined {
  const map = readPhotoMap();
  if (requestId && map[requestId]?.data) {
    return map[requestId].data;
  }
  if (staffId) {
    const normalized = staffId.trim().toLowerCase();
    let latest: PhotoEntry | undefined;
    for (const entry of Object.values(map)) {
      if (entry.staffId === normalized && (!latest || entry.savedAt > latest.savedAt)) {
        latest = entry;
      }
    }
    if (latest?.data) return latest.data;
  }
  return undefined;
}

export function deleteLocalPhoto(requestId: string): void {
  if (!requestId) return;
  const map = readPhotoMap();
  if (map[requestId]) {
    delete map[requestId];
    writePhotoMap(map);
  }
}

function readEidPhotoMap(): EidPhotoMap {
  try {
    const raw = localStorage.getItem(LOCAL_EID_PHOTOS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as EidPhotoMap;
  } catch {
    return {};
  }
}

function writeEidPhotoMap(map: EidPhotoMap): boolean {
  try {
    localStorage.setItem(LOCAL_EID_PHOTOS_KEY, JSON.stringify(map));
    return true;
  } catch {
    const entries = Object.entries(map).sort((a, b) => a[1].savedAt - b[1].savedAt);
    while (entries.length > 0) {
      entries.shift();
      try {
        localStorage.setItem(LOCAL_EID_PHOTOS_KEY, JSON.stringify(Object.fromEntries(entries)));
        return true;
      } catch {
        // continue pruning
      }
    }
    return false;
  }
}

export function saveLocalEidPhotos(
  requestId: string,
  front?: string,
  back?: string,
  staffId?: string
): void {
  if (!requestId || (!front && !back)) return;
  const map = readEidPhotoMap();
  map[requestId] = {
    front: front || undefined,
    back: back || undefined,
    staffId: staffId?.trim().toLowerCase() || undefined,
    savedAt: Date.now(),
  };

  const keys = Object.keys(map);
  if (keys.length > MAX_LOCAL_EID_PHOTOS) {
    const sorted = keys.sort((a, b) => (map[a]?.savedAt || 0) - (map[b]?.savedAt || 0));
    for (let i = 0; i < keys.length - MAX_LOCAL_EID_PHOTOS; i++) {
      delete map[sorted[i]];
    }
  }
  writeEidPhotoMap(map);
}

export function getLocalEidPhotos(
  requestId: string,
  staffId?: string
): { front?: string; back?: string } | undefined {
  const map = readEidPhotoMap();
  if (requestId && map[requestId]) {
    return { front: map[requestId].front, back: map[requestId].back };
  }
  if (staffId) {
    const normalized = staffId.trim().toLowerCase();
    let latest: EidPhotoEntry | undefined;
    for (const entry of Object.values(map)) {
      if (entry.staffId === normalized && (!latest || entry.savedAt > latest.savedAt)) {
        latest = entry;
      }
    }
    if (latest) return { front: latest.front, back: latest.back };
  }
  return undefined;
}

export function deleteLocalEidPhotos(requestId: string): void {
  if (!requestId) return;
  const map = readEidPhotoMap();
  if (map[requestId]) {
    delete map[requestId];
    writeEidPhotoMap(map);
  }
}

export function hydrateMealRequestPhoto(req: MealRequest): MealRequest {
  const localPhoto = getLocalPhoto(req.id, req.staffId);
  const localEid = getLocalEidPhotos(req.id, req.staffId);
  if (!localPhoto && !localEid?.front && !localEid?.back) {
    return req;
  }
  return {
    ...req,
    ...(localPhoto ? { photoData: localPhoto } : {}),
    ...(localEid?.front ? { emiratesIdFrontData: localEid.front } : {}),
    ...(localEid?.back ? { emiratesIdBackData: localEid.back } : {}),
  };
}

// ---------------------------------------------------------------------------
// Local cache for offline reads (NEVER stores photoData inside list cache)
// ---------------------------------------------------------------------------
export function readCachedMealRequests(): MealRequest[] {
  try {
    const raw = localStorage.getItem(CACHED_MEAL_REQS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MealRequest[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map(hydrateMealRequestPhoto);
  } catch {
    return [];
  }
}

export function writeCachedMealRequests(items: MealRequest[]): void {
  try {
    // Strip all photo data before caching the list (photos live only in dedicated local stores)
    const stripped = items
      .slice(0, 200)
      .map(
        ({ photoData: _p, emiratesIdFrontData: _f, emiratesIdBackData: _b, ...rest }) => rest
      );
    localStorage.setItem(CACHED_MEAL_REQS_KEY, JSON.stringify(stripped));
  } catch {
    // ignore storage quota errors
  }
}

export function prependCachedMealRequest(record: MealRequest): void {
  const existing = readCachedMealRequests().filter((item) => item.id !== record.id);
  writeCachedMealRequests([record, ...existing]);
  emitState();
}

export function updateCachedMealRequestStatus(
  id: string,
  status: MealRequest['status'],
  adminNotes?: string
): MealRequest[] {
  const next = readCachedMealRequests().map((item) =>
    item.id === id
      ? {
          ...item,
          status,
          ...(adminNotes !== undefined ? { adminNotes: adminNotes.trim().slice(0, 400) } : {}),
        }
      : item
  );
  writeCachedMealRequests(next);
  emitState();
  return next;
}

export function readCachedPortalRequests(): WorkerPortalRequest[] {
  try {
    const raw = localStorage.getItem(CACHED_PORTAL_REQS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as WorkerPortalRequest[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeCachedPortalRequests(items: WorkerPortalRequest[]): void {
  try {
    localStorage.setItem(CACHED_PORTAL_REQS_KEY, JSON.stringify(items.slice(0, 200)));
  } catch {
    // ignore storage quota errors
  }
}

export function prependCachedPortalRequest(record: WorkerPortalRequest): void {
  const existing = readCachedPortalRequests().filter((item) => item.id !== record.id);
  writeCachedPortalRequests([record, ...existing]);
  emitState();
}

export function readCachedMealLogs(): MealLog[] {
  try {
    const raw = localStorage.getItem(CACHED_MEAL_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MealLog[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeCachedMealLogs(logs: MealLog[]): void {
  try {
    const clean = logs.slice(0, MAX_CACHED_MEAL_LOGS).map(({ servedAt: _s, ...rest }) => rest);
    localStorage.setItem(CACHED_MEAL_LOGS_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage quota errors
  }
}

export function mergeCachedMealLogs(incoming: MealLog[]): void {
  if (!incoming || incoming.length === 0) return;
  const map = new Map<string, MealLog>();
  for (const log of incoming) {
    if (log.id) map.set(log.id, log);
  }
  for (const old of readCachedMealLogs()) {
    if (old.id && !map.has(old.id)) map.set(old.id, old);
  }
  const merged = Array.from(map.values()).sort((a, b) =>
    (b.dateKey || '').localeCompare(a.dateKey || '')
  );
  writeCachedMealLogs(merged);
}

export function prependCachedMealLog(log: MealLog): void {
  if (!log.id) return;
  mergeCachedMealLogs([log]);
}

// ---------------------------------------------------------------------------
// Offline Outbox Queue + Auto-Sync Engine
// ---------------------------------------------------------------------------
function readQueue(): OfflineQueueItem[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OfflineQueueItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(items: OfflineQueueItem[]): void {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function withNetworkTimeout<T>(promise: Promise<T>, ms = 6000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('network-timeout'));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function isOfflineNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    msg.includes('offline') ||
    msg.includes('unavailable') ||
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('aborted') ||
    msg.includes('cancelled') ||
    msg.includes('net::err') ||
    msg.includes('transport errored') ||
    msg.includes('deadline-exceeded')
  );
}

type StateListener = (state: OfflineSyncState) => void;
const listeners = new Set<StateListener>();
let syncing = false;
let lastSyncedAt: number | null = null;
let lastFlushAttemptAt = 0;

let syncMealFn: ((item: QueuedMealRequest) => Promise<void>) | null = null;
let syncPortalFn: ((item: QueuedPortalRequest) => Promise<void>) | null = null;

export function registerQueueSyncHandlers(handlers: {
  syncMealRequest: (item: QueuedMealRequest) => Promise<void>;
  syncPortalRequest: (item: QueuedPortalRequest) => Promise<void>;
}): void {
  syncMealFn = handlers.syncMealRequest;
  syncPortalFn = handlers.syncPortalRequest;
}

export function getOfflineSyncState(): OfflineSyncState {
  return {
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    pendingCount: readQueue().length,
    syncing,
    lastSyncedAt,
  };
}

function emitState(): void {
  const snapshot = getOfflineSyncState();
  listeners.forEach((cb) => cb(snapshot));
}

export function subscribeOfflineState(cb: StateListener): () => void {
  listeners.add(cb);
  cb(getOfflineSyncState());
  return () => {
    listeners.delete(cb);
  };
}

export function enqueueOfflineItem(item: OfflineQueueItem): void {
  const queue = readQueue().filter((q) => q.id !== item.id);
  queue.push(item);
  writeQueue(queue);
  emitState();
}

export function getPendingLocalMealRequests(): MealRequest[] {
  return readQueue()
    .filter((q): q is QueuedMealRequest => q.kind === 'meal_request')
    .sort((a, b) => b.queuedAt - a.queuedAt)
    .map((q) => hydrateMealRequestPhoto(q.localRecord));
}

export function getPendingLocalPortalRequests(): WorkerPortalRequest[] {
  return readQueue()
    .filter((q): q is QueuedPortalRequest => q.kind === 'worker_portal_request')
    .sort((a, b) => b.queuedAt - a.queuedAt)
    .map((q) => q.localRecord);
}

export function mergeMealRequestsWithQueue(remote: MealRequest[]): MealRequest[] {
  const pending = getPendingLocalMealRequests();
  const seen = new Set<string>();
  const merged: MealRequest[] = [];
  for (const p of pending) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      merged.push(p);
    }
  }
  for (const r of remote) {
    if (!seen.has(r.id)) {
      seen.add(r.id);
      merged.push(hydrateMealRequestPhoto(r));
    }
  }
  return merged;
}

export function mergePortalRequestsWithQueue(
  remote: WorkerPortalRequest[]
): WorkerPortalRequest[] {
  const pending = getPendingLocalPortalRequests();
  const seen = new Set<string>();
  const merged: WorkerPortalRequest[] = [];
  for (const p of pending) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      merged.push(p);
    }
  }
  for (const r of remote) {
    if (!seen.has(r.id)) {
      seen.add(r.id);
      merged.push(r);
    }
  }
  return merged;
}

export function getPendingIdSet(): Set<string> {
  return new Set(readQueue().map((q) => q.id));
}

export function isPendingOffline(id: string): boolean {
  if (!id) return false;
  return readQueue().some((q) => q.id === id);
}

export async function flushOfflineQueue(options?: { force?: boolean }): Promise<number> {
  if (syncing) return 0;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    emitState();
    return 0;
  }
  const now = Date.now();
  if (!options?.force && now - lastFlushAttemptAt < 4000) return 0;

  const queue = readQueue();
  if (queue.length === 0) {
    emitState();
    return 0;
  }

  syncing = true;
  lastFlushAttemptAt = now;
  emitState();

  let syncedCount = 0;
  const remaining: OfflineQueueItem[] = [];

  for (const item of queue) {
    try {
      if (item.kind === 'meal_request' && syncMealFn) {
        await syncMealFn(item);
        syncedCount += 1;
      } else if (item.kind === 'worker_portal_request' && syncPortalFn) {
        await syncPortalFn(item);
        syncedCount += 1;
      } else {
        remaining.push(item);
      }
    } catch (err) {
      if (isOfflineNetworkError(err)) {
        // Still offline — keep this and the rest for later
        remaining.push({ ...item, attempts: item.attempts + 1 });
      } else {
        // Non-network rejection (e.g., validation/rules) — stop retrying after 3 attempts
        if (item.attempts < 2) {
          remaining.push({ ...item, attempts: item.attempts + 1 });
        } else {
          console.error('Dropping unsyncable offline queue item:', item.id, err);
        }
      }
    }
  }

  writeQueue(remaining);
  syncing = false;
  if (syncedCount > 0) {
    lastSyncedAt = Date.now();
  }
  emitState();
  return syncedCount;
}

let autoListenersBound = false;

export function startOfflineAutoSync(): void {
  if (autoListenersBound || typeof window === 'undefined') return;
  autoListenersBound = true;

  const triggerSync = () => {
    emitState();
    if (navigator.onLine) {
      void flushOfflineQueue();
    }
  };

  window.addEventListener('online', () => {
    emitState();
    void flushOfflineQueue({ force: true });
  });
  window.addEventListener('offline', () => emitState());
  window.addEventListener('focus', triggerSync);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') triggerSync();
  });

  // Throttled scroll sync so admins pulling/scrolling while online immediately sync queued local data
  let lastScrollSync = 0;
  window.addEventListener(
    'scroll',
    () => {
      const now = Date.now();
      if (now - lastScrollSync > 12000 && navigator.onLine && readQueue().length > 0) {
        lastScrollSync = now;
        void flushOfflineQueue();
      }
    },
    { passive: true }
  );

  // Lightweight auto-retry only while queued items remain (zero overhead when empty)
  window.setInterval(() => {
    if (navigator.onLine && readQueue().length > 0) {
      void flushOfflineQueue();
    }
  }, 15000);

  // Initial sync attempt on boot
  if (navigator.onLine && readQueue().length > 0) {
    window.setTimeout(() => void flushOfflineQueue({ force: true }), 1500);
  }
}
