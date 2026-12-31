import { useMemo, useState } from 'react';
import { MealRosterModal, RosterTab } from './MealRosterModal';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  QrCode,
  RefreshCw,
  UserPlus,
  Users,
  Utensils,
  Wallet,
} from 'lucide-react';
import { Lang } from '../lib/i18n';
import { formatAed, todayKey } from '../lib/imageUtils';
import {
  DailyStat,
  DashboardCounter,
  Subscription,
  Worker,
} from '../types/catering';

interface OverviewDashboardProps {
  lang: Lang;
  adminName: string;
  counters: DashboardCounter | null;
  workers: Worker[];
  subscriptions: Subscription[];
  todayStat: DailyStat | null;
  recentStats: DailyStat[];
  monthlyRevenueAed: number;
  todayAttendanceCount: number;
  pendingWorkers: Worker[];
  loading: boolean;
  canManage: boolean;
  isDemoActive?: boolean;
  onToggleDemo?: () => void;
  onSyncCounters: () => void;
  onNavigate: (tab: string) => void;
  onSelectWorker: (worker: Worker) => void;
}

import CHEF_MASCOT from '../assets/images/chef_mascot_welcome_1798394633599.jpg';
import FACILITY_IMG from '../assets/images/catering_facility_exterior_1798394635773.jpg';
import BREAKFAST_IMG from '../assets/images/meal_breakfast_tray_1798393012555.jpg';
import LUNCH_IMG from '../assets/images/meal_lunch_spread_1798393012796.jpg';
import DINNER_IMG from '../assets/images/meal_dinner_platter_1798393026436.jpg';

