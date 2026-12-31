import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Coffee,
  Download,
  FileSpreadsheet,
  FileText,
  IdCard,
  MessageSquareWarning,
  Moon,
  Phone,
  Printer,
  Search,
  Sun,
  UserCheck,
  Users,
  Utensils,
} from 'lucide-react';
import { WorkerPortalLang, getWorkerTranslations } from '../lib/workerPortalI18n';
import { getWorkerSelfServiceStrings } from '../lib/workerSelfServiceI18n';
import {
  lookupWorkerMealPickups,
  lookupWorkerSelfInfo,
  WorkerMealPickupResult,
  WorkerSelfInfoResult,
} from '../services/workerSelfLookupService';
import { MealLog, MealRequest, WorkerPortalRequest } from '../types/catering';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatMealNames(
  req: { breakfast?: boolean; lunch?: boolean; dinner?: boolean },
  lang: WorkerPortalLang
): string {
  const t = getWorkerTranslations(lang);
  return (
    [
      req.breakfast ? t.meals.breakfast : null,
      req.lunch ? t.meals.lunch : null,
      req.dinner ? t.meals.dinner : null,
    ]
      .filter(Boolean)
      .join(', ') || '-'
  );
}

function statusPillClass(status: string): string {
  switch (status) {
    case 'approved':
    case 'completed':
    case 'resolved':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'rejected':
    case 'suspended':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-amber-50 text-amber-800 border-amber-200';
  }
}

interface WorkerMyInfoPanelProps {
  lang: WorkerPortalLang;
  brandName: string;
  currency?: string;
  onOpenMealForm: () => void;
}

