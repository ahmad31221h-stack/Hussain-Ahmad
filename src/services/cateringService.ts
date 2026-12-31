import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  addDays,
  currentMonthKey,
  generateQrToken,
  sanitizeId,
  todayKey,
} from '../lib/imageUtils';
import {
  mergeCachedMealLogs,
  prependCachedMealLog,
} from './offlineSyncService';
import {
  AdminMember,
  ApplicationStatus,
  AppSettings,
  AttendanceRecord,
  BOOTSTRAP_ADMIN_EMAIL,
  DailyStat,
  DashboardCounter,
  DEFAULT_APP_SETTINGS,
  DurationType,
  FoodPackage,
  MEAL_PLAN_META,
  MealLog,
  MealPlan,
  MealType,
  Payment,
  PaymentMethod,
  StockCategory,
  StockItem,
  Subscription,
  UserRole,
  Worker,
  WorkerKyc,
} from '../types/catering';

export const DEFAULT_PACKAGES: Omit<FoodPackage, 'id' | 'createdAt' | 'updatedAt'>[] = [
  {
    name: '15 Days Lunch Basic',
    nameBn: '১৫ দিন দুপুরের খাবার',
    durationType: '15_days',
    durationDays: 15,
    mealPlan: 'lunch',
    mealsPerDay: 1,
    totalMeals: 15,
    priceAed: 210,
    description: 'Daily balanced hot lunch delivered to dining hall or camp mess.',
    active: true,
  },
  {
    name: '15 Days Lunch + Dinner',
    nameBn: '১৫ দিন দুপুর + রাতের খাবার',
    durationType: '15_days',
    durationDays: 15,
    mealPlan: 'lunch_dinner',
    mealsPerDay: 2,
    totalMeals: 30,
    priceAed: 375,
    description: 'Two full hot meals every day for active shift workers.',
    active: true,
  },
  {
    name: '30 Days Breakfast + Lunch',
    nameBn: '৩০ দিন নাস্তা + দুপুরের খাবার',
    durationType: '30_days',
    durationDays: 30,
    mealPlan: 'breakfast_lunch',
    mealsPerDay: 2,
    totalMeals: 60,
    priceAed: 540,
    description: 'Morning breakfast and hearty lunch for day-shift teams.',
    active: true,
  },
  {
    name: '30 Days All Meals Standard',
    nameBn: '৩০ দিন সব বেলা খাবার (৩ বেলা)',
    durationType: '30_days',
    durationDays: 30,
    mealPlan: 'all_meals',
    mealsPerDay: 3,
    totalMeals: 90,
    priceAed: 780,
    description: 'Complete breakfast, lunch, and dinner coverage every day.',
    active: true,
  },
  {
    name: '1 Month Dinner Only',
    nameBn: '১ মাস শুধু রাতের খাবার',
    durationType: '1_month',
    durationDays: 30,
    mealPlan: 'dinner',
    mealsPerDay: 1,
    totalMeals: 30,
    priceAed: 360,
    description: 'Nutritious evening meal ideal for night-shift or single-meal workers.',
    active: true,
  },
];

export const DEFAULT_STOCK_ITEMS: Omit<StockItem, 'id' | 'createdAt' | 'updatedAt'>[] = [
  { name: 'Basmati Rice (Sella)', category: 'grains', unit: 'kg', quantity: 420, minThreshold: 120, unitCostAed: 5.8, supplier: 'Al Noor Foods Trading', lastRestocked: todayKey() },
  { name: 'Fresh Chicken Whole / Curry Cut', category: 'protein', unit: 'kg', quantity: 85, minThreshold: 100, unitCostAed: 16.5, supplier: 'Emirates Poultry LLC', lastRestocked: todayKey() },
  { name: 'Yellow Lentils (Masoor Dal)', category: 'grains', unit: 'kg', quantity: 140, minThreshold: 50, unitCostAed: 4.9, supplier: 'Al Noor Foods Trading', lastRestocked: todayKey() },
  { name: 'Cooking Oil (Sunflower)', category: 'spices', unit: 'L', quantity: 95, minThreshold: 40, unitCostAed: 7.4, supplier: 'Gulf Oils Co.', lastRestocked: todayKey() },
  { name: 'Fresh Tomatoes & Onions', category: 'produce', unit: 'kg', quantity: 62, minThreshold: 80, unitCostAed: 3.6, supplier: 'Al Aweer Fresh Market', lastRestocked: todayKey() },
  { name: 'Eggs (30-egg tray)', category: 'protein', unit: 'tray', quantity: 48, minThreshold: 25, unitCostAed: 15.0, supplier: 'Emirates Poultry LLC', lastRestocked: todayKey() },
  { name: 'Compartment Meal Trays', category: 'packaging', unit: 'pcs', quantity: 1850, minThreshold: 600, unitCostAed: 0.45, supplier: 'Dubai Pack Supplies', lastRestocked: todayKey() },
];

export async function ensureUserAccountAndRole(user: {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}): Promise<{ role: UserRole; workerId?: string }> {
  const email = (user.email || '').toLowerCase();
  const isBootstrap = user.emailVerified && email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  let resolvedRole: UserRole = isBootstrap ? 'super_admin' : 'worker';
  if (!isBootstrap) {
    try {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      if (adminSnap.exists()) {
        const data = adminSnap.data() as AdminMember;
        if (data.active) {
          resolvedRole = data.role;
        }
      }
    } catch {
      resolvedRole = 'worker';
    }
  }

  let workerId: string | undefined;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const existing = snap.data() as { workerId?: string; role: UserRole };
      workerId = existing.workerId;
      if (!isBootstrap && resolvedRole === 'worker' && existing.role !== 'worker') {
        resolvedRole = 'worker';
      }
    } else {
      await setDoc(userRef, {
        uid: user.uid,
        email: email || 'user@example.com',
        displayName: (user.displayName || email.split('@')[0] || 'User').slice(0, 120),
        role: isBootstrap ? 'admin' : 'worker',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Could not sync user account document:', err);
  }

  return { role: resolvedRole, workerId };
}

export async function listPackages(onlyActive = false): Promise<FoodPackage[]> {
  try {
    const q = onlyActive
      ? query(collection(db, 'packages'), where('active', '==', true), limit(50))
      : query(collection(db, 'packages'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FoodPackage, 'id'>) }))
      .sort((a, b) => a.durationDays - b.durationDays || a.priceAed - b.priceAed);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'packages');
  }
}

