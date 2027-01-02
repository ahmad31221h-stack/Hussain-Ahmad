import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { todayKey } from '../lib/imageUtils';
import {
  DEFAULT_KITCHEN_RULES_TEXT,
  DEFAULT_KITCHEN_RULES_TITLE,
  KitchenConfig,
  MealRequest,
  MealRequestStatus,
  MealRequestType,
  STARTER_BUILDING_OPTIONS,
  STARTER_ROOM_OPTIONS,
  STARTER_WORK_LOCATIONS,
} from '../types/catering';
import {
  deleteLocalEidPhotos,
  deleteLocalPhoto,
  enqueueOfflineItem,
  hydrateMealRequestPhoto,
  isOfflineNetworkError,
  mergeMealRequestsWithQueue,
  prependCachedMealRequest,
  QueuedMealRequest,
  saveLocalEidPhotos,
  saveLocalPhoto,
  withNetworkTimeout,
  writeCachedMealRequests,
} from './offlineSyncService';

const KITCHEN_CONFIG_REF = () => doc(db, 'settings', 'kitchen');
const KITCHEN_CONFIG_CACHE_KEY = 'mesapro_kitchen_config_v1';

export function sanitizeKitchenConfig(raw: Partial<KitchenConfig>): KitchenConfig {
  const num = (v: unknown) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(5000, Number(n.toFixed(2)));
  };

  const cleanList = (arr: unknown, maxLen = 60, maxItems = 60) =>
    Array.isArray(arr)
      ? arr
          .map((x) => String(x || '').trim().slice(0, maxLen))
          .filter(Boolean)
          .filter(
            (v, idx, list) =>
              list.findIndex((o) => o.toLowerCase() === v.toLowerCase()) === idx
          )
          .slice(0, maxItems)
      : [];

  const locations = cleanList(raw.workLocations, 80, 50);
  const buildingOptions =
    raw.buildingOptions !== undefined ? cleanList(raw.buildingOptions, 60, 60) : undefined;
  const roomOptions =
    raw.roomOptions !== undefined ? cleanList(raw.roomOptions, 40, 80) : undefined;

  const result: KitchenConfig = {
    companyName:
      String(raw.companyName || '').trim().slice(0, 120) || 'AL WAFA STER',
    companySubtitle:
      String(raw.companySubtitle || '').trim().slice(0, 160) ||
      'Cleaning & Security Services LLC',
    tagline:
      String(raw.tagline || '').trim().slice(0, 140) ||
      'Together for a Healthier Workplace',
    formTitle:
      String(raw.formTitle || '').trim().slice(0, 120) ||
      'Kitchen Meal Request Form',
    currency: String(raw.currency || '').trim().slice(0, 10) || 'AED',
    breakfastPriceAed: num(raw.breakfastPriceAed),
    lunchPriceAed: num(raw.lunchPriceAed),
    dinnerPriceAed: num(raw.dinnerPriceAed),
    workLocations: locations,
    formEnabled: Boolean(raw.formEnabled ?? true),
    declarationText:
      String(raw.declarationText || '').trim().slice(0, 400) ||
      'I hereby request to start taking meals from the kitchen from the above date.',
  };

  if (buildingOptions !== undefined) {
    result.buildingOptions = buildingOptions;
  }
  if (roomOptions !== undefined) {
    result.roomOptions = roomOptions;
  }
  if (raw.emiratesIdRequired !== undefined) {
    result.emiratesIdRequired = Boolean(raw.emiratesIdRequired);
  }
  if (raw.companyNameRequired !== undefined) {
    result.companyNameRequired = Boolean(raw.companyNameRequired);
  }
  if (raw.emiratesIdPhotoVisible !== undefined) {
    result.emiratesIdPhotoVisible = Boolean(raw.emiratesIdPhotoVisible);
  }
  if (raw.emiratesIdPhotoRequired !== undefined) {
    result.emiratesIdPhotoRequired = Boolean(raw.emiratesIdPhotoRequired);
  }
  if (raw.rulesEnabled !== undefined) {
    result.rulesEnabled = Boolean(raw.rulesEnabled);
  }
  if (raw.rulesTitle !== undefined) {
    result.rulesTitle = String(raw.rulesTitle || '').trim().slice(0, 120);
  }
  if (raw.rulesText !== undefined) {
    result.rulesText = String(raw.rulesText || '').replace(/\r\n/g, '\n').slice(0, 2000);
  }
  return result;
}

