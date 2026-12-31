import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Phone,
  QrCode,
  Search,
  Users,
  X,
} from 'lucide-react';
import { exportToExcel, exportToPdf } from '../lib/exportUtils';
import { Lang } from '../lib/i18n';
import { todayKey } from '../lib/imageUtils';
import { MEAL_PLAN_META, Worker } from '../types/catering';

export type RosterTab = 'remaining' | 'taken' | 'applicants';

interface MealRosterModalProps {
  open: boolean;
  initialTab: RosterTab;
  lang: Lang;
  workers: Worker[];
  onClose: () => void;
  onOpenScanner: () => void;
  onOpenWorker?: (worker: Worker) => void;
}

export function MealRosterModal({
  open,
  initialTab,
  lang,
  workers,
  onClose,
  onOpenScanner,
  onOpenWorker,
}: MealRosterModalProps) {
  const isBn = lang === 'bn';
  const today = todayKey();
  const [tab, setTab] = useState<RosterTab>(initialTab);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'pending'>('all');
  const [projectFilter, setProjectFilter] = useState('all');

  // Keep local tab synced when modal opens with a different initialTab
  const [lastOpenKey, setLastOpenKey] = useState<string>('');
  const currentKey = open ? initialTab : '';
  if (open && currentKey !== lastOpenKey) {
    setLastOpenKey(currentKey);
    setTab(initialTab);
    setSearch('');
    setStatusFilter('all');
    setProjectFilter('all');
  } else if (!open && lastOpenKey !== '') {
    setLastOpenKey('');
  }

  const eligibleWorkers = useMemo(
    () => workers.filter((w) => w.applicationStatus !== 'rejected'),
    [workers]
  );

  const takenWorkers = useMemo(
    () => workers.filter((w) => w.lastMealDate === today),
    [workers, today]
  );

  const remainingWorkers = useMemo(
    () => eligibleWorkers.filter((w) => w.lastMealDate !== today),
    [eligibleWorkers, today]
  );

  const baseList = useMemo(() => {
    if (tab === 'taken') return takenWorkers;
    if (tab === 'remaining') return remainingWorkers;
    return workers;
  }, [tab, takenWorkers, remainingWorkers, workers]);

  const projects = useMemo(() => {
    const s = new Set<string>();
    workers.forEach((w) => {
      const p = (w.projectName || '').trim();
      if (p) s.add(p);
    });
    return Array.from(s).sort((a, b) => a.localeCompare(b));
  }, [workers]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return baseList.filter((w) => {
      if (projectFilter !== 'all' && (w.projectName || '').trim().toLowerCase() !== projectFilter.toLowerCase()) {
        return false;
      }
      if (tab === 'remaining' && statusFilter !== 'all') {
        if (statusFilter === 'approved' && w.applicationStatus !== 'approved') return false;
        if (statusFilter === 'pending' && w.applicationStatus !== 'pending') return false;
      }
      if (!q) return true;
      return (
        w.fullName.toLowerCase().includes(q) ||
        w.employeeId.toLowerCase().includes(q) ||
        (w.projectName || '').toLowerCase().includes(q) ||
        w.villaNumber.toLowerCase().includes(q) ||
        w.roomNumber.toLowerCase().includes(q) ||
        w.companyName.toLowerCase().includes(q) ||
        w.phone.toLowerCase().includes(q)
      );
    });
  }, [baseList, search, tab, statusFilter, projectFilter]);

  if (!open) return null;

  const titleText =
    tab === 'remaining'
      ? isBn
        ? 'খাবার বাকি আছে — তালিকা'
        : 'Meals Remaining — Worker List'
      : tab === 'taken'
        ? isBn
          ? 'আজ খাবার নিয়েছেন — তালিকা'
          : 'Meals Taken Today — Worker List'
        : isBn
          ? 'খাবারে ইচ্ছুক — নিবন্ধিত তালিকা'
          : 'Meal Applicants — Registered List';

  const getStatusLabel = (w: Worker) => {
    if (w.lastMealDate === today) {
      const meal = w.lastMealType ? ` (${w.lastMealType.charAt(0).toUpperCase() + w.lastMealType.slice(1)})` : '';
      return isBn ? `খাবার নিয়েছেন${meal}` : `Taken${meal}`;
    }
    if (w.applicationStatus === 'rejected') return isBn ? 'রিজেক্টেড' : 'Rejected';
    if (w.applicationStatus === 'pending') return isBn ? 'অনুমোদন বাকি' : 'Pending Approval';
    if (w.applicationStatus === 'approved' && w.subscriptionStatus === 'active') {
      return isBn ? 'সক্রিয় — বাকি আছে' : 'Active — Remaining';
    }
    return isBn ? 'অনুমোদিত' : w.applicationStatus.replace('_', ' ');
  };

  const handleExportExcel = () => {
    const headers = ['SL', 'Full Name', 'Employee ID', 'Project', 'Villa', 'Room', 'Phone', 'Company', 'Meal Plan', 'Status'];
    const rows = filteredList.map((w, i) => [
      i + 1,
      w.fullName,
      w.employeeId,
      w.projectName || '-',
      w.villaNumber,
      w.roomNumber,
      w.phone,
      w.companyName,
      w.activeMealPlan ? MEAL_PLAN_META[w.activeMealPlan]?.label || w.activeMealPlan : '-',
      getStatusLabel(w),
    ]);
    exportToExcel(`meal-${tab}-${today}.xlsx`, titleText.slice(0, 28), headers, rows);
  };

  const handleExportPdf = () => {
    const headers = ['SL', 'Name', 'ID', 'Project', 'Villa / Room', 'Phone', 'Plan', 'Status'];
    const rows = filteredList.map((w, i) => [
      i + 1,
      w.fullName,
      w.employeeId,
      w.projectName || '-',
      `${w.villaNumber} / ${w.roomNumber}`,
      w.phone,
      w.activeMealPlan ? MEAL_PLAN_META[w.activeMealPlan]?.label || w.activeMealPlan : '-',
      getStatusLabel(w),
    ]);
    exportToPdf({
      filename: `meal-${tab}-${today}.pdf`,
      title: titleText,
      subtitle: `Date: ${today} • Project: ${projectFilter === 'all' ? 'All' : projectFilter} • Total listed: ${filteredList.length}`,
      headers,
      rows,
      landscape: true,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`px-5 py-4 text-white flex items-start justify-between gap-3 ${
            tab === 'remaining'
              ? 'bg-gradient-to-r from-[#f59e0b] to-[#ea580c]'
              : tab === 'taken'
                ? 'bg-gradient-to-r from-[#16a34a] to-[#047857]'
                : 'bg-gradient-to-r from-[#0e8eff] to-[#0056d6]'
          }`}
        >
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-2">
              {tab === 'remaining' ? (
                <Clock className="w-5 h-5 shrink-0" />
              ) : tab === 'taken' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0" />
              ) : (
                <Users className="w-5 h-5 shrink-0" />
              )}
              <span className="truncate">{titleText}</span>
            </h2>
            <p className="text-xs text-white/90 mt-0.5 font-mono">
              {today} • {filteredList.length} {isBn ? 'জন দেখানো হচ্ছে' : 'worker(s) shown'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs + Search + Exports Toolbar */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                {
                  key: 'remaining' as RosterTab,
                  label: isBn ? 'খাবার বাকি' : 'Remaining',
                  count: remainingWorkers.length,
                  activeClass: 'bg-amber-500 text-white border-amber-500',
                },
                {
                  key: 'taken' as RosterTab,
                  label: isBn ? 'নিয়েছেন' : 'Taken',
                  count: takenWorkers.length,
                  activeClass: 'bg-emerald-600 text-white border-emerald-600',
                },
                {
                  key: 'applicants' as RosterTab,
                  label: isBn ? 'সবাই' : 'All Applicants',
                  count: workers.length,
                  activeClass: 'bg-blue-600 text-white border-blue-600',
                },
              ]
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  setStatusFilter('all');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                  tab === item.key
                    ? item.activeClass
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <span>{item.label}</span>
                <span className="font-mono text-[11px] px-1.5 py-0.2 rounded-full bg-black/15">
                  {item.count}
                </span>
              </button>
            ))}

            {tab === 'remaining' && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'approved' | 'pending')}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                <option value="all">{isBn ? 'সব স্ট্যাটাস' : 'All Remaining'}</option>
                <option value="approved">{isBn ? 'সক্রিয় / অনুমোদিত' : 'Active / Ready'}</option>
                <option value="pending">{isBn ? 'অনুমোদন বাকি' : 'Pending Approval'}</option>
              </select>
            )}

            {projects.length > 0 && (
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                aria-label="Filter by project"
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300"
              >
                <option value="all">{isBn ? 'সব প্রজেক্ট' : 'All Projects'}</option>
                {projects.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isBn ? 'নাম, ID, ভিলা খুঁজুন...' : 'Search name, ID, villa...'}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredList.length === 0}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 disabled:opacity-50 inline-flex items-center gap-1"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Excel
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={filteredList.length === 0}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-100 dark:hover:bg-rose-900/50 disabled:opacity-50 inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        </div>

        {/* Table Body */}
        <div className="flex-1 overflow-auto">
          {filteredList.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              {isBn ? 'এই তালিকায় কোনো কর্মী নেই।' : 'No workers match this list.'}
            </div>
          ) : (
            <table className="w-full text-xs text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-2.5 pl-5 pr-2 font-bold w-14">{isBn ? 'সিরিয়াল' : 'SL'}</th>
                  <th className="py-2.5 px-3 font-bold">{isBn ? 'কর্মীর নাম' : 'Worker Name'}</th>
                  <th className="py-2.5 px-3 font-bold">{isBn ? 'আইডি' : 'ID'}</th>
                  <th className="py-2.5 px-3 font-bold">{isBn ? 'ভিলা ও রুম' : 'Villa / Room'}</th>
                  <th className="py-2.5 px-3 font-bold hidden md:table-cell">{isBn ? 'ফোন' : 'Phone'}</th>
                  <th className="py-2.5 px-3 font-bold hidden sm:table-cell">{isBn ? 'খাবারের প্ল্যান' : 'Meal Plan'}</th>
                  <th className="py-2.5 pl-3 pr-5 font-bold text-right">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredList.map((w, idx) => {
                  const isTaken = w.lastMealDate === today;
                  const isRejected = w.applicationStatus === 'rejected';
                  const isPending = w.applicationStatus === 'pending';
                  return (
                    <tr
                      key={w.id}
                      onClick={() => {
                        if (onOpenWorker) {
                          onClose();
                          onOpenWorker(w);
                        }
                      }}
                      className={`hover:bg-blue-50/60 dark:hover:bg-slate-800/70 transition-colors ${
                        onOpenWorker ? 'cursor-pointer' : ''
                      }`}
                    >
                      <td className="py-3 pl-5 pr-2">
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-mono font-bold text-xs tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-semibold text-slate-900 dark:text-white leading-tight">
                            {w.fullName}
                          </p>
                          {w.projectName && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                              {w.projectName}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                          {w.companyName} • {w.department}
                        </p>
                      </td>
                      <td className="py-3 px-3 font-mono font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {w.employeeId}
                      </td>
                      <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        <span className="font-medium">{w.villaNumber}</span>
                        <span className="text-slate-400 mx-1">/</span>
                        <span className="font-mono">{w.roomNumber}</span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-400 font-mono whitespace-nowrap hidden md:table-cell">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          {w.phone}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap hidden sm:table-cell">
                        {w.activeMealPlan ? MEAL_PLAN_META[w.activeMealPlan]?.label || w.activeMealPlan : '—'}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            isTaken
                              ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                              : isRejected
                                ? 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60'
                                : isPending
                                  ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                                  : 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60'
                          }`}
                        >
                          {getStatusLabel(w)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {isBn
              ? `মোট ${filteredList.length} জন কর্মী (সিরিয়াল ১ থেকে ${filteredList.length})`
              : `Showing serial #01 to #${String(filteredList.length).padStart(2, '0')} (${filteredList.length} workers)`}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenScanner();
              }}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <QrCode className="w-3.5 h-3.5" />
              {isBn ? 'QR স্ক্যানার খুলুন' : 'Open QR Scanner'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              {isBn ? 'বন্ধ করুন' : 'Close'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
