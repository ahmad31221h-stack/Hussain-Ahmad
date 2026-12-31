import { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, RefreshCw, Search } from 'lucide-react';
import { exportToExcel, exportToPdf } from '../lib/exportUtils';
import { Lang } from '../lib/i18n';
import { todayKey } from '../lib/imageUtils';
import { listRecentMealLogs } from '../services/cateringService';
import { MealLog, MealType } from '../types/catering';

interface MealLogsPageProps {
  lang: Lang;
  isDemoActive?: boolean;
  demoMealLogs?: MealLog[];
}

export function MealLogsPage({ lang, isDemoActive = false, demoMealLogs }: MealLogsPageProps) {
  const isBn = lang === 'bn';
  const [dateFilter, setDateFilter] = useState('');
  const [mealFilter, setMealFilter] = useState<MealType | 'all'>('all');
  const [methodFilter, setMethodFilter] = useState<'all' | 'qr_scan' | 'manual_id'>('all');
  const [villaFilter, setVillaFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [logs, setLogs] = useState<MealLog[]>([]);
  const [loading, setLoading] = useState(false);

  const loadLogs = async (d: string) => {
    if (isDemoActive) {
      const source = (demoMealLogs || []).filter((l) => !d || l.dateKey === d);
      const sorted = [...source].sort((a, b) => b.dateKey.localeCompare(a.dateKey));
      setLogs(sorted);
      return;
    }
    setLoading(true);
    try {
      const data = await listRecentMealLogs(d || undefined, 250);
      data.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
      setLogs(data);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLogs(dateFilter);
  }, [dateFilter, isDemoActive, demoMealLogs]);

  const villas = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => {
      if (l.villaNumber) set.add(l.villaNumber);
    });
    return Array.from(set).sort();
  }, [logs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (mealFilter !== 'all' && l.mealType !== mealFilter) return false;
      if (methodFilter !== 'all' && l.method !== methodFilter) return false;
      if (villaFilter !== 'all' && l.villaNumber !== villaFilter) return false;
      if (!q) return true;
      return (
        l.workerName.toLowerCase().includes(q) ||
        l.employeeId.toLowerCase().includes(q) ||
        (l.companyName || '').toLowerCase().includes(q) ||
        (l.roomNumber || '').toLowerCase().includes(q) ||
        (l.collectedByName || '').toLowerCase().includes(q) ||
        (l.collectedByEmployeeId || '').toLowerCase().includes(q)
      );
    });
  }, [logs, mealFilter, methodFilter, villaFilter, search]);

  const counts = useMemo(() => {
    let b = 0;
    let l = 0;
    let d = 0;
    filtered.forEach((x) => {
      if (x.mealType === 'breakfast') b++;
      if (x.mealType === 'lunch') l++;
      if (x.mealType === 'dinner') d++;
    });
    return { b, l, d, total: filtered.length };
  }, [filtered]);

  const headers = ['Date', 'Employee ID', 'Worker Name', 'Company', 'Villa', 'Room', 'Meal Type', 'Method', 'Collected By', 'Served By'];
  const rows = () =>
    filtered.map((m) => [
      m.dateKey,
      m.employeeId,
      m.workerName,
      m.companyName || '',
      m.villaNumber || '',
      m.roomNumber || '',
      m.mealType,
      m.method,
      m.collectedByName ? `${m.collectedByName} (${m.collectedByEmployeeId || ''})` : 'Self',
      m.servedByName || '',
    ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {isBn ? 'QR খাবার বিতরণের সম্পূর্ণ রেকর্ড' : 'Meal Distribution Records'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {isBn
              ? 'কোন কর্মী কোন দিন কোন বেলার খাবার নিয়েছেন তার সম্পূর্ণ যাচাইকৃত লগ।'
              : 'Audit every verified breakfast, lunch, and dinner served via QR scan or manual ID check.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadLogs(dateFilter)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() =>
              exportToExcel(
                `mesapro-meal-records-${dateFilter || todayKey()}.xlsx`,
                'Meal Records',
                headers,
                rows()
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            Excel
          </button>
          <button
            type="button"
            onClick={() =>
              exportToPdf({
                filename: `mesapro-meal-records-${dateFilter || todayKey()}.pdf`,
                title: 'Meal Distribution Audit Report',
                subtitle: dateFilter ? `Date: ${dateFilter}` : 'All recent distribution records',
                headers,
                rows: rows(),
                landscape: true,
                summary: [
                  { label: 'Total Meals', value: String(counts.total) },
                  { label: 'Breakfast', value: String(counts.b) },
                  { label: 'Lunch', value: String(counts.l) },
                  { label: 'Dinner', value: String(counts.d) },
                ],
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
          >
            <FileText className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
            PDF
          </button>
        </div>
      </div>

      {/* Live Totals */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Served', val: counts.total, cls: 'text-slate-900 dark:text-slate-100' },
          { label: 'Breakfast', val: counts.b, cls: 'text-teal-700 dark:text-teal-400' },
          { label: 'Lunch', val: counts.l, cls: 'text-slate-900 dark:text-slate-100' },
          { label: 'Dinner', val: counts.d, cls: 'text-slate-700 dark:text-slate-300' },
        ].map((c) => (
          <div key={c.label} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <span className="text-xs text-slate-500 dark:text-slate-400">{c.label}</span>
            <p className={`mt-1 text-2xl font-bold font-mono tabular-nums ${c.cls}`}>{c.val}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search worker, ID, company, room..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
          />
        </div>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg font-mono"
        />
        <select
          value={mealFilter}
          onChange={(e) => setMealFilter(e.target.value as MealType | 'all')}
          className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
        >
          <option value="all">All Meals</option>
          <option value="breakfast">Breakfast</option>
          <option value="lunch">Lunch</option>
          <option value="dinner">Dinner</option>
        </select>
        <div className="flex gap-2">
          <select
            value={villaFilter}
            onChange={(e) => setVillaFilter(e.target.value)}
            className="flex-1 px-2.5 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
          >
            <option value="all">All Villas</option>
            {villas.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as typeof methodFilter)}
            className="flex-1 px-2.5 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
          >
            <option value="all">All</option>
            <option value="qr_scan">QR Scan</option>
            <option value="manual_id">Manual</option>
          </select>
        </div>
      </div>

      {/* Records Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-400">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Worker</th>
                <th className="py-3 px-4">Company</th>
                <th className="py-3 px-4">Villa / Room</th>
                <th className="py-3 px-4">Meal</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Collected By</th>
                <th className="py-3 px-4">Served By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                    {loading ? 'Loading meal logs...' : 'No meal distribution records found.'}
                  </td>
                </tr>
              ) : (
                filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                      {m.dateKey}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{m.workerName}</p>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400">{m.employeeId}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{m.companyName || '—'}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 dark:text-slate-300">
                      {m.villaNumber || '—'} / {m.roomNumber || '—'}
                    </td>
                    <td className="py-3 px-4 capitalize text-xs font-semibold text-teal-800 dark:text-teal-300">
                      {m.mealType}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">
                      {m.method.replace('_', ' ')}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {m.collectedByName ? (
                        <span className="inline-flex flex-col">
                          <span className="font-semibold text-purple-700 dark:text-purple-300">
                            {m.collectedByName}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                            Proxy · {m.collectedByEmployeeId}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">{isBn ? 'নিজে' : 'Self'}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">{m.servedByName || 'Staff'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