export async function savePackage(
  id: string | null,
  input: {
    name: string;
    nameBn?: string;
    durationType: DurationType;
    durationDays: number;
    mealPlan: MealPlan;
    priceAed: number;
    description?: string;
    active: boolean;
  }
): Promise<void> {
  const pkgId = id || `pkg_${Date.now()}`;
  const mealsPerDay = MEAL_PLAN_META[input.mealPlan].mealsPerDay;
  const totalMeals = Math.max(1, Math.round(input.durationDays) * mealsPerDay);
  const path = `packages/${pkgId}`;
  try {
    const ref = doc(db, 'packages', pkgId);
    const payload = {
      name: input.name.trim().slice(0, 120),
      nameBn: (input.nameBn || '').trim().slice(0, 160),
      durationType: input.durationType,
      durationDays: Math.max(1, Math.round(input.durationDays)),
      mealPlan: input.mealPlan,
      mealsPerDay,
      totalMeals,
      priceAed: Number(input.priceAed),
      description: (input.description || '').trim().slice(0, 400),
      active: Boolean(input.active),
      updatedAt: serverTimestamp(),
    };
    if (id) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deletePackage(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'packages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `packages/${id}`);
  }
}

export async function seedDefaultCatalogIfNeeded(): Promise<{ packagesSeeded: number; stockSeeded: number }> {
  let packagesSeeded = 0;
  let stockSeeded = 0;
  try {
    const existingPkgs = await getDocs(query(collection(db, 'packages'), limit(1)));
    if (existingPkgs.empty) {
      for (let i = 0; i < DEFAULT_PACKAGES.length; i++) {
        const p = DEFAULT_PACKAGES[i];
        await setDoc(doc(db, 'packages', `pkg_default_${i + 1}`), {
          ...p,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        packagesSeeded++;
      }
    }
    const existingStock = await getDocs(query(collection(db, 'stockItems'), limit(1)));
    if (existingStock.empty) {
      for (let i = 0; i < DEFAULT_STOCK_ITEMS.length; i++) {
        const s = DEFAULT_STOCK_ITEMS[i];
        await setDoc(doc(db, 'stockItems', `stk_default_${i + 1}`), {
          ...s,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        stockSeeded++;
      }
    }
    const counterRef = doc(db, 'counters', 'dashboard');
    const counterSnap = await getDoc(counterRef);
    if (!counterSnap.exists()) {
      await setDoc(counterRef, {
        totalWorkers: 0,
        pendingCount: 0,
        approvedCount: 0,
        rejectedCount: 0,
        correctionCount: 0,
        suspendedCount: 0,
        activeSubscriptions: 0,
        totalRevenueAed: 0,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'packages/stockItems');
  }
  return { packagesSeeded, stockSeeded };
}

export async function submitWorkerRegistration(params: {
  workerId?: string;
  fullName: string;
  employeeId: string;
  emiratesIdNumber: string;
  phone: string;
  roomNumber: string;
  villaNumber: string;
  companyName: string;
  projectName?: string;
  department: string;
  designation: string;
  nationality: string;
  joiningDate: string;
  profilePhotoData?: string;
  eidFrontData?: string;
  eidBackData?: string;
  selectedPackage: FoodPackage;
  customDays?: number;
  customMealPlan?: MealPlan;
  isAdminCreated?: boolean;
}): Promise<{ workerId: string; subscriptionId: string }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('You must sign in first.');

  const cleanEmpId = sanitizeId(params.employeeId);
  if (cleanEmpId.length < 2) throw new Error('Employee ID must contain at least 2 alphanumeric characters.');

  const workerId = params.workerId || `w_${cleanEmpId.toLowerCase()}_${Date.now().toString(36)}`;
  const cleanEid = params.emiratesIdNumber.trim().slice(0, 24);
  const last4 = cleanEid.replace(/\D/g, '').slice(-4) || cleanEid.slice(-4);
  const startDate = params.joiningDate || todayKey();
  const durationDays =
    params.selectedPackage.durationType === 'custom' && params.customDays
      ? Math.max(1, Math.min(366, params.customDays))
      : params.selectedPackage.durationDays;
  const mealPlan =
    params.selectedPackage.durationType === 'custom' && params.customMealPlan
      ? params.customMealPlan
      : params.selectedPackage.mealPlan;
  const mealsPerDay = MEAL_PLAN_META[mealPlan].mealsPerDay;
  const totalMeals = durationDays * mealsPerDay;
  const endDate = addDays(startDate, durationDays);

  const workerRef = doc(db, 'workers', workerId);
  const kycRef = doc(db, 'workers', workerId, 'private', 'kyc');
  const subscriptionId = `sub_${cleanEmpId.toLowerCase()}_${Date.now().toString(36)}`;
  const subRef = doc(db, 'subscriptions', subscriptionId);

  try {
    const existingWorkerSnap = params.workerId ? await getDoc(workerRef) : null;
    if (existingWorkerSnap && existingWorkerSnap.exists()) {
      const prev = existingWorkerSnap.data() as Worker;
      await updateDoc(workerRef, {
        fullName: params.fullName.trim().slice(0, 120),
        employeeId: cleanEmpId,
        phone: params.phone.trim().slice(0, 30),
        roomNumber: params.roomNumber.trim().slice(0, 30),
        villaNumber: params.villaNumber.trim().slice(0, 30),
        companyName: params.companyName.trim().slice(0, 120),
        projectName: (params.projectName || '').trim().slice(0, 100),
        department: params.department.trim().slice(0, 80),
        designation: params.designation.trim().slice(0, 80),
        nationality: params.nationality.trim().slice(0, 60),
        joiningDate: startDate.slice(0, 20),
        emiratesIdLast4: last4,
        applicationStatus: params.isAdminCreated ? prev.applicationStatus : 'pending',
        hasProfilePhoto: Boolean(params.profilePhotoData) || prev.hasProfilePhoto,
        hasEidFront: Boolean(params.eidFrontData) || prev.hasEidFront,
        hasEidBack: Boolean(params.eidBackData) || prev.hasEidBack,
        updatedAt: serverTimestamp(),
      });
      await setDoc(kycRef, {
        ownerUid: prev.ownerUid,
        emiratesIdNumber: cleanEid,
        ...(params.profilePhotoData ? { profilePhotoData: params.profilePhotoData } : {}),
        ...(params.eidFrontData ? { eidFrontData: params.eidFrontData } : {}),
        ...(params.eidBackData ? { eidBackData: params.eidBackData } : {}),
        updatedAt: serverTimestamp(),
      });
      return { workerId, subscriptionId: prev.activeSubscriptionId || '' };
    }

    await setDoc(workerRef, {
      ownerUid: uid,
      fullName: params.fullName.trim().slice(0, 120),
      employeeId: cleanEmpId,
      phone: params.phone.trim().slice(0, 30),
      roomNumber: params.roomNumber.trim().slice(0, 30),
      villaNumber: params.villaNumber.trim().slice(0, 30),
      companyName: params.companyName.trim().slice(0, 120),
      projectName: (params.projectName || '').trim().slice(0, 100),
      department: params.department.trim().slice(0, 80),
      designation: params.designation.trim().slice(0, 80),
      nationality: params.nationality.trim().slice(0, 60),
      joiningDate: startDate.slice(0, 20),
      emiratesIdLast4: last4,
      applicationStatus: 'pending',
      hasProfilePhoto: Boolean(params.profilePhotoData),
      hasEidFront: Boolean(params.eidFrontData),
      hasEidBack: Boolean(params.eidBackData),
      subscriptionStatus: 'inactive',
      activePackageId: params.selectedPackage.id,
      activePackageName: params.selectedPackage.name,
      activeMealPlan: mealPlan,
      subscriptionStartDate: startDate,
      subscriptionEndDate: endDate,
      totalPaidAed: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(kycRef, {
      ownerUid: uid,
      emiratesIdNumber: cleanEid,
      ...(params.profilePhotoData ? { profilePhotoData: params.profilePhotoData } : {}),
      ...(params.eidFrontData ? { eidFrontData: params.eidFrontData } : {}),
      ...(params.eidBackData ? { eidBackData: params.eidBackData } : {}),
      updatedAt: serverTimestamp(),
    });

    await setDoc(subRef, {
      workerId,
      workerName: params.fullName.trim().slice(0, 120),
      employeeId: cleanEmpId,
      ownerUid: uid,
      packageId: params.selectedPackage.id,
      packageName: params.selectedPackage.name,
      durationType: params.selectedPackage.durationType,
      durationDays,
      mealPlan,
      mealsPerDay,
      totalMeals,
      mealsConsumed: 0,
      priceAed:
        params.selectedPackage.durationType === 'custom' && params.customDays
          ? Math.round((params.selectedPackage.priceAed / Math.max(1, params.selectedPackage.durationDays)) * durationDays * (mealsPerDay / Math.max(1, params.selectedPackage.mealsPerDay)))
          : params.selectedPackage.priceAed,
      amountPaidAed: 0,
      paymentStatus: 'unpaid',
      status: 'pending',
      startDate,
      endDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (!params.isAdminCreated) {
      try {
        await updateDoc(doc(db, 'users', uid), {
          workerId,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal if user doc not yet present
      }
    }

    return { workerId, subscriptionId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workers/${workerId}`);
  }
}

export async function listWorkers(options?: {
  status?: ApplicationStatus | 'all';
  limitCount?: number;
  onlyOwn?: boolean;
}): Promise<Worker[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  try {
    const constraints = [];
    if (options?.onlyOwn) {
      constraints.push(where('ownerUid', '==', uid));
    } else if (options?.status && options.status !== 'all') {
      constraints.push(where('applicationStatus', '==', options.status));
    }
    constraints.push(limit(options?.limitCount ?? 150));
    const q = query(collection(db, 'workers'), ...constraints);
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Worker, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'workers');
  }
}

export async function getWorkerKyc(workerId: string): Promise<WorkerKyc | null> {
  try {
    const snap = await getDoc(doc(db, 'workers', workerId, 'private', 'kyc'));
    if (!snap.exists()) return null;
    return snap.data() as WorkerKyc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `workers/${workerId}/private/kyc`);
  }
}

export async function getWorkerSubscriptions(workerId: string): Promise<Subscription[]> {
  try {
    const q = query(collection(db, 'subscriptions'), where('workerId', '==', workerId), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Subscription, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subscriptions');
  }
}

export async function getWorkerMealLogs(workerId: string): Promise<MealLog[]> {
  try {
    const q = query(collection(db, 'mealLogs'), where('workerId', '==', workerId), limit(1200));
    const snap = await getDocs(q);
    const logs = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<MealLog, 'id'>) }))
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    mergeCachedMealLogs(logs);
    return logs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'mealLogs');
  }
}

export async function getWorkerPayments(workerId: string): Promise<Payment[]> {
  try {
    const q = query(collection(db, 'payments'), where('workerId', '==', workerId), limit(120));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Payment, 'id'>) }))
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

export async function reviewWorkerApplication(params: {
  worker: Worker;
  decision: ApplicationStatus;
  reviewNotes: string;
  activateSubscription?: boolean;
  paymentAmountAed?: number;
  paymentMethod?: PaymentMethod;
  paymentNotes?: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');

  try {
    const workerRef = doc(db, 'workers', params.worker.id);
    const paid = Math.max(0, Number(params.paymentAmountAed || 0));
    const updates: Record<string, unknown> = {
      applicationStatus: params.decision,
      reviewNotes: params.reviewNotes.trim().slice(0, 500),
      reviewedBy: uid,
      updatedAt: serverTimestamp(),
    };

    if (params.decision === 'approved') {
      updates.qrToken = params.worker.qrToken || generateQrToken(params.worker.employeeId);
      const shouldTouchSub = Boolean(params.activateSubscription) || paid > 0;
      if (shouldTouchSub) {
        const subs = await getWorkerSubscriptions(params.worker.id);
        const latestSub =
          subs.find((s) => s.id === params.worker.activeSubscriptionId) ||
          subs.find((s) => s.status === 'pending') ||
          subs[0];
        if (latestSub) {
          const start = todayKey();
          const end = addDays(start, latestSub.durationDays);
          const newPaid = Number(latestSub.amountPaidAed || 0) + paid;
          const nextPaymentStatus =
            newPaid >= latestSub.priceAed
              ? 'paid'
              : newPaid > 0
                ? 'partial'
                : 'unpaid';

          const subUpdates: Record<string, unknown> = {
            updatedAt: serverTimestamp(),
          };
          if (paid > 0) {
            subUpdates.amountPaidAed = newPaid;
            subUpdates.paymentStatus = nextPaymentStatus;
          }
          if (params.activateSubscription) {
            subUpdates.status = 'active';
            subUpdates.startDate = start;
            subUpdates.endDate = end;
            subUpdates.activatedBy = uid;
            updates.activeSubscriptionId = latestSub.id;
            updates.activePackageId = latestSub.packageId;
            updates.activePackageName = latestSub.packageName;
            updates.activeMealPlan = latestSub.mealPlan;
            updates.subscriptionStartDate = start;
            updates.subscriptionEndDate = end;
            updates.subscriptionStatus = 'active';
          }
          await updateDoc(doc(db, 'subscriptions', latestSub.id), subUpdates);

          if (paid > 0) {
            await recordPaymentInternal({
              worker: params.worker,
              subscriptionId: latestSub.id,
              packageName: latestSub.packageName,
              amountAed: paid,
              paymentMethod: params.paymentMethod || 'cash',
              notes: params.paymentNotes || 'Payment collected upon approval',
              uid,
            });
            updates.totalPaidAed = increment(paid);
          }
        }
      }
    } else if (params.decision === 'suspended') {
      updates.subscriptionStatus = 'suspended';
      if (params.worker.activeSubscriptionId) {
        await updateDoc(doc(db, 'subscriptions', params.worker.activeSubscriptionId), {
          status: 'suspended',
          updatedAt: serverTimestamp(),
        });
      }
    } else if (params.decision === 'rejected') {
      updates.subscriptionStatus = 'inactive';
    }

    await updateDoc(workerRef, updates);
    await recomputeDashboardCounters();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workers/${params.worker.id}`);
  }
}

export async function adminUpdateWorker(
  workerId: string,
  updates: Partial<
    Pick<
      Worker,
      | 'fullName'
      | 'phone'
      | 'roomNumber'
      | 'villaNumber'
      | 'companyName'
      | 'projectName'
      | 'department'
      | 'designation'
      | 'nationality'
      | 'joiningDate'
    >
  >
): Promise<void> {
  try {
    await updateDoc(doc(db, 'workers', workerId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workers/${workerId}`);
  }
}

export async function renewWorkerSubscription(params: {
  worker: Worker;
  pkg: FoodPackage;
  startDate: string;
  activateImmediately: boolean;
  amountPaidAed: number;
  paymentMethod: PaymentMethod;
  notes?: string;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');
  const subId = `sub_${sanitizeId(params.worker.employeeId).toLowerCase()}_${Date.now().toString(36)}`;
  const endDate = addDays(params.startDate, params.pkg.durationDays);
  const paid = Math.max(0, Number(params.amountPaidAed || 0));
  const paymentStatus =
    paid >= params.pkg.priceAed ? 'paid' : paid > 0 ? 'partial' : 'unpaid';

  try {
    await setDoc(doc(db, 'subscriptions', subId), {
      workerId: params.worker.id,
      workerName: params.worker.fullName,
      employeeId: params.worker.employeeId,
      ownerUid: params.worker.ownerUid,
      packageId: params.pkg.id,
      packageName: params.pkg.name,
      durationType: params.pkg.durationType,
      durationDays: params.pkg.durationDays,
      mealPlan: params.pkg.mealPlan,
      mealsPerDay: params.pkg.mealsPerDay,
      totalMeals: params.pkg.totalMeals,
      mealsConsumed: 0,
      priceAed: params.pkg.priceAed,
      amountPaidAed: paid,
      paymentStatus,
      status: params.activateImmediately ? 'active' : 'pending',
      startDate: params.startDate,
      endDate,
      ...(params.activateImmediately ? { activatedBy: uid } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const workerUpdates: Record<string, unknown> = {
      activeSubscriptionId: subId,
      activePackageId: params.pkg.id,
      activePackageName: params.pkg.name,
      activeMealPlan: params.pkg.mealPlan,
      subscriptionStartDate: params.startDate,
      subscriptionEndDate: endDate,
      subscriptionStatus: params.activateImmediately ? 'active' : params.worker.subscriptionStatus,
      totalPaidAed: increment(paid),
      updatedAt: serverTimestamp(),
    };
    if (params.activateImmediately && params.worker.applicationStatus === 'approved' && !params.worker.qrToken) {
      workerUpdates.qrToken = generateQrToken(params.worker.employeeId);
    }
    await updateDoc(doc(db, 'workers', params.worker.id), workerUpdates);

    if (paid > 0) {
      await recordPaymentInternal({
        worker: params.worker,
        subscriptionId: subId,
        packageName: params.pkg.name,
        amountAed: paid,
        paymentMethod: params.paymentMethod,
        notes: params.notes,
        uid,
      });
    }
    await recomputeDashboardCounters();
    return subId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `subscriptions/${subId}`);
  }
}

async function recordPaymentInternal(params: {
  worker: Worker;
  subscriptionId: string;
  packageName: string;
  amountAed: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  uid: string;
}): Promise<string> {
  const payId = `pay_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const dateKey = todayKey();
  const receiptNumber = `RCP-${dateKey.replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
  await setDoc(doc(db, 'payments', payId), {
    workerId: params.worker.id,
    workerName: params.worker.fullName,
    employeeId: params.worker.employeeId,
    ownerUid: params.worker.ownerUid,
    subscriptionId: params.subscriptionId,
    packageName: params.packageName,
    amountAed: Number(params.amountAed),
    paymentMethod: params.paymentMethod,
    receiptNumber,
    notes: (params.notes || '').slice(0, 300),
    recordedByUid: params.uid,
    paymentDate: dateKey,
    monthKey: currentMonthKey(),
    createdAt: serverTimestamp(),
  });

  const statRef = doc(db, 'dailyStats', dateKey);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(statRef);
    if (!snap.exists()) {
      tx.set(statRef, {
        dateKey,
        breakfastCount: 0,
        lunchCount: 0,
        dinnerCount: 0,
        totalMeals: 0,
        revenueAed: Number(params.amountAed),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = snap.data() as DailyStat;
      tx.update(statRef, {
        revenueAed: Number((prev.revenueAed + Number(params.amountAed)).toFixed(2)),
        updatedAt: serverTimestamp(),
      });
    }
  });
  return payId;
}

export async function recordPayment(params: {
  worker: Worker;
  subscription: Subscription;
  amountAed: number;
  paymentMethod: PaymentMethod;
  notes?: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');
  try {
    const amount = Number(params.amountAed);
    if (amount <= 0) throw new Error('Payment amount must be greater than zero.');
    await recordPaymentInternal({
      worker: params.worker,
      subscriptionId: params.subscription.id,
      packageName: params.subscription.packageName,
      amountAed: amount,
      paymentMethod: params.paymentMethod,
      notes: params.notes,
      uid,
    });
    const newPaid = Number(params.subscription.amountPaidAed || 0) + amount;
    const status = newPaid >= params.subscription.priceAed ? 'paid' : 'partial';
    await updateDoc(doc(db, 'subscriptions', params.subscription.id), {
      amountPaidAed: newPaid,
      paymentStatus: status,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'workers', params.worker.id), {
      totalPaidAed: increment(amount),
      updatedAt: serverTimestamp(),
    });
    await recomputeDashboardCounters();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'payments');
  }
}

export async function lookupWorkerByQrOrId(rawInput: string): Promise<Worker | null> {
  const code = rawInput.trim();
  if (!code) return null;
  try {
    // 1. Check QR token
    let snap = await getDocs(query(collection(db, 'workers'), where('qrToken', '==', code), limit(1)));
    if (!snap.empty) {
      const d = snap.docs[0];
      return { id: d.id, ...(d.data() as Omit<Worker, 'id'>) };
    }
    // 2. Check Employee ID
    snap = await getDocs(query(collection(db, 'workers'), where('employeeId', '==', code.toUpperCase()), limit(1)));
    if (!snap.empty) {
      const d = snap.docs[0];
      return { id: d.id, ...(d.data() as Omit<Worker, 'id'>) };
    }
    snap = await getDocs(query(collection(db, 'workers'), where('employeeId', '==', code), limit(1)));
    if (!snap.empty) {
      const d = snap.docs[0];
      return { id: d.id, ...(d.data() as Omit<Worker, 'id'>) };
    }
    // 3. Direct doc ID
    const direct = await getDoc(doc(db, 'workers', code));
    if (direct.exists()) {
      return { id: direct.id, ...(direct.data() as Omit<Worker, 'id'>) };
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'workers');
  }
}

export interface MealVerificationResult {
  allowed: boolean;
  code:
    | 'APPROVED_SERVE'
    | 'NOT_APPROVED'
    | 'SUBSCRIPTION_INACTIVE'
    | 'SUBSCRIPTION_EXPIRED'
    | 'MEAL_TYPE_NOT_ALLOWED'
    | 'DUPLICATE_MEAL'
    | 'QUOTA_EXCEEDED';
  message: string;
  messageBn: string;
  existingLog?: MealLog;
}

export async function verifyAndDistributeMeal(params: {
  worker: Worker;
  mealType: MealType;
  method: 'qr_scan' | 'manual_id';
  dateKey?: string;
  collectedBy?: {
    workerId: string;
    employeeId: string;
    fullName: string;
  };
}): Promise<MealVerificationResult> {
  const uid = auth.currentUser?.uid;
  const servedByName = auth.currentUser?.displayName || auth.currentUser?.email || 'Distributor';
  if (!uid) throw new Error('Authentication required.');

  const dateKey = params.dateKey || todayKey();
  const w = params.worker;

  if (w.applicationStatus !== 'approved') {
    return {
      allowed: false,
      code: 'NOT_APPROVED',
      message: `Worker status is "${w.applicationStatus}". Approval required before serving meals.`,
      messageBn: `কর্মীর স্ট্যাটাস "${w.applicationStatus}"। খাবার নেওয়ার আগে অ্যাডমিন অনুমোদন প্রয়োজন।`,
    };
  }
  if (w.subscriptionStatus !== 'active' || !w.activeSubscriptionId || !w.activeMealPlan) {
    return {
      allowed: false,
      code: 'SUBSCRIPTION_INACTIVE',
      message: 'No active food subscription found for this worker.',
      messageBn: 'এই কর্মীর কোনো সক্রিয় ফুড সাবস্ক্রিপশন নেই।',
    };
  }
  if (w.subscriptionEndDate && dateKey > w.subscriptionEndDate) {
    return {
      allowed: false,
      code: 'SUBSCRIPTION_EXPIRED',
      message: `Subscription expired on ${w.subscriptionEndDate}. Please renew.`,
      messageBn: `সাবস্ক্রিপশনের মেয়াদ ${w.subscriptionEndDate} তারিখে শেষ হয়েছে। নবায়ন করুন।`,
    };
  }
  const allowedMeals = MEAL_PLAN_META[w.activeMealPlan]?.meals || [];
  if (!allowedMeals.includes(params.mealType)) {
    return {
      allowed: false,
      code: 'MEAL_TYPE_NOT_ALLOWED',
      message: `Worker plan (${w.activePackageName}) does not include ${params.mealType}.`,
      messageBn: `কর্মীর প্যাকেজে (${w.activePackageName}) এই বেলার খাবার অন্তর্ভুক্ত নেই।`,
    };
  }

  const logId = `${w.id}_${dateKey}_${params.mealType}`;
  const logRef = doc(db, 'mealLogs', logId);
  const subRef = doc(db, 'subscriptions', w.activeSubscriptionId);
  const statRef = doc(db, 'dailyStats', dateKey);
  const attRef = doc(db, 'attendance', `${w.id}_${dateKey}`);
  const workerRef = doc(db, 'workers', w.id);

  try {
    const result = await runTransaction(db, async (tx) => {
      const [existingLogSnap, subSnap, statSnap, attSnap] = await Promise.all([
        tx.get(logRef),
        tx.get(subRef),
        tx.get(statRef),
        tx.get(attRef),
      ]);

      if (existingLogSnap.exists()) {
        return {
          allowed: false,
          code: 'DUPLICATE_MEAL' as const,
          message: `Duplicate blocked! ${w.fullName} already collected ${params.mealType} on ${dateKey}.`,
          messageBn: `ডুপ্লিকেট ব্লক! ${w.fullName} আজ (${dateKey}) ইতোমধ্যে ${params.mealType} গ্রহণ করেছেন।`,
          existingLog: { id: existingLogSnap.id, ...(existingLogSnap.data() as Omit<MealLog, 'id'>) },
        };
      }

      if (!subSnap.exists()) {
        return {
          allowed: false,
          code: 'SUBSCRIPTION_INACTIVE' as const,
          message: 'Linked subscription record not found.',
          messageBn: 'সাবস্ক্রিপশন রেকর্ড পাওয়া যায়নি।',
        };
      }
      const subData = subSnap.data() as Subscription;
      if (subData.status !== 'active') {
        return {
          allowed: false,
          code: 'SUBSCRIPTION_INACTIVE' as const,
          message: `Subscription is ${subData.status}.`,
          messageBn: `সাবস্ক্রিপশন বর্তমানে ${subData.status} অবস্থায় আছে।`,
        };
      }
      if (subData.mealsConsumed >= subData.totalMeals) {
        return {
          allowed: false,
          code: 'QUOTA_EXCEEDED' as const,
          message: `All ${subData.totalMeals} meals in this package have been consumed.`,
          messageBn: `এই প্যাকেজের সবগুলো (${subData.totalMeals}) খাবার শেষ হয়ে গেছে।`,
        };
      }

      // 1. Create deterministic meal log (guarantees uniqueness)
      tx.set(logRef, {
        workerId: w.id,
        workerName: w.fullName,
        employeeId: w.employeeId,
        ownerUid: w.ownerUid,
        companyName: w.companyName,
        villaNumber: w.villaNumber,
        roomNumber: w.roomNumber,
        subscriptionId: w.activeSubscriptionId!,
        mealPlan: w.activeMealPlan!,
        dateKey,
        mealType: params.mealType,
        servedByUid: uid,
        servedByName: servedByName.slice(0, 120),
        method: params.method,
        ...(params.collectedBy
          ? {
              collectedByWorkerId: params.collectedBy.workerId,
              collectedByEmployeeId: params.collectedBy.employeeId.slice(0, 40),
              collectedByName: params.collectedBy.fullName.slice(0, 120),
            }
          : {}),
        servedAt: serverTimestamp(),
      });

      // 2. Increment consumed count
      tx.update(subRef, {
        mealsConsumed: subData.mealsConsumed + 1,
        updatedAt: serverTimestamp(),
      });

      // 3. Update worker lastMeal
      tx.update(workerRef, {
        lastMealDate: dateKey,
        lastMealType: params.mealType,
        updatedAt: serverTimestamp(),
      });

      // 4. Update pre-aggregated dailyStats
      const incB = params.mealType === 'breakfast' ? 1 : 0;
      const incL = params.mealType === 'lunch' ? 1 : 0;
      const incD = params.mealType === 'dinner' ? 1 : 0;
      if (!statSnap.exists()) {
        tx.set(statRef, {
          dateKey,
          breakfastCount: incB,
          lunchCount: incL,
          dinnerCount: incD,
          totalMeals: 1,
          revenueAed: 0,
          updatedAt: serverTimestamp(),
        });
      } else {
        const prev = statSnap.data() as DailyStat;
        tx.update(statRef, {
          breakfastCount: prev.breakfastCount + incB,
          lunchCount: prev.lunchCount + incL,
          dinnerCount: prev.dinnerCount + incD,
          totalMeals: prev.totalMeals + 1,
          updatedAt: serverTimestamp(),
        });
      }

      // 5. Update attendance record
      if (!attSnap.exists()) {
        tx.set(attRef, {
          workerId: w.id,
          workerName: w.fullName,
          employeeId: w.employeeId,
          companyName: w.companyName,
          department: w.department,
          dateKey,
          breakfast: params.mealType === 'breakfast',
          lunch: params.mealType === 'lunch',
          dinner: params.mealType === 'dinner',
          mealsTaken: 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        const prevAtt = attSnap.data() as AttendanceRecord;
        const b = prevAtt.breakfast || params.mealType === 'breakfast';
        const l = prevAtt.lunch || params.mealType === 'lunch';
        const d = prevAtt.dinner || params.mealType === 'dinner';
        tx.update(attRef, {
          breakfast: b,
          lunch: l,
          dinner: d,
          mealsTaken: (b ? 1 : 0) + (l ? 1 : 0) + (d ? 1 : 0),
          updatedAt: serverTimestamp(),
        });
      }

      return {
        allowed: true,
        code: 'APPROVED_SERVE' as const,
        message: `Verified & Served ${params.mealType.toUpperCase()} to ${w.fullName} (${w.employeeId}).`,
        messageBn: `সফলভাবে যাচাইকৃত! ${w.fullName} (${w.employeeId}) কে ${params.mealType} পরিবেশন করা হয়েছে।`,
      };
    });

    if (result.allowed && result.code === 'APPROVED_SERVE') {
      prependCachedMealLog({
        id: logId,
        workerId: w.id,
        workerName: w.fullName,
        employeeId: w.employeeId,
        ownerUid: w.ownerUid,
        companyName: w.companyName,
        villaNumber: w.villaNumber,
        roomNumber: w.roomNumber,
        subscriptionId: w.activeSubscriptionId!,
        mealPlan: w.activeMealPlan!,
        dateKey,
        mealType: params.mealType,
        servedByUid: uid,
        servedByName: servedByName.slice(0, 120),
        method: params.method,
        ...(params.collectedBy
          ? {
              collectedByWorkerId: params.collectedBy.workerId,
              collectedByEmployeeId: params.collectedBy.employeeId.slice(0, 40),
              collectedByName: params.collectedBy.fullName.slice(0, 120),
            }
          : {}),
      });
    }
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `mealLogs/${logId}`);
  }
}

export async function listRecentMealLogs(dateKey?: string, maxRows = 60): Promise<MealLog[]> {
  try {
    const q = dateKey
      ? query(collection(db, 'mealLogs'), where('dateKey', '==', dateKey), limit(maxRows))
      : query(collection(db, 'mealLogs'), limit(maxRows));
    const snap = await getDocs(q);
    const logs = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MealLog, 'id'>) }));
    mergeCachedMealLogs(logs);
    return logs;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'mealLogs');
  }
}

export async function listDailyStats(maxDays = 14): Promise<DailyStat[]> {
  try {
    const q = query(collection(db, 'dailyStats'), orderBy('dateKey', 'desc'), limit(maxDays));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as DailyStat).reverse();
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'dailyStats');
  }
}

export async function listAttendance(dateKey: string): Promise<AttendanceRecord[]> {
  try {
    const q = query(collection(db, 'attendance'), where('dateKey', '==', dateKey), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendance');
  }
}

export async function listPayments(maxRows = 100): Promise<Payment[]> {
  try {
    const q = query(collection(db, 'payments'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Payment, 'id'>) }))
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

export async function listStockItems(): Promise<StockItem[]> {
  try {
    const q = query(collection(db, 'stockItems'), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StockItem, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'stockItems');
  }
}

export async function saveStockItem(
  id: string | null,
  input: {
    name: string;
    category: StockCategory;
    unit: string;
    quantity: number;
    minThreshold: number;
    unitCostAed: number;
    supplier?: string;
    lastRestocked?: string;
  }
): Promise<void> {
  const itemId = id || `stk_${Date.now().toString(36)}`;
  try {
    const payload = {
      name: input.name.trim().slice(0, 120),
      category: input.category,
      unit: input.unit.trim().slice(0, 20),
      quantity: Math.max(0, Number(input.quantity)),
      minThreshold: Math.max(0, Number(input.minThreshold)),
      unitCostAed: Math.max(0, Number(input.unitCostAed)),
      supplier: (input.supplier || '').trim().slice(0, 120),
      lastRestocked: input.lastRestocked || todayKey(),
      updatedAt: serverTimestamp(),
    };
    if (id) {
      await updateDoc(doc(db, 'stockItems', itemId), payload);
    } else {
      await setDoc(doc(db, 'stockItems', itemId), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, `stockItems/${itemId}`);
  }
}

export async function deleteStockItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'stockItems', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `stockItems/${id}`);
  }
}

export async function getDashboardCounter(): Promise<DashboardCounter | null> {
  try {
    const snap = await getDoc(doc(db, 'counters', 'dashboard'));
    if (!snap.exists()) return null;
    return snap.data() as DashboardCounter;
  } catch {
    return null;
  }
}

export async function recomputeDashboardCounters(): Promise<DashboardCounter> {
  try {
    const [
      totalSnap,
      pendingSnap,
      approvedSnap,
      rejectedSnap,
      correctionSnap,
      suspendedSnap,
      activeSubSnap,
      paymentsSnap,
    ] = await Promise.all([
      getCountFromServer(collection(db, 'workers')),
      getCountFromServer(query(collection(db, 'workers'), where('applicationStatus', '==', 'pending'))),
      getCountFromServer(query(collection(db, 'workers'), where('applicationStatus', '==', 'approved'))),
      getCountFromServer(query(collection(db, 'workers'), where('applicationStatus', '==', 'rejected'))),
      getCountFromServer(query(collection(db, 'workers'), where('applicationStatus', '==', 'correction_requested'))),
      getCountFromServer(query(collection(db, 'workers'), where('applicationStatus', '==', 'suspended'))),
      getCountFromServer(query(collection(db, 'subscriptions'), where('status', '==', 'active'))),
      getDocs(query(collection(db, 'payments'), limit(300))),
    ]);

    const totalRevenueAed = paymentsSnap.docs.reduce(
      (sum, d) => sum + Number((d.data() as Payment).amountAed || 0),
      0
    );

    const counter: DashboardCounter = {
      totalWorkers: totalSnap.data().count,
      pendingCount: pendingSnap.data().count,
      approvedCount: approvedSnap.data().count,
      rejectedCount: rejectedSnap.data().count,
      correctionCount: correctionSnap.data().count,
      suspendedCount: suspendedSnap.data().count,
      activeSubscriptions: activeSubSnap.data().count,
      totalRevenueAed: Number(totalRevenueAed.toFixed(2)),
    };

    await setDoc(doc(db, 'counters', 'dashboard'), {
      ...counter,
      updatedAt: serverTimestamp(),
    });
    return counter;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'counters/dashboard');
  }
}

export async function listAllSubscriptions(maxRows = 200): Promise<Subscription[]> {
  try {
    const q = query(collection(db, 'subscriptions'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Subscription, 'id'>) }))
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subscriptions');
  }
}

export async function updateSubscriptionStatus(params: {
  sub: Subscription;
  status: Subscription['status'];
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');
  try {
    await updateDoc(doc(db, 'subscriptions', params.sub.id), {
      status: params.status,
      ...(params.status === 'active' ? { activatedBy: uid } : {}),
      updatedAt: serverTimestamp(),
    });
    const workerSummaryStatus =
      params.status === 'active'
        ? 'active'
        : params.status === 'suspended'
          ? 'suspended'
          : params.status === 'expired'
            ? 'expired'
            : 'inactive';
    await updateDoc(doc(db, 'workers', params.sub.workerId), {
      subscriptionStatus: workerSummaryStatus,
      ...(params.status === 'active'
        ? {
            activeSubscriptionId: params.sub.id,
            activePackageId: params.sub.packageId,
            activePackageName: params.sub.packageName,
            activeMealPlan: params.sub.mealPlan,
            subscriptionStartDate: params.sub.startDate,
            subscriptionEndDate: params.sub.endDate,
          }
        : {}),
      updatedAt: serverTimestamp(),
    });
    await recomputeDashboardCounters();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `subscriptions/${params.sub.id}`);
  }
}

export async function changeSubscriptionPackage(params: {
  sub: Subscription;
  newPkg: FoodPackage;
  startDate: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Authentication required.');
  const endDate = addDays(params.startDate, params.newPkg.durationDays);
  const paymentStatus =
    params.sub.amountPaidAed >= params.newPkg.priceAed
      ? 'paid'
      : params.sub.amountPaidAed > 0
        ? 'partial'
        : 'unpaid';
  try {
    await updateDoc(doc(db, 'subscriptions', params.sub.id), {
      packageId: params.newPkg.id,
      packageName: params.newPkg.name,
      durationType: params.newPkg.durationType,
      durationDays: params.newPkg.durationDays,
      mealPlan: params.newPkg.mealPlan,
      mealsPerDay: params.newPkg.mealsPerDay,
      totalMeals: params.newPkg.totalMeals,
      priceAed: params.newPkg.priceAed,
      paymentStatus,
      startDate: params.startDate,
      endDate,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'workers', params.sub.workerId), {
      activePackageId: params.newPkg.id,
      activePackageName: params.newPkg.name,
      activeMealPlan: params.newPkg.mealPlan,
      subscriptionStartDate: params.startDate,
      subscriptionEndDate: endDate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `subscriptions/${params.sub.id}`);
  }
}

export interface UserDirectoryEntry {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'manager' | 'distributor' | 'worker';
  workerId?: string;
}

export async function listUsersDirectory(maxRows = 150): Promise<UserDirectoryEntry[]> {
  try {
    const q = query(collection(db, 'users'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserDirectoryEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function listAdminMembers(): Promise<AdminMember[]> {
  try {
    const q = query(collection(db, 'admins'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AdminMember);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function saveAdminMember(input: {
  uid: string;
  email: string;
  displayName: string;
  role: AdminMember['role'];
  active: boolean;
  isNew: boolean;
}): Promise<void> {
  const cleanUid = sanitizeId(input.uid);
  if (cleanUid.length < 4) throw new Error('Valid Firebase User UID is required.');
  const path = `admins/${cleanUid}`;
  try {
    const ref = doc(db, 'admins', cleanUid);
    const payload = {
      uid: cleanUid,
      email: input.email.trim().toLowerCase().slice(0, 200),
      displayName: input.displayName.trim().slice(0, 120),
      role: input.role,
      active: Boolean(input.active),
      updatedAt: serverTimestamp(),
    };
    if (input.isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
    try {
      await updateDoc(doc(db, 'users', cleanUid), {
        role: input.role === 'super_admin' ? 'admin' : input.role,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Optional sync if user doc hasn't logged in yet
    }
  } catch (error) {
    handleFirestoreError(error, input.isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteAdminMember(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
    try {
      await updateDoc(doc(db, 'users', uid), {
        role: 'worker',
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${uid}`);
  }
}

export function sanitizeAppSettings(raw?: Partial<AppSettings> | null): AppSettings {
  const base = DEFAULT_APP_SETTINGS;
  const wf = raw?.workerForm;
  const cleanList = (arr: unknown, max: number, fallback: string[]) =>
    Array.isArray(arr)
      ? arr
          .map((x) => String(x || '').trim().slice(0, 40))
          .filter(Boolean)
          .slice(0, max)
      : fallback;

  return {
    brandName: (raw?.brandName ?? base.brandName).trim().slice(0, 80) || base.brandName,
    campLocation: (raw?.campLocation ?? base.campLocation).trim().slice(0, 160),
    supportContact: (raw?.supportContact ?? base.supportContact).trim().slice(0, 40),
    currency: (raw?.currency ?? base.currency).trim().slice(0, 10) || 'AED',
    defaultLang: raw?.defaultLang === 'bn' ? 'bn' : 'en',
    breakfastStart: String(raw?.breakfastStart ?? base.breakfastStart).slice(0, 10),
    breakfastEnd: String(raw?.breakfastEnd ?? base.breakfastEnd).slice(0, 10),
    lunchStart: String(raw?.lunchStart ?? base.lunchStart).slice(0, 10),
    lunchEnd: String(raw?.lunchEnd ?? base.lunchEnd).slice(0, 10),
    dinnerStart: String(raw?.dinnerStart ?? base.dinnerStart).slice(0, 10),
    dinnerEnd: String(raw?.dinnerEnd ?? base.dinnerEnd).slice(0, 10),
    allowProxyPickup: Boolean(raw?.allowProxyPickup ?? base.allowProxyPickup),
    autoDetectMealType: Boolean(raw?.autoDetectMealType ?? base.autoDetectMealType),
    strictQrOnly: Boolean(raw?.strictQrOnly ?? base.strictQrOnly),
    showDueWarningAtCounter: Boolean(raw?.showDueWarningAtCounter ?? base.showDueWarningAtCounter),
    requirePaymentOnApproval: Boolean(raw?.requirePaymentOnApproval ?? base.requirePaymentOnApproval),
    autoQrOnApproval: Boolean(raw?.autoQrOnApproval ?? base.autoQrOnApproval),
    defaultPaymentMethod:
      raw?.defaultPaymentMethod &&
      ['cash', 'bank_transfer', 'payroll_deduction', 'card'].includes(raw.defaultPaymentMethod)
        ? raw.defaultPaymentMethod
        : base.defaultPaymentMethod,
    receiptPrefix: (raw?.receiptPrefix ?? base.receiptPrefix).trim().slice(0, 16) || 'RCP',
    expiryReminderDays: Math.min(
      60,
      Math.max(1, Math.round(Number(raw?.expiryReminderDays ?? base.expiryReminderDays) || 5))
    ),
    lowStockAlertEnabled: Boolean(raw?.lowStockAlertEnabled ?? base.lowStockAlertEnabled),
    pendingBadgeEnabled: Boolean(raw?.pendingBadgeEnabled ?? base.pendingBadgeEnabled),
    workerForm: {
      enabled: Boolean(wf?.enabled ?? base.workerForm.enabled),
      closedMessage: (wf?.closedMessage ?? base.workerForm.closedMessage).trim().slice(0, 400),
      titleEn: (wf?.titleEn ?? base.workerForm.titleEn).trim().slice(0, 140),
      titleBn: (wf?.titleBn ?? base.workerForm.titleBn).trim().slice(0, 200),
      subtitleEn: (wf?.subtitleEn ?? base.workerForm.subtitleEn).trim().slice(0, 500),
      subtitleBn: (wf?.subtitleBn ?? base.workerForm.subtitleBn).trim().slice(0, 600),
      noticeText: (wf?.noticeText ?? base.workerForm.noticeText).trim().slice(0, 500),
      projectPresets: cleanList(wf?.projectPresets, 20, base.workerForm.projectPresets),
      villaPresets: cleanList(wf?.villaPresets, 30, base.workerForm.villaPresets),
      allowCustomPackage: Boolean(wf?.allowCustomPackage ?? base.workerForm.allowCustomPackage),
      showQrBanner: Boolean(wf?.showQrBanner ?? base.workerForm.showQrBanner),
      showEid: Boolean(wf?.showEid ?? base.workerForm.showEid),
      requireEid: Boolean(wf?.requireEid ?? base.workerForm.requireEid),
      showVilla: Boolean(wf?.showVilla ?? base.workerForm.showVilla),
      requireVilla: Boolean(wf?.requireVilla ?? base.workerForm.requireVilla),
      showRoom: Boolean(wf?.showRoom ?? base.workerForm.showRoom),
      requireRoom: Boolean(wf?.requireRoom ?? base.workerForm.requireRoom),
      showCompany: Boolean(wf?.showCompany ?? base.workerForm.showCompany),
      requireCompany: Boolean(wf?.requireCompany ?? base.workerForm.requireCompany),
      showProject: Boolean(wf?.showProject ?? base.workerForm.showProject),
      requireProject: Boolean(wf?.requireProject ?? base.workerForm.requireProject),
      showDepartment: Boolean(wf?.showDepartment ?? base.workerForm.showDepartment),
      requireDepartment: Boolean(wf?.requireDepartment ?? base.workerForm.requireDepartment),
      showDesignation: Boolean(wf?.showDesignation ?? base.workerForm.showDesignation),
      requireDesignation: Boolean(wf?.requireDesignation ?? base.workerForm.requireDesignation),
      showNationality: Boolean(wf?.showNationality ?? base.workerForm.showNationality),
      requireNationality: Boolean(wf?.requireNationality ?? base.workerForm.requireNationality),
      showJoiningDate: Boolean(wf?.showJoiningDate ?? base.workerForm.showJoiningDate),
      requireJoiningDate: Boolean(wf?.requireJoiningDate ?? base.workerForm.requireJoiningDate),
      showProfilePhoto: Boolean(wf?.showProfilePhoto ?? base.workerForm.showProfilePhoto),
      requireProfilePhoto: Boolean(wf?.requireProfilePhoto ?? base.workerForm.requireProfilePhoto),
      showEidFront: Boolean(wf?.showEidFront ?? base.workerForm.showEidFront),
      requireEidFront: Boolean(wf?.requireEidFront ?? base.workerForm.requireEidFront),
      showEidBack: Boolean(wf?.showEidBack ?? base.workerForm.showEidBack),
      requireEidBack: Boolean(wf?.requireEidBack ?? base.workerForm.requireEidBack),
    },
  };
}

const SETTINGS_CACHE_KEY = 'mesapro_app_settings_v1';

export function readCachedAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    return sanitizeAppSettings(JSON.parse(raw) as Partial<AppSettings>);
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function writeCachedAppSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(sanitizeAppSettings(settings)));
  } catch {
    // ignore storage errors
  }
}

export async function getAppSettings(): Promise<AppSettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'global'));
    if (snap.exists()) {
      const merged = sanitizeAppSettings(snap.data() as Partial<AppSettings>);
      writeCachedAppSettings(merged);
      return merged;
    }
    return readCachedAppSettings();
  } catch {
    return readCachedAppSettings();
  }
}

export async function saveAppSettings(next: AppSettings): Promise<AppSettings> {
  const clean = sanitizeAppSettings(next);
  writeCachedAppSettings(clean);
  try {
    await setDoc(doc(db, 'settings', 'global'), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
    return clean;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/global');
  }
}