export const WorkerMyInfoPanel = React.memo(function WorkerMyInfoPanel({
  lang,
  brandName,
  currency = 'AED',
  onOpenMealForm,
}: WorkerMyInfoPanelProps) {
  const t = getWorkerTranslations(lang);
  const s = getWorkerSelfServiceStrings(lang).myInfo;

  const [staffId, setStaffId] = useState('');
  const [phoneFilter, setPhoneFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<WorkerSelfInfoResult | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!staffId.trim()) {
      setError(s.errStaffId);
      return;
    }
    setLoading(true);
    try {
      const data = await lookupWorkerSelfInfo(staffId, phoneFilter);
      setResult(data);
    } finally {
      setLoading(false);
    }
  };

  const primaryReq: MealRequest | null = result?.mealRequests[0] || null;
  const profile = result?.workerProfile || null;
  const hasAnyData = Boolean(
    result && (profile || result.mealRequests.length > 0 || result.portalRequests.length > 0)
  );

  const buildTextSummary = (): string => {
    if (!result) return '';
    const lines: string[] = [
      `${brandName} - ${s.title}`,
      '========================================',
      `${s.staffId}: ${profile?.employeeId || primaryReq?.staffId || result.staffId}`,
      `${s.name}: ${profile?.fullName || primaryReq?.employeeName || '-'}`,
      `${s.phone}: ${profile?.phone || primaryReq?.phone || '-'}`,
    ];
    if (profile?.nationality || primaryReq?.nationality) {
      lines.push(`${s.nationality}: ${profile?.nationality || primaryReq?.nationality}`);
    }
    if (primaryReq?.emiratesId) {
      lines.push(`${s.emiratesId}: ${primaryReq.emiratesId}`);
    }
    if (profile?.companyName || primaryReq?.companyName) {
      lines.push(`${s.company}: ${profile?.companyName || primaryReq?.companyName}`);
    }
    if (primaryReq?.location) {
      lines.push(
        `${s.location}: ${primaryReq.location}${primaryReq.otherLocation ? ` (${primaryReq.otherLocation})` : ''}`
      );
    }
    if (profile?.villaNumber || primaryReq?.buildingFlat || profile?.roomNumber || primaryReq?.roomNumber) {
      lines.push(
        `${s.buildingRoom}: ${profile?.villaNumber || primaryReq?.buildingFlat || '-'} / ${profile?.roomNumber || primaryReq?.roomNumber || '-'}`
      );
    }
    if (profile?.activePackageName) {
      lines.push(`${s.packagePlan}: ${profile.activePackageName} (${profile.subscriptionStatus})`);
    }
    if (result.mealRequests.length > 0) {
      lines.push('', `--- ${s.mealRequestsTitle} ---`);
      result.mealRequests.forEach((r, idx) => {
        lines.push(
          `${idx + 1}. [${r.status.toUpperCase()}] ${r.startDate}${r.endDate ? ` -> ${r.endDate}` : ''} | ${formatMealNames(r, lang)} | ${currency} ${Number(r.totalAmountAed || 0).toFixed(2)} | Ref: ${r.id}`
        );
      });
    }
    if (result.portalRequests.length > 0) {
      lines.push('', `--- ${s.portalRequestsTitle} ---`);
      result.portalRequests.forEach((r, idx) => {
        const typeLabel =
          r.type === 'pause_meal'
            ? s.typePause
            : r.type === 'restart_meal'
              ? s.typeRestart
              : s.typeComplaint;
        lines.push(
          `${idx + 1}. ${typeLabel} [${r.status.toUpperCase()}] ${r.effectiveDate || r.submittedDate} | Ref: ${r.id}`
        );
      });
    }
    return lines.join('\n');
  };

  const handleDownloadTxt = () => {
    if (!result) return;
    const safeId = (result.staffId || 'worker').replace(/[^a-zA-Z0-9_-]/g, '_');
    triggerDownload(
      `mesapro-info-${safeId}.txt`,
      buildTextSummary(),
      'text/plain;charset=utf-8'
    );
  };

  const handleDownloadCsv = () => {
    if (!result) return;
    const safeId = (result.staffId || 'worker').replace(/[^a-zA-Z0-9_-]/g, '_');
    const headers = [
      'Type',
      'Ref ID',
      'Name',
      'Staff ID',
      'Phone',
      'Location',
      'Building / Room',
      'Meals',
      'Start / Effective Date',
      'End Date',
      `Total (${currency})`,
      'Status',
    ];
    const rows: unknown[][] = [];
    for (const r of result.mealRequests) {
      rows.push([
        'Meal Request',
        r.id,
        r.employeeName,
        r.staffId,
        r.phone,
        r.otherLocation ? `${r.location} (${r.otherLocation})` : r.location,
        `${r.buildingFlat} / ${r.roomNumber}`,
        formatMealNames(r, lang),
        r.startDate,
        r.endDate || '',
        Number(r.totalAmountAed || 0).toFixed(2),
        r.status,
      ]);
    }
    for (const r of result.portalRequests) {
      rows.push([
        r.type,
        r.id,
        r.employeeName,
        r.staffId,
        r.phone,
        '',
        '',
        formatMealNames(r, lang),
        r.effectiveDate || r.submittedDate,
        r.returnDate || '',
        '',
        r.status,
      ]);
    }
    if (rows.length === 0 && profile) {
      rows.push([
        'Worker Profile',
        profile.id,
        profile.fullName,
        profile.employeeId,
        profile.phone,
        profile.projectName || '',
        `${profile.villaNumber} / ${profile.roomNumber}`,
        profile.activePackageName || '',
        profile.subscriptionStartDate || profile.joiningDate,
        profile.subscriptionEndDate || '',
        Number(profile.totalPaidAed || 0).toFixed(2),
        profile.applicationStatus,
      ]);
    }
    const csv =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    triggerDownload(
      `mesapro-info-${safeId}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
  };

  const portalTypeLabel = (type: WorkerPortalRequest['type']) =>
    type === 'pause_meal'
      ? s.typePause
      : type === 'restart_meal'
        ? s.typeRestart
        : s.typeComplaint;

  return (
    <div className="w-full bg-white rounded-2xl shadow-lg border border-slate-200/80 overflow-hidden mt-1">
      <div className="bg-gradient-to-r from-[#0A3B7A] to-[#0284C7] px-4 sm:px-6 py-4 text-white flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
          <Download className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-extrabold leading-tight">{s.title}</h1>
          <p className="text-[11px] sm:text-xs text-white/90 mt-0.5">{s.subtitle}</p>
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-5">
        {/* Search Form */}
        <form onSubmit={(e) => void handleSearch(e)} noValidate className="no-print space-y-3">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1">
                <IdCard className="w-3.5 h-3.5 text-[#0A3B7A]" />
                {s.staffIdLabel} <span className="text-rose-600">*</span>
              </span>
              <input
                type="text"
                dir="ltr"
                value={staffId}
                onChange={(e) => {
                  setStaffId(e.target.value);
                  if (error) setError('');
                }}
                placeholder={s.staffIdPlaceholder}
                className="w-full h-11 px-3 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[#0284C7]/30 focus:border-[#0284C7]"
              />
            </label>

            <label className="block">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1">
                <Phone className="w-3.5 h-3.5 text-[#0A3B7A]" />
                {s.phoneOptionalLabel}
              </span>
              <input
                type="tel"
                dir="ltr"
                value={phoneFilter}
                onChange={(e) => setPhoneFilter(e.target.value)}
                placeholder={s.phonePlaceholder}
                className="w-full h-11 px-3 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-[#0284C7]/30 focus:border-[#0284C7]"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto h-11 px-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0057C2] hover:bg-[#00449E] text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            {loading ? s.searching : s.searchBtn}
          </button>
        </form>

        {/* Results */}
        {result && !hasAnyData && (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-200/80 text-slate-600 flex items-center justify-center mx-auto">
              <FileText className="w-6 h-6" />
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              {s.noDataTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              {s.noDataDesc}
            </p>
            <button
              type="button"
              onClick={onOpenMealForm}
              className="mt-1 h-10 px-5 inline-flex items-center gap-2 rounded-xl bg-[#0057C2] hover:bg-[#00449E] text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              <Utensils className="w-4 h-4" />
              {s.goToMealForm}
            </button>
          </div>
        )}

        {result && hasAnyData && (
          <div className="space-y-4">
            <p className="text-[11px] font-medium text-slate-500">
              {result.source === 'cloud_and_device' ? s.cloudSyncedNote : s.deviceOnlyNote}
            </p>

            {/* Download Action Buttons */}
            <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="h-11 px-4 rounded-xl bg-[#0A3B7A] hover:bg-[#082E5F] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <FileText className="w-4 h-4 shrink-0" />
                {s.downloadTxt}
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                {s.downloadCsv}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="h-11 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 shrink-0" />
                {s.printPdf}
              </button>
            </div>

            {/* Profile Card */}
            <div className="rounded-2xl border border-[#C8E0FA] bg-[#F5F9FF] p-4 space-y-3">
              <div className="flex items-center gap-3">
                {primaryReq?.photoData ? (
                  <img
                    src={primaryReq.photoData}
                    alt={primaryReq.employeeName}
                    className="w-14 h-14 rounded-xl object-cover border-2 border-white shadow-sm shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-[#DFEEFF] text-[#0A3B7A] flex items-center justify-center shrink-0">
                    <IdCard className="w-6 h-6" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#0057C2]">
                    {s.profileTitle}
                  </p>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                    {profile?.fullName || primaryReq?.employeeName || result.portalRequests[0]?.employeeName}
                  </h2>
                  <p className="text-xs font-mono text-slate-600" dir="ltr">
                    ID: {profile?.employeeId || primaryReq?.staffId || result.staffId}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm pt-2 border-t border-[#D4E6FA]">
                {[
                  [s.phone, profile?.phone || primaryReq?.phone || result.portalRequests[0]?.phone, true],
                  [s.nationality, profile?.nationality || primaryReq?.nationality, false],
                  [s.emiratesId, primaryReq?.emiratesId, true],
                  [s.company, profile?.companyName || primaryReq?.companyName, false],
                  [
                    s.location,
                    primaryReq?.location
                      ? `${primaryReq.location}${primaryReq.otherLocation ? ` (${primaryReq.otherLocation})` : ''}`
                      : profile?.projectName,
                    false,
                  ],
                  [
                    s.buildingRoom,
                    profile?.villaNumber || primaryReq?.buildingFlat
                      ? `${profile?.villaNumber || primaryReq?.buildingFlat} / ${profile?.roomNumber || primaryReq?.roomNumber || '-'}`
                      : undefined,
                    false,
                  ],
                  [s.packagePlan, profile?.activePackageName, false],
                ]
                  .filter(([, val]) => Boolean(val))
                  .map(([label, val, isLtr]) => (
                    <div key={String(label)} className="flex items-center justify-between gap-2 bg-white/90 rounded-lg px-3 py-2 border border-slate-200/70">
                      <span className="text-slate-500 text-xs">{String(label)}</span>
                      <span
                        dir={isLtr ? 'ltr' : 'auto'}
                        className="font-bold text-slate-900 text-right truncate"
                      >
                        {String(val)}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Meal Requests List */}
            {result.mealRequests.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {s.mealRequestsTitle} ({result.mealRequests.length})
                </h3>
                <div className="space-y-2">
                  {result.mealRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-slate-500 truncate" dir="ltr">
                          {req.id}
                        </span>
                        <span
                          className={`text-[10.5px] font-bold uppercase px-2.5 py-0.5 rounded-full border shrink-0 ${statusPillClass(req.status)}`}
                        >
                          {req.status}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-xs">
                        <div>
                          <span className="text-slate-500">{s.dates}: </span>
                          <span className="font-semibold text-slate-900 font-mono" dir="ltr">
                            {req.startDate}
                            {req.endDate ? ` → ${req.endDate}` : ''}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500">{s.meals}: </span>
                          <span className="font-semibold text-slate-900">
                            {formatMealNames(req, lang)}
                          </span>
                        </div>
                        <div className="sm:text-right">
                          <span className="text-slate-500">{s.totalAmount}: </span>
                          <span className="font-extrabold font-mono text-[#0A3B7A]" dir="ltr">
                            {currency} {Number(req.totalAmountAed || 0).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Portal Requests List */}
            {result.portalRequests.length > 0 && (
              <div className="space-y-2.5">
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {s.portalRequestsTitle} ({result.portalRequests.length})
                </h3>
                <div className="space-y-2">
                  {result.portalRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900">
                          {portalTypeLabel(req.type)}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono" dir="ltr">
                          {req.effectiveDate || req.submittedDate} · {req.id}
                        </p>
                      </div>
                      <span
                        className={`text-[10.5px] font-bold uppercase px-2.5 py-0.5 rounded-full border shrink-0 ${statusPillClass(req.status)}`}
                      >
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Keep TS happy with unused import reference check */}
            <span className="sr-only">{t.meals.breakfast}</span>
          </div>
        )}
      </div>
    </div>
  );
});

interface WorkerMealPickupPanelProps {
  lang: WorkerPortalLang;
  onOpenComplaint: () => void;
}

export const WorkerMealPickupPanel = React.memo(function WorkerMealPickupPanel({
  lang,
  onOpenComplaint,
}: WorkerMealPickupPanelProps) {
  const t = getWorkerTranslations(lang);
  const s = getWorkerSelfServiceStrings(lang).pickup;

  const [staffId, setStaffId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'others'>('all');
  const [result, setResult] = useState<WorkerMealPickupResult | null>(null);

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!staffId.trim()) {
      setError(s.errStaffId);
      return;
    }
    setLoading(true);
    try {
      const data = await lookupWorkerMealPickups(staffId);
      setResult(data);
      setFilterMode('all');
    } finally {
      setLoading(false);
    }
  };

  const logs = result?.logs || [];
  const proxyCount = logs.filter((l) => Boolean(l.collectedByName)).length;
  const selfCount = logs.length - proxyCount;
  const visibleLogs =
    filterMode === 'others' ? logs.filter((l) => Boolean(l.collectedByName)) : logs;

  const mealMeta = (mealType: MealLog['mealType']) => {
    if (mealType === 'breakfast') {
      return { label: t.meals.breakfast, icon: Coffee, badge: 'bg-amber-50 text-amber-800 border-amber-200' };
    }
    if (mealType === 'lunch') {
      return { label: t.meals.lunch, icon: Sun, badge: 'bg-sky-50 text-sky-800 border-sky-200' };
    }
    return { label: t.meals.dinner, icon: Moon, badge: 'bg-indigo-50 text-indigo-800 border-indigo-200' };
  };

  return (
    <div className="w-full bg-white rounded-2xl shadow-lg border border-slate-200/80 overflow-hidden mt-1">
      <div className="bg-gradient-to-r from-[#0F766E] to-[#0D9488] px-4 sm:px-6 py-4 text-white flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
          <ClipboardCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-extrabold leading-tight">{s.title}</h1>
          <p className="text-[11px] sm:text-xs text-white/90 mt-0.5">{s.subtitle}</p>
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-5">
        <form onSubmit={(e) => void handleCheck(e)} noValidate className="space-y-3">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          <div className="flex flex-col sm:flex-row gap-2.5 sm:items-end">
            <label className="block flex-1">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1">
                <IdCard className="w-3.5 h-3.5 text-[#0F766E]" />
                {s.staffIdLabel} <span className="text-rose-600">*</span>
              </span>
              <input
                type="text"
                dir="ltr"
                value={staffId}
                onChange={(e) => {
                  setStaffId(e.target.value);
                  if (error) setError('');
                }}
                placeholder={s.staffIdPlaceholder}
                className="w-full h-11 px-3 text-sm font-mono bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="h-11 px-6 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-60 cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4" />
              {loading ? s.checking : s.checkBtn}
            </button>
          </div>
        </form>

        {result && logs.length === 0 && (
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center mx-auto">
              <ClipboardCheck className="w-6 h-6" />
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              {s.noRecordsTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
              {s.noRecordsDesc}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              {s.noRecordsHint}
            </p>
            <button
              type="button"
              onClick={onOpenComplaint}
              className="mt-1 h-10 px-5 inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              <MessageSquareWarning className="w-4 h-4" />
              {s.reportIssueBtn}
            </button>
          </div>
        )}

        {result && logs.length > 0 && (
          <div className="space-y-4">
            <p className="text-[11px] font-medium text-slate-500">
              {result.source === 'cloud_and_device' ? s.cloudSyncedNote : s.deviceOnlyNote}
            </p>

            {/* Summary KPIs */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                <p className="text-[10.5px] sm:text-xs font-semibold text-slate-500">
                  {s.totalMeals}
                </p>
                <p className="text-lg sm:text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-0.5">
                  {logs.length}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-center">
                <p className="text-[10.5px] sm:text-xs font-semibold text-emerald-700">
                  {s.byYou}
                </p>
                <p className="text-lg sm:text-2xl font-extrabold font-mono tabular-nums text-emerald-700 mt-0.5">
                  {selfCount}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-center">
                <p className="text-[10.5px] sm:text-xs font-semibold text-amber-800">
                  {s.byOthers}
                </p>
                <p className="text-lg sm:text-2xl font-extrabold font-mono tabular-nums text-amber-700 mt-0.5">
                  {proxyCount}
                </p>
              </div>
            </div>

            {/* Filter */}
            {proxyCount > 0 && (
              <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setFilterMode('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    filterMode === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {s.filterAll} ({logs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMode('others')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    filterMode === 'others'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-amber-800 hover:text-amber-900'
                  }`}
                >
                  {s.filterOthers} ({proxyCount})
                </button>
              </div>
            )}

            {/* Pickup Log Cards */}
            <div className="space-y-2.5">
              {visibleLogs.map((log) => {
                const isProxy = Boolean(log.collectedByName);
                const meta = mealMeta(log.mealType);
                const MealIcon = meta.icon;
                return (
                  <div
                    key={log.id}
                    className={`rounded-2xl border-2 p-3.5 space-y-2.5 ${
                      isProxy
                        ? 'border-amber-300 bg-amber-50/60'
                        : 'border-emerald-200 bg-emerald-50/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold ${meta.badge}`}
                      >
                        <MealIcon className="w-3.5 h-3.5" />
                        {meta.label}
                      </span>
                      <span className="text-xs font-mono font-bold text-slate-700" dir="ltr">
                        {log.dateKey}
                      </span>
                    </div>

                    <div
                      className={`rounded-xl px-3 py-2 flex items-center gap-2.5 ${
                        isProxy
                          ? 'bg-amber-100/90 text-amber-950'
                          : 'bg-emerald-100/80 text-emerald-950'
                      }`}
                    >
                      {isProxy ? (
                        <Users className="w-4 h-4 text-amber-700 shrink-0" />
                      ) : (
                        <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1 text-xs sm:text-sm">
                        <p className="font-extrabold leading-tight">
                          {isProxy ? s.proxyBadge : s.selfBadge}
                        </p>
                        <p className="text-xs mt-0.5 font-medium">
                          {s.collectedByPrefix}{' '}
                          <span className="font-bold">
                            {isProxy
                              ? `${log.collectedByName}${log.collectedByEmployeeId ? ` (ID: ${log.collectedByEmployeeId})` : ''}`
                              : log.workerName}
                          </span>
                        </p>
                      </div>
                      {isProxy ? (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 px-0.5 flex-wrap">
                      <span>
                        {s.servedByPrefix}{' '}
                        <span className="font-semibold text-slate-800">
                          {log.servedByName || 'Kitchen Staff'}
                        </span>
                      </span>
                      <span className="font-semibold">
                        {log.method === 'qr_scan' ? s.methodQr : s.methodManual}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={onOpenComplaint}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:underline cursor-pointer"
              >
                <MessageSquareWarning className="w-3.5 h-3.5" />
                {s.reportIssueBtn}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
