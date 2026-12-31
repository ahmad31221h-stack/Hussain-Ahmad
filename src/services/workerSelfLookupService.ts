import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { MealLog, MealRequest, Worker, WorkerPortalRequest } from '../types/catering';
import {
  mergeCachedMealLogs,
  readCachedMealLogs,
  readCachedMealRequests,
  readCachedPortalRequests,
} from './offlineSyncService';

export interface WorkerSelfInfoResult {
  staffId: string;
  workerProfile: Worker | null;
  mealRequests: MealRequest[];
  portalRequests: WorkerPortalRequest[];
  source: 'cloud_and_device' | 'device';
}

export interface WorkerMealPickupResult {
  staffId: string;
  logs: MealLog[];
  source: 'cloud_and_device' | 'device';
  requiresAdminHint: boolean;
}

function normalizeId(raw: string): string {
  return raw.trim().toLowerCase();
}

function matchesPhoneDigits(phoneValue: string | undefined, phoneFilterDigits: string): boolean {
  if (!phoneFilterDigits) return true;
  const normalizedPhone = String(phoneValue || '').replace(/\D+/g, '');
  if (!normalizedPhone) return false;
  return normalizedPhone.includes(phoneFilterDigits) || normalizedPhone.endsWith(phoneFilterDigits);
}

function hasVerifiedSignedInUser(): boolean {
  const user = auth.currentUser;
  return Boolean(user && user.emailVerified);
}

export async function lookupWorkerSelfInfo(
  rawStaffId: string,
  rawPhoneFilter = ''
): Promise<WorkerSelfInfoResult> {
  const staffIdTrimmed = rawStaffId.trim();
  const normalized = normalizeId(staffIdTrimmed);
  const phoneFilterDigits = rawPhoneFilter.replace(/\D+/g, '');

  const localMealReqs = readCachedMealRequests().filter(
    (r) =>
      normalizeId(r.staffId) === normalized &&
      matchesPhoneDigits(r.phone, phoneFilterDigits)
  );
  const localPortalReqs = readCachedPortalRequests().filter(
    (r) =>
      normalizeId(r.staffId) === normalized &&
      matchesPhoneDigits(r.phone, phoneFilterDigits)
  );

  let workerProfile: Worker | null = null;
  let cloudMealReqs: MealRequest[] = [];
  let source: 'cloud_and_device' | 'device' = 'device';

  // Only query Firestore when a verified user session exists (respects strict firestore.rules).
  if (hasVerifiedSignedInUser() && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const workerSnap = await getDocs(
        query(collection(db, 'workers'), where('employeeId', '==', staffIdTrimmed), limit(5))
      );
      if (!workerSnap.empty) {
        const matched = workerSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Worker, 'id'>) }))
          .find((w) => matchesPhoneDigits(w.phone, phoneFilterDigits));
        if (matched) {
          workerProfile = matched;
        }
      }

      const reqSnap = await getDocs(
        query(collection(db, 'mealRequests'), where('staffId', '==', staffIdTrimmed), limit(25))
      );
      if (!reqSnap.empty) {
        cloudMealReqs = reqSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MealRequest, 'id'>) }))
          .filter((r) => matchesPhoneDigits(r.phone, phoneFilterDigits));
      }
      source = 'cloud_and_device';
    } catch {
      // Silently fall back to device records if permissions or network block cloud reads.
    }
  }

  const reqMap = new Map<string, MealRequest>();
  for (const r of localMealReqs) reqMap.set(r.id, r);
  for (const r of cloudMealReqs) {
    const existing = reqMap.get(r.id);
    reqMap.set(r.id, existing ? { ...r, photoData: existing.photoData, emiratesIdFrontData: existing.emiratesIdFrontData, emiratesIdBackData: existing.emiratesIdBackData } : r);
  }

  const mergedMealReqs = Array.from(reqMap.values()).sort((a, b) =>
    (b.submittedDate || '').localeCompare(a.submittedDate || '')
  );

  return {
    staffId: staffIdTrimmed,
    workerProfile,
    mealRequests: mergedMealReqs,
    portalRequests: localPortalReqs.sort((a, b) =>
      (b.submittedDate || '').localeCompare(a.submittedDate || '')
    ),
    source,
  };
}

export async function lookupWorkerMealPickups(
  rawStaffId: string
): Promise<WorkerMealPickupResult> {
  const staffIdTrimmed = rawStaffId.trim();
  const normalized = normalizeId(staffIdTrimmed);

  const localLogs = readCachedMealLogs().filter(
    (log) => normalizeId(log.employeeId) === normalized
  );

  let cloudLogs: MealLog[] = [];
  let source: 'cloud_and_device' | 'device' = 'device';
  let verifiedOnline = false;

  if (hasVerifiedSignedInUser() && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const snap = await getDocs(
        query(collection(db, 'mealLogs'), where('employeeId', '==', staffIdTrimmed), limit(120))
      );
      cloudLogs = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<MealLog, 'id'>),
      }));
      if (cloudLogs.length > 0) {
        mergeCachedMealLogs(cloudLogs);
      }
      source = 'cloud_and_device';
      verifiedOnline = true;
    } catch {
      // Silently fall back to device cache when unauthenticated or offline.
    }
  }

  const logMap = new Map<string, MealLog>();
  for (const log of localLogs) {
    if (log.id) logMap.set(log.id, log);
  }
  for (const log of cloudLogs) {
    if (log.id) logMap.set(log.id, log);
  }

  const mergedLogs = Array.from(logMap.values()).sort((a, b) => {
    const dateDiff = (b.dateKey || '').localeCompare(a.dateKey || '');
    if (dateDiff !== 0) return dateDiff;
    const order = { dinner: 3, lunch: 2, breakfast: 1 };
    return (order[b.mealType] || 0) - (order[a.mealType] || 0);
  });

  return {
    staffId: staffIdTrimmed,
    logs: mergedLogs,
    source,
    requiresAdminHint: !verifiedOnline && mergedLogs.length === 0,
  };
}
