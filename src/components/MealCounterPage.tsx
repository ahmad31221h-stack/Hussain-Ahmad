import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Delete,
  Globe2,
  Home,
  IdCard,
  Keyboard,
  Link2,
  Phone,
  Search,
  User,
  UserCheck,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { parseFriendlyError } from '../lib/firebase';
import { Lang } from '../lib/i18n';
import { getSuggestedMealTypeFromSettings, todayKey } from '../lib/imageUtils';
import {
  getWorkerKyc,
  listRecentMealLogs,
  verifyAndDistributeMeal,
} from '../services/cateringService';
import {
  AppSettings,
  AttendanceRecord,
  MEAL_PLAN_META,
  MealLog,
  MealType,
  Subscription,
  Worker,
} from '../types/catering';

export interface ProxyPickupRecord {
  id: string;
  dateKey: string;
  mealType: MealType;
  ownerWorkerId: string;
  ownerEmployeeId: string;
  ownerName: string;
  collectorWorkerId: string;
  collectorEmployeeId: string;
  collectorName: string;
}

interface MealCounterPageProps {
  lang: Lang;
  workers: Worker[];
  subscriptions: Subscription[];
  attendance: AttendanceRecord[];
  demoMealLogs?: MealLog[];
  settings?: Pick<
    AppSettings,
    | 'allowProxyPickup'
    | 'autoDetectMealType'
    | 'strictQrOnly'
    | 'showDueWarningAtCounter'
    | 'breakfastStart'
    | 'breakfastEnd'
    | 'lunchStart'
    | 'lunchEnd'
    | 'dinnerStart'
    | 'dinnerEnd'
  >;
  canManage: boolean;
  isDemoActive: boolean;
  onDemoServe: (
    worker: Worker,
    mealType: MealType,
    collectedBy?: Worker,
    method?: 'qr_scan' | 'manual_id'
  ) => { ok: boolean; message: string };
  onMealServed: () => void;
}

