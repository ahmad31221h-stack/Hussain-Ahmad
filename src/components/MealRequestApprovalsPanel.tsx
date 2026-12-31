import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  IdCard,
  MapPin,
  Phone,
  Search,
  Utensils,
  X,
} from 'lucide-react';
import { parseFriendlyError } from '../lib/firebase';
import { Lang } from '../lib/i18n';
import { formatAed } from '../lib/imageUtils';
import { updateMealRequest } from '../services/kitchenRequestService';
import { updateCachedMealRequestStatus } from '../services/offlineSyncService';
import { MealRequest, MealRequestStatus } from '../types/catering';

interface MealRequestApprovalsPanelProps {
  lang: Lang;
  mealRequests: MealRequest[];
  isLocalMode?: boolean;
  onUpdated: () => void;
}

const STATUS_TABS: { key: MealRequestStatus; en: string; bn: string }[] = [
  { key: 'pending', en: 'Pending', bn: 'অপেক্ষমাণ' },
  { key: 'approved', en: 'Approved', bn: 'অনুমোদিত' },
  { key: 'completed', en: 'Completed', bn: 'সম্পন্ন' },
  { key: 'rejected', en: 'Rejected', bn: 'বাতিল' },
];

const STATUS_BADGE: Record<MealRequestStatus, string> = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  completed: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300',
  rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
};

