import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  FileText,
  MapPin,
  MessageSquareWarning,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Save,
  ScrollText,
  Search,
  Settings,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { exportToExcel } from '../lib/exportUtils';
import { parseFriendlyError } from '../lib/firebase';
import { todayKey } from '../lib/imageUtils';
import {
  clearPublicSiteBaseUrl,
  getAdminPortalUrl,
  getPublicSiteBaseUrl,
  getWorkerFormUrl,
  savePublicSiteBaseUrl,
} from '../lib/publicUrls';
import {
  calculateMealTotal,
  deleteMealRequest,
  saveKitchenConfig,
  subscribeMealRequests,
  updateMealRequest,
  writeCachedKitchenConfig,
} from '../services/kitchenRequestService';
import { subscribeWorkerPortalRequests } from '../services/workerPortalService';
import {
  getPendingIdSet,
  mergeMealRequestsWithQueue,
  mergePortalRequestsWithQueue,
  readCachedMealRequests,
  readCachedPortalRequests,
  subscribeOfflineState,
  writeCachedMealRequests,
  writeCachedPortalRequests,
} from '../services/offlineSyncService';
import {
  DEFAULT_KITCHEN_RULES_TEXT,
  DEFAULT_KITCHEN_RULES_TITLE,
  KitchenConfig,
  MealRequest,
  MealRequestStatus,
  MealRequestType,
  NATIONALITY_OPTIONS,
  STARTER_BUILDING_OPTIONS,
  STARTER_ROOM_OPTIONS,
  STARTER_WORK_LOCATIONS,
  WorkerPortalRequest,
} from '../types/catering';
import { KitchenMealRequestForm } from './KitchenMealRequestForm';
import { QrDisplay } from './QrDisplay';
import { WorkerPortalRequestsPanel } from './WorkerPortalRequestsPanel';

interface MealRequestsAdminPageProps {
  config: KitchenConfig | null;
  isAdmin: boolean;
  canManage: boolean;
  isLocalMode?: boolean;
  onConfigSaved: (next: KitchenConfig) => void;
  onOpenPublicForm: () => void;
  embedded?: boolean;
}

const STATUS_STYLE: Record<MealRequestStatus, string> = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  approved: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  completed: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300',
  rejected: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
};

function makeDraftConfig(config: KitchenConfig | null): KitchenConfig {
  if (config) {
    return {
      ...config,
      workLocations:
        config.workLocations.length > 0
          ? [...config.workLocations]
          : [...STARTER_WORK_LOCATIONS],
      buildingOptions:
        config.buildingOptions && config.buildingOptions.length > 0
          ? [...config.buildingOptions]
          : [...STARTER_BUILDING_OPTIONS],
      roomOptions:
        config.roomOptions && config.roomOptions.length > 0
          ? [...config.roomOptions]
          : [...STARTER_ROOM_OPTIONS],
      rulesEnabled: config.rulesEnabled !== false,
      rulesTitle: config.rulesTitle || DEFAULT_KITCHEN_RULES_TITLE,
      rulesText: config.rulesText?.trim() ? config.rulesText : DEFAULT_KITCHEN_RULES_TEXT,
    };
  }
  return {
    companyName: 'AL WAFA STER',
    companySubtitle: 'Cleaning & Security Services LLC',
    tagline: 'Together for a Healthier Workplace',
    formTitle: 'Kitchen Meal Request Form',
    currency: 'AED',
    breakfastPriceAed: 0,
    lunchPriceAed: 0,
    dinnerPriceAed: 0,
    workLocations: [...STARTER_WORK_LOCATIONS],
    buildingOptions: [...STARTER_BUILDING_OPTIONS],
    roomOptions: [...STARTER_ROOM_OPTIONS],
    rulesEnabled: true,
    rulesTitle: DEFAULT_KITCHEN_RULES_TITLE,
    rulesText: DEFAULT_KITCHEN_RULES_TEXT,
    formEnabled: true,
    declarationText:
      'I hereby request to start taking meals from the kitchen from the above date.',
  };
}

