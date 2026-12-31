import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Edit3,
  Globe2,
  History,
  Home,
  PauseCircle,
  Phone,
  PlayCircle,
  Printer,
  QrCode,
  RefreshCw,
  Repeat,
  Save,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { parseFriendlyError } from '../lib/firebase';
import { Lang } from '../lib/i18n';
import { formatAed, todayKey } from '../lib/imageUtils';
import {
  adminUpdateWorker,
  changeSubscriptionPackage,
  getWorkerKyc,
  getWorkerMealLogs,
  getWorkerPayments,
  getWorkerSubscriptions,
  recordPayment,
  renewWorkerSubscription,
  reviewWorkerApplication,
  updateSubscriptionStatus,
} from '../services/cateringService';
import {
  ApplicationStatus,
  AttendanceRecord,
  FoodPackage,
  MEAL_PLAN_META,
  MealLog,
  MealType,
  Payment,
  PaymentMethod,
  Subscription,
  Worker,
  WorkerKyc,
} from '../types/catering';
import { QrDisplay } from './QrDisplay';

export interface DemoWorkerActions {
  onUpdateWorker: (workerId: string, updates: Partial<Worker>) => void;
  onSetMealStatus: (
    workerId: string,
    status: Subscription['status'],
    subId?: string
  ) => void;
  onApproveWorker: (workerId: string, activateSub: boolean) => void;
  onRejectWorker: (workerId: string, note: string) => void;
  onSuspendToggle: (workerId: string) => void;
  onRenewSubscription: (params: {
    worker: Worker;
    pkg: FoodPackage;
    startDate: string;
    amountPaidAed: number;
    paymentMethod: PaymentMethod;
    notes?: string;
  }) => void;
  onChangePackage: (sub: Subscription, newPkg: FoodPackage, startDate: string) => void;
  onRecordPayment: (params: {
    worker: Worker;
    sub: Subscription;
    amountAed: number;
    paymentMethod: PaymentMethod;
    notes?: string;
  }) => void;
}

interface WorkerProfileModalProps {
  lang: Lang;
  worker: Worker;
  packages: FoodPackage[];
  allSubscriptions: Subscription[];
  allPayments: Payment[];
  todayAttendance: AttendanceRecord[];
  demoMealLogs?: MealLog[];
  canManage: boolean;
  isDemoActive: boolean;
  demoActions?: DemoWorkerActions;
  onClose: () => void;
  onUpdated: () => void;
}

type ActivePanel = 'none' | 'pay' | 'renew' | 'changePlan' | 'edit';
type HistoryTab = 'subscriptions' | 'payments' | 'meals';

const PROJECT_PRESETS = ['DTC', 'Medical', 'Metro', 'Airport'];