export function OverviewDashboard({
  lang,
  adminName,
  counters,
  workers,
  subscriptions,
  todayStat,
  recentStats,
  monthlyRevenueAed,
  pendingWorkers,
  loading,
  canManage,
  isDemoActive,
  onToggleDemo,
  onSyncCounters,
  onNavigate,
  onSelectWorker,
}: OverviewDashboardProps) {
  const isBn = lang === 'bn';
  const [rosterOpen, setRosterOpen] = useState(false);
  const [rosterTab, setRosterTab] = useState<RosterTab>('remaining');

  const openRoster = (tab: RosterTab) => {
    setRosterTab(tab);
    setRosterOpen(true);
  };

  const totalWorkers = Math.max(counters?.totalWorkers ?? 0, workers.length);
  const activeWorkers = workers.filter(
    (w) => w.applicationStatus === 'approved' && w.subscriptionStatus === 'active'
  ).length;
  const approvedWorkers = Math.max(
    counters?.approvedCount ?? 0,
    workers.filter((w) => w.applicationStatus === 'approved').length
  );
  const pendingCount = pendingWorkers.length;
  const rejectedCount = workers.filter((w) => w.applicationStatus === 'rejected').length;
  const activeSubs = subscriptions.filter((s) => s.status === 'active').length;

  const today = todayKey();
  const mealApplicantsCount = totalWorkers;
  const eligibleForMealsCount = Math.max(0, mealApplicantsCount - rejectedCount);
  const mealsTakenTodayCount = workers.filter((w) => w.lastMealDate === today).length;
  const mealsRemainingCount = Math.max(0, eligibleForMealsCount - mealsTakenTodayCount);
  const mealsTakenPct =
    eligibleForMealsCount > 0
      ? Math.round((mealsTakenTodayCount / eligibleForMealsCount) * 100)
      : 0;

  const ts = todayStat || {
    dateKey: todayKey(),
    breakfastCount: 0,
    lunchCount: 0,
    dinnerCount: 0,
    totalMeals: 0,
    revenueAed: 0,
  };

  const totalRevenueAed = Math.max(
    counters?.totalRevenueAed ?? 0,
    subscriptions.reduce((s, x) => s + Number(x.amountPaidAed || 0), 0),
    monthlyRevenueAed
  );
  const totalBilledAed = subscriptions.reduce((s, x) => s + Number(x.priceAed || 0), 0);
  const collectionPct = totalBilledAed > 0 ? Math.round((totalRevenueAed / totalBilledAed) * 100) : 0;

  // Date & Time readout for banner
  const now = new Date();
  const formattedDate = now.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const formattedDayTime = now.toLocaleDateString('en-US', { weekday: 'long' }) + ', ' +
    now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  // Meal distribution overview donut
  const mealDonut = [
    { name: isBn ? 'নাস্তা' : 'Breakfast', value: ts.breakfastCount, color: '#16c74f' },
    { name: isBn ? 'দুপুর' : 'Lunch', value: ts.lunchCount, color: '#0d7bf7' },
    { name: isBn ? 'রাত' : 'Dinner', value: ts.dinnerCount, color: '#ffa500' },
  ];
  const hasMealData = ts.totalMeals > 0;
  const servedPct = activeSubs > 0 ? Math.min(100, Math.round((ts.totalMeals / Math.max(1, activeSubs * 2)) * 100)) : 0;

  // Worker Statistics bar chart
  const workerBarData = [
    { name: 'Total', value: totalWorkers },
    { name: 'Active', value: activeWorkers || approvedWorkers },
    { name: 'Pending', value: pendingCount },
    { name: 'Rejected', value: rejectedCount },
  ];

  // Subscription Status donut chart
  const subBreakdown = useMemo(() => {
    const m1 = subscriptions.filter((s) => s.durationDays >= 28).length;
    const d15 = subscriptions.filter((s) => s.durationDays >= 10 && s.durationDays < 28).length;
    const other = Math.max(0, subscriptions.length - m1 - d15);
    const total = Math.max(1, subscriptions.length);
    return {
      total: subscriptions.length,
      activePct: subscriptions.length > 0 ? Math.round((activeSubs / total) * 100) : 0,
      m1,
      m1Pct: subscriptions.length > 0 ? Math.round((m1 / total) * 100) : 0,
      d15,
      d15Pct: subscriptions.length > 0 ? Math.round((d15 / total) * 100) : 0,
      other,
      otherPct: subscriptions.length > 0 ? Math.round((other / total) * 100) : 0,
      chart: [
        { name: '1 Month', value: m1, color: '#0d7bf7' },
        { name: '15 Days', value: d15, color: '#16c74f' },
        { name: 'Others', value: other, color: '#ffa500' },
      ],
    };
  }, [subscriptions, activeSubs]);

  const expiringSoonCount = useMemo(() => {
    const today = todayKey();
    const weekLater = new Date();
    weekLater.setDate(weekLater.getDate() + 7);
    const limitDate = weekLater.toISOString().slice(0, 10);
    return subscriptions.filter(
      (s) => s.status === 'active' && s.endDate >= today && s.endDate <= limitDate
    ).length;
  }, [subscriptions]);

  const recentApps = useMemo(() => workers.slice(0, 4), [workers]);

  const revChartData = useMemo(() => {
    if (recentStats.length > 0) {
      return recentStats.map((s) => ({ date: s.dateKey.slice(5), Revenue: s.revenueAed }));
    }
    return [
      { date: 'Start', Revenue: 0 },
      { date: todayKey().slice(5), Revenue: totalRevenueAed },
    ];
  }, [recentStats, totalRevenueAed]);

  const quickActionTiles = [
    {
      label: isBn ? 'কর্মী যোগ' : 'Add Worker',
      icon: UserPlus,
      bg: 'from-[#1a96ff] to-[#005fe6]',
      tab: 'register',
    },
    {
      label: isBn ? 'QR স্ক্যানার' : 'Open Scanner',
      icon: QrCode,
      bg: 'from-[#1fd054] to-[#0ca039]',
      tab: 'scanner',
    },
    {
      label: isBn ? 'রিপোর্ট দেখুন' : 'View Reports',
      icon: BarChart3,
      bg: 'from-[#a64dff] to-[#7422dc]',
      tab: 'reports',
    },
    {
      label: isBn ? 'খাবার দিন' : 'Serve Meal',
      icon: Utensils,
      bg: 'from-[#ffbf0f] to-[#f47c00]',
      tab: 'counter',
    },
    {
      label: isBn ? 'পেমেন্ট' : 'Payments',
      icon: Wallet,
      bg: 'from-[#14d4a1] to-[#069470]',
      tab: 'payments',
    },
    {
      label: isBn ? 'কর্মী তালিকা' : 'Workers',
      icon: Users,
      bg: 'from-[#0d7bf7] to-[#083b9d]',
      tab: 'workers',
    },
  ];

  return (
    <div className="space-y-5">
      {/* 1. Royal-Blue Welcome Banner (Chef Mascot + Date + Facility Photo) */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#072975] via-[#0c4bc4] to-[#1a73e8] text-white shadow-sm min-h-[124px] flex flex-col lg:flex-row items-stretch">
        {/* Left Mascot + Welcome Text */}
        <div className="flex-1 flex items-center gap-4 px-5 py-4 lg:py-3">
          <div className="hidden sm:block w-24 h-24 shrink-0 rounded-xl overflow-hidden bg-[#0b3a94] -mb-4">
            <img
              src={CHEF_MASCOT}
              alt="Catering Chef Mascot"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl lg:text-[28px] font-bold tracking-tight leading-tight">
              {isBn
                ? `স্বাগতম, ${adminName}!`
                : `Welcome Back, ${adminName}!`}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-blue-100">
              {isBn
                ? 'আজকের ক্যাটারিং সিস্টেমের সম্পূর্ণ লাইভ আপডেট এখানে দেখুন।'
                : "Here's what's happening with your catering system today."}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {canManage && (
                <button
                  type="button"
                  onClick={onSyncCounters}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg bg-white/15 hover:bg-white/25 transition-colors"
                >
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                  {isBn ? 'সিঙ্ক' : 'Sync'}
                </button>
              )}
              {onToggleDemo && (
                <button
                  type="button"
                  onClick={onToggleDemo}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg transition-colors ${
                    isDemoActive
                      ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  {isDemoActive
                    ? isBn
                      ? 'ডেমো বন্ধ / আসল ডেটা'
                      : 'Exit Demo Preview'
                    : isBn
                      ? 'ডেমো প্রিভিউ (১৪)'
                      : 'Demo Preview (14)'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Center Date Divider */}
        <div className="px-5 py-3 lg:py-0 flex items-center lg:border-l border-white/20 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center">
              <Calendar className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight">{formattedDate}</p>
              <p className="text-xs text-blue-100">{formattedDayTime}</p>
            </div>
          </div>
        </div>

        {/* Right Facility Building Photo */}
        <div className="hidden xl:block w-64 shrink-0 relative">
          <img
            src={FACILITY_IMG}
            alt="Catering Facility Exterior"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#1a73e8] via-[#1a73e8]/30 to-transparent" />
        </div>
      </section>

      {/* 2. Five Vibrant Gradient KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {/* Card 1: Meal Applicants / Form Submissions (Blue) */}
        <button
          type="button"
          onClick={() => openRoster('applicants')}
          className="text-left rounded-2xl p-4 text-white bg-gradient-to-br from-[#0e8eff] to-[#0056d6] shadow-sm hover:brightness-105 transition-all flex flex-col justify-between min-h-[124px]"
        >
          <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="text-2xl font-bold font-mono tabular-nums leading-none">
                {mealApplicantsCount.toLocaleString()}
              </p>
              <p className="mt-1.5 text-xs font-medium text-blue-50 truncate">
                {isBn ? 'খাবারে ইচ্ছুক' : 'Meal Applicants'}
              </p>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/20 whitespace-nowrap shrink-0">
              {pendingCount > 0
                ? `${pendingCount} ${isBn ? 'অপেক্ষমাণ' : 'Pending'}`
                : `${approvedWorkers} ${isBn ? 'অনুমোদিত' : 'Verified'}`}
            </span>
          </div>
        </button>

        {/* Card 2: Meals Taken Today (Green) */}
        <button
          type="button"
          onClick={() => openRoster('taken')}
          className="text-left rounded-2xl p-4 text-white bg-gradient-to-br from-[#19c74d] to-[#0b9234] shadow-sm hover:brightness-105 transition-all flex flex-col justify-between min-h-[124px]"
        >
          <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="text-2xl font-bold font-mono tabular-nums leading-none">
                {mealsTakenTodayCount.toLocaleString()}
              </p>
              <p className="mt-1.5 text-xs font-medium text-emerald-50 truncate">
                {isBn ? 'খাবার নিয়েছেন' : 'Meals Taken'}
              </p>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/20 whitespace-nowrap shrink-0">
              {mealsTakenPct}%
            </span>
          </div>
        </button>

        {/* Card 3: Meals Remaining Today (Amber / Orange) */}
        <button
          type="button"
          onClick={() => openRoster('remaining')}
          className="text-left rounded-2xl p-4 text-white bg-gradient-to-br from-[#fcc400] to-[#f47a00] shadow-sm hover:brightness-105 transition-all flex flex-col justify-between min-h-[124px]"
        >
          <div className="w-9 h-9 rounded-xl bg-white/25 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="text-2xl font-bold font-mono tabular-nums leading-none">
                {mealsRemainingCount.toLocaleString()}
              </p>
              <p className="mt-1.5 text-xs font-medium text-amber-50 truncate">
                {isBn ? 'খাবার বাকি আছে' : 'Meals Remaining'}
              </p>
            </div>
            <span className="w-7 h-7 rounded-full bg-white/25 flex items-center justify-center shrink-0">
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>

        {/* Card 4: Today's Meals (Purple) */}
        <button
          type="button"
          onClick={() => onNavigate('mealLogs')}
          className="text-left rounded-2xl p-4 text-white bg-gradient-to-br from-[#a248ff] to-[#6818d6] shadow-sm hover:brightness-105 transition-all flex flex-col justify-between min-h-[124px]"
        >
          <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
            <Utensils className="w-5 h-5" />
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div>
              <p className="text-2xl font-bold font-mono tabular-nums leading-none">
                {ts.totalMeals.toLocaleString()}
              </p>
              <p className="mt-1.5 text-xs font-medium text-purple-50">
                {isBn ? 'আজকের খাবার' : "Today's Meals"}
              </p>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white/20 whitespace-nowrap">
              {isBn ? 'আজ' : 'Live'}
            </span>
          </div>
        </button>

        {/* Card 5: Total Revenue (Emerald / Teal) */}
        <button
          type="button"
          onClick={() => onNavigate('payments')}
          className="text-left rounded-2xl p-4 text-white bg-gradient-to-br from-[#12d19e] to-[#04906e] shadow-sm hover:brightness-105 transition-all flex flex-col justify-between min-h-[124px]"
        >
          <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="mt-2 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xl font-bold font-mono tabular-nums leading-none truncate">
                {formatAed(totalRevenueAed)}
              </p>
              <p className="mt-1.5 text-xs font-medium text-teal-50">
                {isBn ? 'মোট রাজস্ব' : 'Total Revenue'}
              </p>
            </div>
            <span className="w-7 h-7 rounded-full bg-white/25 flex items-center justify-center shrink-0">
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>
      </section>

      {/* 3. Middle Analytics Row (4 Modules) */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4">
        {/* Meal Distribution Overview */}
        <div className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <BarChart3 className="w-3.5 h-3.5" />
              </span>
              {isBn ? 'খাবার বিতরণ সারসংক্ষেপ' : 'Meal Distribution Overview'}
            </h2>
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {isBn ? 'আজ' : 'Today'}
            </span>
          </div>

          <div className="mt-4 flex items-center gap-4">
            <div className="relative w-32 h-32 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={hasMealData ? mealDonut : [{ name: 'No meals', value: 1, color: '#e2e8f0' }]}
                    dataKey="value"
                    innerRadius={42}
                    outerRadius={58}
                    strokeWidth={0}
                  >
                    {(hasMealData ? mealDonut : [{ color: '#cbd5e1' }]).map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  {hasMealData && <Tooltip />}
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <Utensils className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 mb-0.5" />
                <span className="text-base font-bold font-mono text-slate-900 dark:text-white leading-none">
                  {hasMealData ? `${servedPct}%` : '0%'}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Served</span>
              </div>
            </div>

            <div className="flex-1 space-y-2.5 text-xs">
              {mealDonut.map((m) => (
                <div key={m.name} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: m.color }} />
                    {m.name}
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                    {m.value.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/60 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isBn ? 'মোট খাবার পরিবেশন' : 'Total Meals Served'}
            </span>
            <span className="font-mono font-bold text-emerald-800 dark:text-emerald-300 text-sm tabular-nums">
              {ts.totalMeals.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Worker Statistics Bar Chart */}
        <div className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Users className="w-3.5 h-3.5" />
            </span>
            {isBn ? 'কর্মী পরিসংখ্যান' : 'Worker Statistics'}
          </h2>
          <div className="mt-3 h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={workerBarData} margin={{ top: 10, right: 4, left: -24, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="value" fill="#0d7bf7" radius={[8, 8, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            <span>T: {totalWorkers}</span>
            <span>A: {activeWorkers || approvedWorkers}</span>
            <span>P: {pendingCount}</span>
            <span>R: {rejectedCount}</span>
          </div>
        </div>

        {/* Subscription Status Donut */}
        <div className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <span className="w-6 h-6 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </span>
            {isBn ? 'সাবস্ক্রিপশন স্ট্যাটাস' : 'Subscription Status'}
          </h2>
          <div className="mt-3 flex items-center gap-3">
            <div className="relative w-28 h-28 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      subBreakdown.total > 0
                        ? subBreakdown.chart
                        : [{ name: 'Empty', value: 1, color: '#cbd5e1' }]
                    }
                    dataKey="value"
                    innerRadius={36}
                    outerRadius={50}
                    strokeWidth={0}
                  >
                    {(subBreakdown.total > 0 ? subBreakdown.chart : [{ color: '#cbd5e1' }]).map(
                      (entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      )
                    )}
                  </Pie>
                  {subBreakdown.total > 0 && <Tooltip />}
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-base font-bold font-mono text-slate-900 dark:text-white leading-none">
                  {subBreakdown.activePct}%
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Active</span>
              </div>
            </div>
            <div className="flex-1 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="w-2 h-2 rounded-full bg-[#0d7bf7]" />
                  1 Month
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  {subBreakdown.m1Pct}%
                </span>
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="w-2 h-2 rounded-full bg-[#16c74f]" />
                  15 Days
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  {subBreakdown.d15Pct}%
                </span>
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="w-2 h-2 rounded-full bg-[#ffa500]" />
                  Others
                </span>
                <span className="font-mono font-semibold text-slate-900 dark:text-white">
                  {subBreakdown.otherPct}%
                </span>
              </div>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            {activeSubs} active of {subBreakdown.total} total subscriptions
          </p>
        </div>

        {/* Quick Alerts */}
        <div className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {isBn ? 'কুইক অ্যালার্ট' : 'Quick Alerts'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('approvals')}
              className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              View All
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('approvals')}
            className="text-left p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/50 flex items-start gap-2 hover:brightness-95 transition-all"
          >
            <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white font-mono">
                {pendingCount} {isBn ? 'আবেদন' : 'Applications'}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                Pending Approval
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('subscriptions')}
            className="text-left p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/50 flex items-start gap-2 hover:brightness-95 transition-all"
          >
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white font-mono">
                {expiringSoonCount} {isBn ? 'সাবস্ক্রিপশন' : 'Subscriptions'}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                Expiring in 7 days
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => openRoster('remaining')}
            className="text-left p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 flex items-start gap-2 hover:brightness-95 transition-all"
          >
            <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white font-mono">
                {mealsRemainingCount} {isBn ? 'জন' : 'Workers'}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                {isBn ? 'আজ খাবার নিতে বাকি' : 'Meals Remaining Today'}
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* 4. Bottom Operational Row (4 Modules) */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4">
        {/* Recent Applications */}
        <div className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              {isBn ? 'সাম্প্রতিক আবেদন' : 'Recent Applications'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('approvals')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              View All <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {recentApps.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No worker applications submitted yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    <th className="py-2 pr-2 font-medium">Name</th>
                    <th className="py-2 px-2 font-medium">ID</th>
                    <th className="py-2 px-2 font-medium">Status</th>
                    <th className="py-2 pl-2 font-medium text-right">Villa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentApps.map((w) => (
                    <tr
                      key={w.id}
                      onClick={() => onSelectWorker(w)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                    >
                      <td className="py-2.5 pr-2 font-medium text-slate-900 dark:text-white truncate max-w-[120px]">
                        {w.fullName}
                      </td>
                      <td className="py-2.5 px-2 font-mono text-slate-600 dark:text-slate-300">
                        {w.employeeId}
                      </td>
                      <td className="py-2.5 px-2">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                            w.applicationStatus === 'approved'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : w.applicationStatus === 'rejected' || w.applicationStatus === 'suspended'
                                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {w.applicationStatus.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 font-mono text-right text-slate-500 dark:text-slate-400">
                        {w.villaNumber || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Quick Actions 6-Tile Grid */}
        <div className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3 inline-flex items-center gap-1.5">
            {isBn ? 'কুইক অ্যাকশন' : 'Quick Actions'}
          </h2>
          <div className="grid grid-cols-3 gap-2.5">
            {quickActionTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.tab}
                  type="button"
                  onClick={() => onNavigate(tile.tab)}
                  className={`rounded-xl py-3.5 px-2 bg-gradient-to-br ${tile.bg} text-white flex flex-col items-center justify-center text-center gap-1.5 shadow-sm hover:brightness-105 transition-all`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[11px] font-semibold leading-tight">{tile.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Financial Overview Sparkline */}
        <div className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                {isBn ? 'আর্থিক সারসংক্ষেপ' : 'Financial Overview'}
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                View Report
              </button>
            </div>
            <div className="mt-3 flex items-start justify-between gap-2">
              <div>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {formatAed(totalRevenueAed)}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Revenue</p>
              </div>
              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-mono">
                <ArrowUpRight className="w-3 h-3" />
                {collectionPct}%
              </span>
            </div>
          </div>

          <div className="mt-3 h-28">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revChartData} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="Revenue"
                  stroke="#0d7bf7"
                  strokeWidth={2.5}
                  fill="#bfdbfe"
                  fillOpacity={0.55}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Today's Meal Count Photo Strip */}
        <div className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-2.5">
          <h2 className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
            <Utensils className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            {isBn ? 'আজকের খাবার' : "Today's Meal Count"}
          </h2>

          {[
            { name: isBn ? 'নাস্তা' : 'Breakfast', count: ts.breakfastCount, img: BREAKFAST_IMG },
            { name: isBn ? 'দুপুর' : 'Lunch', count: ts.lunchCount, img: LUNCH_IMG },
            { name: isBn ? 'রাত' : 'Dinner', count: ts.dinnerCount, img: DINNER_IMG },
          ].map((m) => (
            <button
              key={m.name}
              type="button"
              onClick={() => onNavigate('scanner')}
              className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors text-left"
            >
              <img
                src={m.img}
                alt={m.name}
                referrerPolicy="no-referrer"
                className="w-12 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  {m.name}
                </p>
                <p className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-tight">
                  {m.count.toLocaleString()}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      <MealRosterModal
        open={rosterOpen}
        initialTab={rosterTab}
        lang={lang}
        workers={workers}
        onClose={() => setRosterOpen(false)}
        onOpenScanner={() => onNavigate('scanner')}
        onOpenWorker={onSelectWorker}
      />
    </div>
  );
}
