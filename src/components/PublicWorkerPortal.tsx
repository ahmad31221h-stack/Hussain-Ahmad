import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Coffee,
  Download,
  IdCard,
  Lock,
  MessageSquareWarning,
  Moon,
  PauseCircle,
  Phone,
  PlayCircle,
  ScrollText,
  Send,
  Sun,
  User,
  Utensils,
} from 'lucide-react';
import { parseFriendlyError } from '../lib/firebase';
import { todayKey } from '../lib/imageUtils';
import {
  isPendingOffline,
  mergeMealRequestsWithQueue,
  mergePortalRequestsWithQueue,
  readCachedMealRequests,
  readCachedPortalRequests,
  subscribeOfflineState,
} from '../services/offlineSyncService';
import { submitWorkerPortalRequest } from '../services/workerPortalService';
import {
  COMPLAINT_CATEGORIES,
  DEFAULT_KITCHEN_RULES_TEXT,
  DEFAULT_KITCHEN_RULES_TITLE,
  KitchenConfig,
  MealRequest,
  WorkerPortalRequest,
  WorkerPortalRequestType,
} from '../types/catering';
import ruleSubmitTimeImg from '../assets/images/rule_submit_time_1798708006882.jpg';
import ruleStaffIdImg from '../assets/images/rule_staff_id_1798708008236.jpg';
import rulePauseCalendarImg from '../assets/images/rule_pause_calendar_1798708008152.jpg';
import ruleOwnIdImg from '../assets/images/rule_own_id_1798708008584.jpg';
import ruleCleanDiningImg from '../assets/images/rule_clean_dining_1798708008606.jpg';
import ruleComplaintHelpImg from '../assets/images/rule_complaint_help_1798708008639.jpg';
import {
  WorkerPortalLang,
  getWorkerTranslations,
  loadSavedWorkerLang,
  saveWorkerLang,
  translateDefaultRuleLine,
} from '../lib/workerPortalI18n';
import { getWorkerSelfServiceStrings } from '../lib/workerSelfServiceI18n';
import { KitchenMealRequestForm } from './KitchenMealRequestForm';
import { WorkerLanguageSwitcher } from './WorkerLanguageSwitcher';
import {
  WorkerMealPickupPanel,
  WorkerMyInfoPanel,
} from './WorkerSelfServicePanels';

const RULE_VISUALS = [
  {
    img: ruleSubmitTimeImg,
    alt: 'Submit meal request before evening',
    cardClass: 'bg-sky-50/90 border-sky-200 hover:border-sky-300',
    badgeClass: 'bg-[#0057C2] text-white shadow-blue-200',
    imgRing: 'border-sky-200 bg-sky-50',
  },
  {
    img: ruleStaffIdImg,
    alt: 'Carry Staff ID when collecting meals',
    cardClass: 'bg-emerald-50/90 border-emerald-200 hover:border-emerald-300',
    badgeClass: 'bg-emerald-600 text-white shadow-emerald-200',
    imgRing: 'border-emerald-200 bg-emerald-50',
  },
  {
    img: rulePauseCalendarImg,
    alt: 'Pause or restart meal one day early',
    cardClass: 'bg-amber-50/90 border-amber-200 hover:border-amber-300',
    badgeClass: 'bg-amber-500 text-white shadow-amber-200',
    imgRing: 'border-amber-200 bg-amber-50',
  },
  {
    img: ruleOwnIdImg,
    alt: 'Collect meal with your own Staff ID',
    cardClass: 'bg-indigo-50/90 border-indigo-200 hover:border-indigo-300',
    badgeClass: 'bg-indigo-600 text-white shadow-indigo-200',
    imgRing: 'border-indigo-200 bg-indigo-50',
  },
  {
    img: ruleCleanDiningImg,
    alt: 'Keep dining area clean and avoid waste',
    cardClass: 'bg-teal-50/90 border-teal-200 hover:border-teal-300',
    badgeClass: 'bg-teal-600 text-white shadow-teal-200',
    imgRing: 'border-teal-200 bg-teal-50',
  },
  {
    img: ruleComplaintHelpImg,
    alt: 'Report any issue using Complaint option',
    cardClass: 'bg-rose-50/90 border-rose-200 hover:border-rose-300',
    badgeClass: 'bg-rose-600 text-white shadow-rose-200',
    imgRing: 'border-rose-200 bg-rose-50',
  },
];

type PortalTab =
  | 'form'
  | 'pause_meal'
  | 'restart_meal'
  | 'complaint'
  | 'my_info'
  | 'meal_pickup';

interface PublicWorkerPortalProps {
  config: KitchenConfig | null;
  loadingConfig?: boolean;
  isAdminView?: boolean;
  hideHeader?: boolean;
  onAdminLogin?: () => void;
  onBackToAdmin?: () => void;
  onMealRequestSubmitted?: (req: MealRequest) => void;
}

const MENU_OPTIONS: Array<{
  id: PortalTab;
  icon: typeof Utensils;
  iconWrap: string;
  hoverBorder: string;
  arrowColor: string;
}> = [
  {
    id: 'form',
    icon: Utensils,
    iconWrap: 'bg-[#EDF5FF] text-[#0057C2] border-[#C8E0FA]',
    hoverBorder: 'hover:border-[#0057C2] hover:shadow-blue-100',
    arrowColor: 'text-[#0057C2]',
  },
  {
    id: 'pause_meal',
    icon: PauseCircle,
    iconWrap: 'bg-amber-50 text-amber-600 border-amber-200',
    hoverBorder: 'hover:border-amber-500 hover:shadow-amber-100',
    arrowColor: 'text-amber-600',
  },
  {
    id: 'restart_meal',
    icon: PlayCircle,
    iconWrap: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    hoverBorder: 'hover:border-emerald-500 hover:shadow-emerald-100',
    arrowColor: 'text-emerald-600',
  },
  {
    id: 'complaint',
    icon: MessageSquareWarning,
    iconWrap: 'bg-rose-50 text-rose-600 border-rose-200',
    hoverBorder: 'hover:border-rose-500 hover:shadow-rose-100',
    arrowColor: 'text-rose-600',
  },
  {
    id: 'my_info',
    icon: Download,
    iconWrap: 'bg-sky-50 text-sky-700 border-sky-200',
    hoverBorder: 'hover:border-sky-600 hover:shadow-sky-100',
    arrowColor: 'text-sky-700',
  },
  {
    id: 'meal_pickup',
    icon: ClipboardCheck,
    iconWrap: 'bg-teal-50 text-teal-700 border-teal-200',
    hoverBorder: 'hover:border-teal-600 hover:shadow-teal-100',
    arrowColor: 'text-teal-700',
  },
];