export function readCachedKitchenConfig(): KitchenConfig | null {
  try {
    const raw = localStorage.getItem(KITCHEN_CONFIG_CACHE_KEY);
    if (!raw) return null;
    return sanitizeKitchenConfig(JSON.parse(raw) as Partial<KitchenConfig>);
  } catch {
    return null;
  }
}

export function writeCachedKitchenConfig(config: KitchenConfig | null): void {
  try {
    if (!config) {
      localStorage.removeItem(KITCHEN_CONFIG_CACHE_KEY);
      return;
    }
    localStorage.setItem(
      KITCHEN_CONFIG_CACHE_KEY,
      JSON.stringify(sanitizeKitchenConfig(config))
    );
  } catch {
    // ignore storage errors
  }
}

export async function getKitchenConfig(): Promise<KitchenConfig | null> {
  try {
    const snap = await getDoc(KITCHEN_CONFIG_REF());
    if (!snap.exists()) return readCachedKitchenConfig();
    const clean = sanitizeKitchenConfig(snap.data() as Partial<KitchenConfig>);
    writeCachedKitchenConfig(clean);
    return clean;
  } catch {
    return readCachedKitchenConfig();
  }
}

export function subscribeKitchenConfig(
  onUpdate: (config: KitchenConfig | null) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    KITCHEN_CONFIG_REF(),
    (snap) => {
      if (!snap.exists()) {
        // Never wipe cached config when offline / empty cache snapshot
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          onUpdate(readCachedKitchenConfig());
        } else {
          onUpdate(null);
        }
      } else {
        const clean = sanitizeKitchenConfig(snap.data() as Partial<KitchenConfig>);
        writeCachedKitchenConfig(clean);
        onUpdate(clean);
      }
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveKitchenConfig(input: Partial<KitchenConfig>): Promise<KitchenConfig> {
  const clean = sanitizeKitchenConfig(input);
  writeCachedKitchenConfig(clean);
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    // Firestore persistentLocalCache queues the write automatically; return saved config right away
    void setDoc(KITCHEN_CONFIG_REF(), {
      ...clean,
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);
    return clean;
  }
  try {
    await withNetworkTimeout(
      setDoc(KITCHEN_CONFIG_REF(), {
        ...clean,
        updatedAt: serverTimestamp(),
      }),
      6000
    );
    return clean;
  } catch (error) {
    if (isOfflineNetworkError(error)) {
      return clean;
    }
    handleFirestoreError(error, OperationType.WRITE, 'settings/kitchen');
  }
}

export const DEFAULT_KITCHEN_CONFIG: KitchenConfig = {
  companyName: 'AL WAFA STER',
  companySubtitle: 'Cleaning & Security Services LLC',
  tagline: 'Together for a Healthier Workplace',
  formTitle: 'Kitchen Meal Request Form',
  currency: 'AED',
  breakfastPriceAed: 0,
  lunchPriceAed: 0,
  dinnerPriceAed: 0,
  workLocations: [...STARTER_WORK_LOCATIONS],
  buildingOptions: [...STARTER_BUILDING_OPTIONS],
  roomOptions: [...STARTER_ROOM_OPTIONS],
  emiratesIdRequired: false,
  companyNameRequired: false,
  emiratesIdPhotoVisible: true,
  emiratesIdPhotoRequired: false,
  rulesEnabled: true,
  rulesTitle: DEFAULT_KITCHEN_RULES_TITLE,
  rulesText: DEFAULT_KITCHEN_RULES_TEXT,
  formEnabled: true,
  declarationText:
    'I hereby request to start taking meals from the kitchen from the above date.',
};

/**
 * Ensures settings/kitchen exists on a brand-new Firebase project so
 * firestore.rules `matchesLiveKitchenConfig` allows public meal request
 * submissions immediately without requiring manual first-time save.
 * Never overwrites an existing document.
 */
export async function ensureKitchenConfigInitialized(): Promise<KitchenConfig | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  try {
    const snap = await withNetworkTimeout(getDocFromServer(KITCHEN_CONFIG_REF()), 5000);
    if (snap.exists()) {
      const existing = sanitizeKitchenConfig(snap.data() as Partial<KitchenConfig>);
      writeCachedKitchenConfig(existing);
      return existing;
    }
    return await saveKitchenConfig(DEFAULT_KITCHEN_CONFIG);
  } catch {
    return null;
  }
}