export function MealRequestApprovalsPanel({
  lang,
  mealRequests,
  isLocalMode = false,
  onUpdated,
}: MealRequestApprovalsPanelProps) {
  const isBn = lang === 'bn';
  const [statusFilter, setStatusFilter] = useState<MealRequestStatus>('pending');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [previewImg, setPreviewImg] = useState<{ label: string; src: string } | null>(null);

  const counts = useMemo(() => {
    const map: Record<MealRequestStatus, number> = {
      pending: 0,
      approved: 0,
      completed: 0,
      rejected: 0,
    };
    for (const r of mealRequests) {
      map[r.status] = (map[r.status] || 0) + 1;
    }
    return map;
  }, [mealRequests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mealRequests.filter((r) => {
      if (r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.employeeName.toLowerCase().includes(q) ||
        r.staffId.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        (r.emiratesId || '').toLowerCase().includes(q) ||
        (r.otherLocation || '').toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q)
      );
    });
  }, [mealRequests, statusFilter, search]);

  const selected = useMemo(() => {
    if (selectedId) {
      const exact = filtered.find((r) => r.id === selectedId);
      if (exact) return exact;
    }
    return filtered[0] || null;
  }, [filtered, selectedId]);

  useEffect(() => {
    setAdminNotes(selected?.adminNotes || '');
    setError('');
  }, [selected?.id]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const applyDecision = async (req: MealRequest, nextStatus: MealRequestStatus) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      updateCachedMealRequestStatus(req.id, nextStatus, adminNotes);
      if (!isLocalMode) {
        await updateMealRequest(req.id, {
          employeeName: req.employeeName,
          nationality: req.nationality,
          phone: req.phone,
          staffId: req.staffId,
          emiratesId: req.emiratesId,
          companyName: req.companyName,
          location: req.location,
          otherLocation: req.otherLocation,
          buildingFlat: req.buildingFlat,
          roomNumber: req.roomNumber,
          startDate: req.startDate,
          endDate: req.endDate,
          requestType: req.requestType,
          otherRequestDetails: req.otherRequestDetails,
          breakfast: req.breakfast,
          lunch: req.lunch,
          dinner: req.dinner,
          breakfastPriceAed: req.breakfastPriceAed,
          lunchPriceAed: req.lunchPriceAed,
          dinnerPriceAed: req.dinnerPriceAed,
          status: nextStatus,
          adminNotes: adminNotes.trim() || undefined,
        });
      }
      setNotice(
        isBn
          ? `${req.employeeName}-এর আবেদন ${nextStatus === 'approved' ? 'অনুমোদিত' : nextStatus === 'completed' ? 'সম্পন্ন' : 'বাতিল'} হয়েছে।`
          : `${req.employeeName}'s meal request marked as ${nextStatus}.`
      );
      setSelectedId(null);
      onUpdated();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto sidebar-scroll max-w-full w-fit">
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setStatusFilter(t.key);
              setSelectedId(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              statusFilter === t.key
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {isBn ? t.bn : t.en} ({counts[t.key]})
          </button>
        ))}
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-sm text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-sm text-rose-800 dark:text-rose-300 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5 items-start">
        <div className="md:col-span-5 lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isBn ? 'নাম, আইডি বা ফোন খুঁজুন...' : 'Search name, ID, phone...'}
                className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {isBn ? 'এই ক্যাটাগরিতে কোনো মিল আবেদন নেই।' : 'No meal requests in this status.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[600px] overflow-y-auto sidebar-scroll">
              {filtered.map((r) => {
                const isActive = selected?.id === r.id;
                const meals = [
                  r.breakfast ? 'B' : null,
                  r.lunch ? 'L' : null,
                  r.dinner ? 'D' : null,
                ]
                  .filter(Boolean)
                  .join('·');
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    className={`w-full px-3.5 py-2.5 text-left transition-colors flex items-center gap-3 ${
                      isActive
                        ? 'bg-blue-50/90 dark:bg-blue-950/50 border-l-4 border-l-blue-600'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border-l-4 border-l-transparent'
                    }`}
                  >
                    {r.photoData ? (
                      <img
                        src={r.photoData}
                        alt={r.employeeName}
                        className="w-10 h-10 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-xl bg-blue-600/15 text-[#0A3B7A] dark:text-sky-300 flex items-center justify-center text-xs font-bold shrink-0">
                        {r.employeeName
                          .split(' ')
                          .filter(Boolean)
                          .map((p) => p[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase() || 'MR'}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {r.employeeName}
                        </p>
                        <span className="text-[11px] font-bold font-mono text-emerald-700 dark:text-emerald-300 shrink-0">
                          {formatAed(r.totalAmountAed)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
                        {r.staffId} · {meals || '—'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {r.otherLocation || r.location} · {r.startDate}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="md:col-span-7 lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          {!selected ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {isBn
                ? 'বাম পাশের তালিকা থেকে একটি আবেদন নির্বাচন করুন।'
                : 'Select a meal request from the list to review and approve.'}
            </div>
          ) : (
            <div className="p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  {selected.photoData ? (
                    <img
                      src={selected.photoData}
                      alt={selected.employeeName}
                      className="w-14 h-14 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-2xl bg-[#0057C2] text-white flex items-center justify-center text-lg font-bold shrink-0">
                      {selected.employeeName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                      {selected.employeeName}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      Staff ID: {selected.staffId} · Ref: {selected.id}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${STATUS_BADGE[selected.status]}`}
                >
                  {selected.status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#0057C2] shrink-0" />
                  <span className="text-slate-900 dark:text-slate-100 font-medium">{selected.phone}</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-[#0057C2] shrink-0" />
                  <span className="text-slate-900 dark:text-slate-100 font-medium truncate">
                    {selected.location}
                    {selected.otherLocation ? ` · ${selected.otherLocation}` : ''}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-[#0057C2] shrink-0" />
                  <span className="text-slate-900 dark:text-slate-100 font-medium truncate">
                    {selected.buildingFlat} · Room {selected.roomNumber}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-[#0057C2] shrink-0" />
                  <span className="text-slate-900 dark:text-slate-100 font-mono font-medium">
                    {selected.startDate}
                    {selected.endDate ? ` → ${selected.endDate}` : ''}
                  </span>
                </div>
                {(selected.emiratesId || selected.companyName) && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center gap-2.5 sm:col-span-2">
                    <IdCard className="w-4 h-4 text-[#0057C2] shrink-0" />
                    <span className="text-slate-900 dark:text-slate-100 font-medium truncate">
                      {selected.emiratesId ? `EID: ${selected.emiratesId}` : ''}
                      {selected.emiratesId && selected.companyName ? ' · ' : ''}
                      {selected.companyName ? `Company: ${selected.companyName}` : ''}
                    </span>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-800/60 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0A3B7A] dark:text-sky-200">
                  <Utensils className="w-4 h-4" />
                  <span>
                    {[
                      selected.breakfast ? `Breakfast (${formatAed(selected.breakfastPriceAed)})` : null,
                      selected.lunch ? `Lunch (${formatAed(selected.lunchPriceAed)})` : null,
                      selected.dinner ? `Dinner (${formatAed(selected.dinnerPriceAed)})` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'No meals'}
                  </span>
                </div>
                <span className="text-lg font-extrabold font-mono text-emerald-700 dark:text-emerald-300">
                  {formatAed(selected.totalAmountAed)}
                </span>
              </div>

              {(selected.emiratesIdFrontData || selected.emiratesIdBackData) && (
                <div className="grid grid-cols-2 gap-3">
                  {selected.emiratesIdFrontData && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewImg({ label: 'Emirates ID Front', src: selected.emiratesIdFrontData! })
                      }
                      className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 text-left hover:border-blue-400"
                    >
                      <img
                        src={selected.emiratesIdFrontData}
                        alt="Emirates ID Front"
                        className="w-full h-28 object-cover"
                      />
                      <span className="block px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Emirates ID Front
                      </span>
                    </button>
                  )}
                  {selected.emiratesIdBackData && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewImg({ label: 'Emirates ID Back', src: selected.emiratesIdBackData! })
                      }
                      className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 text-left hover:border-blue-400"
                    >
                      <img
                        src={selected.emiratesIdBackData}
                        alt="Emirates ID Back"
                        className="w-full h-28 object-cover"
                      />
                      <span className="block px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Emirates ID Back
                      </span>
                    </button>
                  )}
                </div>
              )}

              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {isBn ? 'অ্যাডমিন নোট (ঐচ্ছিক)' : 'Admin Notes (Optional)'}
                </span>
                <textarea
                  rows={2}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder={isBn ? 'অনুমোদন বা বাতিলের নোট লিখুন...' : 'Write approval or rejection note...'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                />
              </label>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void applyDecision(selected, 'approved')}
                  className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold"
                >
                  <Check className="w-4 h-4" />
                  {isBn ? 'অনুমোদন করুন' : 'Approve'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void applyDecision(selected, 'completed')}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#0057C2] hover:bg-[#00449E] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isBn ? 'সম্পন্ন' : 'Mark Completed'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void applyDecision(selected, 'rejected')}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold"
                >
                  <X className="w-4 h-4" />
                  {isBn ? 'বাতিল করুন' : 'Reject'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {previewImg && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewImg(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <p className="text-sm font-bold text-slate-900 dark:text-white">{previewImg.label}</p>
              <button
                type="button"
                onClick={() => setPreviewImg(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={previewImg.src} alt={previewImg.label} className="w-full max-h-[75vh] object-contain bg-slate-950" />
          </div>
        </div>
      )}
    </div>
  );
}