export function WorkerProfileModal({
  lang,
  worker,
  packages,
  allSubscriptions,
  allPayments,
  todayAttendance,
  demoMealLogs,
  canManage,
  isDemoActive,
  demoActions,
  onClose,
  onUpdated,
}: WorkerProfileModalProps) {
  const isBn = lang === 'bn';
  const today = todayKey();

  const [kyc, setKyc] = useState<WorkerKyc | null>(null);
  const [liveSubs, setLiveSubs] = useState<Subscription[]>([]);
  const [livePayments, setLivePayments] = useState<Payment[]>([]);
  const [liveMealLogs, setLiveMealLogs] = useState<MealLog[]>([]);
  const [loading, setLoading] = useState(false);

  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [historyTab, setHistoryTab] = useState<HistoryTab>('subscriptions');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Payment form
  const [paySubId, setPaySubId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payNotes, setPayNotes] = useState('');

  // Renew / Start New Meal form
  const [renewPkgId, setRenewPkgId] = useState(packages[0]?.id || '');
  const [renewStartDate, setRenewStartDate] = useState(today);
  const [renewPaid, setRenewPaid] = useState('');
  const [renewMethod, setRenewMethod] = useState<PaymentMethod>('cash');
  const [renewNotes, setRenewNotes] = useState('');

  // Change Package form
  const [changePkgId, setChangePkgId] = useState(packages[0]?.id || '');
  const [changeStartDate, setChangeStartDate] = useState(today);

  // Edit profile form
  const [editForm, setEditForm] = useState({
    fullName: worker.fullName,
    phone: worker.phone,
    projectName: worker.projectName || '',
    companyName: worker.companyName,
    villaNumber: worker.villaNumber,
    roomNumber: worker.roomNumber,
    department: worker.department,
    designation: worker.designation,
  });

  // Escape key closes modal
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const loadLiveDetails = async () => {
    if (isDemoActive) return;
    setLoading(true);
    setError('');
    try {
      const [k, s, p, m] = await Promise.all([
        canManage ? getWorkerKyc(worker.id).catch(() => null) : Promise.resolve(null),
        getWorkerSubscriptions(worker.id),
        getWorkerPayments(worker.id),
        getWorkerMealLogs(worker.id),
      ]);
      setKyc(k);
      setLiveSubs(s);
      setLivePayments(p);
      setLiveMealLogs(m);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  // Reload when worker.id changes
  useEffect(() => {
    setEditForm({
      fullName: worker.fullName,
      phone: worker.phone,
      projectName: worker.projectName || '',
      companyName: worker.companyName,
      villaNumber: worker.villaNumber,
      roomNumber: worker.roomNumber,
      department: worker.department,
      designation: worker.designation,
    });
    setActivePanel('none');
    setNotice('');
    setError('');
    if (packages[0]?.id) {
      setRenewPkgId(packages[0].id);
      setChangePkgId(worker.activePackageId || packages[0].id);
    }
    if (!isDemoActive) {
      void loadLiveDetails();
    } else {
      setKyc(null);
    }
  }, [worker.id, isDemoActive]);

  // Unified data lists (Demo vs Live)
  const subs = useMemo(() => {
    if (isDemoActive) {
      return allSubscriptions
        .filter((s) => s.workerId === worker.id)
        .sort((a, b) => b.startDate.localeCompare(a.startDate));
    }
    return [...liveSubs].sort((a, b) => b.startDate.localeCompare(a.startDate));
  }, [isDemoActive, allSubscriptions, liveSubs, worker.id]);

  const payments = useMemo(() => {
    if (isDemoActive) {
      return allPayments
        .filter((p) => p.workerId === worker.id)
        .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
    }
    return livePayments;
  }, [isDemoActive, allPayments, livePayments, worker.id]);

  const primarySub = useMemo(() => {
    if (worker.activeSubscriptionId) {
      const exact = subs.find((s) => s.id === worker.activeSubscriptionId);
      if (exact) return exact;
    }
    return (
      subs.find((s) => s.status === 'active') ||
      subs.find((s) => s.status === 'suspended') ||
      subs[0] ||
      null
    );
  }, [subs, worker.activeSubscriptionId]);

  // Keep payment subscription target synced
  useEffect(() => {
    if (primarySub && !subs.some((s) => s.id === paySubId)) {
      setPaySubId(primarySub.id);
    }
  }, [primarySub, subs, paySubId]);

  // Fallback package list in Demo mode if Firestore has no packages yet
  const effectivePackages = useMemo<FoodPackage[]>(() => {
    if (packages.length > 0) return packages;
    return [
      {
        id: 'demo_pkg_all',
        name: '1 Month All Meals',
        nameBn: '১ মাস সব বেলা (৩ বেলা)',
        durationType: '1_month',
        durationDays: 30,
        mealPlan: 'all_meals',
        mealsPerDay: 3,
        totalMeals: 90,
        priceAed: 420,
        active: true,
      },
      {
        id: 'demo_pkg_ld',
        name: '1 Month Lunch + Dinner',
        nameBn: '১ মাস দুপুর + রাত',
        durationType: '1_month',
        durationDays: 30,
        mealPlan: 'lunch_dinner',
        mealsPerDay: 2,
        totalMeals: 60,
        priceAed: 320,
        active: true,
      },
      {
        id: 'demo_pkg_lunch',
        name: '15 Days Lunch Basic',
        nameBn: '১৫ দিন দুপুরের খাবার',
        durationType: '15_days',
        durationDays: 15,
        mealPlan: 'lunch',
        mealsPerDay: 1,
        totalMeals: 15,
        priceAed: 210,
        active: true,
      },
      {
        id: 'demo_pkg_dinner',
        name: '1 Month Dinner Only',
        nameBn: '১ মাস শুধু রাতের খাবার',
        durationType: '1_month',
        durationDays: 30,
        mealPlan: 'dinner',
        mealsPerDay: 1,
        totalMeals: 30,
        priceAed: 220,
        active: true,
      },
    ];
  }, [packages]);

  useEffect(() => {
    if (effectivePackages.length > 0) {
      if (!effectivePackages.some((p) => p.id === renewPkgId)) {
        setRenewPkgId(effectivePackages[0].id);
      }
      if (!effectivePackages.some((p) => p.id === changePkgId)) {
        setChangePkgId(effectivePackages[0].id);
      }
    }
  }, [effectivePackages, renewPkgId, changePkgId]);

  const totalDueAed = useMemo(
    () =>
      subs.reduce(
        (sum, s) => sum + Math.max(0, Number(s.priceAed || 0) - Number(s.amountPaidAed || 0)),
        0
      ),
    [subs]
  );

  const selectedPaySub = subs.find((s) => s.id === paySubId) || primarySub;
  const selectedPayDue = selectedPaySub
    ? Math.max(0, Number(selectedPaySub.priceAed || 0) - Number(selectedPaySub.amountPaidAed || 0))
    : 0;

  const todayAtt = todayAttendance.find(
    (a) => a.workerId === worker.id && a.dateKey === today
  );

  const mealsUsed = primarySub?.mealsConsumed ?? 0;
  const totalMeals = primarySub?.totalMeals ?? 0;
  const mealsRemaining = Math.max(0, totalMeals - mealsUsed);
  const progressPct = totalMeals > 0 ? Math.min(100, Math.round((mealsUsed / totalMeals) * 100)) : 0;

  const allowedMeals: MealType[] = worker.activeMealPlan
    ? MEAL_PLAN_META[worker.activeMealPlan]?.meals || []
    : [];

  const isMealActive = worker.subscriptionStatus === 'active';
  const isMealPaused = worker.subscriptionStatus === 'suspended';
  const isPending =
    worker.applicationStatus === 'pending' || worker.applicationStatus === 'correction_requested';

  const flashNotice = (msg: string) => {
    setError('');
    setNotice(msg);
  };

  // --- ACTIONS ---

  const handlePauseMeal = async () => {
    setBusy(true);
    setError('');
    try {
      if (isDemoActive && demoActions) {
        demoActions.onSetMealStatus(worker.id, 'suspended', primarySub?.id);
        flashNotice(
          isBn
            ? `${worker.fullName}-এর মিল বন্ধ (Pause) করা হয়েছে।`
            : `Meal service paused for ${worker.fullName}.`
        );
      } else if (primarySub) {
        await updateSubscriptionStatus({ sub: primarySub, status: 'suspended' });
        await loadLiveDetails();
        onUpdated();
        flashNotice(
          isBn
            ? `${worker.fullName}-এর মিল বন্ধ (Pause) করা হয়েছে।`
            : `Meal service paused for ${worker.fullName}.`
        );
      } else {
        await reviewWorkerApplication({
          worker,
          decision: 'suspended',
          reviewNotes: 'Meal stopped from quick profile',
        });
        onUpdated();
        flashNotice(isBn ? 'মিল বন্ধ করা হয়েছে।' : 'Worker meal access suspended.');
      }
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResumeMeal = async () => {
    setBusy(true);
    setError('');
    try {
      if (isDemoActive && demoActions) {
        demoActions.onSetMealStatus(worker.id, 'active', primarySub?.id);
        flashNotice(
          isBn
            ? `${worker.fullName}-এর মিল আবার চালু করা হয়েছে।`
            : `Meal service resumed for ${worker.fullName}.`
        );
      } else if (primarySub) {
        await updateSubscriptionStatus({ sub: primarySub, status: 'active' });
        await loadLiveDetails();
        onUpdated();
        flashNotice(
          isBn
            ? `${worker.fullName}-এর মিল আবার চালু করা হয়েছে।`
            : `Meal service resumed for ${worker.fullName}.`
        );
      } else {
        setActivePanel('renew');
      }
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleApproveAndActivate = async () => {
    setBusy(true);
    setError('');
    try {
      if (isDemoActive && demoActions) {
        demoActions.onApproveWorker(worker.id, true);
        flashNotice(
          isBn
            ? `${worker.fullName}-কে অনুমোদন দিয়ে মিল চালু করা হয়েছে।`
            : `${worker.fullName} approved and meal plan activated.`
        );
      } else {
        await reviewWorkerApplication({
          worker,
          decision: 'approved',
          reviewNotes: 'Approved from quick profile',
          activateSubscription: true,
        });
        await loadLiveDetails();
        onUpdated();
        flashNotice(
          isBn
            ? `${worker.fullName}-কে অনুমোদন দিয়ে মিল চালু করা হয়েছে।`
            : `${worker.fullName} approved and meal plan activated.`
        );
      }
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    setBusy(true);
    setError('');
    try {
      if (isDemoActive && demoActions) {
        demoActions.onRejectWorker(worker.id, 'Rejected from quick profile');
        flashNotice(isBn ? 'আবেদন বাতিল করা হয়েছে।' : 'Application rejected.');
      } else {
        await reviewWorkerApplication({
          worker,
          decision: 'rejected',
          reviewNotes: 'Rejected from quick profile',
        });
        await loadLiveDetails();
        onUpdated();
        flashNotice(isBn ? 'আবেদন বাতিল করা হয়েছে।' : 'Application rejected.');
      }
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSuspendAccountToggle = async () => {
    setBusy(true);
    setError('');
    try {
      if (isDemoActive && demoActions) {
        demoActions.onSuspendToggle(worker.id);
        flashNotice(
          worker.applicationStatus === 'suspended'
            ? isBn
              ? 'একাউন্ট পুনরায় চালু করা হয়েছে।'
              : 'Account restored and activated.'
            : isBn
              ? 'একাউন্ট স্থগিত করা হয়েছে।'
              : 'Account suspended.'
        );
      } else {
        const nextStatus: ApplicationStatus =
          worker.applicationStatus === 'suspended' ? 'approved' : 'suspended';
        await reviewWorkerApplication({
          worker,
          decision: nextStatus,
          reviewNotes:
            nextStatus === 'suspended' ? 'Suspended by Admin' : 'Restored by Admin',
          activateSubscription: nextStatus === 'approved',
        });
        await loadLiveDetails();
        onUpdated();
        flashNotice(
          nextStatus === 'suspended'
            ? isBn
              ? 'একাউন্ট স্থগিত করা হয়েছে।'
              : 'Account suspended.'
            : isBn
              ? 'একাউন্ট পুনরায় চালু করা হয়েছে।'
              : 'Account restored and activated.'
        );
      }
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayment = async () => {
    if (!selectedPaySub) {
      setError(isBn ? 'প্রথমে একটি সাবস্ক্রিপশন শুরু করুন।' : 'Start a subscription first.');
      return;
    }
    const amt = Number(payAmount);
    if (!amt || amt <= 0) {
      setError(isBn ? 'সঠিক টাকার পরিমাণ লিখুন।' : 'Enter a valid payment amount.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (isDemoActive && demoActions) {
        demoActions.onRecordPayment({
          worker,
          sub: selectedPaySub,
          amountAed: amt,
          paymentMethod: payMethod,
          notes: payNotes,
        });
        flashNotice(
          isBn
            ? `${formatAed(amt)} পেমেন্ট সফলভাবে যুক্ত হয়েছে।`
            : `Recorded ${formatAed(amt)} payment.`
        );
      } else {
        await recordPayment({
          worker,
          subscription: selectedPaySub,
          amountAed: amt,
          paymentMethod: payMethod,
          notes: payNotes,
        });
        await loadLiveDetails();
        onUpdated();
        flashNotice(
          isBn
            ? `${formatAed(amt)} পেমেন্ট সফলভাবে রেকর্ড হয়েছে।`
            : `Recorded ${formatAed(amt)} payment.`
        );
      }
      setPayAmount('');
      setPayNotes('');
      setActivePanel('none');
      setHistoryTab('payments');
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRenewSubmit = async () => {
    const pkg = effectivePackages.find((p) => p.id === renewPkgId);
    if (!pkg) return;
    const paid = Number(renewPaid || 0);
    setBusy(true);
    setError('');
    try {
      if (isDemoActive && demoActions) {
        demoActions.onRenewSubscription({
          worker,
          pkg,
          startDate: renewStartDate || today,
          amountPaidAed: paid,
          paymentMethod: renewMethod,
          notes: renewNotes,
        });
        flashNotice(
          isBn
            ? `নতুন "${pkg.name}" মিল প্যাকেজ চালু হয়েছে।`
            : `Started new "${pkg.name}" meal plan.`
        );
      } else {
        await renewWorkerSubscription({
          worker,
          pkg,
          startDate: renewStartDate || today,
          activateImmediately: true,
          amountPaidAed: paid,
          paymentMethod: renewMethod,
          notes: renewNotes,
        });
        await loadLiveDetails();
        onUpdated();
        flashNotice(
          isBn
            ? `নতুন "${pkg.name}" মিল প্যাকেজ চালু হয়েছে।`
            : `Started new "${pkg.name}" meal plan.`
        );
      }
      setRenewPaid('');
      setRenewNotes('');
      setActivePanel('none');
      setHistoryTab('subscriptions');
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleChangePlanSubmit = async () => {
    if (!primarySub) {
      setError(isBn ? 'কোনো সাবস্ক্রিপশন পাওয়া যায়নি।' : 'No subscription found to update.');
      return;
    }
    const newPkg = effectivePackages.find((p) => p.id === changePkgId);
    if (!newPkg) return;
    setBusy(true);
    setError('');
    try {
      if (isDemoActive && demoActions) {
        demoActions.onChangePackage(primarySub, newPkg, changeStartDate || today);
        flashNotice(
          isBn
            ? `প্যাকেজ পরিবর্তন করে "${newPkg.name}" করা হয়েছে।`
            : `Package changed to "${newPkg.name}".`
        );
      } else {
        await changeSubscriptionPackage({
          sub: primarySub,
          newPkg,
          startDate: changeStartDate || today,
        });
        await loadLiveDetails();
        onUpdated();
        flashNotice(
          isBn
            ? `প্যাকেজ পরিবর্তন করে "${newPkg.name}" করা হয়েছে।`
            : `Package changed to "${newPkg.name}".`
        );
      }
      setActivePanel('none');
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async () => {
    setBusy(true);
    setError('');
    try {
      if (isDemoActive && demoActions) {
        demoActions.onUpdateWorker(worker.id, editForm);
        flashNotice(isBn ? 'প্রোফাইল তথ্য আপডেট হয়েছে।' : 'Worker profile updated.');
      } else {
        await adminUpdateWorker(worker.id, editForm);
        onUpdated();
        flashNotice(isBn ? 'প্রোফাইল তথ্য আপডেট হয়েছে।' : 'Worker profile updated.');
      }
      setActivePanel('none');
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const initials = worker.fullName
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const statusTone =
    worker.applicationStatus === 'approved'
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
      : worker.applicationStatus === 'rejected' || worker.applicationStatus === 'suspended'
        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';

  const mealStatusTone =
    worker.subscriptionStatus === 'active'
      ? 'bg-emerald-500 text-white'
      : worker.subscriptionStatus === 'suspended'
        ? 'bg-rose-500 text-white'
        : 'bg-slate-500 text-white';

  const mealStatusLabel =
    worker.subscriptionStatus === 'active'
      ? isBn
        ? 'মিল চালু'
        : 'Meal Active'
      : worker.subscriptionStatus === 'suspended'
        ? isBn
          ? 'মিল বন্ধ'
          : 'Meal Paused'
        : worker.subscriptionStatus === 'expired'
          ? isBn
            ? 'মেয়াদ শেষ'
            : 'Expired'
          : isBn
            ? 'চালু নেই'
            : 'Inactive';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-start justify-center p-2 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden my-auto">
        {/* Top Royal-Blue Profile Header */}
        <div className="bg-gradient-to-r from-[#06246e] via-[#0b3ba8] to-[#0e6be8] text-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              {kyc?.profilePhotoData ? (
                <img
                  src={kyc.profilePhotoData}
                  alt={worker.fullName}
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-white/40 shadow-lg shrink-0"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-white/15 border-2 border-white/30 flex items-center justify-center text-2xl font-bold tracking-tight shrink-0 shadow-lg">
                  {initials || 'WK'}
                </div>
              )}
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight truncate">
                    {worker.fullName}
                  </h2>
                  <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wide ${mealStatusTone}`}>
                    {mealStatusLabel}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-blue-100 font-mono">
                  <span className="font-bold text-white">{worker.employeeId}</span>
                  {worker.projectName && (
                    <span className="px-2 py-0.5 rounded bg-white/20 text-white font-sans font-semibold">
                      {worker.projectName}
                    </span>
                  )}
                  <span className="font-sans">{worker.companyName}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-blue-100/90">
                  <span className="inline-flex items-center gap-1">
                    <Home className="w-3.5 h-3.5" />
                    {worker.villaNumber} / {isBn ? 'রুম' : 'Room'} {worker.roomNumber}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Phone className="w-3.5 h-3.5" />
                    {worker.phone}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="w-3.5 h-3.5" />
                    {worker.designation}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/25 text-white transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          {isDemoActive && (
            <div className="mt-3 px-3 py-1.5 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-100 text-[11px] font-medium">
              {isBn
                ? 'ডেমো প্রিভিউ মোড: সব সেটিং (মিল বন্ধ/চালু, পেমেন্ট, নবায়ন, এডিট) সাথে সাথে পরীক্ষা করতে পারবেন।'
                : 'Demo Preview Mode: You can test pausing/resuming meals, payments, renewals, and edits live in memory.'}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {notice && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-medium flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {notice}
              </span>
              <button type="button" onClick={() => setNotice('')} className="opacity-70 hover:opacity-100">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-medium flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {error}
              </span>
              <button type="button" onClick={() => setError('')} className="opacity-70 hover:opacity-100">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* 4-Card Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {isBn ? 'আবেদনের অবস্থা' : 'Application'}
              </p>
              <span className={`mt-1.5 inline-flex px-2 py-0.5 rounded-md border text-xs font-semibold capitalize ${statusTone}`}>
                {worker.applicationStatus.replace('_', ' ')}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-800/60">
              <p className="text-[11px] font-medium text-blue-700 dark:text-blue-300">
                {isBn ? 'খাবার বাকি / মোট' : 'Meals Left / Total'}
              </p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-blue-900 dark:text-blue-100">
                {mealsRemaining} <span className="text-xs font-normal text-blue-600 dark:text-blue-400">/ {totalMeals}</span>
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60">
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                {isBn ? 'মোট পরিশোধ' : 'Total Paid'}
              </p>
              <p className="mt-1 text-lg font-bold font-mono tabular-nums text-emerald-800 dark:text-emerald-200">
                {formatAed(worker.totalPaidAed || 0)}
              </p>
            </div>
            <div className={`p-3.5 rounded-xl border ${
              totalDueAed > 0
                ? 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-300/80 dark:border-amber-700/70'
                : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800'
            }`}>
              <p className={`text-[11px] font-medium ${
                totalDueAed > 0 ? 'text-amber-800 dark:text-amber-300' : 'text-slate-500 dark:text-slate-400'
              }`}>
                {isBn ? 'বাকি টাকা (Due)' : 'Balance Due'}
              </p>
              <p className={`mt-1 text-lg font-bold font-mono tabular-nums ${
                totalDueAed > 0 ? 'text-amber-900 dark:text-amber-200' : 'text-slate-700 dark:text-slate-300'
              }`}>
                {formatAed(totalDueAed)}
              </p>
            </div>
          </div>

          {/* All-in-One Management Control Buttons */}
          {canManage && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isBn ? 'এই প্রোফাইলের সব নিয়ন্ত্রণ' : 'Quick Profile Controls'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {/* Pending Approvals */}
                {isPending && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleApproveAndActivate()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      {isBn ? 'অনুমোদন ও মিল চালু' : 'Approve & Start Meal'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReject()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      {isBn ? 'বাতিল করুন' : 'Reject'}
                    </button>
                  </>
                )}

                {/* Pause Meal / Resume Meal */}
                {isMealActive && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePauseMeal()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors"
                  >
                    <PauseCircle className="w-4 h-4" />
                    {isBn ? 'মিল বন্ধ করুন' : 'Stop / Pause Meal'}
                  </button>
                )}
                {(isMealPaused || (worker.applicationStatus === 'approved' && !isMealActive && primarySub)) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleResumeMeal()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
                  >
                    <PlayCircle className="w-4 h-4" />
                    {isBn ? 'মিল আবার চালু করুন' : 'Restart / Resume Meal'}
                  </button>
                )}

                {/* Pay Money */}
                <button
                  type="button"
                  onClick={() => {
                    if (selectedPayDue > 0 && !payAmount) setPayAmount(String(selectedPayDue));
                    setActivePanel(activePanel === 'pay' ? 'none' : 'pay');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    activePanel === 'pay'
                      ? 'bg-amber-600 text-white'
                      : 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                  }`}
                >
                  <Wallet className="w-4 h-4" />
                  {isBn ? 'টাকা জমা / পেমেন্ট' : 'Record Payment'}
                </button>

                {/* Start New / Renew Meal */}
                <button
                  type="button"
                  onClick={() => setActivePanel(activePanel === 'renew' ? 'none' : 'renew')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    activePanel === 'renew'
                      ? 'bg-blue-700 text-white'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {isBn ? 'নতুন মিল শুরু / নবায়ন' : 'Start New / Renew'}
                </button>

                {/* Change Package */}
                {primarySub && (
                  <button
                    type="button"
                    onClick={() => setActivePanel(activePanel === 'changePlan' ? 'none' : 'changePlan')}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      activePanel === 'changePlan'
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    {isBn ? 'প্যাকেজ পরিবর্তন' : 'Change Plan'}
                  </button>
                )}

                {/* Edit Profile */}
                <button
                  type="button"
                  onClick={() => setActivePanel(activePanel === 'edit' ? 'none' : 'edit')}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    activePanel === 'edit'
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {isBn ? 'তথ্য এডিট' : 'Edit Profile'}
                </button>

                {/* Suspend / Restore Full Account */}
                {!isPending && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSuspendAccountToggle()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 hover:bg-rose-100"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {worker.applicationStatus === 'suspended'
                      ? isBn
                        ? 'একাউন্ট চালু'
                        : 'Restore Account'
                      : isBn
                        ? 'একাউন্ট স্থগিত'
                        : 'Suspend Account'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Expandable Action Panels */}
          {activePanel === 'pay' && (
            <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/70 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200 inline-flex items-center gap-2">
                  <Wallet className="w-4 h-4" />
                  {isBn ? 'পেমেন্ট গ্রহণ / টাকা জমা করুন' : 'Record Payment'}
                </h3>
                <button type="button" onClick={() => setActivePanel('none')} className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white">
                  {isBn ? 'বন্ধ করুন' : 'Cancel'}
                </button>
              </div>
              {subs.length === 0 ? (
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  {isBn
                    ? 'কোনো সাবস্ক্রিপশন নেই। প্রথমে "নতুন মিল শুরু / নবায়ন" এ গিয়ে প্যাকেজ চালু করুন।'
                    : 'No subscription found. Start a new meal plan first to record payment.'}
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <label className="block sm:col-span-2">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {isBn ? 'সাবস্ক্রিপশন নির্বাচন করুন' : 'Subscription'}
                      </span>
                      <select
                        value={paySubId}
                        onChange={(e) => setPaySubId(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                      >
                        {subs.map((s) => {
                          const due = Math.max(0, s.priceAed - s.amountPaidAed);
                          return (
                            <option key={s.id} value={s.id}>
                              {s.packageName} ({s.status}) — Due: {formatAed(due)}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {isBn ? 'টাকার পরিমাণ (AED)' : 'Amount (AED)'}
                      </span>
                      <input
                        type="number"
                        min={1}
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder={selectedPayDue > 0 ? String(selectedPayDue) : '0'}
                        className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {isBn ? 'মাধ্যম' : 'Method'}
                      </span>
                      <select
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                        className="mt-1 w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                      >
                        <option value="cash">{isBn ? 'নগদ (Cash)' : 'Cash'}</option>
                        <option value="bank_transfer">{isBn ? 'ব্যাংক ট্রান্সফার' : 'Bank Transfer'}</option>
                        <option value="payroll_deduction">{isBn ? 'স্যালারি থেকে কর্তন' : 'Payroll Deduction'}</option>
                        <option value="card">{isBn ? 'কার্ড' : 'Card'}</option>
                      </select>
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={payNotes}
                      onChange={(e) => setPayNotes(e.target.value)}
                      placeholder={isBn ? 'মন্তব্য (ঐচ্ছিক)' : 'Receipt note (optional)'}
                      className="flex-1 min-w-[180px] px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                    />
                    {selectedPayDue > 0 && (
                      <button
                        type="button"
                        onClick={() => setPayAmount(String(selectedPayDue))}
                        className="px-3 py-2 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-amber-400 text-amber-800 dark:text-amber-300 hover:bg-amber-100"
                      >
                        {isBn ? `পূর্ণ বাকি (${formatAed(selectedPayDue)})` : `Fill Due (${formatAed(selectedPayDue)})`}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRecordPayment()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      {isBn ? 'পেমেন্ট সেভ করুন' : 'Confirm Payment'}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {activePanel === 'renew' && (
            <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-300 dark:border-blue-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-blue-900 dark:text-blue-200 inline-flex items-center gap-2">
                  <RefreshCw className="w-4 h-4" />
                  {isBn ? 'নতুন মিল প্যাকেজ শুরু / নবায়ন করুন' : 'Start New / Renew Meal Subscription'}
                </h3>
                <button type="button" onClick={() => setActivePanel('none')} className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white">
                  {isBn ? 'বন্ধ করুন' : 'Cancel'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="block sm:col-span-2">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isBn ? 'ফুড প্যাকেজ' : 'Food Package'}
                  </span>
                  <select
                    value={renewPkgId}
                    onChange={(e) => setRenewPkgId(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                  >
                    {effectivePackages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {isBn && p.nameBn ? p.nameBn : p.name} — {formatAed(p.priceAed)} ({p.durationDays}d)
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isBn ? 'শুরুর তারিখ' : 'Start Date'}
                  </span>
                  <input
                    type="date"
                    value={renewStartDate}
                    onChange={(e) => setRenewStartDate(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-xs font-mono rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    {isBn ? 'এখন জমা (AED)' : 'Paid Now (AED)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={renewPaid}
                    onChange={(e) => setRenewPaid(e.target.value)}
                    placeholder="0"
                    className="mt-1 w-full px-3 py-2 text-sm font-mono rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={renewMethod}
                  onChange={(e) => setRenewMethod(e.target.value as PaymentMethod)}
                  className="px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                >
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="payroll_deduction">Payroll Deduction</option>
                  <option value="card">Card</option>
                </select>
                <input
                  type="text"
                  value={renewNotes}
                  onChange={(e) => setRenewNotes(e.target.value)}
                  placeholder={isBn ? 'নোট (ঐচ্ছিক)' : 'Notes (optional)'}
                  className="flex-1 min-w-[160px] px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRenewSubmit()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <PlayCircle className="w-4 h-4" />
                  {isBn ? 'নতুন মিল চালু করুন' : 'Activate New Plan'}
                </button>
              </div>
            </div>
          )}

          {activePanel === 'changePlan' && primarySub && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-300 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                  <Repeat className="w-4 h-4" />
                  {isBn ? 'চলতি প্যাকেজ পরিবর্তন করুন' : 'Change Active Meal Package'}
                </h3>
                <button type="button" onClick={() => setActivePanel('none')} className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white">
                  {isBn ? 'বন্ধ করুন' : 'Cancel'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={changePkgId}
                  onChange={(e) => setChangePkgId(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 text-xs rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                >
                  {effectivePackages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {isBn && p.nameBn ? p.nameBn : p.name} — {formatAed(p.priceAed)} ({p.totalMeals} meals)
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={changeStartDate}
                  onChange={(e) => setChangeStartDate(e.target.value)}
                  className="px-3 py-2 text-xs font-mono rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleChangePlanSubmit()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-slate-900 dark:bg-blue-600 text-white hover:opacity-90"
              >
                <Save className="w-3.5 h-3.5" />
                {isBn ? 'প্যাকেজ আপডেট করুন' : 'Apply New Package'}
              </button>
            </div>
          )}

          {activePanel === 'edit' && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-300 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                  <Edit3 className="w-4 h-4" />
                  {isBn ? 'ওয়ার্কার প্রোফাইল তথ্য সম্পাদনা' : 'Edit Worker Profile Details'}
                </h3>
                <button type="button" onClick={() => setActivePanel('none')} className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white">
                  {isBn ? 'বন্ধ করুন' : 'Cancel'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { key: 'fullName', label: isBn ? 'পুরো নাম' : 'Full Name' },
                  { key: 'phone', label: isBn ? 'ফোন নম্বর' : 'Phone' },
                  { key: 'projectName', label: isBn ? 'প্রজেক্ট' : 'Project', list: 'profile-project-list' },
                  { key: 'companyName', label: isBn ? 'কোম্পানি' : 'Company' },
                  { key: 'villaNumber', label: isBn ? 'ভিলা' : 'Villa' },
                  { key: 'roomNumber', label: isBn ? 'রুম' : 'Room' },
                  { key: 'department', label: isBn ? 'বিভাগ' : 'Department' },
                  { key: 'designation', label: isBn ? 'পদবি' : 'Designation' },
                ].map((field) => (
                  <label key={field.key} className="block">
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {field.label}
                    </span>
                    <input
                      type="text"
                      list={field.list}
                      value={editForm[field.key as keyof typeof editForm]}
                      onChange={(e) =>
                        setEditForm({ ...editForm, [field.key]: e.target.value })
                      }
                      className="mt-1 w-full px-3 py-1.5 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                    />
                  </label>
                ))}
                <datalist id="profile-project-list">
                  {PROJECT_PRESETS.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveEdit()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-slate-900 dark:bg-blue-600 text-white hover:opacity-90"
              >
                <Save className="w-3.5 h-3.5" />
                {isBn ? 'পরিবর্তন সংরক্ষণ করুন' : 'Save Changes'}
              </button>
            </div>
          )}

          {/* Two-Column Info: Active Package + Today's Meals | Identity & QR */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-3 space-y-4">
              {/* Active Package Progress Card */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {isBn ? 'বর্তমান মিল প্যাকেজ' : 'Current Meal Plan'}
                    </p>
                    <p className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      {worker.activePackageName || (isBn ? 'কোনো প্যাকেজ নেই' : 'No Package Assigned')}
                    </p>
                    {worker.subscriptionStartDate && (
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5 inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {worker.subscriptionStartDate} → {worker.subscriptionEndDate}
                      </p>
                    )}
                  </div>
                  <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${mealStatusTone}`}>
                    {mealStatusLabel}
                  </span>
                </div>
                {totalMeals > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-mono text-slate-600 dark:text-slate-400">
                      <span>{isBn ? `খাওয়া হয়েছে: ${mealsUsed}` : `Used: ${mealsUsed}`}</span>
                      <span>{progressPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          worker.subscriptionStatus === 'suspended' ? 'bg-rose-500' : 'bg-blue-600'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Today's 3-Meal Breakdown */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    {isBn ? 'আজকের খাবারের অবস্থা' : "Today's Meal Status"} ({today})
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {(['breakfast', 'lunch', 'dinner'] as MealType[]).map((mt) => {
                      const included = allowedMeals.includes(mt);
                      const taken = Boolean(todayAtt?.[mt]);
                      const label =
                        mt === 'breakfast'
                          ? isBn
                            ? 'সকাল'
                            : 'Breakfast'
                          : mt === 'lunch'
                            ? isBn
                              ? 'দুপুর'
                              : 'Lunch'
                            : isBn
                              ? 'রাত'
                              : 'Dinner';
                      return (
                        <div
                          key={mt}
                          className={`px-3 py-2 rounded-lg border text-center ${
                            taken
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
                              : !included
                                ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400'
                                : 'bg-blue-50/50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/60 text-blue-700 dark:text-blue-300'
                          }`}
                        >
                          <p className="text-xs font-bold">{label}</p>
                          <p className="text-[10px] mt-0.5 font-medium">
                            {taken
                              ? isBn
                                ? 'নিয়েছেন'
                                : 'Taken'
                              : !included
                                ? isBn
                                  ? 'নেই'
                                  : 'N/A'
                                : isBn
                                  ? 'বাকি'
                                  : 'Remaining'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Personal Info Grid */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-2 gap-3 text-xs">
                <div className="flex items-start gap-2">
                  <Building2 className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-slate-500 dark:text-slate-400">{isBn ? 'বিভাগ' : 'Department'}</p>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{worker.department || '—'}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Globe2 className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-slate-500 dark:text-slate-400">{isBn ? 'জাতীয়তা' : 'Nationality'}</p>
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{worker.nationality || '—'}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <UserCheck className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-slate-500 dark:text-slate-400">Emirates ID</p>
                    <p className="font-semibold font-mono text-slate-900 dark:text-slate-100 truncate">
                      {kyc?.emiratesIdNumber || `****-${worker.emiratesIdLast4}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-slate-500 dark:text-slate-400">{isBn ? 'যোগদানের তারিখ' : 'Joined'}</p>
                    <p className="font-semibold font-mono text-slate-900 dark:text-slate-100">{worker.joiningDate || '—'}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: QR Meal Pass */}
            <div className="lg:col-span-2 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex flex-col items-center justify-center text-center space-y-3">
              {worker.qrToken && worker.applicationStatus === 'approved' ? (
                <>
                  <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-sm">
                    <QrDisplay value={worker.qrToken} size={132} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5 text-blue-600" />
                      {isBn ? 'ডিজিটাল মিল পাস' : 'Digital Meal Pass'}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                      {worker.qrToken}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {isBn ? 'পাস প্রিন্ট করুন' : 'Print QR Pass'}
                  </button>
                </>
              ) : (
                <div className="py-6 space-y-2 text-slate-500 dark:text-slate-400">
                  <QrCode className="w-10 h-10 mx-auto opacity-40" />
                  <p className="text-xs font-medium">
                    {isBn
                      ? 'অনুমোদনের পর QR মিল পাস তৈরি হবে'
                      : 'QR Meal Pass generates upon approval'}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* History Tabs (Single Worker Only) */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="flex items-center gap-1 p-1.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
              {([
                { key: 'subscriptions', icon: Repeat, label: isBn ? `সাবস্ক্রিপশন (${subs.length})` : `Subscriptions (${subs.length})` },
                { key: 'payments', icon: Wallet, label: isBn ? `পেমেন্ট (${payments.length})` : `Payments (${payments.length})` },
                { key: 'meals', icon: History, label: isBn ? 'খাবার ইতিহাস' : 'Meal History' },
              ] as const).map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setHistoryTab(tab.key)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      historyTab === tab.key
                        ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="p-4 bg-white dark:bg-slate-900">
              {loading && !isDemoActive ? (
                <p className="text-xs text-slate-500 text-center py-4">
                  {isBn ? 'তথ্য লোড হচ্ছে...' : 'Loading worker history...'}
                </p>
              ) : historyTab === 'subscriptions' ? (
                subs.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4">
                    {isBn ? 'কোনো সাবস্ক্রিপশন রেকর্ড নেই।' : 'No subscription records yet.'}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {subs.map((s) => {
                      const due = Math.max(0, s.priceAed - s.amountPaidAed);
                      return (
                        <div key={s.id} className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                {s.packageName}
                              </span>
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                s.status === 'active'
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                  : s.status === 'suspended'
                                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}>
                                {s.status}
                              </span>
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                s.paymentStatus === 'paid'
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                              }`}>
                                {s.paymentStatus}
                              </span>
                            </div>
                            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                              {s.startDate} → {s.endDate} · Meals: {s.mealsConsumed}/{s.totalMeals} · Paid: {formatAed(s.amountPaidAed)} / {formatAed(s.priceAed)}
                              {due > 0 ? ` (Due ${formatAed(due)})` : ''}
                            </p>
                          </div>
                          {canManage && due > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPaySubId(s.id);
                                setPayAmount(String(due));
                                setActivePanel('pay');
                              }}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 hover:bg-amber-200"
                            >
                              {isBn ? 'বাকি পরিশোধ' : 'Pay Due'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              ) : historyTab === 'payments' ? (
                payments.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4">
                    {isBn ? 'এখনো কোনো পেমেন্ট রেকর্ড হয়নি।' : 'No payments recorded yet.'}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {payments.map((p) => (
                      <div key={p.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {p.receiptNumber}
                          </p>
                          <p className="text-slate-500 dark:text-slate-400">
                            {p.paymentDate} · {p.paymentMethod.replace('_', ' ')} · {p.packageName}
                            {p.notes ? ` — ${p.notes}` : ''}
                          </p>
                        </div>
                        <span className="font-mono font-bold text-sm text-emerald-700 dark:text-emerald-400 shrink-0">
                          {formatAed(p.amountAed)}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              ) : isDemoActive ? (
                (() => {
                  const workerDemoLogs = (demoMealLogs || [])
                    .filter((m) => m.workerId === worker.id)
                    .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
                  if (workerDemoLogs.length > 0) {
                    return (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {workerDemoLogs.slice(0, 20).map((m) => (
                          <div key={m.id} className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-mono text-slate-800 dark:text-slate-200">
                              {m.dateKey} · <strong className="capitalize">{m.mealType}</strong>
                            </span>
                            <div className="flex items-center gap-2">
                              {m.collectedByName && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-medium">
                                  <Users className="w-3 h-3" />
                                  {isBn ? 'নিয়েছেন:' : 'Proxy:'} {m.collectedByName}
                                  {m.collectedByEmployeeId ? ` (${m.collectedByEmployeeId})` : ''}
                                </span>
                              )}
                              <span className="text-slate-500 dark:text-slate-400 capitalize">
                                {m.method.replace('_', ' ')}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  }
                  if (todayAtt && todayAtt.mealsTaken > 0) {
                    return (
                      <div className="space-y-2 text-xs">
                        {(['breakfast', 'lunch', 'dinner'] as MealType[])
                          .filter((mt) => todayAtt[mt])
                          .map((mt) => (
                            <div key={mt} className="py-2 px-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between">
                              <span className="inline-flex items-center gap-2 font-mono text-slate-800 dark:text-slate-200">
                                <Utensils className="w-3.5 h-3.5 text-emerald-600" />
                                {today} · <strong className="capitalize">{mt}</strong>
                              </span>
                              <span className="text-slate-500 dark:text-slate-400">{isBn ? 'পরিবেশন সম্পন্ন' : 'Served'}</span>
                            </div>
                          ))}
                      </div>
                    );
                  }
                  return (
                    <p className="text-xs text-slate-500 text-center py-4">
                      {isBn ? 'আজ এখনো কোনো খাবার গ্রহণ করেননি।' : 'No meals recorded for today.'}
                    </p>
                  );
                })()
              ) : liveMealLogs.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">
                  {isBn ? 'কোনো খাবার গ্রহণের ইতিহাস নেই।' : 'No meals served yet.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {liveMealLogs.slice(0, 20).map((m) => (
                    <div key={m.id} className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-slate-800 dark:text-slate-200">
                        {m.dateKey} · <strong className="capitalize">{m.mealType}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        {m.collectedByName && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-medium">
                            <Users className="w-3 h-3" />
                            {isBn ? 'নিয়েছেন:' : 'Proxy:'} {m.collectedByName}
                            {m.collectedByEmployeeId ? ` (${m.collectedByEmployeeId})` : ''}
                          </span>
                        )}
                        <span className="text-slate-500 dark:text-slate-400 capitalize">
                          {m.method.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
