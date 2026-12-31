import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Eye,
  FileText,
  Globe2,
  Home,
  IdCard,
  Image as ImageIcon,
  Phone,
  PlaySquare,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { parseFriendlyError } from '../lib/firebase';
import { Lang } from '../lib/i18n';
import { formatAed } from '../lib/imageUtils';
import {
  getWorkerKyc,
  getWorkerSubscriptions,
  reviewWorkerApplication,
} from '../services/cateringService';
import {
  ApplicationStatus,
  MealRequest,
  PaymentMethod,
  Subscription,
  Worker,
  WorkerKyc,
} from '../types/catering';
import { MealRequestApprovalsPanel } from './MealRequestApprovalsPanel';

export interface DemoApprovePayload {
  worker: Worker;
  sub?: Subscription;
  decision: ApplicationStatus;
  activateSubscription: boolean;
  paymentAmountAed: number;
  paymentMethod: PaymentMethod;
  paymentNotes: string;
  reviewNotes: string;
}

interface ApprovalQueueProps {
  lang: Lang;
  workers: Worker[];
  subscriptions?: Subscription[];
  mealRequests?: MealRequest[];
  isLocalMode?: boolean;
  initialSelected?: Worker | null;
  isDemoActive?: boolean;
  defaultPaymentMethod?: PaymentMethod;
  onConnectGoogle?: () => Promise<void> | void;
  onDemoDecision?: (payload: DemoApprovePayload) => void;
  onMealRequestUpdated?: () => void;
  onUpdated: () => void;
}

const TABS: { key: ApplicationStatus | 'all'; en: string; bn: string }[] = [
  { key: 'pending', en: 'Pending', bn: 'অপেক্ষমাণ' },
  { key: 'correction_requested', en: 'Correction', bn: 'সংশোধন' },
  { key: 'approved', en: 'Approved', bn: 'অনুমোদিত' },
  { key: 'rejected', en: 'Rejected', bn: 'বাতিল' },
  { key: 'suspended', en: 'Suspended', bn: 'স্থগিত' },
];

// Cross-navigation memory cache so returning to Approvals feels instant (0ms)
const kycMemoryCache = new Map<string, WorkerKyc | null>();