function getRecordSortTime(item: MealRequest | WorkerPortalRequest): number {
  const raw = (
    item as {
      createdAt?: { toMillis?: () => number; seconds?: number } | string | number;
    }
  ).createdAt;
  if (raw && typeof raw === 'object') {
    if (typeof raw.toMillis === 'function') return raw.toMillis();
    if (typeof raw.seconds === 'number') return raw.seconds * 1000;
  }
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if ('submittedDate' in item && item.submittedDate) {
    const parsed = Date.parse(item.submittedDate);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if ('effectiveDate' in item && item.effectiveDate) {
    const parsed = Date.parse(item.effectiveDate);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

export const PublicWorkerPortal = React.memo(function PublicWorkerPortal({
  config,
  loadingConfig = false,
  isAdminView = false,
  hideHeader = false,
  onAdminLogin,
  onBackToAdmin,
  onMealRequestSubmitted,
}: PublicWorkerPortalProps) {
  const [activeTab, setActiveTab] = useState<PortalTab | null>(null);
  const [rulesAccepted, setRulesAccepted] = useState(() => {
    try {
      return (
        mergeMealRequestsWithQueue(readCachedMealRequests()).length > 0 ||
        mergePortalRequestsWithQueue(readCachedPortalRequests()).length > 0
      );
    } catch {
      return false;
    }
  });
  const [rulesPage, setRulesPage] = useState(0);
  const [lang, setLang] = useState<WorkerPortalLang>(() => loadSavedWorkerLang());

  const handleLangChange = (next: WorkerPortalLang) => {
    setLang(next);
    saveWorkerLang(next);
  };

  const t = getWorkerTranslations(lang);
  const selfS = getWorkerSelfServiceStrings(lang);
  const dashS = selfS.dashboard;
  const getOptionCopy = (id: PortalTab) => {
    if (id === 'my_info') return selfS.menuMyInfo;
    if (id === 'meal_pickup') return selfS.menuMealPickup;
    return t.menu[id];
  };

  // Device-cached submissions for the compact Worker Mini Dashboard
  const [localMealRequests, setLocalMealRequests] = useState<MealRequest[]>(() =>
    mergeMealRequestsWithQueue(readCachedMealRequests())
  );
  const [localPortalRequests, setLocalPortalRequests] = useState<WorkerPortalRequest[]>(() =>
    mergePortalRequestsWithQueue(readCachedPortalRequests())
  );

  const loadLocalSubmissions = useCallback(() => {
    setLocalMealRequests(mergeMealRequestsWithQueue(readCachedMealRequests()));
    setLocalPortalRequests(mergePortalRequestsWithQueue(readCachedPortalRequests()));
  }, []);

  useEffect(() => {
    return subscribeOfflineState(() => {
      loadLocalSubmissions();
    });
  }, [loadLocalSubmissions]);

  useEffect(() => {
    if (activeTab === null) {
      loadLocalSubmissions();
    }
  }, [activeTab, loadLocalSubmissions]);

  const handleMealRequestSubmitted = useCallback(
    (req: MealRequest) => {
      setLocalMealRequests((prev) => [req, ...prev.filter((item) => item.id !== req.id)]);
      loadLocalSubmissions();
      onMealRequestSubmitted?.(req);
    },
    [loadLocalSubmissions, onMealRequestSubmitted]
  );

  const dashboardSummary = useMemo(() => {
    const pauseCount = localPortalRequests.filter((r) => r.type === 'pause_meal').length;
    const restartCount = localPortalRequests.filter((r) => r.type === 'restart_meal').length;
    const complaintCount = localPortalRequests.filter((r) => r.type === 'complaint').length;
    const mealFormCount = localMealRequests.length;
    const totalSubmitted = mealFormCount + localPortalRequests.length;

    const latestMeal = localMealRequests[0];
    const latestPortal = localPortalRequests[0];
    const latestWorker = latestMeal
      ? { name: latestMeal.employeeName, staffId: latestMeal.staffId }
      : latestPortal
        ? { name: latestPortal.employeeName, staffId: latestPortal.staffId }
        : null;

    type RecentRow = {
      id: string;
      kind: 'form' | 'pause_meal' | 'restart_meal' | 'complaint';
      title: string;
      subtitle: string;
      status: string;
      offline: boolean;
      sortTime: number;
      seq: number;
    };

    const combined: RecentRow[] = [
      ...localMealRequests.map((req, idx) => ({
        id: req.id,
        kind: 'form' as const,
        title: t.menu.form.label,
        subtitle: [
          req.staffId ? `ID ${req.staffId}` : '',
          req.submittedDate || req.startDate || '',
        ]
          .filter(Boolean)
          .join(' · '),
        status: req.status || 'pending',
        offline: isPendingOffline(req.id),
        sortTime: getRecordSortTime(req),
        seq: idx,
      })),
      ...localPortalRequests.map((req, idx) => ({
        id: req.id,
        kind: req.type,
        title:
          req.type === 'pause_meal'
            ? selfS.myInfo.typePause
            : req.type === 'restart_meal'
              ? selfS.myInfo.typeRestart
              : selfS.myInfo.typeComplaint,
        subtitle: [
          req.staffId ? `ID ${req.staffId}` : '',
          req.effectiveDate || (req.category ? t.quick.categories[req.category] || req.category : ''),
        ]
          .filter(Boolean)
          .join(' · '),
        status: req.status || 'pending',
        offline: isPendingOffline(req.id),
        sortTime: getRecordSortTime(req),
        seq: localMealRequests.length + idx,
      })),
    ];

    combined.sort((a, b) => {
      if (b.sortTime !== a.sortTime) return b.sortTime - a.sortTime;
      return a.seq - b.seq;
    });

    const optionCounts: Record<PortalTab, number> = {
      form: mealFormCount,
      pause_meal: pauseCount,
      restart_meal: restartCount,
      complaint: complaintCount,
      my_info: 0,
      meal_pickup: 0,
    };

    return {
      mealFormCount,
      pauseCount,
      restartCount,
      complaintCount,
      totalSubmitted,
      latestWorker,
      optionCounts,
      recentRows: combined.slice(0, 5),
    };
  }, [localMealRequests, localPortalRequests, selfS.myInfo, t.menu.form.label, t.quick.categories]);

  const getStatusBadge = (status: string, offline: boolean) => {
    if (offline) {
      return {
        label: dashS.statusOffline,
        className: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    }
    switch (status) {
      case 'approved':
        return {
          label: dashS.statusApproved,
          className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        };
      case 'completed':
        return {
          label: dashS.statusCompleted,
          className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        };
      case 'resolved':
        return {
          label: dashS.statusResolved,
          className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        };
      case 'rejected':
        return {
          label: dashS.statusRejected,
          className: 'bg-rose-50 text-rose-700 border-rose-200',
        };
      default:
        return {
          label: dashS.statusPending,
          className: 'bg-amber-50 text-amber-800 border-amber-200',
        };
    }
  };

  // Shared quick-action state for Pause / Restart / Complaint
  const [employeeName, setEmployeeName] = useState('');
  const [staffId, setStaffId] = useState('');
  const [phone, setPhone] = useState('');
  const [breakfast, setBreakfast] = useState(true);
  const [lunch, setLunch] = useState(true);
  const [dinner, setDinner] = useState(true);
  const [effectiveDate, setEffectiveDate] = useState(todayKey());
  const [returnDate, setReturnDate] = useState('');
  const [category, setCategory] = useState(COMPLAINT_CATEGORIES[0]);
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<WorkerPortalRequest | null>(null);

  const brandName = config?.companyName || 'AL WAFA STER';
  const rulesAreEnabled = config?.rulesEnabled !== false;
  const effectiveRulesText = config?.rulesText?.trim()
    ? config.rulesText
    : DEFAULT_KITCHEN_RULES_TEXT;
  const rulesLines = effectiveRulesText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const rulesPages: string[][] =
    rulesLines.length > 3
      ? [
          rulesLines.slice(0, Math.ceil(rulesLines.length / 2)),
          rulesLines.slice(Math.ceil(rulesLines.length / 2)),
        ]
      : rulesLines.length > 0
        ? [rulesLines]
        : [];
  const totalRulesPages = rulesPages.length;
  const safeRulesPage = Math.min(rulesPage, Math.max(0, totalRulesPages - 1));
  const currentPageRules = rulesPages[safeRulesPage] || [];
  const pageStartIndex =
    safeRulesPage === 0 ? 0 : rulesPages[0]?.length || 0;
  const isLastRulesPage = safeRulesPage >= totalRulesPages - 1;

  const showRulesScreen =
    !rulesAccepted && rulesAreEnabled && totalRulesPages > 0;
  const rawRulesTitle = config?.rulesTitle?.trim() || '';
  const rulesTitle =
    !rawRulesTitle ||
    rawRulesTitle.toLowerCase() === DEFAULT_KITCHEN_RULES_TITLE.toLowerCase()
      ? t.rules.title
      : rawRulesTitle;

  const historyDepthRef = useRef(0);
  const rulesEnabledRef = useRef(rulesAreEnabled && totalRulesPages > 0);
  rulesEnabledRef.current = rulesAreEnabled && totalRulesPages > 0;

  const pushPortalHistory = (next: {
    rulesAccepted: boolean;
    rulesPage: number;
    tab: PortalTab | null;
  }) => {
    try {
      const nextDepth = historyDepthRef.current + 1;
      historyDepthRef.current = nextDepth;
      window.history.pushState(
        {
          __mesaproPortal: true,
          depth: nextDepth,
          rulesAccepted: next.rulesAccepted,
          rulesPage: next.rulesPage,
          tab: next.tab,
        },
        ''
      );
    } catch {
      // ignore history errors in restricted frames
    }
  };

  useEffect(() => {
    try {
      const existingState = window.history.state as { __mesaproPortal?: boolean; depth?: number } | null;
      if (!existingState?.__mesaproPortal) {
        window.history.replaceState(
          {
            __mesaproPortal: true,
            depth: 0,
            rulesAccepted:
              mergeMealRequestsWithQueue(readCachedMealRequests()).length > 0 ||
              mergePortalRequestsWithQueue(readCachedPortalRequests()).length > 0,
            rulesPage: 0,
            tab: null,
          },
          ''
        );
        historyDepthRef.current = 0;
      } else {
        historyDepthRef.current = Number(existingState.depth || 0);
      }
    } catch {
      // ignore history errors
    }

    const handlePopState = (event: PopStateEvent) => {
      const st = event.state as {
        __mesaproPortal?: boolean;
        depth?: number;
        rulesAccepted?: boolean;
        rulesPage?: number;
        tab?: PortalTab | null;
      } | null;

      if (st?.__mesaproPortal) {
        historyDepthRef.current = Number(st.depth || 0);
        setRulesAccepted(Boolean(st.rulesAccepted));
        setRulesPage(Math.max(0, Number(st.rulesPage || 0)));
        setActiveTab(st.tab ?? null);
        setError('');
        setSubmitted(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        historyDepthRef.current = 0;
        setActiveTab(null);
        setRulesAccepted(!rulesEnabledRef.current);
        setRulesPage(0);
        setError('');
        setSubmitted(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleRulesNext = () => {
    if (isLastRulesPage) {
      setRulesAccepted(true);
      setActiveTab(null);
      pushPortalHistory({
        rulesAccepted: true,
        rulesPage: safeRulesPage,
        tab: null,
      });
    } else {
      const nextPage = safeRulesPage + 1;
      setRulesPage(nextPage);
      pushPortalHistory({
        rulesAccepted: false,
        rulesPage: nextPage,
        tab: null,
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRulesBack = () => {
    if (historyDepthRef.current > 0) {
      window.history.back();
      return;
    }
    setRulesPage((p) => Math.max(0, p - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenRules = () => {
    setRulesPage(0);
    setRulesAccepted(false);
    setActiveTab(null);
    pushPortalHistory({ rulesAccepted: false, rulesPage: 0, tab: null });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const switchTab = (next: PortalTab | null) => {
    if (next === null && activeTab !== null && historyDepthRef.current > 0) {
      window.history.back();
      return;
    }
    setActiveTab(next);
    setError('');
    setSubmitted(null);
    if (next !== null) {
      pushPortalHistory({
        rulesAccepted: true,
        rulesPage: Math.max(0, totalRulesPages - 1),
        tab: next,
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleActionSubmit = async (e: React.FormEvent, type: WorkerPortalRequestType) => {
    e.preventDefault();
    setError('');

    if (employeeName.trim().length < 2) {
      setError(t.quick.errName);
      return;
    }
    if (!staffId.trim()) {
      setError(t.quick.errStaffId);
      return;
    }
    if (phone.trim().length < 6) {
      setError(t.quick.errPhone);
      return;
    }

    if (type === 'pause_meal' || type === 'restart_meal') {
      if (!breakfast && !lunch && !dinner) {
        setError(t.quick.errMeals);
        return;
      }
      if (!effectiveDate.trim()) {
        setError(
          type === 'pause_meal' ? t.quick.errStopDate : t.quick.errRestartDate
        );
        return;
      }
      if (type === 'pause_meal' && returnDate.trim() && returnDate < effectiveDate) {
        setError(t.quick.errReturnDate);
        return;
      }
    } else if (message.trim().length < 3) {
      setError(t.quick.errComplaint);
      return;
    }

    setSubmitting(true);
    try {
      const saved = await submitWorkerPortalRequest({
        type,
        employeeName,
        staffId,
        phone,
        breakfast,
        lunch,
        dinner,
        effectiveDate: type === 'complaint' ? undefined : effectiveDate,
        returnDate: type === 'pause_meal' && returnDate.trim() ? returnDate : undefined,
        category: type === 'complaint' ? category : undefined,
        message: message.trim() || undefined,
      });
      setSubmitted(saved);
      setLocalPortalRequests((prev) => [saved, ...prev.filter((item) => item.id !== saved.id)]);
      loadLocalSubmissions();
      setMessage('');
      setReturnDate('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const resetQuickForm = () => {
    setSubmitted(null);
    setError('');
    setMessage('');
    setReturnDate('');
    setEffectiveDate(todayKey());
    setBreakfast(true);
    setLunch(true);
    setDinner(true);
  };

  return (
    <div
      dir={t.dir}
      className="min-h-[100dvh] bg-[#EDF3FA] flex flex-col overflow-x-clip light-form"
    >
      {/* Slim Header Bar (Hidden on worker QR scan / direct portal link) */}
      {!hideHeader && (
        <header className="no-print sticky top-0 z-30 w-full bg-white/95 backdrop-blur-sm border-b border-slate-200/90 px-3 sm:px-5 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#0A3B7A] text-white flex items-center justify-center shrink-0">
              <Utensils className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-[#0A3B7A] truncate">
              {brandName}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdminView && onBackToAdmin ? (
              <button
                type="button"
                onClick={onBackToAdmin}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0057C2] text-white hover:bg-[#00449E] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Admin
              </button>
            ) : (
              onAdminLogin && (
                <button
                  type="button"
                  onClick={onAdminLogin}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-slate-200 text-slate-600 hover:text-[#0A3B7A] hover:border-slate-300 bg-white transition-colors"
                >
                  <Lock className="w-3 h-3" />
                  Admin
                </button>
              )
            )}
          </div>
        </header>
      )}

      {/* Wait briefly if config has not loaded yet so rules screen doesn't flash */}
      {loadingConfig && !config ? (
        <main className="w-full max-w-[780px] mx-auto px-3 sm:px-4 pt-6 pb-10 flex-1">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
            <div className="w-7 h-7 rounded-full border-2 border-[#0057C2] border-t-transparent animate-spin mx-auto" />
            <p className="mt-3 text-xs sm:text-sm font-medium text-slate-600">{t.loading}</p>
          </div>
        </main>
      ) : showRulesScreen ? (
        <main className="w-full flex-1 flex flex-col sm:justify-center sm:max-w-[660px] sm:mx-auto sm:px-5 sm:py-6">
          <div
            key={`rules-page-${safeRulesPage}`}
            className="rule-page-enter w-full flex-1 sm:flex-initial bg-white sm:rounded-3xl sm:shadow-xl sm:shadow-slate-900/5 sm:border sm:border-slate-200/90 flex flex-col"
          >
            {/* Colorful Illustrated Rules Header */}
            <div className="relative z-30 bg-gradient-to-br from-[#06246e] via-[#0A3B7A] to-[#0057C2] sm:rounded-t-3xl px-4 sm:px-7 py-4 sm:py-5 text-white shrink-0">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                    <ScrollText className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider text-blue-100 truncate">
                      {brandName}
                    </p>
                    <h1 className="text-base sm:text-xl font-extrabold leading-snug">
                      {rulesTitle}
                    </h1>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <WorkerLanguageSwitcher
                    lang={lang}
                    onChange={handleLangChange}
                    variant="on-dark"
                  />
                  <span className="text-xs font-extrabold tabular-nums bg-white/20 px-2.5 py-1 rounded-full shrink-0">
                    {safeRulesPage + 1} / {totalRulesPages}
                  </span>
                </div>
              </div>

              {/* Animated Step Progress Bar */}
              <div className="mt-3 sm:mt-4 flex items-center gap-2">
                {rulesPages.map((_, pIdx) => (
                  <div
                    key={`progress-${pIdx}`}
                    className="h-1.5 flex-1 rounded-full bg-white/25 overflow-hidden"
                  >
                    <div
                      className={`h-full rounded-full bg-amber-300 transition-all duration-500 ${
                        pIdx <= safeRulesPage ? 'w-full' : 'w-0'
                      }`}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Colorful Illustrated Animated Rule Cards */}
            <div className="flex-1 px-3 sm:px-6 py-3.5 sm:py-5 flex flex-col justify-center gap-3 sm:gap-3.5">
              {currentPageRules.map((rule, localIdx) => {
                const globalIdx = pageStartIndex + localIdx;
                const visual = RULE_VISUALS[globalIdx % RULE_VISUALS.length];
                return (
                  <div
                    key={`${globalIdx}-${rule.slice(0, 16)}`}
                    style={{ animationDelay: `${localIdx * 110}ms` }}
                    className={`rule-card-enter rounded-2xl border-2 p-2.5 sm:p-4 flex items-center gap-3 sm:gap-4 transition-colors shadow-xs ${visual.cardClass}`}
                  >
                    {/* Large Clear Illustration */}
                    <div
                      className={`w-[84px] h-[84px] sm:w-28 sm:h-28 rounded-2xl border overflow-hidden shadow-sm shrink-0 ${visual.imgRing}`}
                    >
                      <img
                        src={visual.img}
                        alt={visual.alt}
                        style={{ animationDelay: `${localIdx * 400}ms` }}
                        className="rule-img-float w-full h-full object-cover"
                      />
                    </div>

                    {/* Number Badge + Easy-to-Read Rule Text */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full text-xs font-extrabold shadow-sm tabular-nums ${visual.badgeClass}`}
                      >
                        {globalIdx + 1}
                      </span>
                      <p className="text-[13.5px] sm:text-[15.5px] font-bold leading-snug text-slate-900 whitespace-pre-wrap break-words">
                        {translateDefaultRuleLine(rule, lang)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Navigation (Back / Next) — clean full visibility above mobile edge & floating badge */}
            <div className="sticky bottom-0 z-20 px-4 sm:px-6 pt-3 pb-[max(4rem,calc(env(safe-area-inset-bottom)+3.5rem))] sm:py-4 sm:rounded-b-3xl bg-white/95 backdrop-blur-sm border-t border-slate-200/80 flex items-center gap-2.5 sm:gap-3 shrink-0">
              {safeRulesPage > 0 && (
                <button
                  type="button"
                  onClick={handleRulesBack}
                  className="h-12 px-4 sm:px-5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-sm font-bold shadow-xs transition-all cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                  {t.back}
                </button>
              )}
              <button
                type="button"
                onClick={handleRulesNext}
                className={`flex-1 h-12 inline-flex items-center justify-center gap-2 rounded-xl text-white text-sm sm:text-base font-extrabold shadow-md active:scale-[0.99] transition-all cursor-pointer ${
                  isLastRulesPage
                    ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                    : 'bg-[#0057C2] hover:bg-[#00449E] shadow-blue-600/20'
                }`}
              >
                {isLastRulesPage ? t.nextContinue : t.next}
                <ArrowRight className="rule-arrow-nudge w-4 h-4 sm:w-5 sm:h-5 rtl:rotate-180" />
              </button>
            </div>
          </div>
        </main>
      ) : activeTab === null ? (
        /* Full-Display Compact Worker Mini Dashboard (phone, tablet & desktop) */
        <main className="rule-page-enter w-full flex-1 flex flex-col bg-white">
          <div className="w-full flex-1 flex flex-col">
            {/* Full-Width Brand Banner + Compact Dashboard Summary */}
            <div className="relative z-30 w-full bg-gradient-to-br from-[#06246e] via-[#0A3B7A] to-[#0057C2] px-4 sm:px-10 py-6 sm:py-8 text-center text-white shrink-0">
              <div className="absolute top-4 ltr:right-4 rtl:left-4 sm:top-5 sm:ltr:right-6 sm:rtl:left-6">
                <WorkerLanguageSwitcher
                  lang={lang}
                  onChange={handleLangChange}
                  variant="on-dark"
                />
              </div>
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center mx-auto mb-2.5">
                <Utensils className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                {brandName}
              </h1>
              {config?.companySubtitle && (
                <p className="text-xs sm:text-sm text-blue-100/90 mt-1">
                  {config.companySubtitle}
                </p>
              )}
              <p className="text-[11.5px] sm:text-xs font-medium text-blue-200/95 mt-1.5">
                {dashboardSummary.totalSubmitted > 0
                  ? dashS.title
                  : lang === 'en'
                    ? config?.tagline || t.chooseOption
                    : t.chooseOption}
              </p>

              {/* Compact Worker Dashboard Summary Strip (shown once worker submits anything on this device) */}
              {dashboardSummary.totalSubmitted > 0 && (
                <div className="w-full max-w-4xl mx-auto mt-4 sm:mt-5 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-xs p-3 sm:p-4 ltr:text-left rtl:text-right">
                  {dashboardSummary.latestWorker && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-white/15">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                          <User className="w-4 h-4 text-white" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-extrabold text-white truncate">
                            {dashboardSummary.latestWorker.name}
                          </p>
                          {dashboardSummary.latestWorker.staffId && (
                            <p className="text-[10.5px] font-mono text-blue-100/90" dir="ltr">
                              ID: {dashboardSummary.latestWorker.staffId}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/25 border border-emerald-300/40 text-emerald-100 text-[11px] font-bold shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {dashS.welcomeBack}
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="rounded-xl bg-white/12 px-3 py-2 border border-white/10">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-100/85 truncate">
                        {dashS.totalSubmitted}
                      </p>
                      <p className="text-lg font-extrabold tabular-nums text-white leading-tight mt-0.5">
                        {dashboardSummary.totalSubmitted}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/12 px-3 py-2 border border-white/10">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-100/85 truncate">
                        {dashS.mealForm}
                      </p>
                      <p className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1 leading-tight mt-1">
                        {dashboardSummary.mealFormCount > 0 ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                            <span className="truncate">{dashS.submittedBadge}</span>
                          </>
                        ) : (
                          <span className="text-blue-100/80 font-semibold truncate">
                            {dashS.notYet}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/12 px-3 py-2 border border-white/10">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-100/85 truncate">
                        {dashS.pauseRestart}
                      </p>
                      <p className="text-lg font-extrabold tabular-nums text-white leading-tight mt-0.5">
                        {dashboardSummary.pauseCount + dashboardSummary.restartCount}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/12 px-3 py-2 border border-white/10">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-100/85 truncate">
                        {dashS.complaints}
                      </p>
                      <p className="text-lg font-extrabold tabular-nums text-white leading-tight mt-0.5">
                        {dashboardSummary.complaintCount}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 6 Self-Service Options + Submitted Checkmarks & Recent Activity */}
            <div className="flex-1 w-full bg-[#F8FBFF] flex flex-col justify-start">
              <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 py-5 sm:py-7 space-y-5">
                <nav
                  aria-label="Worker portal options"
                  className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4"
                >
                  {MENU_OPTIONS.map((item) => {
                    const Icon = item.icon;
                    const copy = getOptionCopy(item.id);
                    const submittedCount = dashboardSummary.optionCounts[item.id] || 0;
                    const isSubmitted = submittedCount > 0;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => switchTab(item.id)}
                        className={`group relative w-full ltr:text-left rtl:text-right p-4 sm:p-5 rounded-2xl bg-white border transition-all shadow-xs hover:shadow-md active:scale-[0.99] cursor-pointer flex items-center gap-3.5 ${
                          isSubmitted
                            ? 'border-emerald-300 ring-1 ring-emerald-200/70 hover:border-emerald-500 hover:shadow-emerald-100'
                            : `border-slate-200/90 ${item.hoverBorder}`
                        }`}
                      >
                        <div className="relative shrink-0">
                          <div
                            className={`w-12 h-12 sm:w-13 sm:h-13 rounded-xl border flex items-center justify-center transition-transform group-hover:scale-105 ${item.iconWrap}`}
                          >
                            <Icon className="w-6 h-6" />
                          </div>
                          {isSubmitted && (
                            <span
                              title={dashS.submittedBadge}
                              className="absolute -top-1.5 ltr:-right-1.5 rtl:-left-1.5 w-5 h-5 rounded-full bg-emerald-600 text-white border-2 border-white flex items-center justify-center shadow-xs"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.75]" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] sm:text-base font-extrabold text-slate-900 leading-tight">
                            {copy.label}
                          </p>
                          <p className="text-[11.5px] sm:text-xs text-slate-500 leading-snug mt-1">
                            {copy.desc}
                          </p>
                          {isSubmitted && (
                            <span className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10.5px] font-bold">
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                              <span>
                                {dashS.submittedBadge}
                                {submittedCount > 1 ? ` (${submittedCount})` : ''}
                              </span>
                            </span>
                          )}
                        </div>
                        <ArrowRight
                          className={`w-4 h-4 shrink-0 opacity-60 group-hover:opacity-100 ltr:group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 rtl:rotate-180 transition-all ${
                            isSubmitted ? 'text-emerald-600' : item.arrowColor
                          }`}
                        />
                      </button>
                    );
                  })}
                </nav>

                {/* Compact Recent Submitted Records List */}
                {dashboardSummary.recentRows.length > 0 && (
                  <section
                    aria-label={dashS.recentTitle}
                    className="w-full rounded-2xl bg-white border border-slate-200/90 shadow-xs overflow-hidden"
                  >
                    <div className="px-4 sm:px-5 py-3 bg-[#F4F8FD] border-b border-slate-200/80 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Clock className="w-4 h-4 text-[#0A3B7A] shrink-0" />
                        <h2 className="text-xs sm:text-sm font-extrabold text-[#0A3B7A] truncate">
                          {dashS.recentTitle}
                        </h2>
                        <span className="text-[10.5px] font-bold tabular-nums px-2 py-0.5 rounded-full bg-[#0A3B7A]/10 text-[#0A3B7A]">
                          {dashboardSummary.totalSubmitted}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => switchTab('my_info')}
                        className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold text-[#0057C2] hover:underline shrink-0 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {dashS.viewDownload}
                      </button>
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {dashboardSummary.recentRows.map((row) => {
                        const badge = getStatusBadge(row.status, row.offline);
                        const RowIcon =
                          row.kind === 'form'
                            ? Utensils
                            : row.kind === 'pause_meal'
                              ? PauseCircle
                              : row.kind === 'restart_meal'
                                ? PlayCircle
                                : MessageSquareWarning;
                        const rowIconTone =
                          row.kind === 'form'
                            ? 'bg-[#EDF5FF] text-[#0057C2]'
                            : row.kind === 'pause_meal'
                              ? 'bg-amber-50 text-amber-600'
                              : row.kind === 'restart_meal'
                                ? 'bg-emerald-50 text-emerald-600'
                                : 'bg-rose-50 text-rose-600';
                        return (
                          <li key={`${row.kind}-${row.id}`}>
                            <button
                              type="button"
                              onClick={() => switchTab('my_info')}
                              className="w-full px-4 sm:px-5 py-3 flex items-center gap-3 hover:bg-slate-50 transition-colors ltr:text-left rtl:text-right cursor-pointer"
                            >
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${rowIconTone}`}
                              >
                                <RowIcon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                  {row.title}
                                </p>
                                {row.subtitle && (
                                  <p className="text-[11px] text-slate-500 truncate mt-0.5" dir="auto">
                                    {row.subtitle}
                                  </p>
                                )}
                              </div>
                              <span
                                className={`px-2.5 py-0.5 rounded-full border text-[10.5px] font-bold shrink-0 ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
              </div>
            </div>

            {rulesAreEnabled && rulesLines.length > 0 && (
              <div className="w-full px-6 pt-3 pb-[max(4rem,calc(env(safe-area-inset-bottom)+3.5rem))] sm:py-4 bg-white border-t border-slate-200/80 flex items-center justify-center shrink-0">
                <button
                  type="button"
                  onClick={handleOpenRules}
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0A3B7A] hover:underline cursor-pointer"
                >
                  <ScrollText className="w-4 h-4" />
                  {t.viewRules}
                </button>
              </div>
            )}
          </div>
        </main>
      ) : (
        <>
          {/* Compact Back Navigation Bar on Selected Form Page */}
          <div className="no-print sticky top-0 z-30 w-full bg-[#EDF3FA]/95 backdrop-blur-sm border-b border-slate-200/70 sm:border-0">
            <div className="max-w-[780px] mx-auto px-2.5 sm:px-4 py-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => switchTab(null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-bold rounded-xl bg-white border border-slate-200 text-[#0A3B7A] hover:bg-slate-50 hover:border-slate-300 shadow-xs transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 shrink-0 rtl:rotate-180" />
                {t.back}
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-slate-600 truncate">
                  {getOptionCopy(activeTab).label}
                </span>
                <WorkerLanguageSwitcher
                  lang={lang}
                  onChange={handleLangChange}
                  variant="on-light"
                />
              </div>
            </div>
          </div>

          {/* Main Content */}
          <main className="w-full max-w-[780px] mx-auto px-1.5 sm:px-4 pt-2 pb-[max(4.5rem,calc(env(safe-area-inset-bottom)+3.5rem))] sm:pb-10 flex-1">
            {activeTab === 'form' && (
              <KitchenMealRequestForm
                config={config}
                loadingConfig={loadingConfig && !config}
                embedded
                lang={lang}
                onReturnToDashboard={() => switchTab(null)}
                onSubmitted={handleMealRequestSubmitted}
              />
            )}

            {activeTab === 'my_info' && (
              <WorkerMyInfoPanel
                lang={lang}
                brandName={brandName}
                currency={config?.currency || 'AED'}
                onOpenMealForm={() => switchTab('form')}
              />
            )}

            {activeTab === 'meal_pickup' && (
              <WorkerMealPickupPanel
                lang={lang}
                onOpenComplaint={() => switchTab('complaint')}
              />
            )}

            {activeTab !== 'form' &&
              activeTab !== 'my_info' &&
              activeTab !== 'meal_pickup' && (
          <div className="w-full bg-white rounded-2xl shadow-lg border border-slate-200/80 overflow-hidden mt-1">
            {/* Compact Color-Coded Banner */}
            <div
              className={`px-4 sm:px-6 py-4 text-white flex items-center gap-3 ${
                activeTab === 'pause_meal'
                  ? 'bg-gradient-to-r from-amber-600 to-amber-500'
                  : activeTab === 'restart_meal'
                    ? 'bg-gradient-to-r from-emerald-600 to-emerald-500'
                    : 'bg-gradient-to-r from-rose-600 to-rose-500'
              }`}
            >
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                {activeTab === 'pause_meal' ? (
                  <PauseCircle className="w-5 h-5" />
                ) : activeTab === 'restart_meal' ? (
                  <PlayCircle className="w-5 h-5" />
                ) : (
                  <MessageSquareWarning className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-extrabold leading-tight">
                  {activeTab === 'pause_meal'
                    ? t.quick.pauseTitle
                    : activeTab === 'restart_meal'
                      ? t.quick.restartTitle
                      : t.quick.complaintTitle}
                </h1>
                <p className="text-[11px] sm:text-xs text-white/90 mt-0.5">
                  {activeTab === 'pause_meal'
                    ? t.quick.pauseSubtitle
                    : activeTab === 'restart_meal'
                      ? t.quick.restartSubtitle
                      : t.quick.complaintSubtitle}
                </p>
              </div>
            </div>

            {submitted ? (
              <div className="p-6 sm:p-8 text-center space-y-4">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {submitted.type === 'pause_meal'
                      ? t.quick.pauseSentTitle
                      : submitted.type === 'restart_meal'
                        ? t.quick.restartSentTitle
                        : t.quick.complaintSentTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">
                    {t.quick.thankYouPrefix}{' '}
                    <span className="font-semibold text-slate-900">{submitted.employeeName}</span>.{' '}
                    {t.quick.adminReceived}
                  </p>
                  <p className="text-xs font-mono text-[#0A3B7A] pt-1" dir="ltr">
                    {t.quick.referenceId} {submitted.id}
                  </p>
                  {(isPendingOffline(submitted.id) ||
                    (typeof navigator !== 'undefined' && !navigator.onLine)) && (
                    <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 inline-block mt-1">
                      {t.quick.offlineSaved}
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => switchTab(null)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                    {dashS.backToDashboard}
                  </button>
                  <button
                    type="button"
                    onClick={resetQuickForm}
                    className="px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border border-slate-300 text-[#0A3B7A] hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    {t.quick.submitAnother}
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleActionSubmit(e, activeTab)}
                noValidate
                className="p-4 sm:p-6 space-y-4"
              >
                {error && (
                  <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Worker Identity */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1">
                      <User className="w-3.5 h-3.5 text-[#0A3B7A]" />
                      {t.quick.fullName} <span className="text-rose-600">*</span>
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={employeeName}
                      onChange={(e) => setEmployeeName(e.target.value)}
                      placeholder={t.quick.fullNamePlaceholder}
                      className="w-full h-10 px-3 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
                    />
                  </label>

                  <label className="block">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1">
                      <IdCard className="w-3.5 h-3.5 text-[#0A3B7A]" />
                      {t.quick.staffId} <span className="text-rose-600">*</span>
                    </span>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      maxLength={40}
                      value={staffId}
                      onChange={(e) => setStaffId(e.target.value)}
                      placeholder={t.quick.staffIdPlaceholder}
                      className="w-full h-10 px-3 text-xs sm:text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
                    />
                  </label>

                  <label className="block">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1">
                      <Phone className="w-3.5 h-3.5 text-[#0A3B7A]" />
                      {t.quick.phoneNumber} <span className="text-rose-600">*</span>
                    </span>
                    <input
                      type="tel"
                      required
                      dir="ltr"
                      maxLength={30}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+971 50 123 4567"
                      className="w-full h-10 px-3 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
                    />
                  </label>
                </div>

                {/* Pause / Restart Meal Fields */}
                {(activeTab === 'pause_meal' || activeTab === 'restart_meal') && (
                  <>
                    <div>
                      <span className="block text-xs font-bold text-slate-800 mb-1.5">
                        {activeTab === 'pause_meal'
                          ? t.quick.whichMealsPause
                          : t.quick.whichMealsRestart}{' '}
                        <span className="text-rose-600">*</span>
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          {
                            key: 'breakfast',
                            label: t.meals.breakfast,
                            icon: Coffee,
                            checked: breakfast,
                            toggle: () => setBreakfast((v) => !v),
                          },
                          {
                            key: 'lunch',
                            label: t.meals.lunch,
                            icon: Sun,
                            checked: lunch,
                            toggle: () => setLunch((v) => !v),
                          },
                          {
                            key: 'dinner',
                            label: t.meals.dinner,
                            icon: Moon,
                            checked: dinner,
                            toggle: () => setDinner((v) => !v),
                          },
                        ].map((m) => {
                          const Icon = m.icon;
                          return (
                            <button
                              key={m.key}
                              type="button"
                              onClick={m.toggle}
                              className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                                m.checked
                                  ? activeTab === 'pause_meal'
                                    ? 'bg-amber-50 border-amber-500 text-amber-900'
                                    : 'bg-emerald-50 border-emerald-500 text-emerald-900'
                                  : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              <Icon className="w-4 h-4 shrink-0" />
                              <span>{m.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div
                      className={`grid gap-3 ${
                        activeTab === 'pause_meal'
                          ? 'grid-cols-1 sm:grid-cols-2'
                          : 'grid-cols-1 sm:max-w-xs'
                      }`}
                    >
                      <label className="block">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1">
                          <Calendar className="w-3.5 h-3.5 text-[#0A3B7A]" />
                          {activeTab === 'pause_meal'
                            ? t.quick.stopFromDate
                            : t.quick.restartFromDate}{' '}
                          <span className="text-rose-600">*</span>
                        </span>
                        <input
                          type="date"
                          required
                          dir="ltr"
                          value={effectiveDate}
                          onChange={(e) => setEffectiveDate(e.target.value)}
                          className="w-full h-10 px-3 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
                        />
                      </label>

                      {activeTab === 'pause_meal' && (
                        <label className="block">
                          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1">
                            <Calendar className="w-3.5 h-3.5 text-[#0A3B7A]" />
                            {t.quick.returnDate}{' '}
                            <span className="text-[11px] font-normal text-slate-400">
                              {t.optional}
                            </span>
                          </span>
                          <input
                            type="date"
                            dir="ltr"
                            value={returnDate}
                            min={effectiveDate || undefined}
                            onChange={(e) => setReturnDate(e.target.value)}
                            className="w-full h-10 px-3 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
                          />
                        </label>
                      )}
                    </div>

                    <label className="block">
                      <span className="block text-xs font-bold text-slate-800 mb-1">
                        {activeTab === 'pause_meal' ? t.quick.reason : t.quick.note}{' '}
                        <span className="text-[11px] font-normal text-slate-400">{t.optional}</span>
                      </span>
                      <textarea
                        rows={2}
                        maxLength={600}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder={
                          activeTab === 'pause_meal'
                            ? t.quick.reasonPlaceholder
                            : t.quick.notePlaceholder
                        }
                        className="w-full p-3 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
                      />
                    </label>
                  </>
                )}

                {/* Complaint Fields */}
                {activeTab === 'complaint' && (
                  <>
                    <label className="block">
                      <span className="block text-xs font-bold text-slate-800 mb-1">
                        {t.quick.issueCategory} <span className="text-rose-600">*</span>
                      </span>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full h-10 px-3 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
                      >
                        {COMPLAINT_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {t.quick.categories[c] || c}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="block text-xs font-bold text-slate-800 mb-1">
                        {t.quick.complaintDetails} <span className="text-rose-600">*</span>
                      </span>
                      <textarea
                        rows={4}
                        required
                        maxLength={600}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder={t.quick.complaintPlaceholder}
                        className="w-full p-3 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
                      />
                    </label>
                  </>
                )}

                <div className="pt-1 flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className={`inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-2.5 text-sm font-bold text-white rounded-xl shadow-sm transition-colors disabled:opacity-60 cursor-pointer ${
                      activeTab === 'pause_meal'
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : activeTab === 'restart_meal'
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : 'bg-rose-600 hover:bg-rose-700'
                    }`}
                  >
                    <Send className="w-4 h-4 rtl:rotate-180" />
                    {submitting
                      ? t.quick.submitting
                      : activeTab === 'pause_meal'
                        ? t.quick.submitPause
                        : activeTab === 'restart_meal'
                          ? t.quick.submitRestart
                          : t.quick.submitComplaint}
                  </button>
                </div>
              </form>
            )}
          </div>
            )}
          </main>
        </>
      )}
    </div>
  );
});
