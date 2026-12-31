import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { exportToExcel, exportToPdf } from '../lib/exportUtils';
import { parseFriendlyError } from '../lib/firebase';
import { Lang } from '../lib/i18n';
import { formatAed, todayKey } from '../lib/imageUtils';
import {
  adminUpdateWorker,
  getWorkerKyc,
  getWorkerMealLogs,
  getWorkerPayments,
  getWorkerSubscriptions,
  recordPayment,
  renewWorkerSubscription,
  reviewWorkerApplication,
} from '../services/cateringService';
import {
  ApplicationStatus,
  AttendanceRecord,
  FoodPackage,
  MealLog,
  Payment,
  PaymentMethod,
  Subscription,
  Worker,
  WorkerKyc,
} from '../types/catering';
import { QrDisplay } from './QrDisplay';

interface WorkersDirectoryProps {
  lang: Lang;
  workers: Worker[];
  subscriptions?: Subscription[];
  attendance?: AttendanceRecord[];
  payments?: Payment[];
  demoMealLogs?: MealLog[];
  packages: FoodPackage[];
  canManage: boolean;
  isDemoActive?: boolean;
  initialSearch?: string;
  onUpdated: () => void;
}

type MealFilter = 'all' | 'served_today' | 'breakfast' | 'lunch' | 'dinner' | 'not_served';

// Cache KYC lookups across drawer opens so repeat inspections are instant
const workerKycCache = new Map<string, WorkerKyc | null>();