export function ApprovalQueue({
  lang,
  workers,
  subscriptions = [],
  mealRequests = [],
  isLocalMode = false,
  initialSelected,
  isDemoActive = false,
  defaultPaymentMethod = 'cash',
  onConnectGoogle,
  onDemoDecision,
  onMealRequestUpdated,
  onUpdated,
}: ApprovalQueueProps) {
  const isBn = lang === 'bn';
  const pendingMealCount = useMemo(
    () => mealRequests.filter((r) => r.status === 'pending').length,
    [mealRequests]
  );
  const pendingWorkerCount = useMemo(
    () => workers.filter((w) => w.applicationStatus === 'pending').length,
    [workers]
  );
  const [queueMode, setQueueMode] = useState<'meal' | 'worker'>(() =>
    !initialSelected && (pendingMealCount > 0 || pendingWorkerCount === 0 || isDemoActive)
      ? 'meal'
      : 'worker'
  );
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [connectError, setConnectError] = useState('');
  const prevPendingMealCountRef = useRef(pendingMealCount);
  const [filter, setFilter] = useState<ApplicationStatus | 'all'>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialSelected?.id || null);
  const [kyc, setKyc] = useState<WorkerKyc | null>(() =>
    initialSelected ? (kycMemoryCache.get(initialSelected.id) ?? null) : null
  );
  const [liveSub, setLiveSub] = useState<Subscription | null>(null);
  const [loadingKyc, setLoadingKyc] = useState(false);

  const [notes, setNotes] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(defaultPaymentMethod);
  const [paymentNotes, setPaymentNotes] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [previewDoc, setPreviewDoc] = useState<{ label: string; src: string } | null>(null);
  const [copiedEid, setCopiedEid] = useState(false);
  const [docsOpen, setDocsOpen] = useState(true);

  const handleCopyEid = (value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedEid(true);
    window.setTimeout(() => setCopiedEid(false), 1600);
  };

  const getInitials = (name: string) =>
    name
      .split(' ')
      .filter(Boolean)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'WK';

  // Auto-dismiss success banner cleanly so layout stays uncluttered
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(''), 4200);
    return () => window.clearTimeout(t);
  }, [notice]);

  // O(1) indexed lookup for worker subscriptions (eliminates O(N*M) scanning on every keystroke)
  const subsByWorker = useMemo(() => {
    const map = new Map<string, Subscription[]>();
    for (const s of subscriptions) {
      const arr = map.get(s.workerId);
      if (arr) {
        arr.push(s);
      } else {
        map.set(s.workerId, [s]);
      }
    }
    return map;
  }, [subscriptions]);

  const findWorkerSub = (w: Worker): Subscription | null => {
    const mine = subsByWorker.get(w.id);
    if (!mine || mine.length === 0) return null;
    return (
      mine.find((s) => s.id === w.activeSubscriptionId) ||
      mine.find((s) => s.status === 'pending') ||
      mine[0] ||
      null
    );
  };

  // Pre-compute tab counts once per workers change instead of on every keystroke
  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of TABS) counts[t.key] = 0;
    for (const w of workers) {
      counts[w.applicationStatus] = (counts[w.applicationStatus] || 0) + 1;
    }
    return counts;
  }, [workers]);

  // Memoized filtered + searched list
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workers.filter((w) => {
      if (filter !== 'all' && w.applicationStatus !== filter) return false;
      if (!q) return true;
      return (
        w.fullName.toLowerCase().includes(q) ||
        w.employeeId.toLowerCase().includes(q) ||
        w.phone.toLowerCase().includes(q) ||
        w.companyName.toLowerCase().includes(q) ||
        (w.projectName && w.projectName.toLowerCase().includes(q)) ||
        (w.villaNumber && w.villaNumber.toLowerCase().includes(q))
      );
    });
  }, [workers, filter, searchQuery]);

  // Jump straight to initialSelected when navigated from Dashboard / Search
  useEffect(() => {
    if (initialSelected) {
      setQueueMode('worker');
      setFilter(initialSelected.applicationStatus);
      setSelectedId(initialSelected.id);
    }
  }, [initialSelected]);

  // Automatically switch to Meal Requests when a new pending meal request arrives or when demo workers mask empty live registrations
  useEffect(() => {
    const increased = pendingMealCount > prevPendingMealCountRef.current;
    prevPendingMealCountRef.current = pendingMealCount;
    if (
      !initialSelected &&
      pendingMealCount > 0 &&
      (increased || pendingWorkerCount === 0 || isDemoActive)
    ) {
      setQueueMode('meal');
    }
  }, [pendingMealCount, pendingWorkerCount, initialSelected, isDemoActive]);

  // Resolve currently selected worker cleanly (auto-pick first item in active tab for instant smooth feel)
  const selected = useMemo(() => {
    if (selectedId) {
      const exact = filtered.find((w) => w.id === selectedId);
      if (exact) return exact;
    }
    return filtered[0] || null;
  }, [filtered, selectedId]);

  const selectedIndex = useMemo(() => {
    if (!selected) return -1;
    return filtered.findIndex((w) => w.id === selected.id);
  }, [filtered, selected]);

  // Sync form fields & load KYC smoothly with memory cache (no redundant spinner flash)
  useEffect(() => {
    if (!selected) {
      setKyc(null);
      setLiveSub(null);
      setPaymentAmount('');
      setPaymentNotes('');
      setLoadingKyc(false);
      return;
    }

    setNotes(selected.reviewNotes || '');
    setPaymentNotes('');
    setError('');

    const propSub = findWorkerSub(selected);
    setLiveSub(propSub);
    const due = propSub ? Math.max(0, propSub.priceAed - propSub.amountPaidAed) : 0;
    setPaymentAmount(due > 0 ? String(due) : '');

    if (isDemoActive) {
      setKyc(null);
      setLoadingKyc(false);
      return;
    }

    let cancelled = false;
    const hasCachedKyc = kycMemoryCache.has(selected.id);
    if (hasCachedKyc) {
      setKyc(kycMemoryCache.get(selected.id) ?? null);
      setLoadingKyc(false);
    } else {
      setKyc(null);
      setLoadingKyc(true);
    }

    // Fetch KYC only when not cached; fetch live subscription silently only if missing from props
    const needsKycFetch = !hasCachedKyc;
    const needsSubFetch = !propSub;

    if (needsKycFetch || needsSubFetch) {
      Promise.all([
        needsKycFetch ? getWorkerKyc(selected.id).catch(() => null) : Promise.resolve(undefined),
        needsSubFetch
          ? getWorkerSubscriptions(selected.id).catch(() => [] as Subscription[])
          : Promise.resolve(undefined),
      ])
        .then(([fetchedKyc, fetchedSubs]) => {
          if (cancelled) return;
          if (fetchedKyc !== undefined) {
            kycMemoryCache.set(selected.id, fetchedKyc);
            setKyc(fetchedKyc);
          }
          if (fetchedSubs !== undefined) {
            const found =
              fetchedSubs.find((s) => s.id === selected.activeSubscriptionId) ||
              fetchedSubs.find((s) => s.status === 'pending') ||
              fetchedSubs[0] ||
              null;
            setLiveSub(found);
            const liveDue = found ? Math.max(0, found.priceAed - found.amountPaidAed) : 0;
            setPaymentAmount(liveDue > 0 ? String(liveDue) : '');
          }
        })
        .catch(() => {
          // silently keep core profile usable
        })
        .finally(() => {
          if (!cancelled) setLoadingKyc(false);
        });
    }

    // Quietly prefetch next applicant's KYC so stepping forward feels instant
    const nextWorker = selectedIndex >= 0 ? filtered[selectedIndex + 1] : null;
    if (nextWorker && !kycMemoryCache.has(nextWorker.id)) {
      getWorkerKyc(nextWorker.id)
        .then((res) => kycMemoryCache.set(nextWorker.id, res))
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [selected?.id, isDemoActive]);

  const targetSub = useMemo(() => {
    if (!selected) return null;
    return liveSub || findWorkerSub(selected);
  }, [selected, liveSub, subsByWorker]);

  const pkgPrice = targetSub?.priceAed ?? 0;
  const alreadyPaid = targetSub?.amountPaidAed ?? 0;
  const balanceDue = Math.max(0, pkgPrice - alreadyPaid);
  const enteredAmount = Math.max(0, Number(paymentAmount || 0));
  const projectedTotalPaid = alreadyPaid + enteredAmount;
  const projectedDue = Math.max(0, pkgPrice - projectedTotalPaid);
  const projectedStatus =
    pkgPrice > 0 && projectedTotalPaid >= pkgPrice
      ? 'paid'
      : projectedTotalPaid > 0
        ? 'partial'
        : 'unpaid';

  const handleStep = (delta: number) => {
    if (filtered.length === 0) return;
    const nextIdx =
      selectedIndex < 0 ? 0 : (selectedIndex + delta + filtered.length) % filtered.length;
    setSelectedId(filtered[nextIdx].id);
  };

  const handleDecision = async (decision: ApplicationStatus, activateSubscription = false) => {
    if (!selected) return;
    const current = selected;
    const payAmt = decision === 'approved' ? enteredAmount : 0;

    // Pick next worker in the same queue to keep workflow uninterrupted
    const nextCandidate =
      filtered.find((w, idx) => idx > selectedIndex && w.id !== current.id) ||
      filtered.find((w) => w.id !== current.id) ||
      null;

    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (isDemoActive && onDemoDecision) {
        onDemoDecision({
          worker: current,
          sub: targetSub || undefined,
          decision,
          activateSubscription,
          paymentAmountAed: payAmt,
          paymentMethod,
          paymentNotes,
          reviewNotes: notes,
        });
      } else {
        await reviewWorkerApplication({
          worker: current,
          decision,
          reviewNotes: notes,
          activateSubscription,
          paymentAmountAed: payAmt > 0 ? payAmt : undefined,
          paymentMethod: payAmt > 0 ? paymentMethod : undefined,
          paymentNotes: payAmt > 0 ? paymentNotes : undefined,
        });
      }

      setNotice(
        decision === 'approved' && payAmt > 0
          ? isBn
            ? `${current.fullName}-এর ${formatAed(payAmt)} গ্রহণ করে আবেদন অনুমোদন ও মিল চালু করা হয়েছে।`
            : `Accepted ${formatAed(payAmt)} from ${current.fullName}, approved application, and activated meal plan.`
          : isBn
            ? `${current.fullName}-এর আবেদন আপডেট হয়েছে: ${decision}`
            : `Application updated to ${decision.replace('_', ' ')}${activateSubscription ? ' and subscription activated.' : '.'}`
      );
      setSelectedId(nextCandidate?.id || null);
      setPaymentAmount('');
      setPaymentNotes('');
      onUpdated();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-start gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="w-full min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight">
            {isBn ? 'ম্যানেজমেন্ট অনুমোদন সিস্টেম' : 'Management Approval Queue'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            {isBn
              ? 'QR ফর্ম থেকে আসা আবেদন যাচাই করুন, টাকা গ্রহণ করুন এবং এক জায়গায়ই অনুমোদন দিয়ে মিল চালু করুন।'
              : 'Review QR registration forms, record payment, and approve workers seamlessly in one place.'}
          </p>
        </div>
        <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setQueueMode('meal')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                queueMode === 'meal'
                  ? 'bg-[#0057C2] text-white shadow-sm'
                  : 'text-[#0A3B7A] dark:text-sky-200 hover:bg-white/70 dark:hover:bg-slate-800'
              }`}
            >
              <Utensils className="w-3.5 h-3.5" />
              {isBn ? 'মিল ফর্ম আবেদন' : 'Meal Requests'}
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  pendingMealCount > 0
                    ? queueMode === 'meal'
                      ? 'bg-white text-[#0057C2]'
                      : 'bg-rose-500 text-white'
                    : queueMode === 'meal'
                      ? 'bg-white/25 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {pendingMealCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setQueueMode('worker')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                queueMode === 'worker'
                  ? 'bg-[#0057C2] text-white shadow-sm'
                  : 'text-[#0A3B7A] dark:text-sky-200 hover:bg-white/70 dark:hover:bg-slate-800'
              }`}
            >
              <IdCard className="w-3.5 h-3.5" />
              {isBn ? 'ওয়ার্কার রেজিস্ট্রেশন' : 'Worker Registrations'}
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                  pendingWorkerCount > 0
                    ? queueMode === 'worker'
                      ? 'bg-white text-[#0057C2]'
                      : 'bg-rose-500 text-white'
                    : queueMode === 'worker'
                      ? 'bg-white/25 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {pendingWorkerCount}
              </span>
            </button>
          </div>

          {queueMode === 'worker' && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto sidebar-scroll max-w-full w-fit">
              {TABS.map((t) => {
                const count = tabCounts[t.key] || 0;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setFilter(t.key);
                      setSelectedId(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      filter === t.key
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {isBn ? t.bn : t.en} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {isLocalMode && (
        <div className="space-y-2">
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span>
                {isBn
                  ? 'আপনি এখন লোকাল মোডে আছেন—অন্য মোবাইল/QR থেকে জমা দেওয়া আবেদন এখানে আসবে না। সব আবেদন লাইভ দেখতে Google অ্যাডমিন অ্যাকাউন্ট সংযুক্ত করুন।'
                  : 'You are in Local Mode — applications submitted from workers’ phones will not appear here. Connect your Google Admin account to sync live requests.'}
              </span>
            </div>
            {onConnectGoogle && (
              <button
                type="button"
                disabled={connectingGoogle}
                onClick={async () => {
                  setConnectingGoogle(true);
                  setConnectError('');
                  try {
                    await onConnectGoogle();
                  } catch (err) {
                    setConnectError(parseFriendlyError(err));
                  } finally {
                    setConnectingGoogle(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0057C2] hover:bg-[#00449E] disabled:opacity-60 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {connectingGoogle
                  ? isBn
                    ? 'সংযুক্ত হচ্ছে...'
                    : 'Connecting...'
                  : isBn
                    ? 'Google সংযুক্ত করুন'
                    : 'Connect Google Admin'}
              </button>
            )}
          </div>
          {connectError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs sm:text-sm text-rose-800 dark:text-rose-300 flex items-center justify-between gap-2">
              <span>{connectError}</span>
              <button type="button" onClick={() => setConnectError('')} aria-label="Dismiss">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {queueMode === 'meal' ? (
        <MealRequestApprovalsPanel
          lang={lang}
          mealRequests={mealRequests}
          isLocalMode={isLocalMode}
          onUpdated={() => {
            if (onMealRequestUpdated) onMealRequestUpdated();
          }}
        />
      ) : (
        <>

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-sm text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="p-0.5 text-emerald-600 dark:text-emerald-400 hover:opacity-80"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-sm text-rose-800 dark:text-rose-300 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            className="p-0.5 text-rose-600 dark:text-rose-400 hover:opacity-80"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5 items-start">
        {/* Application List with Fast Built-In Search */}
        <div className="md:col-span-5 lg:col-span-4 md:sticky md:top-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isBn ? 'নাম, আইডি, ফোন বা প্রজেক্ট খুঁজুন...' : 'Search name, ID, phone, villa...'
                }
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {isBn ? 'এই ক্যাটাগরিতে কোনো আবেদন নেই।' : 'No applications found in this status.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[680px] overflow-y-auto sidebar-scroll">
              {filtered.map((w) => {
                const sub = findWorkerSub(w);
                const due = sub ? Math.max(0, sub.priceAed - sub.amountPaidAed) : 0;
                const isActive = selected?.id === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setSelectedId(w.id)}
                    className={`w-full px-3 lg:px-4 py-2.5 text-left transition-colors flex items-center gap-2.5 lg:gap-3 ${
                      isActive
                        ? 'bg-blue-50/90 dark:bg-blue-950/50 border-l-4 border-l-blue-600'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border-l-4 border-l-transparent'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 lg:w-10 lg:h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
                        isActive
                          ? 'bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {getInitials(w.fullName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {w.fullName}
                        </p>
                        {sub && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold font-mono shrink-0 ${
                              due === 0
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {due === 0 ? (isBn ? 'পরিশোধ' : 'PAID') : `Due ${formatAed(due)}`}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate mt-0.5">
                        {w.employeeId} · EID *{w.emiratesIdLast4}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {w.projectName ? `${w.projectName} · ` : ''}
                        {w.companyName} · {w.activePackageName || 'No plan'}
                      </p>
                    </div>
                    <Eye className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Review Profile Card */}
        <div className="md:col-span-7 lg:col-span-8 bg-white dark:bg-gradient-to-b dark:from-[#071f5e] dark:via-[#061844] dark:to-[#041030] border border-blue-200 dark:border-blue-500/45 rounded-2xl overflow-hidden shadow-md">
          {!selected ? (
            <div className="py-20 px-6 text-center space-y-2">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 dark:bg-blue-950/60 border border-slate-200 dark:border-blue-500/30 flex items-center justify-center text-slate-400 dark:text-blue-300">
                <IdCard className="w-7 h-7" />
              </div>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-100">
                {isBn ? 'কোনো আবেদন পাওয়া যায়নি' : 'No Application Selected'}
              </p>
              <p className="text-xs text-slate-500 dark:text-blue-200/75 max-w-sm mx-auto">
                {isBn
                  ? 'অন্য কোনো স্ট্যাটাস ট্যাব নির্বাচন করুন বা সার্চ বক্স খালি করুন।'
                  : 'Switch status tabs or clear the search box to review workers.'}
              </p>
            </div>
          ) : (
            <div>
              {/* Glowing Royal-Blue Wave Profile Hero Header (no heavy backdrop-blur for 60fps tablet rendering) */}
              <div className="relative overflow-hidden bg-gradient-to-br from-[#0e6eff] via-[#0a3fa8] to-[#051b52] px-4 sm:px-5 pt-3.5 pb-4">
                <svg
                  className="pointer-events-none absolute inset-0 w-full h-full opacity-50"
                  viewBox="0 0 600 180"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M0,130 C130,65 240,175 390,110 C490,65 550,95 600,60 L600,180 L0,180 Z"
                    fill="url(#profileWaveGrad1)"
                  />
                  <path
                    d="M0,152 C160,112 270,185 430,132 C510,104 560,120 600,98 L600,180 L0,180 Z"
                    fill="url(#profileWaveGrad2)"
                  />
                  <path
                    d="M-20,60 C120,0 240,95 390,32 C480,-5 550,25 620,-10 L620,65 C540,85 460,30 350,82 C220,145 100,45 -20,115 Z"
                    fill="rgba(56,189,248,0.16)"
                  />
                  <defs>
                    <linearGradient id="profileWaveGrad1" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.28" />
                      <stop offset="50%" stopColor="#2563eb" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#041030" stopOpacity="0.85" />
                    </linearGradient>
                    <linearGradient id="profileWaveGrad2" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#051b52" stopOpacity="0.92" />
                      <stop offset="100%" stopColor="#041030" stopOpacity="0.96" />
                    </linearGradient>
                  </defs>
                </svg>

                {/* Top row: Quick Prev/Next Queue Stepper on left + Project & Status Pills on right */}
                <div className="relative z-10 flex items-center justify-between gap-2 mb-2">
                  {filtered.length > 1 ? (
                    <div className="inline-flex items-center gap-1 rounded-full bg-white/15 border border-white/20 px-1 py-0.5 text-[11px] font-semibold text-white">
                      <button
                        type="button"
                        onClick={() => handleStep(-1)}
                        className="p-0.5 rounded-full hover:bg-white/20 transition-colors"
                        aria-label="Previous applicant"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-1 font-mono tabular-nums text-[10px]">
                        {selectedIndex + 1}/{filtered.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStep(1)}
                        className="p-0.5 rounded-full hover:bg-white/20 transition-colors"
                        aria-label="Next applicant"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span />
                  )}

                  <div className="flex items-center gap-1.5">
                    {selected.projectName && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-white text-[11px] font-bold tracking-wide">
                        {selected.projectName}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold capitalize shadow-sm ${
                        selected.applicationStatus === 'approved'
                          ? 'bg-emerald-950/80 border-emerald-400/50 text-emerald-200'
                          : selected.applicationStatus === 'rejected' ||
                              selected.applicationStatus === 'suspended'
                            ? 'bg-rose-950/80 border-rose-400/50 text-rose-200'
                            : 'bg-amber-950/80 border-amber-400/55 text-amber-200'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          selected.applicationStatus === 'approved'
                            ? 'bg-emerald-400'
                            : selected.applicationStatus === 'rejected' ||
                                selected.applicationStatus === 'suspended'
                              ? 'bg-rose-400'
                              : 'bg-amber-400'
                        }`}
                      />
                      {selected.applicationStatus.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                {/* Left Luminous Avatar + Right Name, ID Pill, Designation & Company */}
                <div className="relative z-10 flex items-center gap-4 sm:gap-5 -mt-1 sm:-mt-3">
                  {kyc?.profilePhotoData ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewDoc({
                          label: `${selected.fullName} — Profile Photo`,
                          src: kyc.profilePhotoData!,
                        })
                      }
                      className="group w-20 h-20 sm:w-24 sm:h-24 lg:w-[6.75rem] lg:h-[6.75rem] rounded-2xl overflow-hidden border border-white/40 ring-2 ring-sky-300/35 shadow-[0_0_28px_rgba(56,189,248,0.45)] bg-slate-900 shrink-0"
                    >
                      <img
                        src={kyc.profilePhotoData}
                        alt={selected.fullName}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </button>
                  ) : (
                    <div className="w-20 h-20 sm:w-24 sm:h-24 lg:w-[6.75rem] lg:h-[6.75rem] rounded-2xl bg-gradient-to-br from-[#29b0ff] via-[#0d7bff] to-[#0544d4] border border-white/40 ring-2 ring-sky-300/30 shadow-[0_0_28px_rgba(56,189,248,0.48)] text-white flex flex-col items-center justify-center shrink-0">
                      <span className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-none drop-shadow-sm">
                        {getInitials(selected.fullName)}
                      </span>
                      <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-100 mt-1">
                        {isBn ? 'প্রোফাইল' : 'Profile'}
                      </span>
                    </div>
                  )}

                  <div className="min-w-0 flex-1 text-left">
                    <h2 className="text-xl sm:text-2xl lg:text-[27px] font-bold tracking-tight text-white leading-tight drop-shadow-sm break-words">
                      {selected.fullName}
                    </h2>

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <span className="px-3 py-0.5 rounded-full bg-[#0d6eff]/80 border border-sky-300/45 text-white font-mono text-xs font-bold whitespace-nowrap shadow-[0_0_14px_rgba(14,110,255,0.45)]">
                        {selected.employeeId}
                      </span>
                      <span className="text-xs sm:text-[13px] text-blue-100 inline-flex items-center gap-1.5 font-medium">
                        <Briefcase className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                        <span>{selected.designation}</span>
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs sm:text-[13px] text-blue-100/90 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                      <span className="truncate">
                        {selected.companyName}
                        {selected.department ? ` · ${selected.department}` : ''}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Lower Profile Body: 2-Col Glass Tiles + Verification Documents + Approval Controls */}
              <div className="px-4 sm:px-5 py-4 space-y-3.5">
                {/* 2-Column Glass Info Tiles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Emirates ID (Click to copy) */}
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyEid(
                        kyc?.emiratesIdNumber || `****-****-***${selected.emiratesIdLast4}`
                      )
                    }
                    className="group w-full text-left px-3.5 py-3 rounded-xl bg-blue-50/70 hover:bg-blue-50 dark:bg-[#0a2359]/75 dark:hover:bg-[#0d2d70]/85 border border-blue-200/80 dark:border-blue-400/25 shadow-sm flex items-center gap-3 transition-colors"
                  >
                    <div className="w-9 h-9 rounded-lg bg-blue-500/15 dark:bg-sky-500/20 flex items-center justify-center shrink-0">
                      <IdCard className="w-5 h-5 text-blue-600 dark:text-sky-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] text-slate-500 dark:text-blue-200/75 block">
                        {copiedEid
                          ? isBn
                            ? 'আইডি কপি হয়েছে!'
                            : 'Copied Emirates ID!'
                          : isBn
                            ? 'এমিরেটস আইডি'
                            : 'Emirates ID'}
                      </span>
                      <span className="text-xs sm:text-[13px] font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap block truncate">
                        {kyc?.emiratesIdNumber || `****-****-***${selected.emiratesIdLast4}`}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-blue-300/70 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </button>

                  {/* Phone Number (Direct call link) */}
                  <a
                    href={`tel:${selected.phone.replace(/\s+/g, '')}`}
                    className="group w-full text-left px-3.5 py-3 rounded-xl bg-blue-50/70 hover:bg-blue-50 dark:bg-[#0a2359]/75 dark:hover:bg-[#0d2d70]/85 border border-blue-200/80 dark:border-blue-400/25 shadow-sm flex items-center gap-3 transition-colors"
                  >
                    <div className="w-9 h-9 rounded-lg bg-emerald-500/15 dark:bg-emerald-500/20 flex items-center justify-center shrink-0">
                      <Phone className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] text-slate-500 dark:text-blue-200/75 block">
                        {isBn ? 'মোবাইল নম্বর' : 'Phone Number'}
                      </span>
                      <span className="text-xs sm:text-[13px] font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap block truncate">
                        {selected.phone}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-blue-300/70 group-hover:translate-x-0.5 transition-transform shrink-0" />
                  </a>

                  {/* Villa / Room */}
                  <div className="px-3.5 py-3 rounded-xl bg-blue-50/70 dark:bg-[#0a2359]/75 border border-blue-200/80 dark:border-blue-400/25 shadow-sm flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-amber-500/15 dark:bg-amber-400/20 flex items-center justify-center shrink-0">
                      <Home className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] text-slate-500 dark:text-blue-200/75 block">
                        {isBn ? 'ভিলা / রুম' : 'Villa / Room'}
                      </span>
                      <span className="text-xs sm:text-[13px] font-mono font-bold text-slate-900 dark:text-white block truncate">
                        {selected.villaNumber} / {selected.roomNumber}
                      </span>
                    </div>
                  </div>

                  {/* Nationality */}
                  <div className="px-3.5 py-3 rounded-xl bg-blue-50/70 dark:bg-[#0a2359]/75 border border-blue-200/80 dark:border-blue-400/25 shadow-sm flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-purple-500/15 dark:bg-fuchsia-500/20 flex items-center justify-center shrink-0">
                      <Globe2 className="w-5 h-5 text-purple-600 dark:text-fuchsia-400" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] text-slate-500 dark:text-blue-200/75 block">
                        {isBn ? 'জাতীয়তা' : 'Nationality'}
                      </span>
                      <span className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white block truncate">
                        {selected.nationality || '—'}
                      </span>
                    </div>
                  </div>

                  {/* Joining Date */}
                  <div className="px-3.5 py-3 rounded-xl bg-blue-50/70 dark:bg-[#0a2359]/75 border border-blue-200/80 dark:border-blue-400/25 shadow-sm flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-teal-500/15 dark:bg-cyan-400/20 flex items-center justify-center shrink-0">
                      <Calendar className="w-5 h-5 text-teal-600 dark:text-cyan-300" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[11px] text-slate-500 dark:text-blue-200/75 block">
                        {isBn ? 'যোগদানের তারিখ' : 'Joining Date'}
                      </span>
                      <span className="text-xs sm:text-[13px] font-mono font-bold text-slate-900 dark:text-white block truncate">
                        {selected.joiningDate}
                      </span>
                    </div>
                  </div>

                  {/* Requested Plan */}
                  <div className="px-3.5 py-3 rounded-xl bg-blue-100/70 dark:bg-[#0d2d75]/80 border border-blue-300/80 dark:border-sky-400/35 shadow-sm flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-sky-500/20 flex items-center justify-center shrink-0">
                      <Utensils className="w-5 h-5 text-blue-600 dark:text-sky-300" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] text-blue-700 dark:text-sky-200/80 block">
                        {isBn ? 'নির্বাচিত প্যাকেজ' : 'Requested Plan'}
                      </span>
                      <span className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white block truncate">
                        {targetSub?.packageName || selected.activePackageName || '—'}
                      </span>
                      {targetSub && (
                        <span className="text-[11px] font-mono text-blue-700 dark:text-sky-200/90">
                          {formatAed(targetSub.priceAed)} · {targetSub.durationDays}d
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Verification Documents Glowing Bar + Divider + 3 Compact Document Tiles */}
                <div className="space-y-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setDocsOpen((v) => !v)}
                    className="w-full px-4 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-[#0b3388] dark:via-[#0d3da3] dark:to-[#09276e] border border-blue-500/40 dark:border-sky-400/45 shadow-md dark:shadow-[0_0_20px_rgba(14,110,255,0.28)] flex items-center justify-between gap-3 text-white hover:brightness-110 transition-all"
                  >
                    <span className="inline-flex items-center gap-2.5 text-sm font-bold tracking-tight">
                      <span className="w-7 h-7 rounded-lg bg-emerald-400/20 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4 text-emerald-300" />
                      </span>
                      <span>
                        {isBn
                          ? 'ভেরিফিকেশন ডকুমেন্ট (বড় করে দেখতে ক্লিক করুন)'
                          : 'Verification Documents (Click to zoom)'}
                      </span>
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 text-sky-200 shrink-0 transition-transform ${
                        docsOpen ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  {docsOpen && (
                    <>
                      <div className="flex items-center gap-3">
                        <div className="h-px flex-1 bg-slate-200 dark:bg-blue-400/25" />
                        <span className="text-[11px] font-bold tracking-wide text-slate-600 dark:text-blue-100 whitespace-nowrap">
                          {isDemoActive
                            ? isBn
                              ? 'ডেমো নমুনা'
                              : 'Demo Sample'
                            : isBn
                              ? 'সংযুক্ত ডকুমেন্ট'
                              : 'Uploaded Documents'}
                        </span>
                        <div className="h-px flex-1 bg-slate-200 dark:bg-blue-400/25" />
                      </div>

                      {loadingKyc ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" aria-busy="true">
                          {[0, 1, 2].map((i) => (
                            <div
                              key={i}
                              className="h-[46px] rounded-xl border border-blue-200/60 dark:border-blue-400/20 bg-blue-50/60 dark:bg-[#0a2359]/60 animate-pulse"
                            />
                          ))}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {[
                            {
                              label: isBn ? 'প্রোফাইল ছবি' : 'Profile Photo',
                              data: kyc?.profilePhotoData,
                              icon: FileText,
                            },
                            {
                              label: isBn ? 'আইডি (সামনে)' : 'ID Front',
                              data: kyc?.eidFrontData,
                              icon: ImageIcon,
                            },
                            {
                              label: isBn ? 'আইডি (পিছনে)' : 'ID Back',
                              data: kyc?.eidBackData,
                              icon: PlaySquare,
                            },
                          ].map((docImg) => {
                            const IconComp = docImg.icon;
                            return (
                              <button
                                key={docImg.label}
                                type="button"
                                disabled={!docImg.data}
                                onClick={() =>
                                  docImg.data &&
                                  setPreviewDoc({ label: docImg.label, src: docImg.data })
                                }
                                className={`group w-full rounded-xl border border-blue-200/80 dark:border-blue-400/30 bg-blue-50/70 dark:bg-[#0a2359]/75 overflow-hidden transition-all ${
                                  docImg.data
                                    ? 'hover:border-sky-400 dark:hover:bg-[#0e3280] cursor-zoom-in'
                                    : 'cursor-default opacity-90'
                                }`}
                              >
                                {docImg.data ? (
                                  <div>
                                    <div className="h-20 overflow-hidden bg-slate-900">
                                      <img
                                        src={docImg.data}
                                        alt={docImg.label}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                      />
                                    </div>
                                    <div className="px-2.5 py-1.5 flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-blue-100">
                                      <IconComp className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
                                      <span className="truncate">{docImg.label}</span>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="px-3 py-2.5 flex items-center justify-center gap-2 text-xs font-semibold text-slate-700 dark:text-blue-100">
                                    <IconComp className="w-4 h-4 text-sky-500 dark:text-sky-400 shrink-0" />
                                    <span className="truncate">
                                      {isDemoActive
                                        ? isBn
                                          ? 'ডেমো নমুনা'
                                          : 'Demo Sample'
                                        : docImg.label}
                                    </span>
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </div>

              {/* Payment Acceptance & Calculation Box */}
              {selected.applicationStatus !== 'approved' && targetSub && (
                <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-500/45 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-amber-950 dark:text-amber-200 inline-flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      {isBn ? 'টাকা গ্রহণ ও অনুমোদন হিসাব' : 'Accept Payment Upon Approval'}
                    </h3>
                    <div className="flex items-center gap-3 text-xs font-mono">
                      <span className="text-slate-600 dark:text-slate-300">
                        {isBn ? 'মূল্য:' : 'Price:'}{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {formatAed(pkgPrice)}
                        </strong>
                      </span>
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {isBn ? 'জমা:' : 'Paid:'} <strong>{formatAed(alreadyPaid)}</strong>
                      </span>
                      <span className="text-amber-800 dark:text-amber-300">
                        {isBn ? 'বাকি:' : 'Due:'} <strong>{formatAed(balanceDue)}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        {isBn ? 'প্রাপ্ত টাকা (AED)' : 'Amount Received (AED)'}
                      </span>
                      <div className="mt-1 flex gap-1.5">
                        <input
                          type="number"
                          min={0}
                          value={paymentAmount}
                          onChange={(e) => setPaymentAmount(e.target.value)}
                          placeholder="0"
                          className="w-full px-3 py-2 text-sm font-mono font-bold rounded-lg bg-white dark:bg-[#051844] text-slate-900 dark:text-white border border-slate-300 dark:border-blue-400/35 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                        />
                        {balanceDue > 0 && (
                          <button
                            type="button"
                            onClick={() => setPaymentAmount(String(balanceDue))}
                            className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold bg-amber-200 dark:bg-amber-900/60 text-amber-950 dark:text-amber-200 hover:bg-amber-300 shrink-0"
                            title={isBn ? 'সম্পূর্ণ টাকা বসান' : 'Fill full due amount'}
                          >
                            {isBn ? 'পূর্ণ' : 'Full'}
                          </button>
                        )}
                      </div>
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        {isBn ? 'পেমেন্ট মাধ্যম' : 'Payment Method'}
                      </span>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                        className="mt-1 w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#051844] text-slate-900 dark:text-white border border-slate-300 dark:border-blue-400/35"
                      >
                        <option value="cash">{isBn ? 'নগদ (Cash)' : 'Cash'}</option>
                        <option value="bank_transfer">
                          {isBn ? 'ব্যাংক ট্রান্সফার' : 'Bank Transfer'}
                        </option>
                        <option value="payroll_deduction">
                          {isBn ? 'স্যালারি থেকে কর্তন' : 'Payroll Deduction'}
                        </option>
                        <option value="card">{isBn ? 'কার্ড' : 'Card'}</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        {isBn ? 'রশিদ নোট (ঐচ্ছিক)' : 'Receipt Note (Optional)'}
                      </span>
                      <input
                        type="text"
                        value={paymentNotes}
                        onChange={(e) => setPaymentNotes(e.target.value)}
                        placeholder={isBn ? 'যেমন: ক্যাশ গ্রহণ' : 'e.g. Paid at office'}
                        className="mt-1 w-full px-3 py-2 text-xs rounded-lg bg-white dark:bg-[#051844] text-slate-900 dark:text-white border border-slate-300 dark:border-blue-400/35 dark:placeholder-blue-300/45"
                      />
                    </label>
                  </div>

                  {/* Live Resulting Status Preview */}
                  <div className="pt-2 border-t border-amber-200 dark:border-amber-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-amber-900 dark:text-amber-200">
                      {isBn
                        ? 'অনুমোদনের পর হিসাব:'
                        : 'After approval:'}{' '}
                      <strong className="uppercase">{projectedStatus}</strong>
                      {projectedDue > 0
                        ? isBn
                          ? ` (বাকি থাকবে ${formatAed(projectedDue)})`
                          : ` (${formatAed(projectedDue)} due remaining)`
                        : isBn
                          ? ' (সম্পূর্ণ পরিশোধিত)'
                          : ' (Fully paid)'}
                    </span>
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {isBn
                        ? 'রশিদ ও ড্যাশবোর্ড আয়ে সাথে সাথে যুক্ত হবে'
                        : 'Auto-creates receipt & counts in revenue'}
                    </span>
                  </div>
                </div>
              )}

              {/* Review Notes */}
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-blue-200">
                  {isBn
                    ? 'ম্যানেজমেন্ট মন্তব্য / সংশোধনের নির্দেশনা'
                    : 'Review Notes / Correction Instructions'}
                </span>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    isBn
                      ? 'ঐচ্ছিক নোট লিখুন...'
                      : 'Optional notes visible to the worker if correction or rejection is requested...'
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm bg-white dark:bg-[#051844]/90 text-slate-900 dark:text-white border border-slate-200 dark:border-blue-400/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-400/40 dark:placeholder-blue-300/45"
                />
              </label>

              {/* Decision Controls */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDecision('approved', true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-bold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-60 shadow-sm"
                >
                  {enteredAmount > 0 && selected.applicationStatus !== 'approved' ? (
                    <CreditCard className="w-4 h-4" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                  {busy
                    ? isBn
                      ? 'প্রসেসিং হচ্ছে...'
                      : 'Processing...'
                    : enteredAmount > 0 && selected.applicationStatus !== 'approved'
                      ? isBn
                        ? `${formatAed(enteredAmount)} গ্রহণ ও অনুমোদন করুন`
                        : `Accept ${formatAed(enteredAmount)} & Approve`
                      : isBn
                        ? 'অনুমোদন ও মিল চালু করুন'
                        : 'Approve & Activate'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDecision('approved', false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-slate-900 dark:bg-slate-700 text-white rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-60"
                >
                  {isBn ? 'শুধু অনুমোদন' : 'Approve Only'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDecision('correction_requested', false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 rounded-lg hover:bg-amber-100 transition-colors disabled:opacity-60"
                >
                  <RotateCcw className="w-4 h-4" />
                  {isBn ? 'সংশোধন চান' : 'Request Correction'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDecision('rejected', false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 rounded-lg hover:bg-rose-100 transition-colors disabled:opacity-60"
                >
                  <X className="w-4 h-4" />
                  {isBn ? 'বাতিল করুন' : 'Reject'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDecision('suspended', false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors disabled:opacity-60"
                >
                  <ShieldAlert className="w-4 h-4" />
                  {isBn ? 'স্থগিত' : 'Suspend'}
                </button>
              </div>
            </div>
            </div>
          )}
        </div>
      </div>

      {/* Document / Photo Zoom Lightbox */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{previewDoc.label}</p>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 dark:bg-slate-950 flex items-center justify-center">
              <img
                src={previewDoc.src}
                alt={previewDoc.label}
                className="max-h-[75vh] w-auto rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