export function MealRequestsAdminPage({
  config,
  isAdmin,
  canManage,
  isLocalMode = false,
  onConfigSaved,
  onOpenPublicForm,
  embedded = false,
}: MealRequestsAdminPageProps) {
  const [subTab, setSubTab] = useState<'form' | 'applications' | 'portal' | 'settings'>(
    embedded ? 'form' : 'applications'
  );
  const [requests, setRequests] = useState<MealRequest[]>(() =>
    mergeMealRequestsWithQueue(readCachedMealRequests())
  );
  const [loadingReqs, setLoadingReqs] = useState(
    () => mergeMealRequestsWithQueue(readCachedMealRequests()).length === 0
  );
  const [portalRequests, setPortalRequests] = useState<WorkerPortalRequest[]>(() =>
    mergePortalRequestsWithQueue(readCachedPortalRequests())
  );
  const [loadingPortalReqs, setLoadingPortalReqs] = useState(
    () => mergePortalRequestsWithQueue(readCachedPortalRequests()).length === 0
  );
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => getPendingIdSet());
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | MealRequestStatus>('all');

  // Share QR (always targets the live public Netlify URL, never the private preview link)
  const [copiedLink, setCopiedLink] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [publicSiteUrl, setPublicSiteUrl] = useState<string>(() => getPublicSiteBaseUrl());
  const [siteUrlInput, setSiteUrlInput] = useState<string>(() => getPublicSiteBaseUrl());
  const [siteUrlSaved, setSiteUrlSaved] = useState(false);
  const formUrl = getWorkerFormUrl(publicSiteUrl);
  const adminUrl = getAdminPortalUrl(publicSiteUrl);

  const handleSaveSiteUrl = () => {
    const saved = savePublicSiteBaseUrl(siteUrlInput);
    if (!saved) {
      setError('Please enter a valid website URL (e.g. https://regal-pegasus-589cfb.netlify.app).');
      return;
    }
    setError('');
    setPublicSiteUrl(saved);
    setSiteUrlInput(saved);
    setSiteUrlSaved(true);
    window.setTimeout(() => setSiteUrlSaved(false), 1800);
  };

  const handleResetSiteUrl = () => {
    const next = clearPublicSiteBaseUrl();
    setPublicSiteUrl(next);
    setSiteUrlInput(next);
    setSiteUrlSaved(false);
  };

  // Admin Settings Draft
  const [draft, setDraft] = useState<KitchenConfig>(() => makeDraftConfig(config));
  const [dirty, setDirty] = useState(!config);
  const [savingConfig, setSavingConfig] = useState(false);
  const [newLoc, setNewLoc] = useState('');
  const [newBuilding, setNewBuilding] = useState('');
  const [newRoom, setNewRoom] = useState('');
  const [editingLocIdx, setEditingLocIdx] = useState<number | null>(null);
  const [editingLocVal, setEditingLocVal] = useState('');

  // Edit Application Modal
  const [editingReq, setEditingReq] = useState<MealRequest | null>(null);
  const [editForm, setEditForm] = useState<{
    employeeName: string;
    nationality: string;
    phone: string;
    staffId: string;
    emiratesId: string;
    companyName: string;
    location: string;
    otherLocation: string;
    buildingFlat: string;
    roomNumber: string;
    startDate: string;
    endDate: string;
    requestType: MealRequestType;
    otherRequestDetails: string;
    breakfast: boolean;
    lunch: boolean;
    dinner: boolean;
    breakfastPriceAed: number;
    lunchPriceAed: number;
    dinnerPriceAed: number;
    status: MealRequestStatus;
    adminNotes: string;
  } | null>(null);
  const [savingReq, setSavingReq] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (isLocalMode) {
      setLoadingReqs(false);
      return;
    }
    let unsub: (() => void) | undefined;
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isOffline) setLoadingReqs(false);
    const safety = window.setTimeout(() => setLoadingReqs(false), 1500);
    const attach = () => {
      unsub = subscribeMealRequests(
        (items) => {
          window.clearTimeout(safety);
          setRequests(items);
          setLoadingReqs(false);
        },
        (err) => {
          window.clearTimeout(safety);
          if (typeof navigator === 'undefined' || navigator.onLine) {
            setError(parseFriendlyError(err));
          }
          setLoadingReqs(false);
        }
      );
    };
    if (embedded && subTab === 'form') {
      const t = window.setTimeout(attach, 250);
      return () => {
        window.clearTimeout(safety);
        window.clearTimeout(t);
        if (unsub) unsub();
      };
    }
    attach();
    return () => {
      window.clearTimeout(safety);
      if (unsub) unsub();
    };
  }, [embedded, isLocalMode]);

  useEffect(() => {
    if (isLocalMode) {
      setLoadingPortalReqs(false);
      return;
    }
    let unsub: (() => void) | undefined;
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isOffline) setLoadingPortalReqs(false);
    const safety = window.setTimeout(() => setLoadingPortalReqs(false), 1500);
    const attach = () => {
      unsub = subscribeWorkerPortalRequests(
        (items) => {
          window.clearTimeout(safety);
          setPortalRequests(items);
          setLoadingPortalReqs(false);
        },
        () => {
          window.clearTimeout(safety);
          setLoadingPortalReqs(false);
        }
      );
    };
    if (embedded && subTab === 'form') {
      const t = window.setTimeout(attach, 350);
      return () => {
        window.clearTimeout(safety);
        window.clearTimeout(t);
        if (unsub) unsub();
      };
    }
    attach();
    return () => {
      window.clearTimeout(safety);
      if (unsub) unsub();
    };
  }, [embedded, isLocalMode]);

  useEffect(() => {
    return subscribeOfflineState(() => {
      setPendingIds(getPendingIdSet());
      setRequests(mergeMealRequestsWithQueue(readCachedMealRequests()));
      setPortalRequests(mergePortalRequestsWithQueue(readCachedPortalRequests()));
    });
  }, []);

  const hadConfigRef = React.useRef(Boolean(config));
  useEffect(() => {
    if (config && !hadConfigRef.current) {
      hadConfigRef.current = true;
      setDraft(makeDraftConfig(config));
      setDirty(false);
      return;
    }
    if (!dirty) {
      setDraft(makeDraftConfig(config));
    }
  }, [config, dirty]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(''), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const currency = config?.currency || draft.currency || 'AED';

  const allLocationsForFilter = useMemo(() => {
    const set = new Set<string>();
    (config?.workLocations || []).forEach((l) => set.add(l));
    requests.forEach((r) => {
      if (r.location) set.add(r.location);
    });
    return Array.from(set);
  }, [config, requests]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (locationFilter !== 'all' && r.location !== locationFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (q) {
        const match =
          r.employeeName.toLowerCase().includes(q) ||
          (r.nationality || '').toLowerCase().includes(q) ||
          r.staffId.toLowerCase().includes(q) ||
          (r.emiratesId || '').toLowerCase().includes(q) ||
          (r.companyName || '').toLowerCase().includes(q) ||
          r.phone.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [requests, search, locationFilter, statusFilter]);

  const stats = useMemo(() => {
    const pending = requests.filter((r) => r.status === 'pending').length;
    const approved = requests.filter((r) => r.status === 'approved' || r.status === 'completed').length;
    const totalAed = requests.reduce((sum, r) => sum + Number(r.totalAmountAed || 0), 0);
    return { total: requests.length, pending, approved, totalAed };
  }, [requests]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(formUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportExcel = () => {
    exportToExcel(
      `al-wafa-meal-requests-${todayKey()}.xlsx`,
      'Meal Requests',
      [
        'Reference ID',
        'Employee Name',
        'Nationality',
        'Staff ID',
        'Emirates ID',
        'Company Name',
        'Phone Number',
        'Work Location',
        'Project Name',
        'Building / Flat',
        'Room Number',
        'Start Date',
        'End Date',
        'Request Type',
        'Breakfast',
        'Lunch',
        'Dinner',
        `Breakfast Price (${currency})`,
        `Lunch Price (${currency})`,
        `Dinner Price (${currency})`,
        `Total Amount (${currency})`,
        'Status',
        'Submitted Date',
        'Admin Notes',
      ],
      filteredRequests.map((r) => [
        r.id,
        r.employeeName,
        r.nationality || '',
        r.staffId,
        r.emiratesId || '',
        r.companyName || '',
        r.phone,
        r.location,
        r.otherLocation || '',
        r.buildingFlat,
        r.roomNumber,
        r.startDate,
        r.endDate || '',
        r.requestType === 'kitchen_meal' ? 'Kitchen Meal' : `Other: ${r.otherRequestDetails || ''}`,
        r.breakfast ? 'Yes' : 'No',
        r.lunch ? 'Yes' : 'No',
        r.dinner ? 'Yes' : 'No',
        Number(r.breakfastPriceAed || 0).toFixed(2),
        Number(r.lunchPriceAed || 0).toFixed(2),
        Number(r.dinnerPriceAed || 0).toFixed(2),
        Number(r.totalAmountAed || 0).toFixed(2),
        r.status,
        r.submittedDate,
        r.adminNotes || '',
      ])
    );
    setNotice(`Exported ${filteredRequests.length} application(s) to Excel.`);
  };

  const openEditModal = (r: MealRequest) => {
    setEditingReq(r);
    setEditForm({
      employeeName: r.employeeName,
      nationality: r.nationality || '',
      phone: r.phone,
      staffId: r.staffId,
      emiratesId: r.emiratesId || '',
      companyName: r.companyName || '',
      location: r.location,
      otherLocation: r.otherLocation || '',
      buildingFlat: r.buildingFlat,
      roomNumber: r.roomNumber,
      startDate: r.startDate,
      endDate: r.endDate || '',
      requestType: r.requestType,
      otherRequestDetails: r.otherRequestDetails || '',
      breakfast: r.breakfast,
      lunch: r.lunch,
      dinner: r.dinner,
      breakfastPriceAed: Number(r.breakfastPriceAed || 0),
      lunchPriceAed: Number(r.lunchPriceAed || 0),
      dinnerPriceAed: Number(r.dinnerPriceAed || 0),
      status: r.status,
      adminNotes: r.adminNotes || '',
    });
  };

  const persistConfig = async (next: KitchenConfig): Promise<KitchenConfig> => {
    if (isLocalMode) {
      writeCachedKitchenConfig(next);
      return next;
    }
    return saveKitchenConfig(next);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReq || !editForm) return;
    setSavingReq(true);
    setError('');
    try {
      if (isLocalMode) {
        const nextTotal = calculateMealTotal(
          {
            breakfast: editForm.breakfast,
            lunch: editForm.lunch,
            dinner: editForm.dinner,
          },
          {
            breakfastPriceAed: editForm.breakfastPriceAed,
            lunchPriceAed: editForm.lunchPriceAed,
            dinnerPriceAed: editForm.dinnerPriceAed,
          }
        );
        const nextList = requests.map((item) =>
          item.id === editingReq.id
            ? { ...item, ...editForm, totalAmountAed: nextTotal }
            : item
        );
        setRequests(nextList);
        writeCachedMealRequests(nextList);
      } else {
        await updateMealRequest(editingReq.id, editForm);
      }
      setEditingReq(null);
      setEditForm(null);
      setNotice('Application updated successfully.');
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setSavingReq(false);
    }
  };

  const handleQuickStatus = async (r: MealRequest, nextStatus: MealRequestStatus) => {
    setError('');
    try {
      if (isLocalMode) {
        const nextList = requests.map((item) =>
          item.id === r.id ? { ...item, status: nextStatus } : item
        );
        setRequests(nextList);
        writeCachedMealRequests(nextList);
      } else {
        await updateMealRequest(r.id, {
          employeeName: r.employeeName,
          nationality: r.nationality || '',
          phone: r.phone,
          staffId: r.staffId,
          emiratesId: r.emiratesId || '',
          companyName: r.companyName || '',
          location: r.location,
          otherLocation: r.otherLocation || '',
          buildingFlat: r.buildingFlat,
          roomNumber: r.roomNumber,
          startDate: r.startDate,
          endDate: r.endDate || '',
          requestType: r.requestType,
          otherRequestDetails: r.otherRequestDetails || '',
          breakfast: r.breakfast,
          lunch: r.lunch,
          dinner: r.dinner,
          breakfastPriceAed: Number(r.breakfastPriceAed || 0),
          lunchPriceAed: Number(r.lunchPriceAed || 0),
          dinnerPriceAed: Number(r.dinnerPriceAed || 0),
          status: nextStatus,
          adminNotes: r.adminNotes || '',
        });
      }
      setNotice(`Marked ${r.employeeName} as ${nextStatus}.`);
    } catch (err) {
      setError(parseFriendlyError(err));
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    try {
      if (isLocalMode) {
        const nextList = requests.filter((item) => item.id !== id);
        setRequests(nextList);
        writeCachedMealRequests(nextList);
      } else {
        await deleteMealRequest(id);
      }
      setConfirmDeleteId(null);
      if (editingReq?.id === id) {
        setEditingReq(null);
        setEditForm(null);
      }
      setNotice('Application deleted.');
    } catch (err) {
      setError(parseFriendlyError(err));
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setError('');
    setNotice('');
    try {
      const saved = await persistConfig(draft);
      setDraft(saved);
      setDirty(false);
      onConfigSaved(saved);
      setNotice(
        isLocalMode
          ? 'Meal prices, rules, locations, and form settings saved locally on this device.'
          : 'Meal prices, work locations, and form settings saved. New employee submissions will use these updated prices immediately.'
      );
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setSavingConfig(false);
    }
  };

  const addLocation = () => {
    const val = newLoc.trim().slice(0, 80);
    if (!val) return;
    if (draft.workLocations.some((l) => l.toLowerCase() === val.toLowerCase())) {
      setNewLoc('');
      return;
    }
    setDraft((prev) => ({ ...prev, workLocations: [...prev.workLocations, val] }));
    setNewLoc('');
    setDirty(true);
  };

  const commitEditLocation = () => {
    if (editingLocIdx === null) return;
    const val = editingLocVal.trim().slice(0, 80);
    if (val) {
      setDraft((prev) => ({
        ...prev,
        workLocations: prev.workLocations.map((l, idx) => (idx === editingLocIdx ? val : l)),
      }));
      setDirty(true);
    }
    setEditingLocIdx(null);
    setEditingLocVal('');
  };

  const deleteLocation = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      workLocations: prev.workLocations.filter((_, i) => i !== idx),
    }));
    setDirty(true);
  };

  const handleQuickAddWorkLocation = async (newArea: string) => {
    const val = newArea.trim().slice(0, 80);
    if (!val || !isAdmin) return;
    const base = makeDraftConfig(config);
    if (base.workLocations.some((l) => l.toLowerCase() === val.toLowerCase())) {
      return;
    }
    const nextConfig: KitchenConfig = {
      ...base,
      workLocations: [...base.workLocations, val],
    };
    const saved = await persistConfig(nextConfig);
    setDraft(saved);
    setDirty(false);
    onConfigSaved(saved);
    setNotice(`Added "${val}" to Work Locations.`);
  };

  const handleQuickAddBuilding = async (newBld: string) => {
    const val = newBld.trim().slice(0, 60);
    if (!val || !isAdmin) return;
    const base = makeDraftConfig(config);
    const list = base.buildingOptions || [];
    if (list.some((x) => x.toLowerCase() === val.toLowerCase())) return;
    const saved = await persistConfig({
      ...base,
      buildingOptions: [...list, val],
    });
    setDraft(saved);
    setDirty(false);
    onConfigSaved(saved);
    setNotice(`Added "${val}" to Building No. options.`);
  };

  const handleQuickAddRoom = async (newRm: string) => {
    const val = newRm.trim().slice(0, 40);
    if (!val || !isAdmin) return;
    const base = makeDraftConfig(config);
    const list = base.roomOptions || [];
    if (list.some((x) => x.toLowerCase() === val.toLowerCase())) return;
    const saved = await persistConfig({
      ...base,
      roomOptions: [...list, val],
    });
    setDraft(saved);
    setDirty(false);
    onConfigSaved(saved);
    setNotice(`Added "${val}" to Room No. options.`);
  };

  const handleQuickUpdateMealPrice = async (
    meal: 'breakfast' | 'lunch' | 'dinner',
    price: number
  ) => {
    if (!isAdmin) return;
    const base = makeDraftConfig(config);
    const fieldKey =
      meal === 'breakfast'
        ? 'breakfastPriceAed'
        : meal === 'lunch'
          ? 'lunchPriceAed'
          : 'dinnerPriceAed';
    const nextPrice = Math.max(0, Math.min(5000, Number(Number(price || 0).toFixed(2))));
    const saved = await persistConfig({
      ...base,
      [fieldKey]: nextPrice,
    });
    setDraft(saved);
    setDirty(false);
    onConfigSaved(saved);
    const label = meal.charAt(0).toUpperCase() + meal.slice(1);
    setNotice(`${label} price updated to ${saved.currency} ${nextPrice.toFixed(2)}.`);
  };

  const handleQuickUpdateFieldRequired = async (
    field: 'emiratesId' | 'companyName',
    required: boolean
  ) => {
    if (!isAdmin) return;
    const base = makeDraftConfig(config);
    const key = field === 'emiratesId' ? 'emiratesIdRequired' : 'companyNameRequired';
    const saved = await persistConfig({
      ...base,
      [key]: required,
    });
    setDraft(saved);
    setDirty(false);
    onConfigSaved(saved);
    const label = field === 'emiratesId' ? 'Emirates ID' : 'Company Name';
    setNotice(`${label} is now ${required ? 'Required' : 'Optional'}.`);
  };

  const handleQuickUpdateEidPhotoSettings = async (next: {
    visible: boolean;
    required: boolean;
  }) => {
    if (!isAdmin) return;
    const base = makeDraftConfig(config);
    const saved = await persistConfig({
      ...base,
      emiratesIdPhotoVisible: next.visible,
      emiratesIdPhotoRequired: next.visible && next.required,
    });
    setDraft(saved);
    setDirty(false);
    onConfigSaved(saved);
    if (!next.visible) {
      setNotice('Emirates ID Photo is now hidden from workers.');
    } else if (next.required) {
      setNotice('Emirates ID Photo is now visible and required for workers.');
    } else {
      setNotice('Emirates ID Photo is now visible (optional) for workers.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header / Action Bar */}
      <div
        className={
          embedded
            ? 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center gap-2'
            : 'flex flex-col lg:flex-row lg:items-end justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4'
        }
      >
        {!embedded && (
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              AL WAFA STER · Meal Requests & Settings
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Manage employee kitchen meal applications, configure live AED meal prices, and update work locations.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedLink ? 'Copied' : 'Copy Form Link'}
          </button>
          <button
            type="button"
            onClick={() => setShowQr((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50"
          >
            <QrCode className="w-3.5 h-3.5" />
            QR Code
          </button>
          <button
            type="button"
            onClick={onOpenPublicForm}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0057C2] hover:bg-[#00449E] text-white"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open Form
          </button>
        </div>
      </div>

      {/* QR Code Drawer */}
      {showQr && (
        <div className="bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 rounded-xl p-4 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="shrink-0 bg-white p-2 rounded-xl border border-slate-200">
              <QrDisplay value={formUrl} size={128} />
            </div>
            <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Worker QR Code (Labour Page Only)
              </p>
              <p className="text-xs font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg px-2.5 py-1.5 break-all">
                {formUrl}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Admin Login Link:{' '}
                <span className="font-mono text-slate-700 dark:text-slate-200 break-all">
                  {adminUrl}
                </span>
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0057C2] hover:bg-[#00449E] text-white"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedLink ? 'Copied' : 'Copy Worker Link'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-sky-500 text-white"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print QR
                </button>
              </div>
            </div>
          </div>

          <div className="no-print pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2">
            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
              Public Site Link:
            </label>
            <input
              type="url"
              value={siteUrlInput}
              onChange={(e) => setSiteUrlInput(e.target.value)}
              placeholder="https://regal-pegasus-589cfb.netlify.app"
              className="flex-1 min-w-0 h-8 px-2.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleSaveSiteUrl}
                className="h-8 px-3 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold hover:opacity-90"
              >
                {siteUrlSaved ? 'Saved' : 'Update QR'}
              </button>
              <button
                type="button"
                onClick={handleResetSiteUrl}
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl w-fit">
        <button
          type="button"
          onClick={() => setSubTab('form')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
            subTab === 'form'
              ? 'bg-white dark:bg-slate-900 text-[#0A3B7A] dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <FileText className="w-4 h-4" />
          Form
        </button>
        <button
          type="button"
          onClick={() => setSubTab('applications')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
            subTab === 'applications'
              ? 'bg-white dark:bg-slate-900 text-[#0A3B7A] dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          Applications ({requests.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('portal')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
            subTab === 'portal'
              ? 'bg-white dark:bg-slate-900 text-[#0A3B7A] dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <MessageSquareWarning className="w-4 h-4" />
          Pause / Complaints ({portalRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('settings')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
            subTab === 'settings'
              ? 'bg-white dark:bg-slate-900 text-[#0A3B7A] dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Settings className="w-4 h-4" />
          Prices & Locations
        </button>
      </div>

      {/* TAB 0: EMBEDDED AL WAFA STER KITCHEN MEAL REQUEST FORM */}
      {subTab === 'form' && (
        <KitchenMealRequestForm
          config={config}
          loadingConfig={false}
          embedded
          onAddWorkLocation={isAdmin ? handleQuickAddWorkLocation : undefined}
          onAddBuildingOption={isAdmin ? handleQuickAddBuilding : undefined}
          onAddRoomOption={isAdmin ? handleQuickAddRoom : undefined}
          onUpdateMealPrice={isAdmin ? handleQuickUpdateMealPrice : undefined}
          onUpdateFieldRequired={isAdmin ? handleQuickUpdateFieldRequired : undefined}
          onUpdateEidPhotoSettings={isAdmin ? handleQuickUpdateEidPhotoSettings : undefined}
        />
      )}

      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice('')}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs sm:text-sm text-rose-800 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* TAB 1: APPLICATIONS MANAGEMENT */}
      {subTab === 'applications' && (
        <div className="space-y-4">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total Requests', value: String(stats.total), tone: 'text-slate-900 dark:text-white' },
              { label: 'Pending Review', value: String(stats.pending), tone: 'text-amber-700 dark:text-amber-400' },
              { label: 'Approved / Done', value: String(stats.approved), tone: 'text-emerald-700 dark:text-emerald-400' },
              { label: `Total Value (${currency})`, value: stats.totalAed.toFixed(2), tone: 'text-[#0057C2] dark:text-sky-400' },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4"
              >
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <p className={`mt-1 text-2xl font-bold font-mono tabular-nums ${kpi.tone}`}>
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          {/* Search + Filter + Export Toolbar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between">
            <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, Staff ID, Emirates ID, company, or phone..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="all">All Locations</option>
                {allLocationsForFilter.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | MealRequestStatus)}
                className="px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="completed">Completed</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredRequests.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#0E7C3A] hover:bg-[#0B662F] text-white disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Export Excel ({filteredRequests.length})
            </button>
          </div>

          {/* Applications Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {loadingReqs ? (
              <p className="p-8 text-center text-sm text-slate-500">Loading applications...</p>
            ) : filteredRequests.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  No meal request applications found.
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Share the form link or QR code with employees to start receiving requests.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[820px]">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4 font-semibold">Employee</th>
                      <th className="py-3 px-3 font-semibold">ID / Company</th>
                      <th className="py-3 px-3 font-semibold">Location & Room</th>
                      <th className="py-3 px-3 font-semibold">Meals Selected</th>
                      <th className="py-3 px-3 font-semibold text-right">Total</th>
                      <th className="py-3 px-3 font-semibold">Start / End Date</th>
                      <th className="py-3 px-3 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredRequests.map((r) => {
                      const mealLabels = [
                        r.breakfast ? `B (${Number(r.breakfastPriceAed || 0).toFixed(0)})` : null,
                        r.lunch ? `L (${Number(r.lunchPriceAed || 0).toFixed(0)})` : null,
                        r.dinner ? `D (${Number(r.dinnerPriceAed || 0).toFixed(0)})` : null,
                      ]
                        .filter(Boolean)
                        .join(' · ');

                      return (
                        <tr
                          key={r.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              {r.photoData ? (
                                <img
                                  src={r.photoData}
                                  alt={r.employeeName}
                                  className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-lg bg-[#DFEEFF] dark:bg-slate-800 text-[#0A3B7A] dark:text-sky-300 flex items-center justify-center shrink-0">
                                  <User className="w-4 h-4" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 dark:text-white truncate max-w-[180px] flex items-center gap-1.5">
                                  <span className="truncate">{r.employeeName}</span>
                                  {pendingIds.has(r.id) && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold uppercase shrink-0">
                                      Local
                                    </span>
                                  )}
                                </p>
                                {r.nationality && (
                                  <p className="text-[11px] font-medium text-[#0A3B7A] dark:text-sky-300 truncate max-w-[180px]">
                                    {r.nationality}
                                  </p>
                                )}
                                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                  {r.phone}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <p className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                              {r.staffId}
                            </p>
                            {r.emiratesId && (
                              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                {r.emiratesId}
                              </p>
                            )}
                            {r.companyName && (
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-[180px]">
                                {r.companyName}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-medium text-slate-800 dark:text-slate-200">
                              {r.otherLocation ? `${r.location} (${r.otherLocation})` : r.location}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {r.buildingFlat} · Room {r.roomNumber}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-medium text-slate-800 dark:text-slate-200">
                              {mealLabels || '—'}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {r.requestType === 'kitchen_meal'
                                ? 'Kitchen Meal'
                                : `Other: ${r.otherRequestDetails || ''}`}
                            </p>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#0E7C3A] dark:text-emerald-400 whitespace-nowrap">
                            {currency} {Number(r.totalAmountAed || 0).toFixed(2)}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            <p>Start: {r.startDate}</p>
                            <p>{r.endDate ? `End: ${r.endDate}` : `Sent: ${r.submittedDate}`}</p>
                          </td>
                          <td className="py-3 px-3">
                            {canManage ? (
                              <select
                                value={r.status}
                                onChange={(e) =>
                                  void handleQuickStatus(r, e.target.value as MealRequestStatus)
                                }
                                className={`px-2 py-1 rounded-md text-[11px] font-bold border-0 capitalize cursor-pointer ${STATUS_STYLE[r.status]}`}
                              >
                                <option value="pending">Pending</option>
                                <option value="approved">Approved</option>
                                <option value="completed">Completed</option>
                                <option value="rejected">Rejected</option>
                              </select>
                            ) : (
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-bold capitalize ${STATUS_STYLE[r.status]}`}
                              >
                                {r.status}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {canManage && (
                                <button
                                  type="button"
                                  onClick={() => openEditModal(r)}
                                  className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-[#0057C2]"
                                  title="Edit application"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                              )}
                              {isAdmin &&
                                (confirmDeleteId === r.id ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => void handleDelete(r.id)}
                                      className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-1.5 py-1 rounded bg-slate-200 dark:bg-slate-700 text-[10px]"
                                    >
                                      No
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(r.id)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600"
                                    title="Delete application"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 1B: PUBLIC QR PAUSE / RESTART / COMPLAINTS */}
      {subTab === 'portal' && (
        <WorkerPortalRequestsPanel
          items={portalRequests}
          loading={loadingPortalReqs}
          isAdmin={isAdmin}
          canManage={canManage}
          isLocalMode={isLocalMode}
          onLocalItemsChange={(next) => {
            setPortalRequests(next);
            writeCachedPortalRequests(next);
          }}
          onNotice={setNotice}
          onError={setError}
        />
      )}

      {/* TAB 2: ADMIN SETTINGS — MEAL PRICES & WORK LOCATIONS */}
      {subTab === 'settings' && (
        <form onSubmit={handleSaveConfig} className="space-y-4">
          {!isAdmin && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Only Administrators can modify meal prices and work locations.
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Meal Prices Controller */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Live Meal Prices ({draft.currency})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    The employee form pulls these exact prices automatically in real time.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => {
                    setDraft((p) => ({ ...p, formEnabled: !p.formEnabled }));
                    setDirty(true);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                    draft.formEnabled
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                      : 'bg-rose-50 border-rose-300 text-rose-700'
                  }`}
                >
                  {draft.formEnabled ? 'Form Open' : 'Form Closed'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { key: 'breakfastPriceAed' as const, label: 'Breakfast Price' },
                  { key: 'lunchPriceAed' as const, label: 'Lunch Price' },
                  { key: 'dinnerPriceAed' as const, label: 'Dinner Price' },
                ].map((field) => (
                  <label key={field.key} className="block">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {field.label} ({draft.currency})
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      step="0.01"
                      disabled={!isAdmin}
                      value={draft[field.key]}
                      onChange={(e) => {
                        setDraft((prev) => ({
                          ...prev,
                          [field.key]: Math.max(0, Number(e.target.value || 0)),
                        }));
                        setDirty(true);
                      }}
                      className="mt-1.5 w-full px-3 py-2.5 text-sm font-mono tabular-nums font-bold bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    />
                  </label>
                ))}
              </div>

              <div className="p-3 rounded-lg bg-[#EDF5FF] dark:bg-blue-950/35 border border-[#C8E0FA] dark:border-blue-800/70 flex items-center justify-between text-xs sm:text-sm">
                <span className="font-medium text-[#0A3B7A] dark:text-sky-200">
                  Full Day (All 3 Meals Combined)
                </span>
                <span className="font-mono tabular-nums font-extrabold text-[#0E7C3A] dark:text-emerald-400">
                  {draft.currency}{' '}
                  {(
                    Number(draft.breakfastPriceAed || 0) +
                    Number(draft.lunchPriceAed || 0) +
                    Number(draft.dinnerPriceAed || 0)
                  ).toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Company Name
                  </span>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={draft.companyName}
                    onChange={(e) => {
                      setDraft((p) => ({ ...p, companyName: e.target.value }));
                      setDirty(true);
                    }}
                    className="mt-1 w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Currency Code
                  </span>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={draft.currency}
                    onChange={(e) => {
                      setDraft((p) => ({ ...p, currency: e.target.value }));
                      setDirty(true);
                    }}
                    className="mt-1 w-full px-3 py-2 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Company Subtitle
                  </span>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={draft.companySubtitle}
                    onChange={(e) => {
                      setDraft((p) => ({ ...p, companySubtitle: e.target.value }));
                      setDirty(true);
                    }}
                    className="mt-1 w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Declaration Text
                  </span>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={draft.declarationText}
                    onChange={(e) => {
                      setDraft((p) => ({ ...p, declarationText: e.target.value }));
                      setDirty(true);
                    }}
                    className="mt-1 w-full px-3 py-2 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
                  />
                </label>
              </div>
            </div>

            {/* Work Locations Manager (Add / Edit / Delete) */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#0057C2]" />
                  Work Locations ({draft.workLocations.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Add, edit, or delete locations displayed in the employee form dropdown.
                </p>
              </div>

              {/* Add Location */}
              <div className="flex gap-2">
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={newLoc}
                  onChange={(e) => setNewLoc(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addLocation();
                    }
                  }}
                  placeholder="Enter new work location (e.g. Dubai Marina)"
                  className="flex-1 px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <button
                  type="button"
                  disabled={!isAdmin || !newLoc.trim()}
                  onClick={addLocation}
                  className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0057C2] hover:bg-[#00449E] text-white disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>

              {/* Editable Location List */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl max-h-[340px] overflow-y-auto">
                {draft.workLocations.length === 0 ? (
                  <p className="p-5 text-center text-xs text-slate-500">
                    No locations added yet.
                  </p>
                ) : (
                  draft.workLocations.map((loc, idx) => (
                    <div
                      key={`${loc}-${idx}`}
                      className="px-3 py-2.5 flex items-center justify-between gap-2"
                    >
                      {editingLocIdx === idx ? (
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="text"
                            autoFocus
                            value={editingLocVal}
                            onChange={(e) => setEditingLocVal(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                commitEditLocation();
                              } else if (e.key === 'Escape') {
                                setEditingLocIdx(null);
                              }
                            }}
                            className="flex-1 px-2.5 py-1 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-blue-400 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={commitEditLocation}
                            className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingLocIdx(null)}
                            className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                            {loc}
                          </span>
                          {isAdmin && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingLocIdx(idx);
                                  setEditingLocVal(loc);
                                }}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-[#0057C2]"
                                title="Edit location"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteLocation(idx)}
                                className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600"
                                title="Delete location"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Building No. & Room No. Dropdown Options */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Building No. Options ({(draft.buildingOptions || []).length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Dropdown choices shown under Building No. in the form.
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={newBuilding}
                  onChange={(e) => setNewBuilding(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const v = newBuilding.trim().slice(0, 60);
                      if (!v) return;
                      const list = draft.buildingOptions || [];
                      if (!list.some((x) => x.toLowerCase() === v.toLowerCase())) {
                        setDraft((p) => ({ ...p, buildingOptions: [...list, v] }));
                        setDirty(true);
                      }
                      setNewBuilding('');
                    }
                  }}
                  placeholder="e.g. Building D or Villa 16"
                  className="flex-1 px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <button
                  type="button"
                  disabled={!isAdmin || !newBuilding.trim()}
                  onClick={() => {
                    const v = newBuilding.trim().slice(0, 60);
                    if (!v) return;
                    const list = draft.buildingOptions || [];
                    if (!list.some((x) => x.toLowerCase() === v.toLowerCase())) {
                      setDraft((p) => ({ ...p, buildingOptions: [...list, v] }));
                      setDirty(true);
                    }
                    setNewBuilding('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0057C2] hover:bg-[#00449E] text-white disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(draft.buildingOptions || []).map((b, idx) => (
                  <span
                    key={`${b}-${idx}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    {b}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraft((p) => ({
                            ...p,
                            buildingOptions: (p.buildingOptions || []).filter((_, i) => i !== idx),
                          }));
                          setDirty(true);
                        }}
                        className="text-slate-400 hover:text-rose-600"
                        title="Remove"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Room No. Options ({(draft.roomOptions || []).length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Dropdown choices shown under Room No. in the form.
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  disabled={!isAdmin}
                  value={newRoom}
                  onChange={(e) => setNewRoom(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const v = newRoom.trim().slice(0, 40);
                      if (!v) return;
                      const list = draft.roomOptions || [];
                      if (!list.some((x) => x.toLowerCase() === v.toLowerCase())) {
                        setDraft((p) => ({ ...p, roomOptions: [...list, v] }));
                        setDirty(true);
                      }
                      setNewRoom('');
                    }
                  }}
                  placeholder="e.g. 206 or 304"
                  className="flex-1 px-3 py-2 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <button
                  type="button"
                  disabled={!isAdmin || !newRoom.trim()}
                  onClick={() => {
                    const v = newRoom.trim().slice(0, 40);
                    if (!v) return;
                    const list = draft.roomOptions || [];
                    if (!list.some((x) => x.toLowerCase() === v.toLowerCase())) {
                      setDraft((p) => ({ ...p, roomOptions: [...list, v] }));
                      setDirty(true);
                    }
                    setNewRoom('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0057C2] hover:bg-[#00449E] text-white disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(draft.roomOptions || []).map((rm, idx) => (
                  <span
                    key={`${rm}-${idx}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    {rm}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraft((p) => ({
                            ...p,
                            roomOptions: (p.roomOptions || []).filter((_, i) => i !== idx),
                          }));
                          setDirty(true);
                        }}
                        className="text-slate-400 hover:text-rose-600"
                        title="Remove"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Worker Portal Rules (Shown After QR Scan Before Form) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <ScrollText className="w-4 h-4 text-[#0057C2]" />
                  QR Scan Rules (Shown Before Form)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Workers see these rules first after scanning the QR code, then tap Next to open the form.
                </p>
              </div>
              <button
                type="button"
                disabled={!isAdmin}
                onClick={() => {
                  setDraft((p) => ({ ...p, rulesEnabled: !p.rulesEnabled }));
                  setDirty(true);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border shrink-0 transition-colors cursor-pointer disabled:opacity-60 ${
                  draft.rulesEnabled
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/60 dark:border-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 border-slate-300 text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {draft.rulesEnabled ? 'Rules Screen: ON' : 'Rules Screen: OFF'}
              </button>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Rules Heading
                </span>
                <input
                  type="text"
                  maxLength={120}
                  disabled={!isAdmin}
                  value={draft.rulesTitle || ''}
                  onChange={(e) => {
                    setDraft((p) => ({ ...p, rulesTitle: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder="Important Rules & Guidelines"
                  className="mt-1 w-full h-10 px-3 text-xs sm:text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Rules List (write one rule per line)
                </span>
                <textarea
                  rows={6}
                  maxLength={2000}
                  disabled={!isAdmin}
                  value={draft.rulesText || ''}
                  onChange={(e) => {
                    setDraft((p) => ({ ...p, rulesText: e.target.value }));
                    setDirty(true);
                  }}
                  placeholder={
                    'Enter your rules here, one per line...\nExample:\nPlease submit your meal request before 8:00 PM.\nBring your Staff ID when collecting meals.\nInform the kitchen 1 day early before pausing meals.'
                  }
                  className="mt-1 w-full p-3 text-xs sm:text-sm leading-relaxed bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  {
                    (draft.rulesText || '')
                      .split('\n')
                      .map((l) => l.trim())
                      .filter(Boolean).length
                  }{' '}
                  rule line(s) · Click <strong className="text-slate-700 dark:text-slate-200">Save Prices & Settings</strong> to publish.
                </span>
                <span className="font-mono tabular-nums">
                  {(draft.rulesText || '').length}/2000
                </span>
              </div>

              {draft.rulesEnabled && !(draft.rulesText || '').trim() && (
                <p className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
                  Add at least one rule line above so workers see the rules screen after scanning.
                </p>
              )}
            </div>
          </div>

          {isAdmin && (
            <div className="flex items-center justify-end gap-3">
              {dirty && config && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(makeDraftConfig(config));
                    setDirty(false);
                  }}
                  className="px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                >
                  Discard Changes
                </button>
              )}
              <button
                type="submit"
                disabled={savingConfig}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-bold rounded-xl bg-[#0057C2] hover:bg-[#00449E] text-white shadow-sm disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {savingConfig ? 'Saving...' : 'Save Prices & Settings'}
              </button>
            </div>
          )}
        </form>
      )}

      {/* EDIT APPLICATION MODAL */}
      {editingReq && editForm && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {editingReq.photoData ? (
                  <img
                    src={editingReq.photoData}
                    alt={editingReq.employeeName}
                    className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-[#DFEEFF] dark:bg-slate-800 text-[#0A3B7A] dark:text-sky-300 flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                    Edit Application · {editingReq.employeeName}
                  </h3>
                  <p className="text-xs font-mono text-slate-500">
                    {editingReq.id} · Submitted {editingReq.submittedDate}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingReq(null);
                  setEditForm(null);
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4 text-xs sm:text-sm">
              {(editingReq.emiratesIdFrontData || editingReq.emiratesIdBackData) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  {editingReq.emiratesIdFrontData && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Emirates ID Front (Local)
                      </p>
                      <img
                        src={editingReq.emiratesIdFrontData}
                        alt="Emirates ID Front"
                        className="w-full h-32 object-cover rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
                      />
                    </div>
                  )}
                  {editingReq.emiratesIdBackData && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Emirates ID Back (Local)
                      </p>
                      <img
                        src={editingReq.emiratesIdBackData}
                        alt="Emirates ID Back"
                        className="w-full h-32 object-cover rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
                      />
                    </div>
                  )}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Employee Name
                  </span>
                  <input
                    type="text"
                    required
                    value={editForm.employeeName}
                    onChange={(e) => setEditForm({ ...editForm, employeeName: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Nationality
                  </span>
                  <select
                    value={editForm.nationality}
                    onChange={(e) => setEditForm({ ...editForm, nationality: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  >
                    <option value="">Select Nationality</option>
                    {NATIONALITY_OPTIONS.map((nat) => (
                      <option key={nat} value={nat}>
                        {nat}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Staff ID
                  </span>
                  <input
                    type="text"
                    required
                    value={editForm.staffId}
                    onChange={(e) => setEditForm({ ...editForm, staffId: e.target.value })}
                    className="mt-1 w-full px-3 py-2 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Emirates ID <span className="text-slate-400 font-normal">(Optional)</span>
                  </span>
                  <input
                    type="text"
                    maxLength={24}
                    value={editForm.emiratesId}
                    onChange={(e) => setEditForm({ ...editForm, emiratesId: e.target.value })}
                    placeholder="784-XXXX-XXXXXXX-X"
                    className="mt-1 w-full px-3 py-2 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Company Name <span className="text-slate-400 font-normal">(Optional)</span>
                  </span>
                  <input
                    type="text"
                    maxLength={120}
                    value={editForm.companyName}
                    onChange={(e) => setEditForm({ ...editForm, companyName: e.target.value })}
                    placeholder="Enter Company Name"
                    className="mt-1 w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Phone Number
                  </span>
                  <input
                    type="text"
                    required
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Work Location
                  </span>
                  <select
                    value={editForm.location}
                    onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  >
                    {Array.from(
                      new Set([...(config?.workLocations || []), editForm.location])
                    )
                      .filter(Boolean)
                      .map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Building / Flat
                  </span>
                  <input
                    type="text"
                    required
                    value={editForm.buildingFlat}
                    onChange={(e) => setEditForm({ ...editForm, buildingFlat: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Room Number
                  </span>
                  <input
                    type="text"
                    required
                    value={editForm.roomNumber}
                    onChange={(e) => setEditForm({ ...editForm, roomNumber: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Start Date
                  </span>
                  <input
                    type="date"
                    required
                    value={editForm.startDate}
                    onChange={(e) => setEditForm({ ...editForm, startDate: e.target.value })}
                    className="mt-1 w-full px-3 py-2 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    End Date
                  </span>
                  <input
                    type="date"
                    min={editForm.startDate || undefined}
                    value={editForm.endDate}
                    onChange={(e) => setEditForm({ ...editForm, endDate: e.target.value })}
                    className="mt-1 w-full px-3 py-2 font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Status
                  </span>
                  <select
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm({ ...editForm, status: e.target.value as MealRequestStatus })
                    }
                    className="mt-1 w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  >
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="completed">Completed</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </label>
              </div>

              {/* Meals Editor */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Selected Meals & Pricing
                  </span>
                  {config && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditForm({
                          ...editForm,
                          breakfastPriceAed: config.breakfastPriceAed,
                          lunchPriceAed: config.lunchPriceAed,
                          dinnerPriceAed: config.dinnerPriceAed,
                        })
                      }
                      className="text-[11px] font-semibold text-[#0057C2] hover:underline"
                    >
                      Apply Current Live Prices
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    {
                      checkKey: 'breakfast' as const,
                      priceKey: 'breakfastPriceAed' as const,
                      label: 'Breakfast',
                    },
                    {
                      checkKey: 'lunch' as const,
                      priceKey: 'lunchPriceAed' as const,
                      label: 'Lunch',
                    },
                    {
                      checkKey: 'dinner' as const,
                      priceKey: 'dinnerPriceAed' as const,
                      label: 'Dinner',
                    },
                  ].map((m) => (
                    <div
                      key={m.checkKey}
                      className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1.5"
                    >
                      <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editForm[m.checkKey]}
                          onChange={(e) =>
                            setEditForm({ ...editForm, [m.checkKey]: e.target.checked })
                          }
                          className="w-4 h-4 accent-[#0057C2]"
                        />
                        {m.label}
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={editForm[m.priceKey]}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            [m.priceKey]: Math.max(0, Number(e.target.value || 0)),
                          })
                        }
                        className="w-full px-2 py-1 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded"
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-1 text-xs font-bold">
                  <span>Recalculated Total</span>
                  <span className="font-mono tabular-nums text-base text-[#0E7C3A] dark:text-emerald-400">
                    {currency}{' '}
                    {calculateMealTotal(
                      {
                        breakfast: editForm.breakfast,
                        lunch: editForm.lunch,
                        dinner: editForm.dinner,
                      },
                      {
                        breakfastPriceAed: editForm.breakfastPriceAed,
                        lunchPriceAed: editForm.lunchPriceAed,
                        dinnerPriceAed: editForm.dinnerPriceAed,
                      }
                    ).toFixed(2)}
                  </span>
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Admin Notes
                </span>
                <textarea
                  rows={2}
                  value={editForm.adminNotes}
                  onChange={(e) => setEditForm({ ...editForm, adminNotes: e.target.value })}
                  placeholder="Optional internal note..."
                  className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setEditingReq(null);
                    setEditForm(null);
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingReq}
                  className="px-5 py-2 rounded-lg bg-[#0057C2] hover:bg-[#00449E] text-white text-xs font-bold disabled:opacity-50"
                >
                  {savingReq ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
