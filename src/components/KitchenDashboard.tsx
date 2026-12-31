import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarCheck,
  ChefHat,
  CheckCircle2,
  Clock,
  Flame,
  Package,
  Save,
  Settings,
  SlidersHorizontal,
  Utensils,
  UtensilsCrossed,
  Wallet,
  Warehouse,
} from 'lucide-react';
import { Lang } from '../lib/i18n';
import { formatAed, todayKey } from '../lib/imageUtils';
import {
  DailyStat,
  MEAL_PLAN_META,
  StockItem,
  Subscription,
  Worker,
} from '../types/catering';

interface KitchenDashboardProps {
  lang: Lang;
  workers: Worker[];
  subscriptions: Subscription[];
  stockItems: StockItem[];
  todayStat: DailyStat | null;
  canManage: boolean;
  isDemoActive?: boolean;
  onSeedCatalog?: () => void;
  onNavigate: (tab: string) => void;
}

interface KitchenSettings {
  breakfastWindow: string;
  lunchWindow: string;
  dinnerWindow: string;
  ricePerMealKg: number;
  chickenPerMealKg: number;
  lentilsPerMealKg: number;
  oilPerMealL: number;
}

const DEFAULT_SETTINGS: KitchenSettings = {
  breakfastWindow: '06:00 – 08:30',
  lunchWindow: '12:00 – 14:30',
  dinnerWindow: '19:00 – 21:30',
  ricePerMealKg: 0.2,
  chickenPerMealKg: 0.15,
  lentilsPerMealKg: 0.05,
  oilPerMealL: 0.025,
};

const SETTINGS_STORAGE_KEY = 'mesapro_kitchen_settings_v1';

import BREAKFAST_IMG from '../assets/images/meal_breakfast_tray_1798393012555.jpg';
import LUNCH_IMG from '../assets/images/meal_lunch_spread_1798393012796.jpg';
import DINNER_IMG from '../assets/images/meal_dinner_platter_1798393026436.jpg';

const CATEGORY_COLORS = ['#0e8eff', '#10b981', '#f59e0b', '#8b5cf6', '#f43f5e', '#06b6d4', '#64748b'];