export function calculateMealTotal(
  selection: { breakfast: boolean; lunch: boolean; dinner: boolean },
  prices: { breakfastPriceAed: number; lunchPriceAed: number; dinnerPriceAed: number }
): number {
  const total =
    (selection.breakfast ? Number(prices.breakfastPriceAed || 0) : 0) +
    (selection.lunch ? Number(prices.lunchPriceAed || 0) : 0) +
    (selection.dinner ? Number(prices.dinnerPriceAed || 0) : 0);
  return Number(total.toFixed(2));
}

export interface SubmitMealRequestInput {
  employeeName: string;
  nationality?: string;
  phone: string;
  staffId: string;
  emiratesId?: string;
  companyName?: string;
  location: string;
  otherLocation?: string;
  buildingFlat: string;
  roomNumber: string;
  startDate: string;
  endDate?: string;
  requestType: MealRequestType;
  otherRequestDetails?: string;
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  declarationAccepted: boolean;
  photoData?: string;
  emiratesIdFrontData?: string;
  emiratesIdBackData?: string;
  config: KitchenConfig;
}

export async function submitMealRequest(input: SubmitMealRequestInput): Promise<MealRequest> {
  const rand = Math.random().toString(36).slice(2, 7);
  const requestId = `req_${Date.now().toString(36)}_${rand}`;
  const path = `mealRequests/${requestId}`;

  // Fetch live settings/kitchen right before submit when online so prices & required flags always match Firestore rules.
  let effectiveConfig = input.config;
  const isOnline = typeof navigator === 'undefined' || navigator.onLine;
  if (isOnline) {
    try {
      const liveSnap = await withNetworkTimeout(getDocFromServer(KITCHEN_CONFIG_REF()), 4000);
      if (liveSnap.exists()) {
        const liveCfg = sanitizeKitchenConfig(liveSnap.data() as Partial<KitchenConfig>);
        effectiveConfig = liveCfg;
        writeCachedKitchenConfig(liveCfg);
      }
    } catch {
      // Fallback to cached/passed config when server fetch times out or client is offline
    }
  }

  if (!effectiveConfig.formEnabled) {
    throw new Error('This form is temporarily paused by the administrator.');
  }
  if (effectiveConfig.emiratesIdRequired && !input.emiratesId?.trim()) {
    throw new Error('Please enter your Emirates ID number (required by Admin).');
  }
  if (effectiveConfig.companyNameRequired && !input.companyName?.trim()) {
    throw new Error('Please enter your Company Name (required by Admin).');
  }

  const breakfastPriceAed = Number(effectiveConfig.breakfastPriceAed || 0);
  const lunchPriceAed = Number(effectiveConfig.lunchPriceAed || 0);
  const dinnerPriceAed = Number(effectiveConfig.dinnerPriceAed || 0);
  const totalAmountAed = calculateMealTotal(
    { breakfast: input.breakfast, lunch: input.lunch, dinner: input.dinner },
    { breakfastPriceAed, lunchPriceAed, dinnerPriceAed }
  );
  const submittedDate = todayKey();

  const payload: Record<string, unknown> = {
    employeeName: input.employeeName.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 30),
    staffId: input.staffId.trim().slice(0, 40),
    location: input.location.trim().slice(0, 120),
    buildingFlat: input.buildingFlat.trim().slice(0, 80),
    roomNumber: input.roomNumber.trim().slice(0, 40),
    startDate: input.startDate.trim().slice(0, 10),
    requestType: input.requestType,
    breakfast: Boolean(input.breakfast),
    lunch: Boolean(input.lunch),
    dinner: Boolean(input.dinner),
    breakfastPriceAed,
    lunchPriceAed,
    dinnerPriceAed,
    totalAmountAed,
    declarationAccepted: true,
    status: 'pending' as MealRequestStatus,
    submittedDate,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.nationality?.trim()) {
    payload.nationality = input.nationality.trim().slice(0, 60);
  }
  if (input.emiratesId?.trim()) {
    payload.emiratesId = input.emiratesId.trim().slice(0, 24);
  }
  if (input.companyName?.trim()) {
    payload.companyName = input.companyName.trim().slice(0, 120);
  }
  if (input.endDate?.trim()) {
    payload.endDate = input.endDate.trim().slice(0, 10);
  }
  if (input.otherLocation?.trim()) {
    payload.otherLocation = input.otherLocation.trim().slice(0, 120);
  }
  if (input.otherRequestDetails?.trim()) {
    payload.otherRequestDetails = input.otherRequestDetails.trim().slice(0, 300);
  }
  // Profile picture & Emirates ID photos are saved ONLY in localStorage (never sent to Firestore).
  if (input.photoData && input.photoData.length <= 250000) {
    saveLocalPhoto(requestId, input.photoData, input.staffId);
  }
  const safeFront =
    input.emiratesIdFrontData && input.emiratesIdFrontData.length <= 260000
      ? input.emiratesIdFrontData
      : undefined;
  const safeBack =
    input.emiratesIdBackData && input.emiratesIdBackData.length <= 260000
      ? input.emiratesIdBackData
      : undefined;
  if (safeFront || safeBack) {
    saveLocalEidPhotos(requestId, safeFront, safeBack, input.staffId);
  }

  const localRecord: MealRequest = {
    id: requestId,
    employeeName: String(payload.employeeName),
    nationality: payload.nationality ? String(payload.nationality) : undefined,
    phone: String(payload.phone),
    staffId: String(payload.staffId),
    emiratesId: payload.emiratesId ? String(payload.emiratesId) : undefined,
    companyName: payload.companyName ? String(payload.companyName) : undefined,
    location: String(payload.location),
    otherLocation: payload.otherLocation ? String(payload.otherLocation) : undefined,
    buildingFlat: String(payload.buildingFlat),
    roomNumber: String(payload.roomNumber),
    startDate: String(payload.startDate),
    endDate: payload.endDate ? String(payload.endDate) : undefined,
    requestType: input.requestType,
    otherRequestDetails: payload.otherRequestDetails
      ? String(payload.otherRequestDetails)
      : undefined,
    breakfast: Boolean(payload.breakfast),
    lunch: Boolean(payload.lunch),
    dinner: Boolean(payload.dinner),
    breakfastPriceAed,
    lunchPriceAed,
    dinnerPriceAed,
    totalAmountAed,
    declarationAccepted: true,
    status: 'pending',
    submittedDate,
  };

  const queueForSync = () => {
    const { createdAt: _c, updatedAt: _u, ...serializable } = payload;
    enqueueOfflineItem({
      kind: 'meal_request',
      id: requestId,
      payload: serializable,
      localRecord,
      queuedAt: Date.now(),
      attempts: 0,
    });
  };

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    queueForSync();
    const hydrated = hydrateMealRequestPhoto(localRecord);
    prependCachedMealRequest(hydrated);
    return hydrated;
  }

  try {
    await withNetworkTimeout(setDoc(doc(db, 'mealRequests', requestId), payload), 6000);
    const hydrated = hydrateMealRequestPhoto(localRecord);
    prependCachedMealRequest(hydrated);
    return hydrated;
  } catch (error) {
    if (isOfflineNetworkError(error)) {
      queueForSync();
      const hydrated = hydrateMealRequestPhoto(localRecord);
      prependCachedMealRequest(hydrated);
      return hydrated;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncSingleMealRequest(item: QueuedMealRequest): Promise<void> {
  // Ensure photos are never sent to Firestore even during queued sync
  const {
    photoData: _p,
    emiratesIdFrontData: _f,
    emiratesIdBackData: _b,
    ...cleanPayload
  } = item.payload;
  await withNetworkTimeout(
    setDoc(doc(db, 'mealRequests', item.id), {
      ...cleanPayload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
    6000
  );
}

export async function listMealRequests(limitCount = 300): Promise<MealRequest[]> {
  try {
    const q = query(
      collection(db, 'mealRequests'),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MealRequest, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'mealRequests');
  }
}

export function subscribeMealRequests(
  onUpdate: (items: MealRequest[]) => void,
  onError?: (err: unknown) => void,
  limitCount = 300
): () => void {
  const q = query(
    collection(db, 'mealRequests'),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snap) => {
      const remote = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<MealRequest, 'id'>),
      }));
      writeCachedMealRequests(remote);
      onUpdate(mergeMealRequestsWithQueue(remote));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export interface UpdateMealRequestInput {
  employeeName: string;
  nationality?: string;
  phone: string;
  staffId: string;
  emiratesId?: string;
  companyName?: string;
  location: string;
  otherLocation?: string;
  buildingFlat: string;
  roomNumber: string;
  startDate: string;
  endDate?: string;
  requestType: MealRequestType;
  otherRequestDetails?: string;
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  breakfastPriceAed: number;
  lunchPriceAed: number;
  dinnerPriceAed: number;
  status: MealRequestStatus;
  adminNotes?: string;
}

export async function updateMealRequest(
  id: string,
  input: UpdateMealRequestInput
): Promise<void> {
  const path = `mealRequests/${id}`;
  const totalAmountAed = calculateMealTotal(
    { breakfast: input.breakfast, lunch: input.lunch, dinner: input.dinner },
    {
      breakfastPriceAed: input.breakfastPriceAed,
      lunchPriceAed: input.lunchPriceAed,
      dinnerPriceAed: input.dinnerPriceAed,
    }
  );

  try {
    await updateDoc(doc(db, 'mealRequests', id), {
      employeeName: input.employeeName.trim().slice(0, 120),
      nationality: (input.nationality || '').trim().slice(0, 60),
      phone: input.phone.trim().slice(0, 30),
      staffId: input.staffId.trim().slice(0, 40),
      emiratesId: (input.emiratesId || '').trim().slice(0, 24),
      companyName: (input.companyName || '').trim().slice(0, 120),
      location: input.location.trim().slice(0, 120),
      otherLocation: (input.otherLocation || '').trim().slice(0, 120),
      buildingFlat: input.buildingFlat.trim().slice(0, 80),
      roomNumber: input.roomNumber.trim().slice(0, 40),
      startDate: input.startDate.trim().slice(0, 10),
      endDate: (input.endDate || '').trim().slice(0, 10),
      requestType: input.requestType,
      otherRequestDetails: (input.otherRequestDetails || '').trim().slice(0, 300),
      breakfast: Boolean(input.breakfast),
      lunch: Boolean(input.lunch),
      dinner: Boolean(input.dinner),
      breakfastPriceAed: Number(input.breakfastPriceAed || 0),
      lunchPriceAed: Number(input.lunchPriceAed || 0),
      dinnerPriceAed: Number(input.dinnerPriceAed || 0),
      totalAmountAed,
      status: input.status,
      adminNotes: (input.adminNotes || '').trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMealRequest(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'mealRequests', id));
    deleteLocalPhoto(id);
    deleteLocalEidPhotos(id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `mealRequests/${id}`);
  }
}
