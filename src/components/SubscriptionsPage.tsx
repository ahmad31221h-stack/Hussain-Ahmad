import { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Search,
} from 'lucide-react';
import { parseFriendlyError } from '../lib/firebase';
import { exportToExcel, exportToPdf } from '../lib/exportUtils';
import { Lang } from '../lib/i18n';
import { formatAed, todayKey } from '../lib/imageUtils';
import {
  changeSubscriptionPackage,
  updateSubscriptionStatus,
} from '../services/cateringService';
import {
  FoodPackage,
  MEAL_PLAN_META,
  Subscription,
  SubscriptionStatus,
} from '../types/catering';

interface SubscriptionsPageProps {
  lang: Lang;
  subscriptions: Subscription[];
  packages: FoodPackage[];
  canManage: boolean;
  onUpdated: () => void;
}

export function SubscriptionsPage({
  lang,
  subscriptions,
  packages,
  canManage,
  onUpdated,
}: SubscriptionsPageProps) {
  const isBn = lang === 'bn';
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<SubscriptionStatus | 'all'>('all');
  const [payFilter, setPayFilter] = useState<'all' | 'paid' | 'partial' | 'unpaid'>('all');
  const [pkgFilter, setPkgFilter] = useState('all');

  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [newPkgId, setNewPkgId] = useState('');
  const [newStart, setNewStart] = useState(todayKey());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscriptions.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (payFilter !== 'all' && s.paymentStatus !== payFilter) return false;
      if (pkgFilter !== 'all' && s.packageId !== pkgFilter) return false;
      if (!q) return true;
      return (
        s.workerName.toLowerCase().includes(q) ||
        s.employeeId.toLowerCase().includes(q) ||
        s.packageName.toLowerCase().includes(q)
      );
    });
  }, [subscriptions, search, statusFilter, payFilter, pkgFilter]);

  const stats = useMemo(() => {
    const active = subscriptions.filter((s) => s.status === 'active').length;
    const pending = subscriptions.filter((s) => s.status === 'pending').length;
    const totalDue = subscriptions.reduce(
      (sum, s) => sum + Math.max(0, Number(s.priceAed || 0) - Number(s.amountPaidAed || 0)),
      0
    );
    const totalBilled = subscriptions.reduce((sum, s) => sum + Number(s.priceAed || 0), 0);
    return { active, pending, totalDue, totalBilled };
  }, [subscriptions]);

  const handleStatusChange = async (sub: Subscription, status: SubscriptionStatus) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await updateSubscriptionStatus({ sub, status });
      setNotice(
        isBn
          ? `${sub.workerName}-এর সাবস্ক্রিপশন স্ট্যাটাস ${status} করা হয়েছে।`
          : `Updated ${sub.workerName}'s subscription to ${status}.`
      );
      onUpdated();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleChangePlan = async () => {
    if (!editingSub) return;
    const pkg = packages.find((p) => p.id === newPkgId);
    if (!pkg) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await changeSubscriptionPackage({
        sub: editingSub,
        newPkg: pkg,
        startDate: newStart,
      });
      setNotice(
        isBn
          ? `${editingSub.workerName}-এর প্যাকেজ পরিবর্তন করে ${pkg.name} করা হয়েছে।`
          : `Switched ${editingSub.workerName} to ${pkg.name}.`
      );
      setEditingSub(null);
      onUpdated();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const headers = [
    'Employee ID',
    'Worker Name',
    'Package',
    'Meal Plan',
    'Period',
    'Consumed',
    'Price (AED)',
    'Paid (AED)',
    'Due (AED)',
    'Status',
    'Payment',
  ];
  const exportRows = () =>
    filtered.map((s) => [
      s.employeeId,
      s.workerName,
      s.packageName,
      MEAL_PLAN_META[s.mealPlan]?.label || s.mealPlan,
      `${s.startDate} to ${s.endDate}`,
      `${s.mealsConsumed}/${s.totalMeals}`,
      s.priceAed,
      s.amountPaidAed,
      Math.max(0, s.priceAed - s.amountPaidAed),
      s.status,
      s.paymentStatus,
    ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {isBn ? 'সাবস্ক্রিপশন ম্যানেজমেন্ট' : 'Subscriptions Management'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {isBn
              ? 'সব কর্মীর খাবারের সাবস্ক্রিপশন দেখুন, প্যাকেজ পরিবর্তন, চালু, স্থগিত বা মেয়াদোত্তীর্ণ করুন।'
              : 'Monitor meal quotas, switch worker packages, activate or pause subscriptions, and track due balances.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              exportToExcel(
                `mesapro-subscriptions-${todayKey()}.xlsx`,
                'Subscriptions',
                headers,
                exportRows()
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            Excel
          </button>
          <button
            type="button"
            onClick={() =>
              exportToPdf({
                filename: `mesapro-subscriptions-${todayKey()}.pdf`,
                title: 'Worker Food Subscriptions Report',
                subtitle: `Total filtered records: ${filtered.length}`,
                headers,
                rows: exportRows(),
                landscape: true,
                summary: [
                  { label: 'Active', value: String(stats.active) },
                  { label: 'Pending', value: String(stats.pending) },
                  { label: 'Total Billed', value: formatAed(stats.totalBilled) },
                  { label: 'Total Due', value: formatAed(stats.totalDue) },
                ],
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
            PDF
          </button>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">{isBn ? 'সক্রিয় সাবস্ক্রিপশন' : 'Active Plans'}</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-teal-700 dark:text-teal-400">{stats.active}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">{isBn ? 'অপেক্ষমাণ' : 'Pending Activation'}</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">{stats.pending}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">{isBn ? 'মোট বিল' : 'Total Billed'}</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatAed(stats.totalBilled)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-500 dark:text-slate-400">{isBn ? 'মোট বকেয়া' : 'Total Outstanding Due'}</span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
            {formatAed(stats.totalDue)}
          </p>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-sm text-emerald-800 dark:text-emerald-300">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-sm text-rose-800 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isBn ? 'নাম, এমপ্লয়ি আইডি বা প্যাকেজ খুঁজুন...' : 'Search worker, Employee ID, package...'}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as SubscriptionStatus | 'all')}
          className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="suspended">Suspended</option>
          <option value="expired">Expired</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select
          value={payFilter}
          onChange={(e) => setPayFilter(e.target.value as typeof payFilter)}
          className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
        >
          <option value="all">All Payment States</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="unpaid">Unpaid</option>
        </select>
        <select
          value={pkgFilter}
          onChange={(e) => setPkgFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
        >
          <option value="all">All Packages</option>
          {packages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Inline Change Plan Drawer */}
      {editingSub && (
        <div className="bg-teal-50/60 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/70 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-teal-950 dark:text-teal-200">
              {isBn ? 'সাবস্ক্রিপশন প্যাকেজ পরিবর্তন করুন:' : 'Change Subscription Plan:'}{' '}
              {editingSub.workerName} ({editingSub.employeeId})
            </h3>
            <button
              type="button"
              onClick={() => setEditingSub(null)}
              className="text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={newPkgId}
              onChange={(e) => setNewPkgId(e.target.value)}
              className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg sm:col-span-2"
            >
              {packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} — {formatAed(p.priceAed)} ({p.durationDays} days · {p.totalMeals} meals)
                </option>
              ))}
            </select>
            <input
              type="date"
              value={newStart}
              onChange={(e) => setNewStart(e.target.value)}
              className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg font-mono"
            />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleChangePlan()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 disabled:opacity-60"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {isBn ? 'নতুন প্যাকেজ প্রয়োগ করুন' : 'Apply Plan Change'}
          </button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400">
                <th className="py-3 px-4">Worker</th>
                <th className="py-3 px-4">Package & Meals</th>
                <th className="py-3 px-4">Validity</th>
                <th className="py-3 px-4 text-right">Quota</th>
                <th className="py-3 px-4 text-right">Due</th>
                <th className="py-3 px-4">State</th>
                {canManage && <th className="py-3 px-4 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    No subscriptions match the current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const due = Math.max(0, Number(s.priceAed || 0) - Number(s.amountPaidAed || 0));
                  const pct = s.totalMeals ? Math.min(100, Math.round((s.mealsConsumed / s.totalMeals) * 100)) : 0;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{s.workerName}</p>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400">{s.employeeId}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{s.packageName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{MEAL_PLAN_META[s.mealPlan]?.label}</p>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {s.startDate} → {s.endDate}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">{s.mealsConsumed}</span>
                        <span className="text-slate-400"> / {s.totalMeals}</span>
                        <div className="w-20 ml-auto mt-1 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full bg-teal-600" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        <span className={due > 0 ? 'font-semibold text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}>
                          {due > 0 ? formatAed(due) : 'Settled'}
                        </span>
                        <span className="block text-[11px] text-slate-400">
                          Paid {formatAed(s.amountPaidAed)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span
                          className={
                            s.status === 'active'
                              ? 'font-semibold text-teal-700 dark:text-teal-400'
                              : s.status === 'pending'
                                ? 'font-semibold text-amber-700 dark:text-amber-400'
                                : 'text-rose-700 dark:text-rose-400'
                          }
                        >
                          {s.status}
                        </span>
                        <span className="text-slate-300 mx-1.5">·</span>
                        <span className="capitalize text-slate-600 dark:text-slate-400">{s.paymentStatus}</span>
                      </td>
                      {canManage && (
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSub(s);
                              setNewPkgId(s.packageId);
                              setNewStart(s.startDate || todayKey());
                            }}
                            className="font-medium text-teal-700 dark:text-teal-400 hover:text-teal-900"
                          >
                            Change
                          </button>
                          {s.status !== 'active' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleStatusChange(s, 'active')}
                              className="font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-900"
                            >
                              Activate
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleStatusChange(s, 'suspended')}
                              className="font-medium text-amber-700 dark:text-amber-400 hover:text-amber-900"
                            >
                              Suspend
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
