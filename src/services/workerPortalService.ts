import {
  collection,
  deleteDoc,
  doc,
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
  WorkerPortalRequest,
  WorkerPortalRequestStatus,
  WorkerPortalRequestType,
} from '../types/catering';
import {
  readCachedKitchenConfig,
  writeCachedKitchenConfig,
} from './kitchenRequestService';
import {
  enqueueOfflineItem,
  isOfflineNetworkError,
  mergePortalRequestsWithQueue,
  prependCachedPortalRequest,
  QueuedPortalRequest,
  withNetworkTimeout,
  writeCachedPortalRequests,
} from './offlineSyncService';

export { readCachedKitchenConfig, writeCachedKitchenConfig };

export interface SubmitWorkerPortalRequestInput {
  type: WorkerPortalRequestType;
  employeeName: string;
  staffId: string;
  phone: string;
  breakfast?: boolean;
  lunch?: boolean;
  dinner?: boolean;
  effectiveDate?: string;
  returnDate?: string;
  category?: string;
  message?: string;
}

export async function submitWorkerPortalRequest(
  input: SubmitWorkerPortalRequestInput
): Promise<WorkerPortalRequest> {
  const rand = Math.random().toString(36).slice(2, 7);
  const requestId = `wr_${Date.now().toString(36)}_${rand}`;
  const path = `workerRequests/${requestId}`;
  const submittedDate = todayKey();

  const payload: Record<string, unknown> = {
    type: input.type,
    employeeName: input.employeeName.trim().slice(0, 120),
    staffId: input.staffId.trim().slice(0, 40),
    phone: input.phone.trim().slice(0, 30),
    status: 'pending' as WorkerPortalRequestStatus,
    submittedDate,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.type === 'pause_meal' || input.type === 'restart_meal') {
    payload.breakfast = Boolean(input.breakfast);
    payload.lunch = Boolean(input.lunch);
    payload.dinner = Boolean(input.dinner);
    if (input.effectiveDate?.trim()) {
      payload.effectiveDate = input.effectiveDate.trim().slice(0, 10);
    }
    if (input.type === 'pause_meal' && input.returnDate?.trim()) {
      payload.returnDate = input.returnDate.trim().slice(0, 10);
    }
  }

  if (input.category?.trim()) {
    payload.category = input.category.trim().slice(0, 60);
  }
  if (input.message?.trim()) {
    payload.message = input.message.trim().slice(0, 600);
  }

  const localRecord: WorkerPortalRequest = {
    id: requestId,
    type: input.type,
    employeeName: String(payload.employeeName),
    staffId: String(payload.staffId),
    phone: String(payload.phone),
    breakfast: payload.breakfast !== undefined ? Boolean(payload.breakfast) : undefined,
    lunch: payload.lunch !== undefined ? Boolean(payload.lunch) : undefined,
    dinner: payload.dinner !== undefined ? Boolean(payload.dinner) : undefined,
    effectiveDate: payload.effectiveDate ? String(payload.effectiveDate) : undefined,
    returnDate: payload.returnDate ? String(payload.returnDate) : undefined,
    category: payload.category ? String(payload.category) : undefined,
    message: payload.message ? String(payload.message) : undefined,
    status: 'pending',
    submittedDate,
  };

  const queueForSync = () => {
    const { createdAt: _c, updatedAt: _u, ...serializable } = payload;
    prependCachedPortalRequest(localRecord);
    enqueueOfflineItem({
      kind: 'worker_portal_request',
      id: requestId,
      payload: serializable,
      localRecord,
      queuedAt: Date.now(),
      attempts: 0,
    });
  };

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    queueForSync();
    return localRecord;
  }

  try {
    await withNetworkTimeout(setDoc(doc(db, 'workerRequests', requestId), payload), 6000);
    prependCachedPortalRequest(localRecord);
    return localRecord;
  } catch (error) {
    if (isOfflineNetworkError(error)) {
      queueForSync();
      return localRecord;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncSingleWorkerPortalRequest(item: QueuedPortalRequest): Promise<void> {
  await withNetworkTimeout(
    setDoc(doc(db, 'workerRequests', item.id), {
      ...item.payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
    6000
  );
}

export function subscribeWorkerPortalRequests(
  onUpdate: (items: WorkerPortalRequest[]) => void,
  onError?: (err: unknown) => void,
  limitCount = 200
): () => void {
  const q = query(
    collection(db, 'workerRequests'),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snap) => {
      const remote = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<WorkerPortalRequest, 'id'>),
      }));
      writeCachedPortalRequests(remote);
      onUpdate(mergePortalRequestsWithQueue(remote));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function updateWorkerPortalRequest(
  id: string,
  status: WorkerPortalRequestStatus,
  adminNotes = ''
): Promise<void> {
  const path = `workerRequests/${id}`;
  try {
    await updateDoc(doc(db, 'workerRequests', id), {
      status,
      adminNotes: adminNotes.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWorkerPortalRequest(id: string): Promise<void> {
  const path = `workerRequests/${id}`;
  try {
    await deleteDoc(doc(db, 'workerRequests', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