export function KitchenDashboard({
  lang,
  workers,
  subscriptions,
  stockItems,
  todayStat,
  canManage,
  isDemoActive,
  onSeedCatalog,
  onNavigate,
}: KitchenDashboardProps) {
  const isBn = lang === 'bn';
  const today = todayKey();

  const [settings, setSettings] = useState<KitchenSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<KitchenSettings>) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SETTINGS;
  });
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (!savedToast) return;
    const t = setTimeout(() => setSavedToast(false), 2200);
    return () => clearTimeout(t);
  }, [savedToast]);

  const handleSaveSettings = () => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
      setSavedToast(true);
    } catch {
      // ignore
    }
  };

  // Real active meal demand per shift based on approved + active workers' plans
  const activeWorkers = useMemo(
    () =>
      workers.filter(
        (w) => w.applicationStatus === 'approved' && w.subscriptionStatus === 'active'
      ),
    [workers]
  );

  const demand = useMemo(() => {
    let b = 0;
    let l = 0;
    let d = 0;
    activeWorkers.forEach((w) => {
      const meals = w.activeMealPlan ? MEAL_PLAN_META[w.activeMealPlan]?.meals || [] : [];
      if (meals.includes('breakfast')) b++;
      if (meals.includes('lunch')) l++;
      if (meals.includes('dinner')) d++;
    });
    return { breakfast: b, lunch: l, dinner: d, total: b + l + d };
  }, [activeWorkers]);

  const served = {
    breakfast: todayStat?.breakfastCount ?? 0,
    lunch: todayStat?.lunchCount ?? 0,
    dinner: todayStat?.dinnerCount ?? 0,
    total: todayStat?.totalMeals ?? 0,
  };

  const remainingTotal = Math.max(0, demand.total - served.total);
  const servedPct = demand.total > 0 ? Math.min(100, Math.round((served.total / demand.total) * 100)) : 0;

  const totalStockValue = useMemo(
    () => stockItems.reduce((sum, i) => sum + Number(i.quantity || 0) * Number(i.unitCostAed || 0), 0),
    [stockItems]
  );

  const lowStockItems = useMemo(
    () => stockItems.filter((i) => i.quantity <= i.minThreshold),
    [stockItems]
  );

  // Stock value grouped by category for bar chart
  const categoryData = useMemo(() => {
    const map = new Map<string, { category: string; value: number; count: number }>();
    stockItems.forEach((item) => {
      const key = item.category;
      const cur = map.get(key) || { category: key, value: 0, count: 0 };
      cur.value = Number((cur.value + item.quantity * item.unitCostAed).toFixed(0));
      cur.count += 1;
      map.set(key, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.value - a.value);
  }, [stockItems]);

  // Daily cooking ingredient estimation based on total active meal demand
  const activeSubsCount = subscriptions.filter((s) => s.status === 'active').length;
  const estRice = (demand.total * settings.ricePerMealKg).toFixed(1);
  const estChicken = (demand.total * settings.chickenPerMealKg).toFixed(1);
  const estLentils = (demand.total * settings.lentilsPerMealKg).toFixed(1);
  const estOil = (demand.total * settings.oilPerMealL).toFixed(1);

  const mealShifts = [
    {
      key: 'breakfast',
      title: isBn ? 'সকালের নাস্তা' : 'Breakfast',
      time: settings.breakfastWindow,
      img: BREAKFAST_IMG,
      demand: demand.breakfast,
      served: served.breakfast,
      accent: 'bg-amber-500',
    },
    {
      key: 'lunch',
      title: isBn ? 'দুপুরের খাবার' : 'Lunch',
      time: settings.lunchWindow,
      img: LUNCH_IMG,
      demand: demand.lunch,
      served: served.lunch,
      accent: 'bg-blue-600',
    },
    {
      key: 'dinner',
      title: isBn ? 'রাতের খাবার' : 'Dinner',
      time: settings.dinnerWindow,
      img: DINNER_IMG,
      demand: demand.dinner,
      served: served.dinner,
      accent: 'bg-emerald-600',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Royal-Blue Kitchen Hero Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#06246e] via-[#0b3ba8] to-[#0d62e8] text-white p-6 sm:p-7 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start gap-4 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <ChefHat className="w-7 h-7 text-amber-300" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {isBn ? 'কিচেন ম্যানেজমেন্ট ড্যাশবোর্ড' : 'Kitchen Management Dashboard'}
            </h1>
            <p className="text-sm text-blue-100 mt-1 max-w-2xl">
              {isBn
                ? 'দৈনিক রান্নার হিসাব, উপকরণের মজুদ, কম স্টক সতর্কতা ও কিচেনের সকল সেটিংস এখান থেকে পরিচালনা করুন।'
                : 'Dedicated kitchen command center for daily cooking demand, stock health, shift timings, and all kitchen settings.'}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-blue-100 font-mono">
              <span className="px-2.5 py-1 rounded-lg bg-white/15 border border-white/20">
                {today}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-white/15 border border-white/20">
                {isBn ? `সক্রিয় মিল সাবস্ক্রিপশন: ${activeSubsCount}` : `Active Plans: ${activeSubsCount}`}
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {canManage && !isDemoActive && onSeedCatalog && stockItems.length === 0 && (
            <button
              type="button"
              onClick={onSeedCatalog}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors"
            >
              {isBn ? 'প্যাকেজ ও স্টক লোড' : 'Init Catalog & Stock'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('stock')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold transition-colors"
          >
            <Warehouse className="w-4 h-4" />
            {isBn ? 'স্টক পরিচালনা' : 'Manage Stock'}
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => onNavigate('packages')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-semibold transition-colors"
            >
              <Package className="w-4 h-4" />
              {isBn ? 'ফুড প্যাকেজ' : 'Food Packages'}
            </button>
          )}
        </div>
      </div>

      {/* 5 Kitchen KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="rounded-2xl p-5 bg-gradient-to-br from-[#0e8eff] to-[#085ed6] text-white shadow-md flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <Flame className="w-4.5 h-4.5" />
            </div>
            <span className="text-[11px] font-semibold bg-white/20 px-2 py-0.5 rounded-full">
              {activeWorkers.length} {isBn ? 'কর্মী' : 'active'}
            </span>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-bold font-mono tabular-nums leading-none">{demand.total}</p>
            <p className="text-xs font-medium text-blue-100 mt-1.5">
              {isBn ? 'আজকের মোট রান্নার চাহিদা' : "Today's Meal Demand"}
            </p>
          </div>
        </div>

        <div className="rounded-2xl p-5 bg-gradient-to-br from-[#16b95c] to-[#0b8a3f] text-white shadow-md flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <CheckCircle2 className="w-4.5 h-4.5" />
            </div>
            <span className="text-[11px] font-semibold bg-white/20 px-2 py-0.5 rounded-full font-mono">
              {servedPct}%
            </span>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-bold font-mono tabular-nums leading-none">{served.total}</p>
            <p className="text-xs font-medium text-emerald-100 mt-1.5">
              {isBn ? 'আজ পরিবেশিত খাবার' : 'Meals Served Today'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl p-5 bg-gradient-to-br from-[#f5b00d] to-[#d97706] text-white shadow-md flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <Clock className="w-4.5 h-4.5" />
            </div>
            <button
              type="button"
              onClick={() => onNavigate('counter')}
              className="w-7 h-7 rounded-full bg-white/25 hover:bg-white/40 flex items-center justify-center transition-colors"
              aria-label="Open serve meal counter"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="mt-3">
            <p className="text-3xl font-bold font-mono tabular-nums leading-none">{remainingTotal}</p>
            <p className="text-xs font-medium text-amber-50 mt-1.5">
              {isBn ? 'পরিবেশন বাকি আছে' : 'Meals Left to Serve'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl p-5 bg-gradient-to-br from-[#7c3aed] to-[#5b21b6] text-white shadow-md flex flex-col justify-between min-h-[124px]">
          <div className="flex items-center justify-between">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <Warehouse className="w-4.5 h-4.5" />
            </div>
            <span className="text-[11px] font-semibold bg-white/20 px-2 py-0.5 rounded-full font-mono">
              {stockItems.length} {isBn ? 'আইটেম' : 'SKUs'}
            </span>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-bold font-mono tabular-nums leading-none truncate">
              {formatAed(totalStockValue)}
            </p>
            <p className="text-xs font-medium text-purple-100 mt-1.5">
              {isBn ? 'মোট স্টক মূল্য' : 'Total Stock Value'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('stock')}
          className={`text-left rounded-2xl p-5 text-white shadow-md flex flex-col justify-between min-h-[124px] transition-transform hover:-translate-y-0.5 ${
            lowStockItems.length > 0
              ? 'bg-gradient-to-br from-[#f43f5e] to-[#be123c]'
              : 'bg-gradient-to-br from-[#0ea5a0] to-[#0f766e]'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <AlertTriangle className="w-4.5 h-4.5" />
            </div>
            <ArrowRight className="w-4 h-4 opacity-80" />
          </div>
          <div className="mt-3">
            <p className="text-3xl font-bold font-mono tabular-nums leading-none">
              {lowStockItems.length}
            </p>
            <p className="text-xs font-medium text-white/90 mt-1.5">
              {isBn ? 'কম স্টক সতর্কতা' : 'Low Stock Alerts'}
            </p>
          </div>
        </button>
      </div>

      {/* Row 2: Cooking Shift Breakdown | Stock Chart | Low Stock Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Daily Cooking Prep by Shift */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <Utensils className="w-4 h-4 text-blue-600" />
              {isBn ? 'বেলা অনুযায়ী রান্নার হিসাব' : 'Cooking Prep by Shift'}
            </h2>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              {isBn ? 'আজ' : 'Today'}
            </span>
          </div>
          <div className="space-y-3">
            {mealShifts.map((shift) => {
              const left = Math.max(0, shift.demand - shift.served);
              const pct =
                shift.demand > 0 ? Math.min(100, Math.round((shift.served / shift.demand) * 100)) : 0;
              return (
                <div
                  key={shift.key}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-2"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={shift.img}
                      alt={shift.title}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {shift.title}
                        </p>
                        <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-200 shrink-0">
                          {shift.served}/{shift.demand}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {shift.time} · {isBn ? `বাকি ${left}` : `${left} left`}
                      </p>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${shift.accent} transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Stock Value by Category Chart */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-blue-600" />
              {isBn ? 'ক্যাটাগরি অনুযায়ী স্টক মূল্য' : 'Stock Value by Category'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('stock')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              {isBn ? 'সব দেখুন' : 'View All'}
            </button>
          </div>
          {categoryData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 py-10">
              {isBn ? 'কোনো স্টক ডেটা নেই।' : 'No stock items added yet.'}
            </div>
          ) : (
            <div className="flex-1 min-h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} margin={{ top: 8, right: 8, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis
                    dataKey="category"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    tickFormatter={(v: string) => v.charAt(0).toUpperCase() + v.slice(1)}
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    formatter={(val: unknown) => [formatAed(Number(val)), 'Value']}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: 10,
                      color: '#f8fafc',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                    {categoryData.map((entry, idx) => (
                      <Cell
                        key={entry.category}
                        fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Low Stock Alert List */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              {isBn ? 'জরুরি রিস্টক তালিকা' : 'Low Stock Alerts'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('stock')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              {isBn ? 'রিস্টক করুন' : 'Restock'}
            </button>
          </div>
          {lowStockItems.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center space-y-2">
              <CheckCircle2 className="w-9 h-9 text-emerald-500" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isBn ? 'সব উপকরণের স্টক পর্যাপ্ত আছে।' : 'All kitchen stock levels are healthy.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 overflow-y-auto max-h-[250px] pr-1">
              {lowStockItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.supplier || item.category}
                    </p>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                      {item.quantity} {item.unit}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      min {item.minThreshold}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 3: Daily Ingredient Estimator + Kitchen Settings + Quick Links */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        {/* Daily Raw Material Estimator */}
        <div className="xl:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <Flame className="w-4 h-4 text-amber-500" />
              {isBn ? 'আজকের আনুমানিক কাঁচামাল হিসাব' : 'Daily Ingredient Estimator'}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isBn
                ? `${demand.total} মিল চাহিদা অনুযায়ী স্বয়ংক্রিয় হিসাব`
                : `Auto-calculated for ${demand.total} total meals today`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: isBn ? 'চাল (Rice)' : 'Basmati Rice', value: `${estRice} kg`, color: 'text-blue-600 dark:text-blue-400' },
              { label: isBn ? 'মুরগি / প্রোটিন' : 'Chicken / Protein', value: `${estChicken} kg`, color: 'text-rose-600 dark:text-rose-400' },
              { label: isBn ? 'ডাল (Lentils)' : 'Lentils (Dal)', value: `${estLentils} kg`, color: 'text-amber-600 dark:text-amber-400' },
              { label: isBn ? 'রান্নার তেল' : 'Cooking Oil', value: `${estOil} L`, color: 'text-emerald-600 dark:text-emerald-400' },
              { label: isBn ? 'মিল ট্রে / বক্স' : 'Meal Trays', value: `${demand.total} pcs`, color: 'text-purple-600 dark:text-purple-400' },
              { label: isBn ? 'মোট সক্রিয় কর্মী' : 'Active Workers', value: `${activeWorkers.length}`, color: 'text-teal-600 dark:text-teal-400' },
            ].map((est) => (
              <div
                key={est.label}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70"
              >
                <p className="text-[11px] text-slate-500 dark:text-slate-400">{est.label}</p>
                <p className={`mt-1 text-lg font-bold font-mono tabular-nums ${est.color}`}>
                  {est.value}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Kitchen Settings Panel */}
        <div className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-blue-600" />
                {isBn ? 'কিচেন সেটিংস ও শিফট সময়সূচি' : 'Kitchen Settings & Serving Schedule'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {isBn
                  ? 'খাবারের সময় ও প্রতি মিলের গড় উপকরণের পরিমাণ পরিবর্তন করুন।'
                  : 'Customize serving time windows and standard ingredient ratios per meal.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              {savedToast
                ? isBn
                  ? 'সেভ হয়েছে!'
                  : 'Saved!'
                : isBn
                  ? 'সেটিংস সেভ করুন'
                  : 'Save Settings'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {isBn ? 'সকালের সময়' : 'Breakfast Window'}
              </span>
              <input
                type="text"
                value={settings.breakfastWindow}
                onChange={(e) => setSettings({ ...settings, breakfastWindow: e.target.value })}
                className="mt-1 w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {isBn ? 'দুপুরের সময়' : 'Lunch Window'}
              </span>
              <input
                type="text"
                value={settings.lunchWindow}
                onChange={(e) => setSettings({ ...settings, lunchWindow: e.target.value })}
                className="mt-1 w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                {isBn ? 'রাতের সময়' : 'Dinner Window'}
              </span>
              <input
                type="text"
                value={settings.dinnerWindow}
                onChange={(e) => setSettings({ ...settings, dinnerWindow: e.target.value })}
                className="mt-1 w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            {[
              { key: 'ricePerMealKg', label: isBn ? 'চাল (kg/মিল)' : 'Rice (kg/meal)' },
              { key: 'chickenPerMealKg', label: isBn ? 'মুরগি (kg/মিল)' : 'Chicken (kg/meal)' },
              { key: 'lentilsPerMealKg', label: isBn ? 'ডাল (kg/মিল)' : 'Lentils (kg/meal)' },
              { key: 'oilPerMealL', label: isBn ? 'তেল (L/মিল)' : 'Oil (L/meal)' },
            ].map((f) => (
              <label key={f.key} className="block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  {f.label}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={settings[f.key as keyof KitchenSettings] as number}
                  onChange={(e) =>
                    setSettings({ ...settings, [f.key]: Number(e.target.value) || 0 })
                  }
                  className="mt-1 w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                />
              </label>
            ))}
          </div>

          {/* Quick Kitchen Modules Grid */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
              {isBn ? 'কিচেন ও অপারেশনস দ্রুত শর্টকাট' : 'Kitchen & Operations Modules'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {[
                { key: 'stock', label: isBn ? 'স্টক' : 'Stock', icon: Warehouse, color: 'text-blue-600 dark:text-blue-400' },
                { key: 'packages', label: isBn ? 'প্যাকেজ' : 'Packages', icon: Package, color: 'text-emerald-600 dark:text-emerald-400', hide: !canManage },
                { key: 'mealLogs', label: isBn ? 'বিতরণ লগ' : 'Meal Logs', icon: UtensilsCrossed, color: 'text-purple-600 dark:text-purple-400' },
                { key: 'payments', label: isBn ? 'হিসাব' : 'Payments', icon: Wallet, color: 'text-amber-600 dark:text-amber-400', hide: !canManage },
                { key: 'attendance', label: isBn ? 'উপস্থিতি' : 'Attendance', icon: CalendarCheck, color: 'text-teal-600 dark:text-teal-400' },
                { key: 'staff', label: isBn ? 'রোল সেটিংস' : 'Settings', icon: Settings, color: 'text-slate-600 dark:text-slate-300', hide: !canManage },
              ]
                .filter((m) => !m.hide)
                .map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => onNavigate(m.key)}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-700/70 flex flex-col items-center gap-1.5 transition-colors"
                    >
                      <Icon className={`w-4 h-4 ${m.color}`} />
                      <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        {m.label}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