export function MealCounterPage({
  lang,
  workers,
  subscriptions,
  attendance,
  demoMealLogs,
  settings,
  canManage,
  isDemoActive,
  onDemoServe,
  onMealServed,
}: MealCounterPageProps) {
  const isBn = lang === 'bn';
  const today = todayKey();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const proxyInputRef = useRef<HTMLInputElement | null>(null);
  const allowProxy = settings?.allowProxyPickup !== false;
  const showDueWarning = settings?.showDueWarningAtCounter !== false;
  const strictQrOnly = Boolean(settings?.strictQrOnly);

  const [mealType, setMealType] = useState<MealType>(() =>
    getSuggestedMealTypeFromSettings(settings)
  );
  // Part 1: Meal owner ID
  const [queryText, setQueryText] = useState('');
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);
  // Part 2: Optional proxy pickup person ID
  const [proxyQuery, setProxyQuery] = useState('');
  const [proxyWorkerId, setProxyWorkerId] = useState<string | null>(null);

  const [proxyRecords, setProxyRecords] = useState<ProxyPickupRecord[]>([]);
  const [hoveredWorkerId, setHoveredWorkerId] = useState<string | null>(null);
  const [hoveredProxyId, setHoveredProxyId] = useState<string | null>(null);
  const [activeField, setActiveField] = useState<'owner' | 'proxy'>('owner');
  const [useSystemKeyboard, setUseSystemKeyboard] = useState(false);
  const [copiedEid, setCopiedEid] = useState(false);
  const [copiedProxyEid, setCopiedProxyEid] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState<string>('');
  const [proxyPhoto, setProxyPhoto] = useState<string>('');
  const [serving, setServing] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'warning';
    text: string;
  } | null>(null);

  const handleCopyEid = (value: string, isProxy = false) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    if (isProxy) {
      setCopiedProxyEid(true);
      window.setTimeout(() => setCopiedProxyEid(false), 1600);
    } else {
      setCopiedEid(true);
      window.setTimeout(() => setCopiedEid(false), 1600);
    }
  };

  // Auto-focus ID input for fast counter workflow
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Load persisted proxy pickup links from today's mealLogs (live or demo)
  useEffect(() => {
    if (isDemoActive) {
      const demoProxies: ProxyPickupRecord[] = (demoMealLogs || [])
        .filter((l) => l.dateKey === today && l.collectedByWorkerId && l.collectedByName)
        .map((l) => ({
          id: l.id,
          dateKey: l.dateKey,
          mealType: l.mealType,
          ownerWorkerId: l.workerId,
          ownerEmployeeId: l.employeeId,
          ownerName: l.workerName,
          collectorWorkerId: l.collectedByWorkerId!,
          collectorEmployeeId: l.collectedByEmployeeId || '',
          collectorName: l.collectedByName!,
        }));
      setProxyRecords(demoProxies);
      return;
    }
    let cancelled = false;
    listRecentMealLogs(today, 250)
      .then((logs) => {
        if (cancelled) return;
        const proxies: ProxyPickupRecord[] = logs
          .filter((l) => l.collectedByWorkerId && l.collectedByName)
          .map((l) => ({
            id: l.id,
            dateKey: l.dateKey,
            mealType: l.mealType,
            ownerWorkerId: l.workerId,
            ownerEmployeeId: l.employeeId,
            ownerName: l.workerName,
            collectorWorkerId: l.collectedByWorkerId!,
            collectorEmployeeId: l.collectedByEmployeeId || '',
            collectorName: l.collectedByName!,
          }));
        setProxyRecords(proxies);
      })
      .catch(() => {
        // silent fallback
      });
    return () => {
      cancelled = true;
    };
  }, [isDemoActive, demoMealLogs, today]);

  const selectedWorker = useMemo(
    () => (selectedWorkerId ? workers.find((w) => w.id === selectedWorkerId) || null : null),
    [workers, selectedWorkerId]
  );

  const proxyWorker = useMemo(
    () => (proxyWorkerId ? workers.find((w) => w.id === proxyWorkerId) || null : null),
    [workers, proxyWorkerId]
  );

  const filterWorkersByQuery = (raw: string, excludeId?: string | null) => {
    const q = raw.trim().toLowerCase();
    if (!q) return [];
    const digitsOnly = q.replace(/\D/g, '');
    return workers
      .filter((w) => {
        if (excludeId && w.id === excludeId) return false;
        const eid = w.employeeId.toLowerCase();
        const eidDigits = eid.replace(/\D/g, '');
        return (
          eid.includes(q) ||
          (digitsOnly.length >= 2 && eidDigits.includes(digitsOnly)) ||
          (w.qrToken || '').toLowerCase().includes(q) ||
          w.fullName.toLowerCase().includes(q) ||
          w.phone.toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  };

  const matches = useMemo(() => filterWorkersByQuery(queryText), [queryText, workers]);
  const proxyMatches = useMemo(
    () => filterWorkersByQuery(proxyQuery, selectedWorkerId),
    [proxyQuery, workers, selectedWorkerId]
  );

  // Immediately show a live side profile while typing, hovering a match, or once selected
  const previewWorker = useMemo(() => {
    if (hoveredWorkerId) {
      const hovered = workers.find((w) => w.id === hoveredWorkerId);
      if (hovered) return hovered;
    }
    if (selectedWorker) return selectedWorker;
    if (queryText.trim() && matches.length > 0) return matches[0];
    return null;
  }, [hoveredWorkerId, workers, selectedWorker, queryText, matches]);

  // Immediately show a live proxy collector profile underneath the owner card while typing, hovering, or once selected
  const previewProxyWorker = useMemo(() => {
    if (hoveredProxyId) {
      const hovered = workers.find((w) => w.id === hoveredProxyId);
      if (hovered) return hovered;
    }
    if (proxyWorker) return proxyWorker;
    if (proxyQuery.trim() && proxyMatches.length > 0) return proxyMatches[0];
    return null;
  }, [hoveredProxyId, workers, proxyWorker, proxyQuery, proxyMatches]);

  // Load KYC profile photo when a real worker is previewed/selected (manager only)
  useEffect(() => {
    setProfilePhoto('');
    if (!previewWorker || isDemoActive || !canManage || !previewWorker.hasProfilePhoto) return;
    let cancelled = false;
    getWorkerKyc(previewWorker.id)
      .then((kyc) => {
        if (!cancelled && kyc?.profilePhotoData) {
          setProfilePhoto(kyc.profilePhotoData);
        }
      })
      .catch(() => {
        // ignore photo fetch errors
      });
    return () => {
      cancelled = true;
    };
  }, [previewWorker?.id, previewWorker?.hasProfilePhoto, isDemoActive, canManage]);

  // Load KYC profile photo for the proxy collector when live
  useEffect(() => {
    setProxyPhoto('');
    if (!previewProxyWorker || isDemoActive || !canManage || !previewProxyWorker.hasProfilePhoto) {
      return;
    }
    let cancelled = false;
    getWorkerKyc(previewProxyWorker.id)
      .then((kyc) => {
        if (!cancelled && kyc?.profilePhotoData) {
          setProxyPhoto(kyc.profilePhotoData);
        }
      })
      .catch(() => {
        // ignore photo fetch errors
      });
    return () => {
      cancelled = true;
    };
  }, [previewProxyWorker?.id, previewProxyWorker?.hasProfilePhoto, isDemoActive, canManage]);

  const activeSub = useMemo(() => {
    if (!selectedWorker) return null;
    return (
      subscriptions.find(
        (s) => s.id === selectedWorker.activeSubscriptionId || s.workerId === selectedWorker.id
      ) || null
    );
  }, [selectedWorker, subscriptions]);

  const selectedAttendance = useMemo(() => {
    if (!selectedWorker) return null;
    return attendance.find((a) => a.workerId === selectedWorker.id && a.dateKey === today) || null;
  }, [selectedWorker, attendance, today]);

  // Proxy notes linked to currently viewed worker (either picked up FOR them, or they picked up FOR others)
  const collectedForSelected = useMemo(
    () =>
      selectedWorker
        ? proxyRecords.filter((r) => r.ownerWorkerId === selectedWorker.id)
        : [],
    [proxyRecords, selectedWorker]
  );
  const pickedUpBySelected = useMemo(
    () =>
      selectedWorker
        ? proxyRecords.filter((r) => r.collectorWorkerId === selectedWorker.id)
        : [],
    [proxyRecords, selectedWorker]
  );

  // Proxy notes linked to currently previewed worker (either picked up FOR them, or they picked up FOR others)
  const collectedForPreview = useMemo(
    () =>
      previewWorker ? proxyRecords.filter((r) => r.ownerWorkerId === previewWorker.id) : [],
    [proxyRecords, previewWorker]
  );
  const pickedUpByPreview = useMemo(
    () =>
      previewWorker ? proxyRecords.filter((r) => r.collectorWorkerId === previewWorker.id) : [],
    [proxyRecords, previewWorker]
  );

  // KPI counters for today
  const eligibleCount = useMemo(
    () => workers.filter((w) => w.applicationStatus !== 'rejected').length,
    [workers]
  );
  const takenCount = useMemo(
    () => workers.filter((w) => w.lastMealDate === today).length,
    [workers, today]
  );
  const remainingCount = Math.max(0, eligibleCount - takenCount);

  // Check eligibility for the selected worker + selected meal session
  const eligibility = useMemo(() => {
    if (!selectedWorker) return { ok: false, reason: '' };
    if (selectedWorker.applicationStatus !== 'approved') {
      return {
        ok: false,
        reason: isBn
          ? `আবেদন এখনো "${selectedWorker.applicationStatus}" অবস্থায় আছে — অনুমোদন ছাড়া খাবার দেওয়া যাবে না।`
          : `Application status is "${selectedWorker.applicationStatus.replace('_', ' ')}". Approval required.`,
      };
    }
    if (selectedWorker.subscriptionStatus !== 'active') {
      return {
        ok: false,
        reason: isBn
          ? 'এই কর্মীর সক্রিয় সাবস্ক্রিপশন নেই।'
          : 'No active food subscription found.',
      };
    }
    if (selectedWorker.subscriptionEndDate && today > selectedWorker.subscriptionEndDate) {
      return {
        ok: false,
        reason: isBn
          ? `সাবস্ক্রিপশনের মেয়াদ ${selectedWorker.subscriptionEndDate} তারিখে শেষ হয়েছে।`
          : `Subscription expired on ${selectedWorker.subscriptionEndDate}.`,
      };
    }
    if (selectedWorker.activeMealPlan) {
      const allowed = MEAL_PLAN_META[selectedWorker.activeMealPlan]?.meals || [];
      if (!allowed.includes(mealType)) {
        return {
          ok: false,
          reason: isBn
            ? `এই কর্মীর প্যাকেজে ${mealType} অন্তর্ভুক্ত নেই।`
            : `Selected meal (${mealType}) is not included in this worker's plan.`,
        };
      }
    }
    const alreadyTakenThisMeal = Boolean(
      selectedAttendance
        ? selectedAttendance[mealType]
        : selectedWorker.lastMealDate === today && selectedWorker.lastMealType === mealType
    );
    if (alreadyTakenThisMeal) {
      return {
        ok: false,
        duplicate: true,
        reason: isBn
          ? `আজকের ${mealType === 'breakfast' ? 'নাস্তা' : mealType === 'lunch' ? 'দুপুরের খাবার' : 'রাতের খাবার'} ইতিমধ্যেই নেওয়া হয়েছে!`
          : `Already received today's ${mealType}! Duplicate serving blocked.`,
      };
    }
    return { ok: true, reason: '' };
  }, [selectedWorker, selectedAttendance, mealType, today, isBn]);

  const applyOwnerQuery = (val: string) => {
    setQueryText(val);
    setFeedback(null);
    const clean = val.trim().toLowerCase();
    if (!clean) {
      setSelectedWorkerId(null);
      return;
    }
    const exact = workers.find(
      (w) =>
        w.employeeId.toLowerCase() === clean ||
        (w.qrToken || '').toLowerCase() === clean
    );
    if (exact) {
      setSelectedWorkerId(exact.id);
      return;
    }
    const partial = filterWorkersByQuery(val);
    setSelectedWorkerId(partial.length === 1 ? partial[0].id : null);
  };

  const applyProxyQuery = (val: string) => {
    setProxyQuery(val);
    setFeedback(null);
    const clean = val.trim().toLowerCase();
    if (!clean) {
      setProxyWorkerId(null);
      return;
    }
    const exact = workers.find(
      (w) =>
        w.id !== selectedWorkerId &&
        (w.employeeId.toLowerCase() === clean ||
          (w.qrToken || '').toLowerCase() === clean)
    );
    if (exact) {
      setProxyWorkerId(exact.id);
      return;
    }
    const partial = filterWorkersByQuery(val, selectedWorkerId);
    setProxyWorkerId(partial.length === 1 ? partial[0].id : null);
  };

  const handleKeypadDigit = (digit: string) => {
    if (activeField === 'owner') {
      applyOwnerQuery(`${queryText}${digit}`);
    } else {
      applyProxyQuery(`${proxyQuery}${digit}`);
    }
  };

  const handleKeypadBackspace = () => {
    if (activeField === 'owner') {
      applyOwnerQuery(queryText.slice(0, -1));
    } else {
      applyProxyQuery(proxyQuery.slice(0, -1));
    }
  };

  const handleKeypadClear = () => {
    if (activeField === 'owner') {
      applyOwnerQuery('');
    } else {
      applyProxyQuery('');
    }
  };

  const handleKeypadOk = () => {
    if (activeField === 'owner') {
      if (!selectedWorker && matches.length > 0) {
        handleSelectWorker(matches[0]);
      } else if (selectedWorker && eligibility.ok) {
        void handleServe();
      }
    } else if (!proxyWorker && proxyMatches.length > 0) {
      handleSelectProxy(proxyMatches[0]);
    } else if (selectedWorker && eligibility.ok) {
      void handleServe();
    }
  };

  const handleSelectWorker = (w: Worker) => {
    setSelectedWorkerId(w.id);
    setHoveredWorkerId(null);
    setQueryText(w.employeeId);
    setFeedback(null);
    if (proxyWorkerId === w.id) {
      setProxyWorkerId(null);
      setProxyQuery('');
    }
  };

  const handleSelectProxy = (w: Worker) => {
    setProxyWorkerId(w.id);
    setProxyQuery(w.employeeId);
    setFeedback(null);
  };

  const handleServe = async () => {
    if (!selectedWorker) {
      setFeedback({
        type: 'error',
        text: isBn
          ? 'প্রথমে ১ম ঘরে যার খাবার তার আইডি নম্বর দিন।'
          : 'Please enter the Meal Owner ID in box 1 first.',
      });
      inputRef.current?.focus();
      return;
    }
    if (strictQrOnly && !canManage) {
      setFeedback({
        type: 'warning',
        text: isBn
          ? 'সেটিংসে Strict QR Only চালু আছে। অনুগ্রহ করে QR Scanner পেজ থেকে স্ক্যান করুন।'
          : 'Strict QR-only mode is enabled in Settings. Please use the QR Scanner page.',
      });
      return;
    }
    if (!allowProxy && (proxyQuery.trim() || proxyWorker)) {
      setFeedback({
        type: 'warning',
        text: isBn
          ? 'সেটিংসে অন্যের মাধ্যমে খাবার গ্রহণ (Proxy Pickup) বন্ধ করা আছে।'
          : 'Proxy meal pickup is disabled in Settings.',
      });
      return;
    }
    if (proxyQuery.trim() && !proxyWorker) {
      setFeedback({
        type: 'error',
        text: isBn
          ? '২য় ঘরে সঠিক সংগ্রহকারীর আইডি নির্বাচন করুন অথবা ঘরটি খালি রাখুন।'
          : 'Select a valid pickup person ID in box 2, or clear it for self-pickup.',
      });
      proxyInputRef.current?.focus();
      return;
    }
    if (!eligibility.ok) {
      setFeedback({
        type: eligibility.duplicate ? 'warning' : 'error',
        text: eligibility.reason,
      });
      return;
    }

    setServing(true);
    setFeedback(null);
    const mealLabel =
      mealType === 'breakfast'
        ? isBn
          ? 'নাস্তা'
          : 'Breakfast'
        : mealType === 'lunch'
          ? isBn
            ? 'দুপুরের খাবার'
            : 'Lunch'
          : isBn
            ? 'রাতের খাবার'
            : 'Dinner';

    try {
      if (isDemoActive) {
        const demoRes = onDemoServe(selectedWorker, mealType, proxyWorker || undefined);
        if (!demoRes.ok) {
          setFeedback({ type: 'warning', text: demoRes.message });
          return;
        }
      } else {
        const res = await verifyAndDistributeMeal({
          worker: selectedWorker,
          mealType,
          method: 'manual_id',
          collectedBy: proxyWorker
            ? {
                workerId: proxyWorker.id,
                employeeId: proxyWorker.employeeId,
                fullName: proxyWorker.fullName,
              }
            : undefined,
        });
        if (!res.allowed) {
          setFeedback({
            type: res.code === 'DUPLICATE_MEAL' ? 'warning' : 'error',
            text: isBn ? res.messageBn : res.message,
          });
          return;
        }
        onMealServed();
      }

      if (proxyWorker) {
        setProxyRecords((prev) => [
          {
            id: `${selectedWorker.id}_${today}_${mealType}_${Date.now()}`,
            dateKey: today,
            mealType,
            ownerWorkerId: selectedWorker.id,
            ownerEmployeeId: selectedWorker.employeeId,
            ownerName: selectedWorker.fullName,
            collectorWorkerId: proxyWorker.id,
            collectorEmployeeId: proxyWorker.employeeId,
            collectorName: proxyWorker.fullName,
          },
          ...prev,
        ]);
        setFeedback({
          type: 'success',
          text: isBn
            ? `সংযুক্ত সম্পন্ন! ${proxyWorker.fullName} (${proxyWorker.employeeId}) এখন ${selectedWorker.fullName} (${selectedWorker.employeeId})-এর ${mealLabel} নিয়ে গেলেন।`
            : `Attached & Served! ${proxyWorker.fullName} (${proxyWorker.employeeId}) collected ${selectedWorker.fullName} (${selectedWorker.employeeId})'s ${mealLabel}.`,
        });
      } else {
        setFeedback({
          type: 'success',
          text: isBn
            ? `${selectedWorker.fullName} (${selectedWorker.employeeId})-কে ${mealLabel} দেওয়া সম্পন্ন হয়েছে। পরবর্তী আইডি দিন।`
            : `Served ${mealLabel} to ${selectedWorker.fullName} (${selectedWorker.employeeId}). Ready for next ID!`,
        });
      }

      // Reset inputs for next worker (keep selectedWorker cleared so next queue person is instant)
      setQueryText('');
      setSelectedWorkerId(null);
      setProxyQuery('');
      setProxyWorkerId(null);
      setActiveField('owner');
      if (useSystemKeyboard) {
        setTimeout(() => inputRef.current?.focus(), 60);
      }
    } catch (err) {
      setFeedback({ type: 'error', text: parseFriendlyError(err) });
    } finally {
      setServing(false);
    }
  };

  const mealOptions: { key: MealType; en: string; bn: string }[] = [
    { key: 'breakfast', en: 'Breakfast', bn: 'নাস্তা' },
    { key: 'lunch', en: 'Lunch', bn: 'দুপুর' },
    { key: 'dinner', en: 'Dinner', bn: 'রাত' },
  ];

  const consumed = activeSub?.mealsConsumed ?? 0;
  const totalMeals = activeSub?.totalMeals ?? 0;
  const usagePct = totalMeals > 0 ? Math.min(100, Math.round((consumed / totalMeals) * 100)) : 0;
  const isDualMode = Boolean(previewWorker && previewProxyWorker);

  return (
    <div className="space-y-3">
      {/* Slim Single-Row Header & Meal Session Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl px-3.5 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-2.5">
        <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2 shrink-0">
          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#0e8eff] to-[#0056d6] text-white flex items-center justify-center shrink-0">
            <Utensils className="w-4 h-4" />
          </span>
          {isBn ? 'দ্রুত খাবার বিতরণ কাউন্টার' : 'Fast Meal Counter'}
        </h1>

        {/* Meal Session Selector & Taken/Left Counters on same row */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            {mealOptions.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => {
                  setMealType(m.key);
                  setFeedback(null);
                }}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                  mealType === m.key
                    ? 'bg-gradient-to-r from-[#0e8eff] to-[#0a66e8] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isBn ? m.bn : m.en}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-semibold">
            <span className="px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 font-mono tabular-nums whitespace-nowrap">
              {isBn ? 'নিয়েছেন:' : 'Taken:'} {takenCount}
            </span>
            <span className="px-2 py-1 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 font-mono tabular-nums whitespace-nowrap">
              {isBn ? 'বাকি:' : 'Left:'} {remainingCount}
            </span>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-4 py-3.5 rounded-xl border text-sm font-medium flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
              : feedback.type === 'warning'
                ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                : 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Two-Column Workspace (Side-by-side on Tablets & Laptops) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* Left Column: 3-Part ID Input Bar + Fixed Compact Keypad + Search Results & Meal Details */}
        <div className="md:col-span-6 lg:col-span-7 space-y-2.5">
          {/* 3-Part ID Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 sm:p-3.5 shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 items-end">
              {/* Part 1: Meal Owner ID */}
              <div className="min-w-0">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 mb-1.5">
                  {isBn ? '১. যার খাবার (Owner ID)' : '1. Meal Owner ID'}
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-blue-600 dark:text-blue-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    ref={inputRef}
                    type="text"
                    inputMode={useSystemKeyboard ? 'text' : 'none'}
                    value={queryText}
                    onFocus={() => setActiveField('owner')}
                    onClick={() => setActiveField('owner')}
                    onChange={(e) => applyOwnerQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (matches.length > 0) handleSelectWorker(matches[0]);
                      }
                    }}
                    placeholder={isBn ? 'EMP-10421' : 'EMP-10421'}
                    className={`w-full pl-9 pr-8 py-2.5 text-sm font-mono font-semibold bg-slate-50 dark:bg-slate-800/80 border-2 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none transition-all ${
                      activeField === 'owner'
                        ? 'border-blue-500 ring-2 ring-blue-500/25'
                        : 'border-blue-200 dark:border-blue-800'
                    }`}
                  />
                  {queryText && (
                    <button
                      type="button"
                      onClick={() => {
                        applyOwnerQuery('');
                        setActiveField('owner');
                        if (useSystemKeyboard) inputRef.current?.focus();
                      }}
                      aria-label="Clear owner ID"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Part 2: Proxy / Pickup Person ID */}
              <div className="min-w-0">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-400 mb-1.5">
                  {isBn ? '২. কে নিয়ে যাচ্ছে (Proxy ID)' : '2. Collected By ID (Optional)'}
                </label>
                <div className="relative">
                  <Users className="w-4 h-4 text-purple-600 dark:text-purple-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    ref={proxyInputRef}
                    type="text"
                    disabled={!allowProxy}
                    inputMode={useSystemKeyboard ? 'text' : 'none'}
                    value={proxyQuery}
                    onFocus={() => setActiveField('proxy')}
                    onClick={() => setActiveField('proxy')}
                    onChange={(e) => applyProxyQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (proxyMatches.length > 0 && !proxyWorker) {
                          handleSelectProxy(proxyMatches[0]);
                        } else if (selectedWorker && eligibility.ok) {
                          void handleServe();
                        }
                      }
                    }}
                    placeholder={
                      !allowProxy
                        ? isBn
                          ? 'সেটিংসে বন্ধ আছে'
                          : 'Disabled in Settings'
                        : isBn
                          ? 'অন্য কেউ হলে ID'
                          : 'Proxy ID if absent'
                    }
                    className={`w-full pl-9 pr-8 py-2.5 text-sm font-mono font-semibold bg-slate-50 dark:bg-slate-800/80 border-2 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:font-sans placeholder:font-normal focus:outline-none transition-all disabled:opacity-55 ${
                      activeField === 'proxy'
                        ? 'border-purple-500 ring-2 ring-purple-500/25'
                        : 'border-purple-200 dark:border-purple-800/80'
                    }`}
                  />
                  {proxyQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        applyProxyQuery('');
                        setActiveField('proxy');
                        if (useSystemKeyboard) proxyInputRef.current?.focus();
                      }}
                      aria-label="Clear proxy ID"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Part 3: Attach & Serve Button */}
              <div className="min-w-0 sm:col-span-2 xl:col-span-1">
                <button
                  type="button"
                  disabled={serving}
                  onClick={() => void handleServe()}
                  className={`w-full py-3 px-3 rounded-xl text-xs sm:text-sm font-bold text-white shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-60 ${
                    proxyWorker
                      ? 'bg-gradient-to-r from-[#7c3aed] to-[#4f46e5] hover:brightness-105'
                      : 'bg-gradient-to-r from-[#16a34a] to-[#059669] hover:brightness-105'
                  }`}
                >
                  {proxyWorker ? <Link2 className="w-4 h-4 shrink-0" /> : <UserCheck className="w-4 h-4 shrink-0" />}
                  <span className="truncate">
                    {serving
                      ? isBn
                        ? 'সংরক্ষণ হচ্ছে...'
                        : 'Saving...'
                      : proxyWorker
                        ? isBn
                          ? '৩. সংযুক্ত করে দিন'
                          : '3. Attach & Serve'
                        : isBn
                          ? '৩. খাবার দিন'
                          : '3. Serve Meal'}
                  </span>
                </button>
              </div>
            </div>

          </div>

          {/* Fixed Compact Built-in Touch Numeric Keypad (always stays in place on one screen) */}
          <div className="bg-white dark:bg-gradient-to-b dark:from-[#0a1d47] dark:to-[#071535] border border-slate-200/80 dark:border-blue-500/35 rounded-2xl p-2 sm:p-2.5 shadow-sm space-y-1.5">
            {/* Keypad Header: Target Box Switcher + System Keyboard Toggle */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/80">
                <button
                  type="button"
                  onClick={() => setActiveField('owner')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    activeField === 'owner'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isBn ? '১. মূল আইডি' : '1. Owner ID'}
                </button>
                <button
                  type="button"
                  disabled={!allowProxy}
                  onClick={() => setActiveField('proxy')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all disabled:opacity-45 ${
                    activeField === 'proxy'
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isBn ? '২. প্রক্সি আইডি' : '2. Proxy ID'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setUseSystemKeyboard((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                  useSystemKeyboard
                    ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-300 dark:border-amber-600 text-amber-800 dark:text-amber-300'
                    : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-400'
                }`}
                title={isBn ? 'নাম লিখতে কীবোর্ড চালু/বন্ধ করুন' : 'Toggle full device keyboard'}
              >
                <Keyboard className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {useSystemKeyboard
                    ? isBn
                      ? 'কীবোর্ড চালু'
                      : 'Keyboard On'
                    : isBn
                      ? 'নাম লিখুন'
                      : 'ABC'}
                </span>
              </button>
            </div>

            {/* 4 x 3 Compact Touch-Friendly Number Pad */}
            <div className="grid grid-cols-3 gap-1.5 select-none">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleKeypadDigit(digit)}
                  className={`h-9 sm:h-10 rounded-lg text-base sm:text-lg font-mono font-bold border transition-all active:scale-95 shadow-sm ${
                    activeField === 'proxy'
                      ? 'bg-purple-50/70 hover:bg-purple-100 dark:bg-[#1e1240]/90 dark:hover:bg-[#2c195c] border-purple-200 dark:border-purple-500/35 text-slate-900 dark:text-white'
                      : 'bg-slate-50 hover:bg-blue-50 dark:bg-[#0f2962]/90 dark:hover:bg-[#173983] border-slate-200 dark:border-blue-400/30 text-slate-900 dark:text-white'
                  }`}
                >
                  {digit}
                </button>
              ))}

              {/* Clear Active Field */}
              <button
                type="button"
                onClick={handleKeypadClear}
                className="h-9 sm:h-10 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/55 dark:hover:bg-rose-900/65 border border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-200 transition-all active:scale-95"
              >
                {isBn ? 'মুছুন' : 'Clear'}
              </button>

              {/* Zero */}
              <button
                type="button"
                onClick={() => handleKeypadDigit('0')}
                className={`h-9 sm:h-10 rounded-lg text-base sm:text-lg font-mono font-bold border transition-all active:scale-95 shadow-sm ${
                  activeField === 'proxy'
                    ? 'bg-purple-50/70 hover:bg-purple-100 dark:bg-[#1e1240]/90 dark:hover:bg-[#2c195c] border-purple-200 dark:border-purple-500/35 text-slate-900 dark:text-white'
                    : 'bg-slate-50 hover:bg-blue-50 dark:bg-[#0f2962]/90 dark:hover:bg-[#173983] border-slate-200 dark:border-blue-400/30 text-slate-900 dark:text-white'
                }`}
              >
                0
              </button>

              {/* Backspace */}
              <button
                type="button"
                onClick={handleKeypadBackspace}
                aria-label="Backspace"
                className="h-9 sm:h-10 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/90 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600/70 text-slate-700 dark:text-slate-100 flex items-center justify-center transition-all active:scale-95"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>

            {/* Bottom Smart Action Strip */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setActiveField(activeField === 'owner' ? 'proxy' : 'owner')}
                className="py-1.5 px-2 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:border-purple-400 transition-colors"
              >
                {activeField === 'owner'
                  ? isBn
                    ? '→ ২. প্রক্সি আইডি দিন'
                    : '→ Go to Proxy ID'
                  : isBn
                    ? '← ১. মূল আইডিতে ফিরুন'
                    : '← Back to Owner ID'}
              </button>
              <button
                type="button"
                onClick={handleKeypadOk}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold text-white shadow-sm transition-all active:scale-95 ${
                  activeField === 'proxy'
                    ? 'bg-gradient-to-r from-[#7c3aed] to-[#5b21b6] hover:brightness-110'
                    : selectedWorker && eligibility.ok
                      ? 'bg-gradient-to-r from-[#16a34a] to-[#059669] hover:brightness-110'
                      : 'bg-gradient-to-r from-[#0e8eff] to-[#0a66e8] hover:brightness-110'
                }`}
              >
                {activeField === 'proxy'
                  ? !proxyWorker && proxyMatches.length > 0
                    ? isBn
                      ? `✓ সিলেক্ট (${proxyMatches[0].employeeId})`
                      : `✓ Pick ${proxyMatches[0].employeeId}`
                    : selectedWorker && eligibility.ok
                      ? isBn
                        ? '✓ সংযুক্ত করে দিন'
                        : '✓ Attach & Serve'
                      : 'OK'
                  : !selectedWorker && matches.length > 0
                    ? isBn
                      ? `✓ সিলেক্ট (${matches[0].employeeId})`
                      : `✓ Pick ${matches[0].employeeId}`
                    : selectedWorker && eligibility.ok
                      ? isBn
                        ? '✓ খাবার দিন'
                        : '✓ Serve Meal'
                      : 'OK'}
              </button>
            </div>
          </div>

          {/* Owner Dropdown Matches (placed BELOW keypad so keypad never shifts off screen) */}
          {queryText.trim() && matches.length > 0 && (!selectedWorker || matches.length > 1) && (
            <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-900 shadow-sm">
              <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-b border-slate-200 dark:border-slate-800">
                {isBn ? `১. যার খাবার — নির্বাচন করুন (${matches.length})` : `Select Meal Owner (${matches.length})`}
              </p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-52 overflow-y-auto sidebar-scroll">
                {matches.map((w) => {
                  const isTaken = w.lastMealDate === today;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onMouseEnter={() => setHoveredWorkerId(w.id)}
                      onMouseLeave={() => setHoveredWorkerId(null)}
                      onClick={() => handleSelectWorker(w)}
                      className={`w-full px-3.5 py-2 flex items-center justify-between gap-2.5 text-left transition-colors ${
                        previewWorker?.id === w.id
                          ? 'bg-blue-50 dark:bg-blue-950/60'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-blue-700 dark:text-blue-300 shrink-0">
                          {w.employeeId}
                        </span>
                        <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                          {w.fullName}
                        </span>
                        {w.projectName && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 shrink-0">
                            {w.projectName}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                          w.applicationStatus !== 'approved'
                            ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                            : isTaken
                              ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                              : 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300'
                        }`}
                      >
                        {w.applicationStatus !== 'approved'
                          ? w.applicationStatus
                          : isTaken
                            ? isBn
                              ? 'নিয়েছেন'
                              : 'Taken'
                            : isBn
                              ? 'বাকি'
                              : 'Ready'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Proxy Dropdown Matches (placed BELOW keypad so keypad never shifts off screen) */}
          {proxyQuery.trim() && proxyMatches.length > 0 && !proxyWorker && (
            <div className="border border-purple-200 dark:border-purple-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900 shadow-sm">
              <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-b border-purple-200 dark:border-purple-800/70">
                {isBn ? `২. কে নিয়ে যাচ্ছে — নির্বাচন করুন (${proxyMatches.length})` : `Select Proxy Collector (${proxyMatches.length})`}
              </p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-52 overflow-y-auto sidebar-scroll">
                {proxyMatches.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onMouseEnter={() => setHoveredProxyId(w.id)}
                    onMouseLeave={() => setHoveredProxyId(null)}
                    onClick={() => {
                      setHoveredProxyId(null);
                      handleSelectProxy(w);
                    }}
                    className={`w-full px-3.5 py-2 flex items-center justify-between gap-2.5 text-left transition-colors ${
                      previewProxyWorker?.id === w.id
                        ? 'bg-purple-50 dark:bg-purple-950/60'
                        : 'hover:bg-purple-50/70 dark:hover:bg-purple-950/30'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-xs text-purple-700 dark:text-purple-300 shrink-0">
                        {w.employeeId}
                      </span>
                      <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                        {w.fullName}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                      {w.villaNumber} / {w.roomNumber}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Meal Verification & Package Details Card */}
          {selectedWorker && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
              {/* Plan Details */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {isBn ? 'খাবারের প্যাকেজ' : 'Active Meal Package'}
                    </p>
                    <p className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                      {selectedWorker.activePackageName || '—'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {selectedWorker.activeMealPlan
                        ? MEAL_PLAN_META[selectedWorker.activeMealPlan]?.label
                        : '—'}
                      {selectedWorker.subscriptionEndDate
                        ? ` · ${isBn ? 'মেয়াদ' : 'Until'} ${selectedWorker.subscriptionEndDate}`
                        : ''}
                    </p>
                  </div>
                  {totalMeals > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60 font-mono text-xs font-bold">
                      {consumed} / {totalMeals} {isBn ? 'ব্যবহৃত' : 'used'}
                    </span>
                  )}
                </div>
                {totalMeals > 0 && (
                  <div className="mt-3 w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0e8eff] to-[#19c74d]"
                      style={{ width: `${usagePct}%` }}
                    />
                  </div>
                )}
                {showDueWarning &&
                  activeSub &&
                  activeSub.priceAed - activeSub.amountPaidAed > 0 && (
                    <div className="mt-3 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {isBn
                          ? `বকেয়া পেমেন্ট: AED ${(activeSub.priceAed - activeSub.amountPaidAed).toFixed(2)}`
                          : `Pending Due Balance: AED ${(activeSub.priceAed - activeSub.amountPaidAed).toFixed(2)}`}
                      </span>
                    </div>
                  )}
                {strictQrOnly && (
                  <div className="mt-3 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 text-xs font-medium text-amber-800 dark:text-amber-300">
                    {isBn
                      ? 'Strict QR Only চালু আছে (অ্যাডমিন ওভাররাইড অনুমোদিত)।'
                      : 'Strict QR-only mode is enabled in Settings (admin override active).'}
                  </div>
                )}
              </div>

              {/* Today's 3-Meal Status */}
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  {isBn ? 'আজকের খাবারের অবস্থা' : "Today's Meal Status"}
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {mealOptions.map((m) => {
                    const allowed = selectedWorker.activeMealPlan
                      ? MEAL_PLAN_META[selectedWorker.activeMealPlan]?.meals.includes(m.key)
                      : true;
                    const taken = Boolean(
                      selectedAttendance
                        ? selectedAttendance[m.key]
                        : selectedWorker.lastMealDate === today &&
                            selectedWorker.lastMealType === m.key
                    );
                    return (
                      <div
                        key={m.key}
                        className={`rounded-xl p-3 text-center border text-xs ${
                          taken
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                            : !allowed
                              ? 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400'
                              : m.key === mealType
                                ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-600 text-blue-700 dark:text-blue-300'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <p className="font-bold text-sm">{isBn ? m.bn : m.en}</p>
                        <p className="text-[11px] mt-1 font-semibold">
                          {taken
                            ? isBn
                              ? 'নিয়েছেন ✓'
                              : 'Taken ✓'
                            : !allowed
                              ? isBn
                                ? 'প্ল্যানে নেই'
                                : 'Not in plan'
                              : isBn
                                ? 'বাকি আছে'
                                : 'Remaining'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Eligibility Warning */}
              {!eligibility.ok && (
                <div
                  className={`p-4 rounded-xl border flex items-center gap-3 text-sm font-semibold ${
                    eligibility.duplicate
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200'
                      : 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <span>{eligibility.reason}</span>
                </div>
              )}

              {/* Attached Proxy History for This Session */}
              {(collectedForSelected.length > 0 || pickedUpBySelected.length > 0) && (
                <div className="p-4 rounded-xl bg-purple-50/70 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/70 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5" />
                    {isBn ? 'সংযুক্ত খাবার গ্রহণের তথ্য (Proxy)' : 'Attached Proxy Pickup Details'}
                  </p>
                  {collectedForSelected.map((r) => (
                    <p key={r.id} className="text-xs text-slate-800 dark:text-slate-200">
                      •{' '}
                      <strong className="capitalize">{r.mealType}</strong>{' '}
                      {isBn ? 'নিয়ে গেছেন:' : 'collected by:'}{' '}
                      <span className="font-semibold text-purple-700 dark:text-purple-300">
                        {r.collectorName} ({r.collectorEmployeeId})
                      </span>
                    </p>
                  ))}
                  {pickedUpBySelected.map((r) => (
                    <p key={r.id} className="text-xs text-slate-800 dark:text-slate-200">
                      •{' '}
                      {isBn ? 'ইনি আরও নিয়ে গেছেন:' : 'Also collected meal for:'}{' '}
                      <span className="font-semibold text-purple-700 dark:text-purple-300">
                        {r.ownerName} ({r.ownerEmployeeId})
                      </span>{' '}
                      — <span className="capitalize font-medium">{r.mealType}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Right Column: Live ID Holder Photo & Complete Profile Card (+ Compact Dual Mode with Proxy Collector) */}
        <div
          className={`md:col-span-6 lg:col-span-5 md:sticky md:top-20 ${
            isDualMode ? 'space-y-2' : 'space-y-3'
          }`}
        >
          {previewWorker ? (
            <div className="bg-white dark:bg-gradient-to-b dark:from-[#071f5e] dark:via-[#061844] dark:to-[#041030] border border-blue-200 dark:border-blue-500/45 rounded-2xl overflow-hidden shadow-lg dark:shadow-[0_0_40px_rgba(14,107,232,0.22)]">
              {/* Glowing Royal-Blue Wave Profile Hero Header */}
              <div
                className={`relative overflow-hidden bg-gradient-to-br from-[#0e6eff] via-[#0a3fa8] to-[#051b52] ${
                  isDualMode ? 'px-3 py-2' : 'px-4 sm:px-5 pt-4 pb-5'
                }`}
              >
                <svg
                  className="pointer-events-none absolute inset-0 w-full h-full opacity-55"
                  viewBox="0 0 600 180"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M0,130 C130,65 240,175 390,110 C490,65 550,95 600,60 L600,180 L0,180 Z"
                    fill="url(#counterWaveGrad1)"
                  />
                  <path
                    d="M0,152 C160,112 270,185 430,132 C510,104 560,120 600,98 L600,180 L0,180 Z"
                    fill="url(#counterWaveGrad2)"
                  />
                  <path
                    d="M-20,60 C120,0 240,95 390,32 C480,-5 550,25 620,-10 L620,65 C540,85 460,30 350,82 C220,145 100,45 -20,115 Z"
                    fill="rgba(56,189,248,0.16)"
                  />
                  <defs>
                    <linearGradient id="counterWaveGrad1" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.28" />
                      <stop offset="50%" stopColor="#2563eb" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#041030" stopOpacity="0.85" />
                    </linearGradient>
                    <linearGradient id="counterWaveGrad2" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#051b52" stopOpacity="0.92" />
                      <stop offset="100%" stopColor="#041030" stopOpacity="0.96" />
                    </linearGradient>
                  </defs>
                </svg>

                {isDualMode ? (
                  /* Dual-Compact Owner Header (~64px total) */
                  <div className="relative z-10 flex items-center gap-2.5">
                    {profilePhoto ? (
                      <img
                        src={profilePhoto}
                        alt={previewWorker.fullName}
                        className="w-12 h-12 rounded-xl object-cover object-top border border-white/40 ring-2 ring-sky-300/35 shadow-[0_0_16px_rgba(56,189,248,0.4)] bg-slate-900 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#29b0ff] via-[#0d7bff] to-[#0544d4] border border-white/40 ring-2 ring-sky-300/30 shadow-[0_0_16px_rgba(56,189,248,0.42)] text-white flex items-center justify-center shrink-0">
                        <span className="text-lg font-extrabold tracking-tight leading-none drop-shadow-sm">
                          {previewWorker.fullName
                            .split(' ')
                            .filter(Boolean)
                            .map((p) => p[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <h2 className="text-sm sm:text-[15px] font-bold tracking-tight text-white leading-tight truncate drop-shadow-sm">
                          {previewWorker.fullName}
                        </h2>
                        <div className="flex items-center gap-1 shrink-0">
                          {previewWorker.projectName && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-white text-[9px] font-bold">
                              {previewWorker.projectName}
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full backdrop-blur-md border text-[9px] font-bold capitalize ${
                              previewWorker.applicationStatus === 'approved' &&
                              previewWorker.subscriptionStatus === 'active'
                                ? 'bg-emerald-950/65 border-emerald-400/45 text-emerald-200'
                                : previewWorker.applicationStatus === 'rejected' ||
                                    previewWorker.applicationStatus === 'suspended'
                                  ? 'bg-rose-950/70 border-rose-400/45 text-rose-200'
                                  : 'bg-amber-950/65 border-amber-400/50 text-amber-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                previewWorker.applicationStatus === 'approved' &&
                                previewWorker.subscriptionStatus === 'active'
                                  ? 'bg-emerald-400'
                                  : previewWorker.applicationStatus === 'rejected' ||
                                      previewWorker.applicationStatus === 'suspended'
                                    ? 'bg-rose-400'
                                    : 'bg-amber-400'
                              }`}
                            />
                            {previewWorker.applicationStatus === 'approved' &&
                            previewWorker.subscriptionStatus === 'active'
                              ? isBn
                                ? 'সক্রিয়'
                                : 'Active'
                              : previewWorker.applicationStatus.replace('_', ' ')}
                          </span>
                        </div>
                      </div>

                      <div className="mt-1 flex items-center gap-1.5 min-w-0">
                        <span className="px-2 py-0.5 rounded-full bg-[#0d6eff]/80 border border-sky-300/45 text-white font-mono text-[10px] font-bold whitespace-nowrap shrink-0">
                          {previewWorker.employeeId}
                        </span>
                        <span className="text-[10px] text-blue-100/95 truncate">
                          {previewWorker.designation}
                          {previewWorker.companyName ? ` · ${previewWorker.companyName}` : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Spacious Single-Card Owner Header */
                  <>
                    {/* Top-right Project + Glowing Dot Status Pill */}
                    <div className="relative z-10 flex items-center justify-end gap-2 mb-2">
                      {previewWorker.projectName && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 text-white text-[10px] sm:text-[11px] font-bold tracking-wide">
                          {previewWorker.projectName}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full backdrop-blur-md border text-[10px] sm:text-[11px] font-bold capitalize shadow-sm ${
                          previewWorker.applicationStatus === 'approved' &&
                          previewWorker.subscriptionStatus === 'active'
                            ? 'bg-emerald-950/65 border-emerald-400/45 text-emerald-200'
                            : previewWorker.applicationStatus === 'rejected' ||
                                previewWorker.applicationStatus === 'suspended'
                              ? 'bg-rose-950/70 border-rose-400/45 text-rose-200'
                              : 'bg-amber-950/65 border-amber-400/50 text-amber-200'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            previewWorker.applicationStatus === 'approved' &&
                            previewWorker.subscriptionStatus === 'active'
                              ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                              : previewWorker.applicationStatus === 'rejected' ||
                                  previewWorker.applicationStatus === 'suspended'
                                ? 'bg-rose-400 shadow-[0_0_8px_#fb7185]'
                                : 'bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                          }`}
                        />
                        {previewWorker.applicationStatus === 'approved' &&
                        previewWorker.subscriptionStatus === 'active'
                          ? isBn
                            ? 'সক্রিয়'
                            : 'Active'
                          : previewWorker.applicationStatus.replace('_', ' ')}
                      </span>
                    </div>

                    {/* Left Luminous Avatar + Right Name, ID Pill, Designation & Company */}
                    <div className="relative z-10 flex items-center gap-3.5 sm:gap-4 -mt-1">
                      {profilePhoto ? (
                        <img
                          src={profilePhoto}
                          alt={previewWorker.fullName}
                          className="w-20 h-20 lg:w-24 lg:h-24 rounded-2xl object-cover object-top border border-white/40 ring-2 ring-sky-300/35 shadow-[0_0_24px_rgba(56,189,248,0.45)] bg-slate-900 shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-20 lg:w-24 lg:h-24 rounded-2xl bg-gradient-to-br from-[#29b0ff] via-[#0d7bff] to-[#0544d4] border border-white/40 ring-2 ring-sky-300/30 shadow-[0_0_24px_rgba(56,189,248,0.48)] text-white flex flex-col items-center justify-center shrink-0">
                          <span className="text-2xl lg:text-3xl font-extrabold tracking-tight leading-none drop-shadow-sm">
                            {previewWorker.fullName
                              .split(' ')
                              .filter(Boolean)
                              .map((p) => p[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase()}
                          </span>
                          <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-blue-100 mt-1">
                            {isBn ? 'প্রোফাইল' : 'Profile'}
                          </span>
                        </div>
                      )}

                      <div className="min-w-0 flex-1 text-left">
                        <h2 className="text-lg lg:text-2xl font-bold tracking-tight text-white leading-tight drop-shadow-sm break-words">
                          {previewWorker.fullName}
                        </h2>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#0d6eff]/80 border border-sky-300/45 text-white font-mono text-[11px] lg:text-xs font-bold whitespace-nowrap shadow-[0_0_12px_rgba(14,110,255,0.4)]">
                            {previewWorker.employeeId}
                          </span>
                          <span className="text-[11px] lg:text-xs text-blue-100 inline-flex items-center gap-1 font-medium">
                            <Briefcase className="w-3 h-3 text-sky-200 shrink-0" />
                            <span className="truncate">{previewWorker.designation}</span>
                          </span>
                        </div>

                        <p className="mt-1 text-[11px] lg:text-xs text-blue-100/90 flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                          <span className="truncate">
                            {previewWorker.companyName}
                            {previewWorker.department ? ` · ${previewWorker.department}` : ''}
                          </span>
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Lower Body: Quick Select Button + Glass Info Tiles */}
              <div className={isDualMode ? 'px-2.5 py-2 space-y-1.5' : 'px-4 sm:px-5 py-4 space-y-3'}>
                {selectedWorker?.id !== previewWorker.id && (
                  <button
                    type="button"
                    onClick={() => handleSelectWorker(previewWorker)}
                    className={`w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm transition-colors flex items-center justify-center gap-1.5 ${
                      isDualMode ? 'py-1 px-2.5 text-[11px]' : 'py-2 px-3 text-xs'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {isBn
                      ? `নির্বাচন করুন (${previewWorker.employeeId})`
                      : `Select Worker (${previewWorker.employeeId})`}
                  </button>
                )}

                {isDualMode ? (
                  /* Dual-Compact 2×3 Single-Line Info Grid */
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyEid(`****-****-***${previewWorker.emiratesIdLast4}`)
                      }
                      title={`${isBn ? 'এমিরেটস আইডি' : 'Emirates ID'}: ****-****-***${previewWorker.emiratesIdLast4}`}
                      className="w-full text-left px-2 py-1 rounded-lg bg-blue-50/70 hover:bg-blue-50 dark:bg-[#0a2359]/75 dark:hover:bg-[#0d2d70]/85 border border-blue-200/80 dark:border-blue-400/25 flex items-center gap-1.5 transition-colors min-w-0"
                    >
                      <div className="w-5 h-5 rounded-md bg-blue-500/15 dark:bg-sky-500/20 flex items-center justify-center shrink-0">
                        <IdCard className="w-3 h-3 text-blue-600 dark:text-sky-400" />
                      </div>
                      <span className="text-[10.5px] font-mono font-bold text-slate-900 dark:text-white truncate">
                        {copiedEid
                          ? isBn
                            ? 'কপি হয়েছে!'
                            : 'Copied!'
                          : `***${previewWorker.emiratesIdLast4}`}
                      </span>
                    </button>

                    <a
                      href={`tel:${previewWorker.phone.replace(/\s+/g, '')}`}
                      title={`${isBn ? 'ফোন' : 'Phone'}: ${previewWorker.phone}`}
                      className="w-full text-left px-2 py-1 rounded-lg bg-blue-50/70 hover:bg-blue-50 dark:bg-[#0a2359]/75 dark:hover:bg-[#0d2d70]/85 border border-blue-200/80 dark:border-blue-400/25 flex items-center gap-1.5 transition-colors min-w-0"
                    >
                      <div className="w-5 h-5 rounded-md bg-emerald-500/15 dark:bg-emerald-500/20 flex items-center justify-center shrink-0">
                        <Phone className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-[10.5px] font-mono font-bold text-slate-900 dark:text-white truncate">
                        {previewWorker.phone}
                      </span>
                    </a>

                    <div
                      title={`${isBn ? 'ভিলা / রুম' : 'Villa / Room'}: ${previewWorker.villaNumber} / ${previewWorker.roomNumber}`}
                      className="px-2 py-1 rounded-lg bg-blue-50/70 dark:bg-[#0a2359]/75 border border-blue-200/80 dark:border-blue-400/25 flex items-center gap-1.5 min-w-0"
                    >
                      <div className="w-5 h-5 rounded-md bg-amber-500/15 dark:bg-amber-400/20 flex items-center justify-center shrink-0">
                        <Home className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                      </div>
                      <span className="text-[10.5px] font-mono font-bold text-slate-900 dark:text-white truncate">
                        {previewWorker.villaNumber} / {previewWorker.roomNumber}
                      </span>
                    </div>

                    <div
                      title={`${isBn ? 'জাতীয়তা' : 'Nationality'}: ${previewWorker.nationality || '—'}`}
                      className="px-2 py-1 rounded-lg bg-blue-50/70 dark:bg-[#0a2359]/75 border border-blue-200/80 dark:border-blue-400/25 flex items-center gap-1.5 min-w-0"
                    >
                      <div className="w-5 h-5 rounded-md bg-purple-500/15 dark:bg-fuchsia-500/20 flex items-center justify-center shrink-0">
                        <Globe2 className="w-3 h-3 text-purple-600 dark:text-fuchsia-400" />
                      </div>
                      <span className="text-[10.5px] font-bold text-slate-900 dark:text-white truncate">
                        {previewWorker.nationality || '—'}
                      </span>
                    </div>

                    <div
                      title={`${isBn ? 'যোগদানের তারিখ' : 'Joining Date'}: ${previewWorker.joiningDate}`}
                      className="px-2 py-1 rounded-lg bg-blue-50/70 dark:bg-[#0a2359]/75 border border-blue-200/80 dark:border-blue-400/25 flex items-center gap-1.5 min-w-0"
                    >
                      <div className="w-5 h-5 rounded-md bg-teal-500/15 dark:bg-cyan-400/20 flex items-center justify-center shrink-0">
                        <Calendar className="w-3 h-3 text-teal-600 dark:text-cyan-300" />
                      </div>
                      <span className="text-[10.5px] font-mono font-bold text-slate-900 dark:text-white truncate">
                        {previewWorker.joiningDate}
                      </span>
                    </div>

                    <div
                      title={`${isBn ? 'সর্বশেষ খাবার' : 'Last Meal'}: ${
                        previewWorker.lastMealDate
                          ? `${previewWorker.lastMealDate}${previewWorker.lastMealType ? ` (${previewWorker.lastMealType})` : ''}`
                          : isBn
                            ? 'এখনো নেয়নি'
                            : 'None yet'
                      }`}
                      className="px-2 py-1 rounded-lg bg-blue-100/70 dark:bg-[#0d2d75]/80 border border-blue-300/80 dark:border-sky-400/35 flex items-center gap-1.5 min-w-0"
                    >
                      <div className="w-5 h-5 rounded-md bg-sky-500/20 flex items-center justify-center shrink-0">
                        <Utensils className="w-3 h-3 text-blue-600 dark:text-sky-300" />
                      </div>
                      <span className="text-[10.5px] font-bold text-slate-900 dark:text-white truncate">
                        {previewWorker.lastMealDate
                          ? `${previewWorker.lastMealDate}${previewWorker.lastMealType ? ` (${previewWorker.lastMealType})` : ''}`
                          : isBn
                            ? 'এখনো নেয়নি'
                            : 'None yet'}
                      </span>
                    </div>
                  </div>
                ) : (
                  /* Spacious Single-Card Info Grid */
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-2.5">
                    {/* Emirates ID (Click to copy) */}
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyEid(`****-****-***${previewWorker.emiratesIdLast4}`)
                      }
                      className="group w-full text-left px-3 py-2.5 rounded-xl bg-blue-50/70 hover:bg-blue-50 dark:bg-[#0a2359]/75 dark:hover:bg-[#0d2d70]/85 border border-blue-200/80 dark:border-blue-400/25 shadow-sm flex items-center gap-2.5 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-lg bg-blue-500/15 dark:bg-sky-500/20 flex items-center justify-center shrink-0">
                        <IdCard className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] text-slate-500 dark:text-blue-200/75 block">
                          {copiedEid
                            ? isBn
                              ? 'কপি হয়েছে!'
                              : 'Copied!'
                            : isBn
                              ? 'এমিরেটস আইডি'
                              : 'Emirates ID'}
                        </span>
                        <span className="text-[11px] lg:text-xs font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap block truncate">
                          ****-****-***{previewWorker.emiratesIdLast4}
                        </span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-blue-300/70 shrink-0" />
                    </button>

                    {/* Phone Number */}
                    <a
                      href={`tel:${previewWorker.phone.replace(/\s+/g, '')}`}
                      className="group w-full text-left px-3 py-2.5 rounded-xl bg-blue-50/70 hover:bg-blue-50 dark:bg-[#0a2359]/75 dark:hover:bg-[#0d2d70]/85 border border-blue-200/80 dark:border-blue-400/25 shadow-sm flex items-center gap-2.5 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/15 dark:bg-emerald-500/20 flex items-center justify-center shrink-0">
                        <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] text-slate-500 dark:text-blue-200/75 block">
                          {isBn ? 'ফোন নম্বর' : 'Phone Number'}
                        </span>
                        <span className="text-[11px] lg:text-xs font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap block truncate">
                          {previewWorker.phone}
                        </span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-blue-300/70 shrink-0" />
                    </a>

                    {/* Villa / Room */}
                    <div className="px-3 py-2.5 rounded-xl bg-blue-50/70 dark:bg-[#0a2359]/75 border border-blue-200/80 dark:border-blue-400/25 shadow-sm flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-amber-500/15 dark:bg-amber-400/20 flex items-center justify-center shrink-0">
                        <Home className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-500 dark:text-blue-200/75 block">
                          {isBn ? 'ভিলা / রুম' : 'Villa / Room'}
                        </span>
                        <span className="text-[11px] lg:text-xs font-mono font-bold text-slate-900 dark:text-white block truncate">
                          {previewWorker.villaNumber} / {previewWorker.roomNumber}
                        </span>
                      </div>
                    </div>

                    {/* Nationality */}
                    <div className="px-3 py-2.5 rounded-xl bg-blue-50/70 dark:bg-[#0a2359]/75 border border-blue-200/80 dark:border-blue-400/25 shadow-sm flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-purple-500/15 dark:bg-fuchsia-500/20 flex items-center justify-center shrink-0">
                        <Globe2 className="w-4 h-4 text-purple-600 dark:text-fuchsia-400" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-500 dark:text-blue-200/75 block">
                          {isBn ? 'জাতীয়তা' : 'Nationality'}
                        </span>
                        <span className="text-[11px] lg:text-xs font-bold text-slate-900 dark:text-white block truncate">
                          {previewWorker.nationality || '—'}
                        </span>
                      </div>
                    </div>

                    {/* Joining Date */}
                    <div className="px-3 py-2.5 rounded-xl bg-blue-50/70 dark:bg-[#0a2359]/75 border border-blue-200/80 dark:border-blue-400/25 shadow-sm flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-teal-500/15 dark:bg-cyan-400/20 flex items-center justify-center shrink-0">
                        <Calendar className="w-4 h-4 text-teal-600 dark:text-cyan-300" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-500 dark:text-blue-200/75 block">
                          {isBn ? 'যোগদানের তারিখ' : 'Joining Date'}
                        </span>
                        <span className="text-[11px] lg:text-xs font-mono font-bold text-slate-900 dark:text-white block truncate">
                          {previewWorker.joiningDate}
                        </span>
                      </div>
                    </div>

                    {/* Last Meal */}
                    <div className="px-3 py-2.5 rounded-xl bg-blue-100/70 dark:bg-[#0d2d75]/80 border border-blue-300/80 dark:border-sky-400/35 shadow-sm flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-sky-500/20 flex items-center justify-center shrink-0">
                        <Utensils className="w-4 h-4 text-blue-600 dark:text-sky-300" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] text-blue-700 dark:text-sky-200/80 block">
                          {isBn ? 'সর্বশেষ খাবার' : 'Last Meal'}
                        </span>
                        <span className="text-[11px] lg:text-xs font-bold text-slate-900 dark:text-white block truncate">
                          {previewWorker.lastMealDate
                            ? `${previewWorker.lastMealDate}${previewWorker.lastMealType ? ` (${previewWorker.lastMealType})` : ''}`
                            : isBn
                              ? 'এখনো নেয়নি'
                              : 'None yet'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Quick Proxy Badge on Right Profile Card (hidden in dual mode to save vertical space) */}
                {!isDualMode &&
                  (collectedForPreview.length > 0 || pickedUpByPreview.length > 0) && (
                    <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-500/40 text-xs text-purple-800 dark:text-purple-200 space-y-1">
                      {collectedForPreview.map((r) => (
                        <p key={r.id}>
                          <strong>{isBn ? 'সংগ্রহকারী:' : 'Picked up by:'}</strong>{' '}
                          {r.collectorName} ({r.collectorEmployeeId})
                        </p>
                      ))}
                      {pickedUpByPreview.map((r) => (
                        <p key={r.id}>
                          <strong>{isBn ? 'যার খাবার নিয়েছেন:' : 'Picked up for:'}</strong>{' '}
                          {r.ownerName} ({r.ownerEmployeeId})
                        </p>
                      ))}
                    </div>
                  )}
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-blue-500/25 rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center text-center min-h-[360px]">
              <div className="w-24 h-28 rounded-2xl bg-slate-100 dark:bg-blue-950/50 border-2 border-slate-200 dark:border-blue-500/30 flex items-center justify-center text-slate-400 dark:text-blue-400/70 mb-4">
                <User className="w-12 h-12 stroke-[1.5]" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isBn ? 'আইডি হোল্ডারের ছবি ও প্রোফাইল' : 'ID Holder Photo & Profile'}
              </h3>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
                {isBn
                  ? 'বাম পাশে যেকোনো কর্মীর আইডি নম্বর লিখতেই এখানে সাথে সাথে তার ছবি, নাম, প্রজেক্ট, ভিলা ও সম্পূর্ণ তথ্য দেখা যাবে।'
                  : 'As soon as you type an Employee ID on the left, the matching worker photo, name, project, villa, and full profile appear here immediately.'}
              </p>
            </div>
          )}

          {/* Proxy Collector Profile Card directly underneath the Meal Owner Card */}
          {previewProxyWorker && (
            <div className="space-y-1.5">
              {/* Visual Link Connector between Owner & Collector */}
              <div className="flex items-center justify-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-100/90 dark:bg-purple-950/70 border border-purple-300 dark:border-purple-500/50 text-[10px] font-bold text-purple-800 dark:text-purple-200 w-fit mx-auto shadow-sm">
                <Link2 className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                <span>
                  {previewWorker
                    ? isBn
                      ? `${previewWorker.fullName.split(' ')[0]}-এর খাবার সংগ্রহ করছেন ↓`
                      : `Collecting for ${previewWorker.fullName.split(' ')[0]} ↓`
                    : isBn
                      ? 'সংগ্রহকারীর প্রোফাইল (Proxy)'
                      : 'Proxy Collector Profile'}
                </span>
              </div>

              <div className="bg-white dark:bg-gradient-to-b dark:from-[#2b105f] dark:via-[#1e0e47] dark:to-[#12082e] border border-purple-300 dark:border-purple-500/50 rounded-2xl overflow-hidden shadow-lg dark:shadow-[0_0_36px_rgba(147,51,234,0.22)]">
                {/* Flowing Purple-Violet Wave Hero Header (compact so both cards stay in view) */}
                <div className="relative overflow-hidden bg-gradient-to-br from-[#7c3aed] via-[#5b21b6] to-[#2e1065] px-3 py-2">
                  <svg
                    className="pointer-events-none absolute inset-0 w-full h-full opacity-50"
                    viewBox="0 0 600 180"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M0,130 C130,65 240,175 390,110 C490,65 550,95 600,60 L600,180 L0,180 Z"
                      fill="url(#proxyWaveGrad1)"
                    />
                    <path
                      d="M0,152 C160,112 270,185 430,132 C510,104 560,120 600,98 L600,180 L0,180 Z"
                      fill="url(#proxyWaveGrad2)"
                    />
                    <defs>
                      <linearGradient id="proxyWaveGrad1" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#c084fc" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#12082e" stopOpacity="0.88" />
                      </linearGradient>
                      <linearGradient id="proxyWaveGrad2" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#2e1065" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#12082e" stopOpacity="0.96" />
                      </linearGradient>
                    </defs>
                  </svg>

                  {/* Compact Avatar + Name, Collected By Pill, ID Pill & Status in 2 tight rows */}
                  <div className="relative z-10 flex items-center gap-2.5">
                    {proxyPhoto ? (
                      <img
                        src={proxyPhoto}
                        alt={previewProxyWorker.fullName}
                        className="w-12 h-12 rounded-xl object-cover object-top border border-white/40 ring-2 ring-purple-300/40 shadow-[0_0_16px_rgba(192,132,252,0.42)] bg-slate-900 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#c084fc] via-[#9333ea] to-[#5b21b6] border border-white/40 ring-2 ring-purple-300/35 shadow-[0_0_16px_rgba(192,132,252,0.45)] text-white flex items-center justify-center shrink-0">
                        <span className="text-lg font-extrabold tracking-tight leading-none">
                          {previewProxyWorker.fullName
                            .split(' ')
                            .filter(Boolean)
                            .map((p) => p[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h3 className="text-sm sm:text-[15px] font-bold tracking-tight text-white leading-tight truncate">
                            {previewProxyWorker.fullName}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-purple-100 text-[9px] font-bold uppercase tracking-wide">
                            <Users className="w-2.5 h-2.5" />
                            {isBn ? 'সংগ্রহ' : 'Proxy'}
                          </span>
                          {previewProxyWorker.projectName && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-white text-[9px] font-bold">
                              {previewProxyWorker.projectName}
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full backdrop-blur-md border text-[9px] font-bold capitalize ${
                              previewProxyWorker.applicationStatus === 'approved'
                                ? 'bg-emerald-950/65 border-emerald-400/45 text-emerald-200'
                                : 'bg-amber-950/65 border-amber-400/50 text-amber-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                previewProxyWorker.applicationStatus === 'approved'
                                  ? 'bg-emerald-400'
                                  : 'bg-amber-400'
                              }`}
                            />
                            {previewProxyWorker.applicationStatus === 'approved'
                              ? isBn
                                ? 'সক্রিয়'
                                : 'Active'
                              : previewProxyWorker.applicationStatus.replace('_', ' ')}
                          </span>
                        </div>
                      </div>

                      <div className="mt-1 flex items-center gap-1.5 min-w-0">
                        <span className="px-2 py-0.5 rounded-full bg-purple-500/75 border border-purple-200/45 text-white font-mono text-[10px] font-bold whitespace-nowrap shrink-0">
                          {previewProxyWorker.employeeId}
                        </span>
                        <span className="text-[10px] text-purple-100/95 truncate">
                          {previewProxyWorker.designation}
                          {previewProxyWorker.companyName
                            ? ` · ${previewProxyWorker.companyName}`
                            : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Compact Collector Action & 2×2 Mini Info Grid */}
                <div className="px-2.5 py-2 space-y-1.5">
                  {proxyWorker?.id !== previewProxyWorker.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setHoveredProxyId(null);
                        handleSelectProxy(previewProxyWorker);
                      }}
                      className="w-full py-1 px-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold shadow-sm transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      {isBn
                        ? `সংগ্রহকারী নির্বাচন করুন (${previewProxyWorker.employeeId})`
                        : `Select Collector (${previewProxyWorker.employeeId})`}
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyEid(`****-****-***${previewProxyWorker.emiratesIdLast4}`, true)
                      }
                      title={`${isBn ? 'এমিরেটস আইডি' : 'Emirates ID'}: ****-****-***${previewProxyWorker.emiratesIdLast4}`}
                      className="w-full text-left px-2 py-1 rounded-lg bg-purple-50/70 hover:bg-purple-50 dark:bg-[#221048]/80 dark:hover:bg-[#2b145a]/90 border border-purple-200/80 dark:border-purple-400/25 flex items-center gap-1.5 transition-colors min-w-0"
                    >
                      <div className="w-5 h-5 rounded-md bg-purple-500/15 dark:bg-purple-400/20 flex items-center justify-center shrink-0">
                        <IdCard className="w-3 h-3 text-purple-600 dark:text-purple-300" />
                      </div>
                      <span className="text-[10.5px] font-mono font-bold text-slate-900 dark:text-white truncate">
                        {copiedProxyEid
                          ? isBn
                            ? 'কপি হয়েছে!'
                            : 'Copied!'
                          : `***${previewProxyWorker.emiratesIdLast4}`}
                      </span>
                    </button>

                    <a
                      href={`tel:${previewProxyWorker.phone.replace(/\s+/g, '')}`}
                      title={`${isBn ? 'ফোন' : 'Phone'}: ${previewProxyWorker.phone}`}
                      className="w-full text-left px-2 py-1 rounded-lg bg-purple-50/70 hover:bg-purple-50 dark:bg-[#221048]/80 dark:hover:bg-[#2b145a]/90 border border-purple-200/80 dark:border-purple-400/25 flex items-center gap-1.5 transition-colors min-w-0"
                    >
                      <div className="w-5 h-5 rounded-md bg-emerald-500/15 dark:bg-emerald-500/20 flex items-center justify-center shrink-0">
                        <Phone className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <span className="text-[10.5px] font-mono font-bold text-slate-900 dark:text-white truncate">
                        {previewProxyWorker.phone}
                      </span>
                    </a>

                    <div
                      title={`${isBn ? 'ভিলা / রুম' : 'Villa / Room'}: ${previewProxyWorker.villaNumber} / ${previewProxyWorker.roomNumber}`}
                      className="px-2 py-1 rounded-lg bg-purple-50/70 dark:bg-[#221048]/80 border border-purple-200/80 dark:border-purple-400/25 flex items-center gap-1.5 min-w-0"
                    >
                      <div className="w-5 h-5 rounded-md bg-amber-500/15 dark:bg-amber-400/20 flex items-center justify-center shrink-0">
                        <Home className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                      </div>
                      <span className="text-[10.5px] font-mono font-bold text-slate-900 dark:text-white truncate">
                        {previewProxyWorker.villaNumber} / {previewProxyWorker.roomNumber}
                      </span>
                    </div>

                    <div
                      title={`${isBn ? 'জাতীয়তা' : 'Nationality'}: ${previewProxyWorker.nationality || '—'}`}
                      className="px-2 py-1 rounded-lg bg-purple-50/70 dark:bg-[#221048]/80 border border-purple-200/80 dark:border-purple-400/25 flex items-center gap-1.5 min-w-0"
                    >
                      <div className="w-5 h-5 rounded-md bg-fuchsia-500/15 dark:bg-fuchsia-500/20 flex items-center justify-center shrink-0">
                        <Globe2 className="w-3 h-3 text-purple-600 dark:text-fuchsia-300" />
                      </div>
                      <span className="text-[10.5px] font-bold text-slate-900 dark:text-white truncate">
                        {previewProxyWorker.nationality || '—'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