export function WorkersDirectory({
  lang,
  workers,
  subscriptions = [],
  attendance = [],
  payments = [],
  demoMealLogs,
  packages,
  canManage,
  isDemoActive = false,
  initialSearch = '',
  onUpdated,
}: WorkersDirectoryProps) {
  const isBn = lang === 'bn';
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'all'>('all');
  const [subFilter, setSubFilter] = useState<'all' | 'active' | 'inactive' | 'suspended'>('all');
  const [mealFilter, setMealFilter] = useState<MealFilter>('all');
  const [villaFilter, setVillaFilter] = useState('all');
  const [projectFilter, setProjectFilter] = useState('all');
  const [roomFilter, setRoomFilter] = useState('');
  const [selected, setSelected] = useState<Worker | null>(null);

  // Multi-row selection ("mark to download")
  const [markedIds, setMarkedIds] = useState<Set<string>>(() => new Set());
  const selectAllRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialSearch) {
      setSearchTerm(initialSearch);
    }
  }, [initialSearch]);

  // Detail drawer state
  const [kyc, setKyc] = useState<WorkerKyc | null>(null);
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [mealLogs, setMealLogs] = useState<MealLog[]>([]);
  const [workerPayments, setWorkerPayments] = useState<Payment[]>([]);
  const [activeMonthKey, setActiveMonthKey] = useState<string>('');
  const [dayFilter, setDayFilter] = useState<'all' | 'missed' | 'full' | 'proxy'>('all');
  const [detailLoading, setDetailLoading] = useState(false);

  // Edit / Renew / Payment modal states
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    villaNumber: '',
    roomNumber: '',
    companyName: '',
    projectName: '',
    department: '',
    designation: '',
  });
  const [showRenew, setShowRenew] = useState(false);
  const [renewPkgId, setRenewPkgId] = useState('');
  const [renewPaid, setRenewPaid] = useState('');
  const [renewMethod, setRenewMethod] = useState<PaymentMethod>('cash');

  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payNotes, setPayNotes] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Auto-dismiss success notice cleanly
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(''), 4000);
    return () => window.clearTimeout(t);
  }, [notice]);

  // O(1) indexed maps for instant table rendering at 3,000+ workers scale
  const subsByWorker = useMemo(() => {
    const map = new Map<string, Subscription[]>();
    for (const s of subscriptions) {
      const list = map.get(s.workerId);
      if (list) list.push(s);
      else map.set(s.workerId, [s]);
    }
    return map;
  }, [subscriptions]);

  const attByWorker = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const a of attendance) {
      map.set(a.workerId, a);
    }
    return map;
  }, [attendance]);

  const paymentsByWorker = useMemo(() => {
    const map = new Map<string, Payment[]>();
    for (const p of payments) {
      const list = map.get(p.workerId);
      if (list) list.push(p);
      else map.set(p.workerId, [p]);
    }
    return map;
  }, [payments]);

  const getWorkerActiveSub = (w: Worker): Subscription | null => {
    const mine = subsByWorker.get(w.id);
    if (!mine || mine.length === 0) return null;
    return (
      mine.find((s) => s.id === w.activeSubscriptionId) ||
      mine.find((s) => s.status === 'active') ||
      mine.find((s) => s.status === 'pending') ||
      mine[0] ||
      null
    );
  };

  const villas = useMemo(() => {
    const s = new Set<string>();
    workers.forEach((w) => {
      if (w.villaNumber) s.add(w.villaNumber);
    });
    return Array.from(s).sort();
  }, [workers]);

  const projects = useMemo(() => {
    const map = new Map<string, number>();
    workers.forEach((w) => {
      const p = (w.projectName || '').trim();
      if (p) map.set(p, (map.get(p) || 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [workers]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const r = roomFilter.trim().toLowerCase();
    return workers.filter((w) => {
      if (statusFilter !== 'all' && w.applicationStatus !== statusFilter) return false;
      if (subFilter !== 'all' && w.subscriptionStatus !== subFilter) return false;
      if (villaFilter !== 'all' && w.villaNumber !== villaFilter) return false;
      if (
        projectFilter !== 'all' &&
        (w.projectName || '').trim().toLowerCase() !== projectFilter.toLowerCase()
      ) {
        return false;
      }
      if (r && !w.roomNumber.toLowerCase().includes(r)) return false;

      if (mealFilter !== 'all') {
        const att = attByWorker.get(w.id);
        const tookAny = Boolean(att && att.mealsTaken > 0);
        if (mealFilter === 'served_today' && !tookAny) return false;
        if (mealFilter === 'breakfast' && !att?.breakfast) return false;
        if (mealFilter === 'lunch' && !att?.lunch) return false;
        if (mealFilter === 'dinner' && !att?.dinner) return false;
        if (mealFilter === 'not_served' && tookAny) return false;
      }

      if (!q) return true;
      return (
        w.fullName.toLowerCase().includes(q) ||
        w.employeeId.toLowerCase().includes(q) ||
        w.companyName.toLowerCase().includes(q) ||
        (w.projectName || '').toLowerCase().includes(q) ||
        w.villaNumber.toLowerCase().includes(q) ||
        w.roomNumber.toLowerCase().includes(q) ||
        w.phone.toLowerCase().includes(q) ||
        (w.activePackageName || '').toLowerCase().includes(q)
      );
    });
  }, [
    workers,
    searchTerm,
    statusFilter,
    subFilter,
    mealFilter,
    villaFilter,
    projectFilter,
    roomFilter,
    attByWorker,
  ]);

  // Keep markedIds clean if workers list updates
  const validWorkerIds = useMemo(() => new Set(workers.map((w) => w.id)), [workers]);
  const activeMarkedWorkers = useMemo(
    () => workers.filter((w) => markedIds.has(w.id) && validWorkerIds.has(w.id)),
    [workers, markedIds, validWorkerIds]
  );

  // Determine whether actions/exports target marked rows or all currently filtered rows
  const exportTargets = activeMarkedWorkers.length > 0 ? activeMarkedWorkers : filtered;
  const hasMarked = activeMarkedWorkers.length > 0;

  const allFilteredMarked =
    filtered.length > 0 && filtered.every((w) => markedIds.has(w.id));
  const someFilteredMarked =
    filtered.some((w) => markedIds.has(w.id)) && !allFilteredMarked;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someFilteredMarked;
    }
  }, [someFilteredMarked]);

  const toggleRow = (workerId: string) => {
    setMarkedIds((prev) => {
      const next = new Set(prev);
      if (next.has(workerId)) next.delete(workerId);
      else next.add(workerId);
      return next;
    });
  };

  const toggleAllFiltered = () => {
    setMarkedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredMarked) {
        filtered.forEach((w) => next.delete(w.id));
      } else {
        filtered.forEach((w) => next.add(w.id));
      }
      return next;
    });
  };

  const clearSelection = () => setMarkedIds(new Set());

  // Live summary KPI metrics for either Marked workers (when selected) or Filtered workers
  const summaryStats = useMemo(() => {
    let todayB = 0;
    let todayL = 0;
    let todayD = 0;
    let consumedTotal = 0;
    let quotaTotal = 0;
    let paidTotal = 0;
    let dueTotal = 0;

    for (const w of exportTargets) {
      const att = attByWorker.get(w.id);
      if (att) {
        if (att.breakfast) todayB += 1;
        if (att.lunch) todayL += 1;
        if (att.dinner) todayD += 1;
      }
      const sub = getWorkerActiveSub(w);
      if (sub) {
        consumedTotal += sub.mealsConsumed || 0;
        quotaTotal += sub.totalMeals || 0;
        dueTotal += Math.max(0, (sub.priceAed || 0) - (sub.amountPaidAed || 0));
      }
      paidTotal += w.totalPaidAed || 0;
    }

    return {
      count: exportTargets.length,
      todayB,
      todayL,
      todayD,
      todayTotal: todayB + todayL + todayD,
      consumedTotal,
      quotaTotal,
      remainingTotal: Math.max(0, quotaTotal - consumedTotal),
      paidTotal,
      dueTotal,
    };
  }, [exportTargets, attByWorker, subsByWorker]);

  // Complete export headers & row builder (includes all served meals + financials)
  const exportHeaders = [
    'Employee ID',
    'Full Name',
    'Project',
    'Company',
    'Department',
    'Designation',
    'Villa',
    'Room',
    'Phone',
    'Nationality',
    'Joining Date',
    'Status',
    'Subscription',
    'Package',
    'Valid Until',
    'Meals Used',
    'Total Meals',
    'Meals Left',
    'Today B',
    'Today L',
    'Today D',
    'Today Total',
    'Last Meal',
    'Price (AED)',
    'Paid (AED)',
    'Due (AED)',
  ];

  const buildRowsFor = (list: Worker[]) =>
    list.map((w) => {
      const sub = getWorkerActiveSub(w);
      const att = attByWorker.get(w.id);
      const consumed = sub?.mealsConsumed ?? 0;
      const total = sub?.totalMeals ?? 0;
      const left = Math.max(0, total - consumed);
      const price = sub?.priceAed ?? 0;
      const paid = w.totalPaidAed ?? sub?.amountPaidAed ?? 0;
      const due = sub ? Math.max(0, price - (sub.amountPaidAed ?? 0)) : 0;

      return [
        w.employeeId,
        w.fullName,
        w.projectName || '-',
        w.companyName,
        w.department || '-',
        w.designation || '-',
        w.villaNumber,
        w.roomNumber,
        w.phone,
        w.nationality || '-',
        w.joiningDate || '-',
        w.applicationStatus,
        w.subscriptionStatus,
        sub?.packageName || w.activePackageName || '-',
        sub?.endDate || w.subscriptionEndDate || '-',
        consumed,
        total,
        left,
        att?.breakfast ? 'Yes' : 'No',
        att?.lunch ? 'Yes' : 'No',
        att?.dinner ? 'Yes' : 'No',
        att?.mealsTaken ?? 0,
        w.lastMealDate ? `${w.lastMealDate}${w.lastMealType ? ` (${w.lastMealType})` : ''}` : 'None',
        price,
        paid,
        due,
      ];
    });

  // Compact PDF headers (fits landscape A4 crisply without cramped columns)
  const pdfHeaders = [
    'ID',
    'Worker',
    'Project',
    'Villa/Room',
    'Package',
    'Used/Total',
    'Left',
    'Today B/L/D',
    'Last Meal',
    'Paid (AED)',
    'Due (AED)',
    'Status',
  ];

  const buildPdfRowsFor = (list: Worker[]) =>
    list.map((w) => {
      const sub = getWorkerActiveSub(w);
      const att = attByWorker.get(w.id);
      const consumed = sub?.mealsConsumed ?? 0;
      const total = sub?.totalMeals ?? 0;
      const left = Math.max(0, total - consumed);
      const paid = w.totalPaidAed ?? sub?.amountPaidAed ?? 0;
      const due = sub ? Math.max(0, (sub.priceAed ?? 0) - (sub.amountPaidAed ?? 0)) : 0;
      const bld = `${att?.breakfast ? 'B' : '-'}/${att?.lunch ? 'L' : '-'}/${att?.dinner ? 'D' : '-'}`;

      return [
        w.employeeId,
        w.fullName,
        w.projectName || '-',
        `${w.villaNumber}/${w.roomNumber}`,
        sub?.packageName || w.activePackageName || '-',
        `${consumed}/${total}`,
        left,
        bld,
        w.lastMealDate ? `${w.lastMealDate} (${w.lastMealType || ''})` : '-',
        formatAed(paid),
        formatAed(due),
        w.applicationStatus,
      ];
    });

  const handleExportExcel = (list: Worker[], tag: string) => {
    exportToExcel(
      `mesapro-workers-${tag}-${todayKey()}.xlsx`,
      'Workers Meals',
      exportHeaders,
      buildRowsFor(list)
    );
    setNotice(
      isBn
        ? `${list.length} জন কর্মীর সম্পূর্ণ খাবারের তথ্য Excel-এ ডাউনলোড হয়েছে।`
        : `Downloaded Excel report for ${list.length} worker${list.length === 1 ? '' : 's'}.`
    );
  };

  const handleExportPdf = (list: Worker[], tag: string) => {
    const label = hasMarked && list === activeMarkedWorkers ? 'Marked Workers' : 'Filtered Workers';
    exportToPdf({
      filename: `mesapro-workers-${tag}-${todayKey()}.pdf`,
      title: `Workers & Served Meals Report (${label})`,
      subtitle: `Date: ${todayKey()} · Project: ${projectFilter === 'all' ? 'All' : projectFilter} · Villa: ${villaFilter === 'all' ? 'All' : villaFilter} · Room: ${roomFilter || 'All'}`,
      headers: pdfHeaders,
      rows: buildPdfRowsFor(list),
      summary: [
        { label: 'Workers', value: String(list.length) },
        { label: 'Today Meals', value: String(summaryStats.todayTotal) },
        { label: 'Total Used', value: `${summaryStats.consumedTotal}/${summaryStats.quotaTotal}` },
        { label: 'Paid', value: formatAed(summaryStats.paidTotal) },
        { label: 'Due', value: formatAed(summaryStats.dueTotal) },
      ],
      landscape: true,
    });
    setNotice(
      isBn
        ? `${list.length} জন কর্মীর সম্পূর্ণ রিপোর্ট PDF-এ ডাউনলোড হয়েছে।`
        : `Downloaded PDF report for ${list.length} worker${list.length === 1 ? '' : 's'}.`
    );
  };

  const handleExportSingleWorkerExcel = (w: Worker) => {
    const headers = ['Date', 'Meal Type', 'Method', 'Collected By'];
    const rows =
      mealLogs.length > 0
        ? mealLogs.map((m) => [
            m.dateKey,
            m.mealType,
            m.method.replace('_', ' '),
            m.collectedByName
              ? `${m.collectedByName} (${m.collectedByEmployeeId || ''})`
              : 'Self',
          ])
        : buildRowsFor([w]);
    exportToExcel(
      `mesapro-${w.employeeId}-meals-${todayKey()}.xlsx`,
      w.employeeId,
      mealLogs.length > 0 ? headers : exportHeaders,
      rows
    );
  };

  const handleExportSingleWorkerPdf = (w: Worker) => {
    const sub = getWorkerActiveSub(w);
    const consumed = sub?.mealsConsumed ?? 0;
    const total = sub?.totalMeals ?? 0;
    exportToPdf({
      filename: `mesapro-${w.employeeId}-meals-${todayKey()}.pdf`,
      title: `${w.fullName} (${w.employeeId}) — Meal Report`,
      subtitle: `${w.projectName ? `${w.projectName} · ` : ''}${w.companyName} · Villa ${w.villaNumber}/${w.roomNumber} · Phone: ${w.phone}`,
      headers: ['Date', 'Meal', 'Method', 'Collected By'],
      rows:
        mealLogs.length > 0
          ? mealLogs.map((m) => [
              m.dateKey,
              m.mealType,
              m.method.replace('_', ' '),
              m.collectedByName
                ? `${m.collectedByName} (${m.collectedByEmployeeId || ''})`
                : 'Self',
            ])
          : buildPdfRowsFor([w]),
      summary: [
        { label: 'Package', value: sub?.packageName || w.activePackageName || '-' },
        { label: 'Meals Used', value: `${consumed}/${total}` },
        { label: 'Meals Left', value: String(Math.max(0, total - consumed)) },
        { label: 'Total Paid', value: formatAed(w.totalPaidAed || 0) },
      ],
    });
  };

  const loadWorkerDetails = async (w: Worker) => {
    setError('');
    // Show instant local records first so the drawer never feels empty
    const localSubs = subsByWorker.get(w.id) || [];
    const localPayments = paymentsByWorker.get(w.id) || [];
    const localAtt = attByWorker.get(w.id);

    setSubs(localSubs);
    setWorkerPayments(localPayments);

    // Read full multi-month logs from demoMealLogs in demo mode (no Firestore calls)
    if (isDemoActive) {
      setKyc(null);
      const fromDemo = (demoMealLogs || []).filter((m) => m.workerId === w.id);
      if (fromDemo.length > 0) {
        const sorted = [...fromDemo].sort((a, b) => b.dateKey.localeCompare(a.dateKey));
        setMealLogs(sorted);
        setActiveMonthKey(sorted[0].dateKey.slice(0, 7));
      } else {
        const demoMeals: MealLog[] = [];
        if (localAtt) {
          (['breakfast', 'lunch', 'dinner'] as const).forEach((mt) => {
            if (localAtt[mt]) {
              demoMeals.push({
                id: `${w.id}-${localAtt.dateKey}-${mt}`,
                workerId: w.id,
                workerName: w.fullName,
                employeeId: w.employeeId,
                ownerUid: w.ownerUid,
                subscriptionId: localSubs[0]?.id || '',
                mealPlan: localSubs[0]?.mealPlan || w.activeMealPlan || 'all_meals',
                dateKey: localAtt.dateKey,
                mealType: mt,
                servedByUid: 'demo',
                method: 'manual_id',
              });
            }
          });
        }
        setMealLogs(demoMeals);
        setActiveMonthKey(demoMeals[0]?.dateKey.slice(0, 7) || '');
      }
      setDetailLoading(false);
      return;
    }

    const cachedKyc = workerKycCache.has(w.id) ? workerKycCache.get(w.id) ?? null : undefined;
    if (cachedKyc !== undefined) setKyc(cachedKyc);
    else setKyc(null);

    setDetailLoading(true);
    try {
      const [k, s, m, p] = await Promise.all([
        canManage && cachedKyc === undefined
          ? getWorkerKyc(w.id)
              .then((res) => {
                workerKycCache.set(w.id, res);
                return res;
              })
              .catch(() => null)
          : Promise.resolve(cachedKyc ?? null),
        getWorkerSubscriptions(w.id).catch(() => localSubs),
        getWorkerMealLogs(w.id).catch(() => [] as MealLog[]),
        getWorkerPayments(w.id).catch(() => localPayments),
      ]);
      setKyc(k);
      setSubs(s);
      setMealLogs(m);
      setActiveMonthKey(m[0]?.dateKey.slice(0, 7) || p[0]?.monthKey || '');
      setWorkerPayments(p);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setDetailLoading(false);
    }
  };

  // Group all of the opened worker's meals & payments automatically by Month (YYYY-MM)
  const formatMonthLabel = (mk: string) => {
    const [yr, mo] = mk.split('-');
    const dateObj = new Date(Number(yr), Number(mo) - 1, 1);
    if (Number.isNaN(dateObj.getTime())) return mk;
    return dateObj.toLocaleDateString(isBn ? 'bn-BD' : 'en-US', {
      month: 'long',
      year: 'numeric',
    });
  };

  // Helper: which meals are included in a worker's meal plan
  const getAllowedMealFlags = (plan?: string) => ({
    breakfast: plan !== 'lunch' && plan !== 'dinner' && plan !== 'lunch_dinner',
    lunch: plan !== 'dinner',
    dinner: plan !== 'lunch' && plan !== 'breakfast_lunch',
  });

  type MealCellState = 'taken' | 'missed' | 'pending' | 'na';

  const monthlyGroups = useMemo(() => {
    const today = todayKey();
    const activePlan =
      subs.find((s) => s.id === selected?.activeSubscriptionId)?.mealPlan ||
      subs.find((s) => s.status === 'active')?.mealPlan ||
      subs[0]?.mealPlan ||
      selected?.activeMealPlan ||
      'all_meals';
    const defaultAllowed = getAllowedMealFlags(activePlan);

    type DayRow = {
      dateKey: string;
      weekday: string;
      bState: MealCellState;
      lState: MealCellState;
      dState: MealCellState;
      takenCount: number;
      missedCount: number;
      expectedCount: number;
      methods: Set<string>;
      proxies: string[];
      isFullMissed: boolean;
      isFullTaken: boolean;
    };
    type MonthBucket = {
      monthKey: string;
      label: string;
      breakfast: number;
      lunch: number;
      dinner: number;
      totalMeals: number;
      missedMeals: number;
      missedDays: number;
      paidAed: number;
      takenMap: Map<
        string,
        {
          breakfast: boolean;
          lunch: boolean;
          dinner: boolean;
          methods: Set<string>;
          proxies: string[];
          plan?: string;
        }
      >;
    };

    const buckets = new Map<string, MonthBucket>();
    const ensureBucket = (mk: string) => {
      let b = buckets.get(mk);
      if (!b) {
        b = {
          monthKey: mk,
          label: formatMonthLabel(mk),
          breakfast: 0,
          lunch: 0,
          dinner: 0,
          totalMeals: 0,
          missedMeals: 0,
          missedDays: 0,
          paidAed: 0,
          takenMap: new Map(),
        };
        buckets.set(mk, b);
      }
      return b;
    };

    for (const m of mealLogs) {
      const mk = m.dateKey.slice(0, 7);
      const bucket = ensureBucket(mk);
      let entry = bucket.takenMap.get(m.dateKey);
      if (!entry) {
        entry = {
          breakfast: false,
          lunch: false,
          dinner: false,
          methods: new Set(),
          proxies: [],
          plan: m.mealPlan,
        };
        bucket.takenMap.set(m.dateKey, entry);
      }
      if (m.mealType === 'breakfast') {
        if (!entry.breakfast) {
          entry.breakfast = true;
          bucket.breakfast += 1;
          bucket.totalMeals += 1;
        }
      } else if (m.mealType === 'lunch') {
        if (!entry.lunch) {
          entry.lunch = true;
          bucket.lunch += 1;
          bucket.totalMeals += 1;
        }
      } else if (m.mealType === 'dinner') {
        if (!entry.dinner) {
          entry.dinner = true;
          bucket.dinner += 1;
          bucket.totalMeals += 1;
        }
      }
      entry.methods.add(m.method === 'qr_scan' ? 'QR' : 'ID');
      if (m.collectedByName) {
        const tag = `${m.mealType[0].toUpperCase()}: ${m.collectedByName}${
          m.collectedByEmployeeId ? ` (${m.collectedByEmployeeId})` : ''
        }`;
        if (!entry.proxies.includes(tag)) entry.proxies.push(tag);
      }
    }

    for (const p of workerPayments) {
      const mk = p.monthKey || p.paymentDate.slice(0, 7);
      if (!mk) continue;
      const bucket = ensureBucket(mk);
      bucket.paidAed += p.amountAed || 0;
    }

    const fmtDate = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    return Array.from(buckets.values())
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey))
      .map((b) => {
        const [yrStr, moStr] = b.monthKey.split('-');
        const yr = Number(yrStr);
        const mo = Number(moStr) - 1;
        const lastDayOfMonth = new Date(yr, mo + 1, 0).getDate();
        const takenDates = Array.from(b.takenMap.keys()).sort();

        // Build full continuous calendar day range inside this month so full missed days appear
        let startDay = 1;
        let endDay = lastDayOfMonth;

        if (takenDates.length > 0) {
          const earliestInMonth = Number(takenDates[0].slice(8, 10));
          // Show from day 1 if worker already ate in first half or earlier month exists, otherwise earliest date
          const hasEarlierMonth = Array.from(buckets.keys()).some((k) => k < b.monthKey);
          startDay = hasEarlierMonth ? 1 : earliestInMonth;
          if (b.monthKey === today.slice(0, 7)) {
            endDay = Number(today.slice(8, 10));
          } else {
            endDay = lastDayOfMonth;
          }
        } else {
          startDay = 1;
          endDay = b.monthKey === today.slice(0, 7) ? Number(today.slice(8, 10)) : 0;
        }

        const days: DayRow[] = [];
        for (let dNum = endDay; dNum >= startDay; dNum--) {
          const dateObj = new Date(yr, mo, dNum);
          const dk = fmtDate(dateObj);
          const isToday = dk === today;
          const isFuture = dk > today;
          if (isFuture) continue;

          const entry = b.takenMap.get(dk);
          const allowed = entry?.plan ? getAllowedMealFlags(entry.plan) : defaultAllowed;

          const computeState = (served: boolean, included: boolean): MealCellState => {
            if (served) return 'taken';
            if (!included) return 'na';
            return isToday ? 'pending' : 'missed';
          };

          const bState = computeState(Boolean(entry?.breakfast), allowed.breakfast);
          const lState = computeState(Boolean(entry?.lunch), allowed.lunch);
          const dState = computeState(Boolean(entry?.dinner), allowed.dinner);

          const states = [bState, lState, dState];
          const takenCount = states.filter((s) => s === 'taken').length;
          const missedCount = states.filter((s) => s === 'missed').length;
          const expectedCount =
            (allowed.breakfast ? 1 : 0) + (allowed.lunch ? 1 : 0) + (allowed.dinner ? 1 : 0);

          b.missedMeals += missedCount;
          if (!isToday && takenCount === 0 && missedCount > 0) b.missedDays += 1;

          days.push({
            dateKey: dk,
            weekday: dateObj.toLocaleDateString(isBn ? 'bn-BD' : 'en-US', { weekday: 'short' }),
            bState,
            lState,
            dState,
            takenCount,
            missedCount,
            expectedCount,
            methods: entry?.methods || new Set(),
            proxies: entry?.proxies || [],
            isFullMissed: !isToday && takenCount === 0 && missedCount > 0,
            isFullTaken: takenCount > 0 && missedCount === 0 && takenCount >= expectedCount,
          });
        }

        return {
          monthKey: b.monthKey,
          label: b.label,
          breakfast: b.breakfast,
          lunch: b.lunch,
          dinner: b.dinner,
          totalMeals: b.totalMeals,
          missedMeals: b.missedMeals,
          missedDays: b.missedDays,
          paidAed: b.paidAed,
          days,
        };
      });
  }, [mealLogs, workerPayments, subs, selected?.id, selected?.activeMealPlan, selected?.activeSubscriptionId, isBn]);

  const activeMonthGroup = useMemo(() => {
    if (monthlyGroups.length === 0) return null;
    if (activeMonthKey === 'all') return null;
    return monthlyGroups.find((g) => g.monthKey === activeMonthKey) || monthlyGroups[0];
  }, [monthlyGroups, activeMonthKey]);

  const stateToText = (s: MealCellState) =>
    s === 'taken' ? 'Taken' : s === 'missed' ? 'Missed' : s === 'pending' ? 'Pending' : 'N/A';

  const handleExportMonthExcel = (
    w: Worker,
    group: (typeof monthlyGroups)[number]
  ) => {
    const headers = [
      'Date',
      'Day',
      'Breakfast',
      'Lunch',
      'Dinner',
      'Taken',
      'Missed',
      'Method',
      'Collected By',
    ];
    const rows = group.days.map((d) => [
      d.dateKey,
      d.weekday,
      stateToText(d.bState),
      stateToText(d.lState),
      stateToText(d.dState),
      d.takenCount,
      d.missedCount,
      d.takenCount === 0 ? '-' : Array.from(d.methods).join(', '),
      d.takenCount === 0
        ? d.isFullMissed
          ? 'Missed all day'
          : '-'
        : d.proxies.length > 0
          ? d.proxies.join(' | ')
          : 'Self',
    ]);
    rows.push([
      'TOTAL',
      `${group.days.length}d`,
      group.breakfast,
      group.lunch,
      group.dinner,
      group.totalMeals,
      group.missedMeals,
      '',
      group.paidAed > 0 ? `Paid: ${formatAed(group.paidAed)}` : '',
    ]);
    exportToExcel(
      `mesapro-${w.employeeId}-${group.monthKey}.xlsx`,
      group.monthKey,
      headers,
      rows
    );
  };

  const handleExportMonthPdf = (
    w: Worker,
    group: (typeof monthlyGroups)[number]
  ) => {
    exportToPdf({
      filename: `mesapro-${w.employeeId}-${group.monthKey}.pdf`,
      title: `${w.fullName} (${w.employeeId}) — ${group.label}`,
      subtitle: `${w.projectName ? `${w.projectName} · ` : ''}${w.companyName} · Villa ${w.villaNumber}/${w.roomNumber} · Phone: ${w.phone}`,
      headers: ['Date', 'Day', 'Breakfast', 'Lunch', 'Dinner', 'Taken', 'Missed', 'Method / Proxy'],
      rows: group.days.map((d) => [
        d.dateKey,
        d.weekday,
        stateToText(d.bState),
        stateToText(d.lState),
        stateToText(d.dState),
        d.takenCount,
        d.missedCount,
        d.takenCount === 0
          ? d.isFullMissed
            ? 'Missed all day'
            : '-'
          : [Array.from(d.methods).join('/'), ...d.proxies].filter(Boolean).join(' · '),
      ]),
      summary: [
        { label: 'Month', value: group.label },
        { label: 'Breakfast', value: String(group.breakfast) },
        { label: 'Lunch', value: String(group.lunch) },
        { label: 'Dinner', value: String(group.dinner) },
        { label: 'Taken', value: String(group.totalMeals) },
        { label: 'Missed', value: String(group.missedMeals) },
        { label: 'Paid', value: formatAed(group.paidAed) },
      ],
    });
  };

  useEffect(() => {
    if (selected) {
      setEditForm({
        fullName: selected.fullName,
        phone: selected.phone,
        villaNumber: selected.villaNumber,
        roomNumber: selected.roomNumber,
        companyName: selected.companyName,
        projectName: selected.projectName || '',
        department: selected.department,
        designation: selected.designation,
      });
      setEditing(false);
      setShowRenew(false);
      setDayFilter('all');
      setRenewPkgId(packages[0]?.id || '');
      void loadWorkerDetails(selected);
    }
  }, [selected?.id, isDemoActive]);

  const handleSaveEdit = async () => {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      await adminUpdateWorker(selected.id, editForm);
      setNotice(isBn ? 'কর্মীর তথ্য আপডেট হয়েছে।' : 'Worker profile updated.');
      setSelected({ ...selected, ...editForm });
      setEditing(false);
      onUpdated();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSuspendToggle = async () => {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      const nextStatus: ApplicationStatus =
        selected.applicationStatus === 'suspended' ? 'approved' : 'suspended';
      await reviewWorkerApplication({
        worker: selected,
        decision: nextStatus,
        reviewNotes: nextStatus === 'suspended' ? 'Suspended by Admin' : 'Restored by Admin',
        activateSubscription: nextStatus === 'approved',
      });
      setNotice(
        nextStatus === 'suspended'
          ? isBn
            ? 'কর্মী স্থগিত করা হয়েছে।'
            : 'Worker suspended.'
          : isBn
            ? 'কর্মী পুনরায় সক্রিয় করা হয়েছে।'
            : 'Worker restored and activated.'
      );
      setSelected(null);
      onUpdated();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRenew = async () => {
    if (!selected) return;
    const pkg = packages.find((p) => p.id === renewPkgId);
    if (!pkg) return;
    setBusy(true);
    setError('');
    try {
      await renewWorkerSubscription({
        worker: selected,
        pkg,
        startDate: todayKey(),
        activateImmediately: true,
        amountPaidAed: Number(renewPaid || 0),
        paymentMethod: renewMethod,
      });
      setNotice(isBn ? 'সাবস্ক্রিপশন নবায়ন সফল হয়েছে।' : `Subscription renewed on ${pkg.name}.`);
      setShowRenew(false);
      setRenewPaid('');
      await loadWorkerDetails(selected);
      onUpdated();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayment = async (sub: Subscription) => {
    if (!selected) return;
    const amount = Number(payAmount);
    if (!amount || amount <= 0) {
      setError(isBn ? 'সঠিক টাকার পরিমাণ লিখুন।' : 'Enter a valid payment amount.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await recordPayment({
        worker: selected,
        subscription: sub,
        amountAed: amount,
        paymentMethod: payMethod,
        notes: payNotes,
      });
      setNotice(isBn ? 'পেমেন্ট সফলভাবে রেকর্ড হয়েছে।' : `Recorded ${formatAed(amount)} payment.`);
      setPayAmount('');
      setPayNotes('');
      await loadWorkerDetails(selected);
      onUpdated();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const getInitials = (name: string) =>
    name
      .split(' ')
      .filter(Boolean)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'WK';

  return (
    <div className="space-y-4">
      {/* Header + Smart Export Buttons (automatically export Marked rows when selected) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {isBn ? 'কর্মী ও খাবার বিতরণ ডিরেক্টরি' : 'Workers Directory & Meal Details'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            {isBn
              ? 'প্রত্যেক কর্মীর দেওয়া খাবার, বাকি মিল ও সম্পূর্ণ তথ্য দেখুন—ইচ্ছামত মার্ক করে Excel বা PDF ডাউনলোড করুন।'
              : 'View every worker’s served meals, remaining quota, and full details. Check any rows to download custom reports.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={exportTargets.length === 0}
            onClick={() =>
              handleExportExcel(exportTargets, hasMarked ? `marked-${activeMarkedWorkers.length}` : 'all')
            }
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 ${
              hasMarked
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
            }`}
          >
            <FileSpreadsheet className={`w-3.5 h-3.5 ${hasMarked ? 'text-white' : 'text-emerald-700 dark:text-emerald-400'}`} />
            {hasMarked
              ? isBn
                ? `Excel (${activeMarkedWorkers.length} মার্কড)`
                : `Excel (${activeMarkedWorkers.length})`
              : isBn
                ? `Excel (${filtered.length})`
                : `Excel (${filtered.length})`}
          </button>
          <button
            type="button"
            disabled={exportTargets.length === 0}
            onClick={() =>
              handleExportPdf(exportTargets, hasMarked ? `marked-${activeMarkedWorkers.length}` : 'all')
            }
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 ${
              hasMarked
                ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
            }`}
          >
            <FileText className={`w-3.5 h-3.5 ${hasMarked ? 'text-white' : 'text-rose-700 dark:text-rose-400'}`} />
            {hasMarked
              ? isBn
                ? `PDF (${activeMarkedWorkers.length} মার্কড)`
                : `PDF (${activeMarkedWorkers.length})`
              : isBn
                ? `PDF (${filtered.length})`
                : `PDF (${filtered.length})`}
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} className="p-0.5 hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Live Summary Strip (switches automatically to Marked totals when checkboxes are ticked) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 items-stretch">
        <div className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-col justify-between">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            {hasMarked
              ? isBn
                ? 'মার্ক করা কর্মী'
                : 'Marked Workers'
              : isBn
                ? 'মোট কর্মী'
                : 'Total Workers'}
          </p>
          <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5 leading-tight">
            {summaryStats.count}
          </p>
        </div>
        <div className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-col justify-between">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            {isBn ? 'আজকের দেওয়া খাবার' : "Today's Meals Served"}
          </p>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-0.5">
            <span className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 leading-tight">
              {summaryStats.todayTotal}
            </span>
            <span className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
              B:{summaryStats.todayB} · L:{summaryStats.todayL} · D:{summaryStats.todayD}
            </span>
          </div>
        </div>
        <div className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-col justify-between">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            {isBn ? 'মোট ব্যবহৃত / বাকি মিল' : 'Meals Used / Left'}
          </p>
          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 mt-0.5">
            <span className="text-lg font-bold font-mono tabular-nums text-blue-700 dark:text-sky-400 leading-tight">
              {summaryStats.consumedTotal}
            </span>
            <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
              / {summaryStats.quotaTotal} ({isBn ? 'বাকি' : 'left'} {summaryStats.remainingTotal})
            </span>
          </div>
        </div>
        <div className="min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-col justify-between">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            {isBn ? 'মোট পরিশোধ / বাকি' : 'Total Paid / Due'}
          </p>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 mt-0.5">
            <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white whitespace-nowrap leading-tight">
              {formatAed(summaryStats.paidTotal)}
            </span>
            {summaryStats.dueTotal > 0 && (
              <span className="text-[11px] font-mono font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap leading-tight">
                {isBn ? 'বাকি' : 'Due'} {formatAed(summaryStats.dueTotal)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Project Quick-Filter Chips */}
      {projects.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400 mr-1">
            {isBn ? 'প্রজেক্ট:' : 'Projects:'}
          </span>
          <button
            type="button"
            onClick={() => setProjectFilter('all')}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
              projectFilter === 'all'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-500'
            }`}
          >
            {isBn ? 'সব' : 'All'} ({workers.length})
          </button>
          {projects.map(([name, count]) => (
            <button
              key={name}
              type="button"
              onClick={() => setProjectFilter(name)}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                projectFilter.toLowerCase() === name.toLowerCase()
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-500'
              }`}
            >
              {name} ({count})
            </button>
          ))}
        </div>
      )}

      {/* Filters Toolbar (Clean 2-row responsive grid so nothing ever overlaps or clips) */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_188px] gap-2.5">
          <div className="relative min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={
                isBn
                  ? 'নাম, আইডি, ফোন, প্রজেক্ট, প্যাকেজ...'
                  : 'Search name, ID, phone, project, plan...'
              }
              className="w-full min-w-0 h-9 pl-9 pr-8 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={mealFilter}
            onChange={(e) => setMealFilter(e.target.value as MealFilter)}
            className="w-full min-w-0 h-9 px-2.5 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35"
            aria-label="Filter by today's meals"
          >
            <option value="all">{isBn ? 'আজকের সব খাবার' : 'All Today Meals'}</option>
            <option value="served_today">{isBn ? 'আজ খাবার নিয়েছেন' : 'Took Meal Today'}</option>
            <option value="breakfast">{isBn ? 'নাস্তা নিয়েছেন' : 'Took Breakfast'}</option>
            <option value="lunch">{isBn ? 'দুপুর নিয়েছেন' : 'Took Lunch'}</option>
            <option value="dinner">{isBn ? 'রাত নিয়েছেন' : 'Took Dinner'}</option>
            <option value="not_served">{isBn ? 'আজ নেননি' : 'No Meal Today'}</option>
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <select
            value={villaFilter}
            onChange={(e) => setVillaFilter(e.target.value)}
            className="w-full min-w-0 h-9 px-2.5 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35"
            aria-label="Filter by villa"
          >
            <option value="all">{isBn ? 'সব ভিলা' : 'All Villas'}</option>
            {villas.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            placeholder={isBn ? 'রুম নম্বর' : 'Room'}
            className="w-full min-w-0 h-9 px-2.5 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/35"
            aria-label="Filter by room"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ApplicationStatus | 'all')}
            className="w-full min-w-0 h-9 px-2.5 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35"
            aria-label="Filter by status"
          >
            <option value="all">{isBn ? 'সব স্ট্যাটাস' : 'All Statuses'}</option>
            <option value="approved">{isBn ? 'অনুমোদিত' : 'Approved'}</option>
            <option value="pending">{isBn ? 'অপেক্ষমাণ' : 'Pending'}</option>
            <option value="correction_requested">{isBn ? 'সংশোধন' : 'Correction'}</option>
            <option value="rejected">{isBn ? 'বাতিল' : 'Rejected'}</option>
            <option value="suspended">{isBn ? 'স্থগিত' : 'Suspended'}</option>
          </select>

          <select
            value={subFilter}
            onChange={(e) => setSubFilter(e.target.value as typeof subFilter)}
            className="w-full min-w-0 h-9 px-2.5 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/35"
            aria-label="Filter by plan"
          >
            <option value="all">{isBn ? 'সব প্ল্যান' : 'All Plans'}</option>
            <option value="active">{isBn ? 'সক্রিয়' : 'Active'}</option>
            <option value="inactive">{isBn ? 'নিষ্ক্রিয়' : 'Inactive'}</option>
            <option value="suspended">{isBn ? 'স্থগিত' : 'Suspended'}</option>
          </select>
        </div>
      </div>

      {/* Prominent Selection Action Bar (shows whenever user marks 1+ rows) */}
      {hasMarked && (
        <div className="sticky top-[68px] z-20 flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0d6eff] to-[#0a3fa8] text-white shadow-lg border border-sky-300/40">
          <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm font-semibold">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-white/20 font-mono text-xs font-bold">
              {activeMarkedWorkers.length}
            </span>
            <span>
              {isBn
                ? `${activeMarkedWorkers.length} জন কর্মী মার্ক করা হয়েছে`
                : `${activeMarkedWorkers.length} worker${activeMarkedWorkers.length === 1 ? '' : 's'} marked`}
            </span>
            <span className="hidden sm:inline text-blue-100/90 text-xs font-mono">
              · {isBn ? 'আজকের খাবার:' : 'Today:'} {summaryStats.todayTotal} ·{' '}
              {isBn ? 'মোট ব্যবহৃত:' : 'Used:'} {summaryStats.consumedTotal}/{summaryStats.quotaTotal}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!allFilteredMarked && filtered.length > 0 && (
              <button
                type="button"
                onClick={toggleAllFiltered}
                className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors"
              >
                {isBn ? `সব সিলেক্ট (${filtered.length})` : `Select all (${filtered.length})`}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleExportExcel(activeMarkedWorkers, `marked-${activeMarkedWorkers.length}`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              {isBn ? 'মার্কড Excel' : 'Download Excel'}
            </button>
            <button
              type="button"
              onClick={() => handleExportPdf(activeMarkedWorkers, `marked-${activeMarkedWorkers.length}`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-slate-900 hover:bg-blue-50 text-xs font-bold shadow-sm transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-rose-600" />
              {isBn ? 'মার্কড PDF' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium"
            >
              <X className="w-3.5 h-3.5" />
              {isBn ? 'বাদ দিন' : 'Clear'}
            </button>
          </div>
        </div>
      )}

      {/* Rich Responsive Workers & Served Meals Table with Row Checkboxes */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                <th className="py-3 pl-3.5 pr-2 w-10">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allFilteredMarked}
                    onChange={toggleAllFiltered}
                    aria-label={isBn ? 'সব কর্মী মার্ক করুন' : 'Select all visible workers'}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 cursor-pointer accent-blue-600"
                  />
                </th>
                <th className="py-3 px-3">{isBn ? 'কর্মী ও ফোন' : 'Worker & Phone'}</th>
                <th className="py-3 px-3">{isBn ? 'আইডি ও প্রজেক্ট' : 'ID & Project'}</th>
                <th className="py-3 px-3">{isBn ? 'কোম্পানি / ভিলা-রুম' : 'Company / Villa'}</th>
                <th className="py-3 px-3 text-center">
                  {isBn ? 'আজকের খাবার (B/L/D)' : 'Today (B/L/D)'}
                </th>
                <th className="py-3 px-3">{isBn ? 'প্যাকেজ ও মোট মিল' : 'Package & Meals'}</th>
                <th className="py-3 px-3">{isBn ? 'সর্বশেষ খাবার' : 'Last Meal'}</th>
                <th className="py-3 px-3">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                <th className="py-3 px-3 text-right">{isBn ? 'পরিশোধ / বাকি' : 'Paid / Due'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs sm:text-[13px]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-14 text-center text-slate-500 dark:text-slate-400">
                    {isBn
                      ? 'এই ফিল্টারে কোনো কর্মী পাওয়া যায়নি।'
                      : 'No workers match the current filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((w) => {
                  const isMarked = markedIds.has(w.id);
                  const sub = getWorkerActiveSub(w);
                  const att = attByWorker.get(w.id);
                  const consumed = sub?.mealsConsumed ?? 0;
                  const totalMeals = sub?.totalMeals ?? 0;
                  const mealsLeft = Math.max(0, totalMeals - consumed);
                  const pct =
                    totalMeals > 0 ? Math.min(100, Math.round((consumed / totalMeals) * 100)) : 0;
                  const paid = w.totalPaidAed ?? sub?.amountPaidAed ?? 0;
                  const due = sub ? Math.max(0, (sub.priceAed ?? 0) - (sub.amountPaidAed ?? 0)) : 0;

                  return (
                    <tr
                      key={w.id}
                      onClick={() => setSelected(w)}
                      className={`cursor-pointer transition-colors ${
                        isMarked
                          ? 'bg-blue-50/90 dark:bg-blue-950/45 hover:bg-blue-100/70 dark:hover:bg-blue-950/60'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/55'
                      }`}
                    >
                      <td
                        className="py-3 pl-3.5 pr-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isMarked}
                          onChange={() => toggleRow(w.id)}
                          aria-label={`Select ${w.fullName}`}
                          className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 cursor-pointer accent-blue-600"
                        />
                      </td>

                      {/* Worker Avatar + Name + Phone */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5 min-w-[165px]">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-bold shrink-0 ${
                              isMarked
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {getInitials(w.fullName)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[175px]">
                              {w.fullName}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono whitespace-nowrap">
                              {w.phone}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* ID + Project */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <p className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                          {w.employeeId}
                        </p>
                        {w.projectName ? (
                          <span className="mt-0.5 inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-sky-300 border border-blue-200 dark:border-blue-700/60">
                            {w.projectName}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">—</span>
                        )}
                      </td>

                      {/* Company & Villa / Room */}
                      <td className="py-2.5 px-3">
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate max-w-[150px]">
                          {w.companyName}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {w.villaNumber} / {w.roomNumber}
                        </p>
                      </td>

                      {/* Today's B / L / D Served Pills */}
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {(
                            [
                              { k: 'breakfast', label: isBn ? 'ন' : 'B', done: Boolean(att?.breakfast) },
                              { k: 'lunch', label: isBn ? 'দু' : 'L', done: Boolean(att?.lunch) },
                              { k: 'dinner', label: isBn ? 'রা' : 'D', done: Boolean(att?.dinner) },
                            ] as const
                          ).map((m) => (
                            <span
                              key={m.k}
                              title={`${m.k}: ${m.done ? 'Served' : 'Not yet'}`}
                              className={`inline-flex items-center justify-center gap-0.5 w-7 h-6 rounded-md text-[10px] font-bold border ${
                                m.done
                                  ? 'bg-emerald-100 dark:bg-emerald-950/70 border-emerald-400/60 text-emerald-800 dark:text-emerald-300'
                                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              {m.done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                              {m.label}
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* Package + Consumed / Total Progress */}
                      <td className="py-2.5 px-3 min-w-[145px]">
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate max-w-[160px]">
                          {sub?.packageName || w.activePackageName || '—'}
                        </p>
                        {totalMeals > 0 ? (
                          <div className="mt-1 space-y-0.5">
                            <div className="flex items-center justify-between text-[10.5px] font-mono tabular-nums">
                              <span className="text-blue-700 dark:text-sky-300 font-bold">
                                {consumed}/{totalMeals}
                              </span>
                              <span className="text-slate-500 dark:text-slate-400">
                                {isBn ? `বাকি ${mealsLeft}` : `${mealsLeft} left`}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  pct >= 90 ? 'bg-amber-500' : 'bg-blue-600 dark:bg-sky-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <p className="text-[10.5px] text-slate-400">—</p>
                        )}
                      </td>

                      {/* Last Meal */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {w.lastMealDate ? (
                          <div>
                            <p className="text-xs font-mono font-medium text-slate-700 dark:text-slate-300">
                              {w.lastMealDate}
                            </p>
                            {w.lastMealType && (
                              <p className="text-[10.5px] capitalize text-slate-500 dark:text-slate-400">
                                {w.lastMealType}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">{isBn ? 'এখনো নেয়নি' : 'None yet'}</span>
                        )}
                      </td>

                      {/* Application & Plan Status */}
                      <td className="py-2.5 px-3 whitespace-nowrap text-[11px] font-semibold">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full capitalize ${
                            w.applicationStatus === 'approved'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : w.applicationStatus === 'rejected' ||
                                  w.applicationStatus === 'suspended'
                                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {w.applicationStatus.replace('_', ' ')}
                        </span>
                      </td>

                      {/* Paid / Due AED */}
                      <td className="py-2.5 px-3 text-right whitespace-nowrap font-mono tabular-nums">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          {formatAed(paid)}
                        </p>
                        {due > 0 ? (
                          <p className="text-[10.5px] font-semibold text-amber-700 dark:text-amber-400">
                            {isBn ? 'বাকি' : 'Due'} {formatAed(due)}
                          </p>
                        ) : sub ? (
                          <p className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400">
                            {isBn ? 'পরিশোধ' : 'Paid'}
                          </p>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Full Worker Profile & Meal History Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 flex justify-end"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 w-full max-w-2xl h-full overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Glowing Header Banner */}
            <div className="rounded-2xl bg-gradient-to-br from-[#0e6eff] via-[#0a3fa8] to-[#051b52] p-4 sm:p-5 text-white flex items-start justify-between gap-4 shadow-md">
              <div className="flex items-center gap-3.5 min-w-0">
                {kyc?.profilePhotoData ? (
                  <img
                    src={kyc.profilePhotoData}
                    alt={selected.fullName}
                    className="w-16 h-16 rounded-xl object-cover object-top border border-white/40 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center text-xl font-bold shrink-0">
                    {getInitials(selected.fullName)}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-xl font-bold truncate">{selected.fullName}</h2>
                  <p className="text-xs text-blue-100 font-mono mt-0.5 truncate">
                    {selected.employeeId}
                    {selected.projectName ? ` · ${selected.projectName}` : ''} · {selected.designation}
                  </p>
                  <p className="text-[11px] text-blue-100/90 mt-0.5 truncate">
                    {selected.companyName} · Villa {selected.villaNumber} / Room {selected.roomNumber} ·{' '}
                    {selected.phone}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white shrink-0"
                aria-label="Close profile"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Single-Worker Quick Download Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <Utensils className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                <span>
                  {isBn ? 'এই কর্মীর সম্পূর্ণ খাবারের রিপোর্ট:' : 'Export this worker’s meal report:'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExportSingleWorkerExcel(selected)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 rounded-lg hover:bg-emerald-100"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => handleExportSingleWorkerPdf(selected)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 rounded-lg hover:bg-rose-100"
                >
                  <FileText className="w-3.5 h-3.5" />
                  PDF
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3 text-xs bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-300 rounded-lg">
                {error}
              </div>
            )}

            {/* Unique QR Meal Pass */}
            {selected.applicationStatus === 'approved' && selected.qrToken && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-center gap-4 bg-slate-50 dark:bg-slate-800/50">
                <QrDisplay value={selected.qrToken} size={112} />
                <div className="space-y-1 text-center sm:text-left">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {isBn ? 'ইউনিক ডিজিটাল মিল পাস (QR)' : 'Unique Meal Pass QR'}
                  </p>
                  <p className="text-xs font-mono text-slate-700 dark:text-slate-300">
                    {selected.qrToken}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selected.activePackageName} · Valid {selected.subscriptionStartDate} →{' '}
                    {selected.subscriptionEndDate}
                  </p>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="no-print mt-1.5 inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {isBn ? 'পাস প্রিন্ট করুন' : 'Print Meal Pass'}
                  </button>
                </div>
              </div>
            )}

            {/* Admin Action Bar */}
            {canManage && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(!editing)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  {isBn ? 'তথ্য সম্পাদনা' : 'Edit Profile'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowRenew(!showRenew)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {isBn ? 'সাবস্ক্রিপশন নবায়ন' : 'Renew Subscription'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSuspendToggle()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 rounded-lg hover:bg-rose-100"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  {selected.applicationStatus === 'suspended'
                    ? isBn
                      ? 'স্থগিতাদেশ প্রত্যাহার'
                      : 'Restore Worker'
                    : isBn
                      ? 'স্থগিত করুন'
                      : 'Suspend Worker'}
                </button>
              </div>
            )}

            {/* Edit Form */}
            {editing && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 bg-slate-50/70 dark:bg-slate-800/60">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(Object.keys(editForm) as (keyof typeof editForm)[]).map((k) => (
                    <label key={k} className="block">
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 capitalize">
                        {k}
                      </span>
                      <input
                        type="text"
                        value={editForm[k]}
                        onChange={(e) => setEditForm({ ...editForm, [k]: e.target.value })}
                        className="mt-1 w-full px-2.5 py-1.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                      />
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveEdit()}
                  className="px-4 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg"
                >
                  {isBn ? 'সংরক্ষণ করুন' : 'Save Changes'}
                </button>
              </div>
            )}

            {/* Renew Subscription Form */}
            {showRenew && (
              <div className="border border-teal-200 dark:border-teal-800/70 rounded-xl p-4 space-y-3 bg-teal-50/40 dark:bg-teal-950/30">
                <h3 className="text-xs font-semibold text-teal-900 dark:text-teal-300">
                  {isBn ? 'নতুন প্যাকেজে সাবস্ক্রিপশন নবায়ন করুন' : 'Renew Food Subscription'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={renewPkgId}
                    onChange={(e) => setRenewPkgId(e.target.value)}
                    className="px-2.5 py-1.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg sm:col-span-2"
                  >
                    {packages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {formatAed(p.priceAed)} ({p.durationDays}d)
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={renewPaid}
                    onChange={(e) => setRenewPaid(e.target.value)}
                    placeholder="Paid AED"
                    className="px-2.5 py-1.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg font-mono"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <select
                    value={renewMethod}
                    onChange={(e) => setRenewMethod(e.target.value as PaymentMethod)}
                    className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                  >
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="payroll_deduction">Payroll Deduction</option>
                    <option value="card">Card</option>
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRenew()}
                    className="px-4 py-1.5 text-xs font-medium bg-teal-700 text-white rounded-lg"
                  >
                    {isBn ? 'নবায়ন ও চালু করুন' : 'Activate Renewal'}
                  </button>
                </div>
              </div>
            )}

            {/* Month-by-Month Personal Meal File (grows automatically as worker eats each month) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                  {isBn
                    ? `মাসিক খাবারের ফাইল (${monthlyGroups.length} মাস · মোট ${mealLogs.length} মিল)`
                    : `Monthly Meal Record (${monthlyGroups.length} mo · ${mealLogs.length} meals)`}
                </h3>
              </div>

              {detailLoading ? (
                <div className="h-28 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              ) : monthlyGroups.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 text-center">
                  {isBn
                    ? 'এই কর্মীকে এখনো কোনো খাবার দেওয়া হয়নি। খাবার দেওয়া শুরু হলেই প্রতি মাসের হিসাব এখানে স্বয়ংক্রিয়ভাবে জমা হতে থাকবে।'
                    : 'No meals recorded yet. Every meal served will automatically build a month-by-month ledger here.'}
                </div>
              ) : (
                <>
                  {/* Month Selector Folder Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveMonthKey('all')}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                        activeMonthKey === 'all'
                          ? 'bg-slate-900 dark:bg-sky-500 text-white border-slate-900 dark:border-sky-500'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-500'
                      }`}
                    >
                      {isBn ? 'সব মাস' : 'All Months'} ({monthlyGroups.length})
                    </button>
                    {monthlyGroups.map((g) => (
                      <button
                        key={g.monthKey}
                        type="button"
                        onClick={() => setActiveMonthKey(g.monthKey)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                          (activeMonthGroup?.monthKey || '') === g.monthKey && activeMonthKey !== 'all'
                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-500'
                        }`}
                      >
                        <span>{g.label}</span>
                        <span className="font-mono text-[10px] opacity-85">({g.totalMeals})</span>
                      </button>
                    ))}
                  </div>

                  {/* Day Status Quick Filter */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: isBn ? 'সব দিন' : 'All Days' },
                        { id: 'missed', label: isBn ? 'মিস হয়েছে' : 'Missed' },
                        { id: 'full', label: isBn ? 'সম্পূর্ণ নিয়েছে' : 'Full Taken' },
                        { id: 'proxy', label: isBn ? 'প্রক্সি' : 'Proxy' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setDayFilter(f.id)}
                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold border transition-colors ${
                          dayFilter === f.id
                            ? f.id === 'missed'
                              ? 'bg-rose-600 text-white border-rose-600'
                              : f.id === 'proxy'
                                ? 'bg-purple-600 text-white border-purple-600'
                                : f.id === 'full'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 border-slate-800 dark:border-slate-200'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Render Selected Month OR All Month Cards stacked */}
                  <div className="space-y-3">
                    {(activeMonthKey === 'all'
                      ? monthlyGroups
                      : activeMonthGroup
                        ? [activeMonthGroup]
                        : []
                    ).map((group) => {
                      const visibleDays = group.days.filter((d) => {
                        if (dayFilter === 'missed') return d.missedCount > 0;
                        if (dayFilter === 'full') return d.isFullTaken;
                        if (dayFilter === 'proxy') return d.proxies.length > 0;
                        return true;
                      });

                      return (
                        <div
                          key={group.monthKey}
                          className="border border-slate-200 dark:border-slate-700/80 rounded-xl overflow-hidden bg-white dark:bg-slate-900/70"
                        >
                          {/* Month Card Header + Per-Month Export */}
                          <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                                {group.label}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                {group.days.length} {isBn ? 'দিন' : 'days'} · {group.totalMeals}{' '}
                                {isBn ? 'নিয়েছে' : 'taken'} ·{' '}
                                <span
                                  className={
                                    group.missedMeals > 0
                                      ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                      : ''
                                  }
                                >
                                  {group.missedMeals} {isBn ? 'মিস' : 'missed'}
                                </span>
                                {group.paidAed > 0
                                  ? ` · ${isBn ? 'জমা' : 'Paid'} ${formatAed(group.paidAed)}`
                                  : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleExportMonthExcel(selected, group)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-100"
                              >
                                <FileSpreadsheet className="w-3 h-3" />
                                Excel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleExportMonthPdf(selected, group)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10.5px] font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-100"
                              >
                                <FileText className="w-3 h-3" />
                                PDF
                              </button>
                            </div>
                          </div>

                          {/* 5-Tile Monthly Totals Strip (including Missed count) */}
                          <div className="grid grid-cols-5 divide-x divide-slate-100 dark:divide-slate-800 border-b border-slate-100 dark:border-slate-800 text-center py-2 text-[11px]">
                            <div>
                              <p className="text-slate-500 dark:text-slate-400 text-[10px]">
                                {isBn ? 'নাস্তা' : 'Breakfast'}
                              </p>
                              <p className="font-mono font-bold text-slate-900 dark:text-white">
                                {group.breakfast}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500 dark:text-slate-400 text-[10px]">
                                {isBn ? 'দুপুর' : 'Lunch'}
                              </p>
                              <p className="font-mono font-bold text-slate-900 dark:text-white">
                                {group.lunch}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500 dark:text-slate-400 text-[10px]">
                                {isBn ? 'রাত' : 'Dinner'}
                              </p>
                              <p className="font-mono font-bold text-slate-900 dark:text-white">
                                {group.dinner}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500 dark:text-slate-400 text-[10px]">
                                {isBn ? 'মোট নেওয়া' : 'Taken'}
                              </p>
                              <p className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                {group.totalMeals}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500 dark:text-slate-400 text-[10px]">
                                {isBn ? 'মিস' : 'Missed'}
                              </p>
                              <p className="font-mono font-bold text-rose-600 dark:text-rose-400">
                                {group.missedMeals}
                              </p>
                            </div>
                          </div>

                          {/* Attendance Rate Progress Bar + Clean Color Legend */}
                          {(() => {
                            const planned = group.totalMeals + group.missedMeals;
                            const rate = planned > 0 ? Math.round((group.totalMeals / planned) * 100) : 0;
                            const missedPct = planned > 0 ? Math.round((group.missedMeals / planned) * 100) : 0;
                            return (
                              <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
                                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                                    {isBn
                                      ? `মাসিক উপস্থিতি: ${rate}% (${group.totalMeals} নেওয়া · ${group.missedMeals} মিস)`
                                      : `Monthly Rate: ${rate}% (${group.totalMeals} taken · ${group.missedMeals} missed)`}
                                  </span>
                                  <div className="flex flex-wrap items-center gap-2.5 text-[10px] text-slate-500 dark:text-slate-400">
                                    <span className="inline-flex items-center gap-1">
                                      <span className="inline-flex w-3.5 h-3.5 rounded bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 items-center justify-center">
                                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                                      </span>
                                      {isBn ? 'নিয়েছে' : 'Taken'}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                      <span className="inline-flex w-3.5 h-3.5 rounded bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 items-center justify-center">
                                        <X className="w-2.5 h-2.5 stroke-[2.75]" />
                                      </span>
                                      {isBn ? 'মিস' : 'Missed'}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                      <span className="inline-flex w-3.5 h-3.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 items-center justify-center font-bold text-[9px]">
                                        •
                                      </span>
                                      {isBn ? 'আজ বাকি' : 'Today'}
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                      <span className="inline-block w-2 h-2 rounded-full bg-purple-500" />
                                      {isBn ? 'প্রক্সি' : 'Proxy'}
                                    </span>
                                  </div>
                                </div>
                                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
                                  <div
                                    className="h-full bg-emerald-500 transition-all"
                                    style={{ width: `${rate}%` }}
                                  />
                                  <div
                                    className="h-full bg-rose-500 transition-all"
                                    style={{ width: `${missedPct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })()}

                          {/* Day-by-Day Table inside this Month */}
                          {visibleDays.length === 0 ? (
                            <p className="px-3.5 py-4 text-xs text-center text-slate-500 dark:text-slate-400">
                              {isBn
                                ? 'এই ফিল্টারে কোনো দিন পাওয়া যায়নি।'
                                : 'No days match this filter in this month.'}
                            </p>
                          ) : (
                            <div className="max-h-[420px] overflow-y-auto sidebar-scroll">
                              <table className="w-full text-left border-collapse text-xs">
                                <thead className="sticky top-0 z-10">
                                  <tr className="bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                                    <th className="py-2 px-3">{isBn ? 'তারিখ ও বার' : 'Date & Day'}</th>
                                    <th className="py-2 px-1.5 text-center">{isBn ? 'নাস্তা' : 'B'}</th>
                                    <th className="py-2 px-1.5 text-center">{isBn ? 'দুপুর' : 'L'}</th>
                                    <th className="py-2 px-1.5 text-center">{isBn ? 'রাত' : 'D'}</th>
                                    <th className="py-2 px-2 text-center">
                                      {isBn ? 'অবস্থা' : 'Status'}
                                    </th>
                                    <th className="py-2 px-3">
                                      {isBn ? 'পদ্ধতি / নোট' : 'Method / Note'}
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                  {visibleDays.map((d) => (
                                    <tr
                                      key={d.dateKey}
                                      className={
                                        d.isFullMissed
                                          ? 'bg-rose-50/75 dark:bg-rose-950/30 hover:bg-rose-100/70 dark:hover:bg-rose-950/45'
                                          : d.dateKey === todayKey()
                                            ? 'bg-blue-50/60 dark:bg-blue-950/25 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                      }
                                    >
                                      <td className="py-2 px-3 whitespace-nowrap">
                                        <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-100">
                                          {d.dateKey}
                                        </span>
                                        <span className="ml-1.5 inline-flex px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-[9.5px] font-medium text-slate-500 dark:text-slate-400">
                                          {d.weekday}
                                        </span>
                                      </td>
                                      {([d.bState, d.lState, d.dState] as MealCellState[]).map(
                                        (st, idx) => (
                                          <td key={idx} className="py-2 px-1.5 text-center">
                                            {st === 'taken' ? (
                                              <span
                                                title={isBn ? 'নিয়েছে' : 'Taken'}
                                                className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
                                              >
                                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                                              </span>
                                            ) : st === 'missed' ? (
                                              <span
                                                title={isBn ? 'মিস করেছে' : 'Missed'}
                                                className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60"
                                              >
                                                <X className="w-3.5 h-3.5 stroke-[2.75]" />
                                              </span>
                                            ) : st === 'pending' ? (
                                              <span
                                                title={isBn ? 'আজ বাকি' : 'Pending today'}
                                                className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-xs font-bold"
                                              >
                                                •
                                              </span>
                                            ) : (
                                              <span
                                                title={isBn ? 'প্যাকেজে নেই' : 'Not in plan'}
                                                className="text-slate-300 dark:text-slate-600"
                                              >
                                                —
                                              </span>
                                            )}
                                          </td>
                                        )
                                      )}
                                      <td className="py-2 px-2 text-center whitespace-nowrap">
                                        {d.isFullMissed ? (
                                          <span className="inline-flex px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                                            {isBn ? 'মিস' : 'Missed'}
                                          </span>
                                        ) : d.isFullTaken ? (
                                          <span className="inline-flex px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                                            {d.takenCount}/{d.expectedCount} {isBn ? 'পূর্ণ' : 'Full'}
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-mono text-[10px] font-bold">
                                            {d.takenCount}/{d.expectedCount}
                                            {d.missedCount > 0 && (
                                              <span className="text-rose-600 dark:text-rose-400">
                                                (-{d.missedCount})
                                              </span>
                                            )}
                                          </span>
                                        )}
                                      </td>
                                      <td className="py-2 px-3">
                                        <div className="flex flex-wrap items-center gap-1">
                                          {d.isFullMissed ? (
                                            <span className="text-[10.5px] font-medium text-rose-600 dark:text-rose-400">
                                              {isBn ? 'সারাদিন খাবার নেননি' : 'Off / No meal taken'}
                                            </span>
                                          ) : (
                                            <>
                                              {d.methods.size > 0 && (
                                                <span className="inline-flex px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[9.5px] font-mono font-semibold text-slate-600 dark:text-slate-300">
                                                  {Array.from(d.methods).join(' / ')}
                                                </span>
                                              )}
                                              {d.proxies.map((px) => (
                                                <span
                                                  key={px}
                                                  className="inline-flex px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200 text-[9.5px] font-semibold"
                                                >
                                                  {px}
                                                </span>
                                              ))}
                                            </>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Subscriptions & Quick Payment */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isBn ? 'সাবস্ক্রিপশন বিবরণ' : 'Subscription Details'}
              </h3>
              {subs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No subscription records.
                </p>
              ) : (
                subs.map((sub) => (
                  <div
                    key={sub.id}
                    className="border border-slate-200 dark:border-slate-800 rounded-lg p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {sub.packageName}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 capitalize">
                        {sub.status} · {sub.paymentStatus}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {sub.startDate} → {sub.endDate} · Meals: {sub.mealsConsumed}/{sub.totalMeals} ·
                      Paid: {formatAed(sub.amountPaidAed)} / {formatAed(sub.priceAed)}
                    </p>
                    {canManage && sub.paymentStatus !== 'paid' && (
                      <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800/80">
                        <Wallet className="w-3.5 h-3.5 text-slate-400" />
                        <input
                          type="number"
                          min={1}
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          placeholder="Amount AED"
                          className="w-28 px-2 py-1 text-xs border border-slate-200 dark:border-slate-700 rounded font-mono"
                        />
                        <select
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                          className="px-2 py-1 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900"
                        >
                          <option value="cash">Cash</option>
                          <option value="bank_transfer">Bank Transfer</option>
                          <option value="payroll_deduction">Payroll</option>
                          <option value="card">Card</option>
                        </select>
                        <input
                          type="text"
                          value={payNotes}
                          onChange={(e) => setPayNotes(e.target.value)}
                          placeholder="Note"
                          className="flex-1 min-w-[100px] px-2 py-1 text-xs border border-slate-200 dark:border-slate-700 rounded"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRecordPayment(sub)}
                          className="px-3 py-1 text-xs font-medium bg-slate-900 text-white rounded"
                        >
                          {isBn ? 'পেমেন্ট যুক্ত' : 'Record Pay'}
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Payment History */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isBn ? 'পেমেন্ট ইতিহাস' : 'Payment History'}
              </h3>
              {workerPayments.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No payments recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800 rounded-lg">
                  {workerPayments.map((p) => (
                    <div
                      key={p.id}
                      className="px-4 py-2.5 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-mono text-slate-900 dark:text-slate-100">
                          {p.receiptNumber}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {p.paymentDate} · {p.paymentMethod.replace('_', ' ')}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                        {formatAed(p.amountAed)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
