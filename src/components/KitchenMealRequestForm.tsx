import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  Coffee,
  IdCard,
  Lock,
  MapPin,
  Moon,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Sun,
  Upload,
  User,
  Utensils,
  X,
} from 'lucide-react';
import { parseFriendlyError } from '../lib/firebase';
import { compressImageFile, todayKey } from '../lib/imageUtils';
import {
  calculateMealTotal,
  submitMealRequest,
} from '../services/kitchenRequestService';
import { isPendingOffline } from '../services/offlineSyncService';
import {
  WorkerPortalLang,
  getWorkerTranslations,
  translateDefaultDeclaration,
} from '../lib/workerPortalI18n';
import { getWorkerSelfServiceStrings } from '../lib/workerSelfServiceI18n';
import {
  KitchenConfig,
  MealRequest,
  MealRequestType,
  NATIONALITY_OPTIONS,
  STARTER_BUILDING_OPTIONS,
  STARTER_ROOM_OPTIONS,
  STARTER_WORK_LOCATIONS,
  UAE_EMIRATES,
} from '../types/catering';

interface KitchenMealRequestFormProps {
  config: KitchenConfig | null;
  loadingConfig: boolean;
  isAdminView?: boolean;
  embedded?: boolean;
  lang?: WorkerPortalLang;
  onAdminLogin?: () => void;
  onBackToAdmin?: () => void;
  onReturnToDashboard?: () => void;
  onSubmitted?: (request: MealRequest) => void;
  onAddWorkLocation?: (newLoc: string) => Promise<void> | void;
  onAddBuildingOption?: (newBuilding: string) => Promise<void> | void;
  onAddRoomOption?: (newRoom: string) => Promise<void> | void;
  onUpdateMealPrice?: (
    meal: 'breakfast' | 'lunch' | 'dinner',
    price: number
  ) => Promise<void> | void;
  onUpdateFieldRequired?: (
    field: 'emiratesId' | 'companyName',
    required: boolean
  ) => Promise<void> | void;
  onUpdateEidPhotoSettings?: (next: {
    visible: boolean;
    required: boolean;
  }) => Promise<void> | void;
}

function FieldRequirementToggle({
  label,
  required,
  disabled,
  onChange,
}: {
  label: string;
  required: boolean;
  disabled?: boolean;
  onChange: (nextRequired: boolean) => void;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-1 shrink-0"
      role="radiogroup"
      aria-label={`${label} optional or required`}
    >
      <button
        type="button"
        role="radio"
        aria-checked={!required}
        disabled={disabled}
        title={`${label}: Optional`}
        aria-label={`${label} optional`}
        onClick={() => {
          if (required) onChange(false);
        }}
        className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[3px] border-[1.5px] flex items-center justify-center transition-colors disabled:opacity-60 cursor-pointer ${
          !required
            ? 'border-[#0057C2] bg-[#0057C2] text-white shadow-xs'
            : 'border-[#2563EB] bg-white hover:bg-blue-50 text-transparent'
        }`}
      >
        <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={required}
        disabled={disabled}
        title={`${label}: Required`}
        aria-label={`${label} required`}
        onClick={() => {
          if (!required) onChange(true);
        }}
        className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[3px] border-[1.5px] flex items-center justify-center transition-colors disabled:opacity-60 cursor-pointer ${
          required
            ? 'border-[#0057C2] bg-[#0057C2] text-white shadow-xs'
            : 'border-[#2563EB] bg-white hover:bg-blue-50 text-transparent'
        }`}
      >
        <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />
      </button>
    </div>
  );
}

function EidPhotoControlToggle({
  visible,
  required,
  disabled,
  onChange,
}: {
  visible: boolean;
  required: boolean;
  disabled?: boolean;
  onChange: (next: { visible: boolean; required: boolean }) => void;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-1.5 shrink-0"
      aria-label="Emirates ID photo visibility and requirement"
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={visible}
        disabled={disabled}
        title={visible ? 'Shown to workers (click to hide)' : 'Hidden from workers (click to show)'}
        aria-label={visible ? 'Hide Emirates ID photo from workers' : 'Show Emirates ID photo to workers'}
        onClick={() => {
          const nextVisible = !visible;
          onChange({
            visible: nextVisible,
            required: nextVisible ? required : false,
          });
        }}
        className={`w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-[4px] border-[1.5px] flex items-center justify-center transition-colors disabled:opacity-60 cursor-pointer ${
          visible
            ? 'border-[#0057C2] bg-[#0057C2] text-white shadow-xs'
            : 'border-[#2563EB] bg-white hover:bg-blue-50 text-transparent'
        }`}
      >
        <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />
      </button>
      <button
        type="button"
        role="checkbox"
        aria-checked={visible && required}
        disabled={disabled}
        title={
          visible && required
            ? 'Required for workers (click to make optional)'
            : 'Optional (click to make required and show)'
        }
        aria-label={
          visible && required
            ? 'Make Emirates ID photo optional'
            : 'Make Emirates ID photo required and visible'
        }
        onClick={() => {
          const nextReq = !(visible && required);
          onChange({
            visible: nextReq ? true : visible,
            required: nextReq,
          });
        }}
        className={`w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-[4px] border-[1.5px] flex items-center justify-center transition-colors disabled:opacity-60 cursor-pointer ${
          visible && required
            ? 'border-[#0057C2] bg-[#0057C2] text-white shadow-xs'
            : 'border-[#2563EB] bg-white hover:bg-blue-50 text-transparent'
        }`}
      >
        <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 stroke-[3]" />
      </button>
    </div>
  );
}

function AlWafaLogoMark() {
  return (
    <svg
      viewBox="0 0 112 68"
      className="w-14 h-10 sm:w-24 sm:h-14 shrink-0"
      aria-hidden="true"
    >
      {/* Flowing base wave */}
      <path
        d="M4 60 C28 48, 66 48, 108 56 C78 58, 36 58, 6 65 Z"
        fill="#0072CE"
      />
      <path
        d="M14 55 C40 43, 72 44, 102 51 C76 50, 42 51, 14 55 Z"
        fill="#00A651"
        opacity="0.88"
      />
      {/* Left tower */}
      <path d="M22 51 L22 30 L34 25 L34 49 Z" fill="#0A3B7A" />
      <rect x="25" y="33" width="3" height="3" fill="#E8F3FF" />
      <rect x="25" y="39" width="3" height="3" fill="#E8F3FF" />
      <rect x="29" y="31" width="3" height="3" fill="#E8F3FF" />
      <rect x="29" y="37" width="3" height="3" fill="#E8F3FF" />
      {/* Center tall curved tower */}
      <path d="M38 48 L38 14 L56 6 L56 47 Z" fill="#0057C2" />
      <rect x="42" y="16" width="4" height="4" fill="#E8F3FF" />
      <rect x="49" y="13" width="4" height="4" fill="#E8F3FF" />
      <rect x="42" y="23" width="4" height="4" fill="#E8F3FF" />
      <rect x="49" y="20" width="4" height="4" fill="#E8F3FF" />
      <rect x="42" y="30" width="4" height="4" fill="#E8F3FF" />
      <rect x="49" y="27" width="4" height="4" fill="#E8F3FF" />
      <rect x="42" y="37" width="4" height="4" fill="#E8F3FF" />
      <rect x="49" y="34" width="4" height="4" fill="#E8F3FF" />
      {/* Mid-right tower */}
      <path d="M60 47 L60 19 L74 13 L74 49 Z" fill="#0A3B7A" />
      <rect x="63" y="23" width="3.5" height="3.5" fill="#DCEEFF" />
      <rect x="68" y="20" width="3.5" height="3.5" fill="#DCEEFF" />
      <rect x="63" y="30" width="3.5" height="3.5" fill="#DCEEFF" />
      <rect x="68" y="27" width="3.5" height="3.5" fill="#DCEEFF" />
      <rect x="63" y="37" width="3.5" height="3.5" fill="#DCEEFF" />
      <rect x="68" y="34" width="3.5" height="3.5" fill="#DCEEFF" />
      {/* Far-right tower */}
      <path d="M78 50 L78 27 L90 23 L90 52 Z" fill="#1D82D8" />
      <rect x="81" y="31" width="3" height="3" fill="#E8F3FF" />
      <rect x="85" y="29" width="3" height="3" fill="#E8F3FF" />
      <rect x="81" y="37" width="3" height="3" fill="#E8F3FF" />
      <rect x="85" y="35" width="3" height="3" fill="#E8F3FF" />
    </svg>
  );
}

function formatPrice(amount: number, currency: string) {
  return `${currency} ${Number(amount || 0).toFixed(2)}`;
}

interface AddableOptionMenuProps {
  label: string;
  placeholder: string;
  addPlaceholder: string;
  addLabel?: string;
  value: string;
  options: string[];
  align?: 'left' | 'right';
  onSelect: (val: string) => void;
  onAdd: (val: string) => Promise<void> | void;
}

function AddableOptionMenu({
  label,
  placeholder,
  addPlaceholder,
  addLabel = 'Add',
  value,
  options,
  align = 'right',
  onSelect,
  onAdd,
}: AddableOptionMenuProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  const submitAdd = async () => {
    const val = input.trim().slice(0, 60);
    if (!val) return;
    setBusy(true);
    try {
      await onAdd(val);
      onSelect(val);
      setInput('');
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div ref={ref} className="relative flex flex-col min-w-0">
      <span className="h-[22px] sm:h-[24px] px-1.5 sm:px-2.5 flex items-center text-[9px] sm:text-[10px] font-bold uppercase tracking-wide text-[#0A3B7A] bg-[#F4F8FD] border-b border-slate-200/80 truncate">
        {label}
      </span>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`relative w-full min-w-0 h-[36px] sm:h-[38px] pl-1.5 sm:pl-2.5 pr-5 sm:pr-7 text-left text-xs sm:text-sm bg-white focus:outline-none truncate ${
          value ? 'text-slate-900' : 'text-slate-400'
        }`}
      >
        {value || placeholder}
        <ChevronDown
          className={`pointer-events-none w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-500 absolute right-1.5 sm:right-2 top-1/2 -translate-y-1/2 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute top-full ${
            align === 'left' ? 'left-0 sm:right-auto' : 'right-0 sm:left-auto'
          } w-[210px] sm:w-[260px] mt-1.5 z-40 rounded-xl border border-slate-200 bg-white shadow-[0_12px_32px_rgba(10,59,122,0.18)] overflow-hidden`}
        >
          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
            {options.map((opt) => {
              const active = value === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onSelect(opt);
                    setOpen(false);
                  }}
                  className={`w-full px-3.5 py-2.5 text-left text-sm flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-[#EDF5FF] text-[#0A3B7A] font-semibold'
                      : 'text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{opt}</span>
                  {active && <Check className="w-4 h-4 text-[#0057C2] shrink-0" />}
                </button>
              );
            })}
          </div>
          <div className="p-2.5 bg-[#F4F8FD] border-t border-slate-200 flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void submitAdd();
                }
              }}
              placeholder={addPlaceholder}
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
            />
            <button
              type="button"
              disabled={busy || !input.trim()}
              onClick={() => void submitAdd()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0057C2] hover:bg-[#00449E] text-white text-xs font-bold whitespace-nowrap disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              {addLabel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export const KitchenMealRequestForm = React.memo(function KitchenMealRequestForm({
  config,
  loadingConfig,
  isAdminView = false,
  embedded = false,
  lang = 'en',
  onAdminLogin,
  onBackToAdmin,
  onReturnToDashboard,
  onSubmitted,
  onAddWorkLocation,
  onAddBuildingOption,
  onAddRoomOption,
  onUpdateMealPrice,
  onUpdateFieldRequired,
  onUpdateEidPhotoSettings,
}: KitchenMealRequestFormProps) {
  const t = getWorkerTranslations(lang);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const eidFrontFileRef = useRef<HTMLInputElement | null>(null);
  const eidFrontCamRef = useRef<HTMLInputElement | null>(null);
  const eidBackFileRef = useRef<HTMLInputElement | null>(null);
  const eidBackCamRef = useRef<HTMLInputElement | null>(null);
  const bottomErrorRef = useRef<HTMLDivElement | null>(null);
  const fieldRefs = useRef<Record<string, HTMLElement | null>>({});

  const [photoData, setPhotoData] = useState('');
  const [eidFrontData, setEidFrontData] = useState('');
  const [eidBackData, setEidBackData] = useState('');
  const [eidBusySide, setEidBusySide] = useState<'front' | 'back' | null>(null);
  const [employeeName, setEmployeeName] = useState('');
  const [nationality, setNationality] = useState('');
  const [phone, setPhone] = useState('');
  const [staffId, setStaffId] = useState('');
  const [emiratesId, setEmiratesId] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [location, setLocation] = useState('');
  const [otherLocation, setOtherLocation] = useState('');
  const [extraLocations, setExtraLocations] = useState<string[]>([]);
  const [buildingFlat, setBuildingFlat] = useState('');
  const [extraBuildings, setExtraBuildings] = useState<string[]>([]);
  const [roomNumber, setRoomNumber] = useState('');
  const [extraRooms, setExtraRooms] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(todayKey());
  const [endDate, setEndDate] = useState('');
  const [requestType, setRequestType] = useState<MealRequestType>('kitchen_meal');
  const [otherRequestDetails, setOtherRequestDetails] = useState('');

  const [breakfast, setBreakfast] = useState(false);
  const [lunch, setLunch] = useState(false);
  const [dinner, setDinner] = useState(false);
  const [editingMeal, setEditingMeal] = useState<'breakfast' | 'lunch' | 'dinner' | null>(null);
  const [editingMealPrice, setEditingMealPrice] = useState('');
  const [savingMealPrice, setSavingMealPrice] = useState(false);
  const [emiratesIdReqState, setEmiratesIdReqState] = useState<boolean>(
    Boolean(config?.emiratesIdRequired)
  );
  const [companyNameReqState, setCompanyNameReqState] = useState<boolean>(
    Boolean(config?.companyNameRequired)
  );
  const [savingFieldReq, setSavingFieldReq] = useState<'emiratesId' | 'companyName' | null>(null);
  const [eidPhotoVisibleState, setEidPhotoVisibleState] = useState<boolean>(
    Boolean(config?.emiratesIdPhotoVisible)
  );
  const [eidPhotoRequiredState, setEidPhotoRequiredState] = useState<boolean>(
    Boolean(config?.emiratesIdPhotoVisible && config?.emiratesIdPhotoRequired)
  );
  const [savingEidPhotoCfg, setSavingEidPhotoCfg] = useState(false);
  const [declarationAccepted, setDeclarationAccepted] = useState(true);

  useEffect(() => {
    setEmiratesIdReqState(Boolean(config?.emiratesIdRequired));
  }, [config?.emiratesIdRequired]);

  useEffect(() => {
    setCompanyNameReqState(Boolean(config?.companyNameRequired));
  }, [config?.companyNameRequired]);

  useEffect(() => {
    const nextVis = Boolean(config?.emiratesIdPhotoVisible);
    setEidPhotoVisibleState(nextVis);
    setEidPhotoRequiredState(nextVis && Boolean(config?.emiratesIdPhotoRequired));
  }, [config?.emiratesIdPhotoVisible, config?.emiratesIdPhotoRequired]);

  const handleToggleFieldRequired = async (
    field: 'emiratesId' | 'companyName',
    nextRequired: boolean
  ) => {
    if (!onUpdateFieldRequired) return;
    const prev = field === 'emiratesId' ? emiratesIdReqState : companyNameReqState;
    if (field === 'emiratesId') setEmiratesIdReqState(nextRequired);
    else setCompanyNameReqState(nextRequired);
    setSavingFieldReq(field);
    setError('');
    try {
      await onUpdateFieldRequired(field, nextRequired);
    } catch (err) {
      if (field === 'emiratesId') setEmiratesIdReqState(prev);
      else setCompanyNameReqState(prev);
      setError(parseFriendlyError(err));
    } finally {
      setSavingFieldReq(null);
    }
  };

  const handleToggleEidPhotoSettings = async (next: {
    visible: boolean;
    required: boolean;
  }) => {
    if (!onUpdateEidPhotoSettings) return;
    const prevVis = eidPhotoVisibleState;
    const prevReq = eidPhotoRequiredState;
    setEidPhotoVisibleState(next.visible);
    setEidPhotoRequiredState(next.visible && next.required);
    setSavingEidPhotoCfg(true);
    setError('');
    try {
      await onUpdateEidPhotoSettings({
        visible: next.visible,
        required: next.visible && next.required,
      });
    } catch (err) {
      setEidPhotoVisibleState(prevVis);
      setEidPhotoRequiredState(prevReq);
      setError(parseFriendlyError(err));
    } finally {
      setSavingEidPhotoCfg(false);
    }
  };

  const [submitting, setSubmitting] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState('');
  const [missingField, setMissingField] = useState<string | null>(null);
  const [bounceField, setBounceField] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<MealRequest | null>(null);

  const registerFieldRef = (key: string) => (el: HTMLElement | null) => {
    fieldRefs.current[key] = el;
  };

  const clearMissingIf = (key: string) => {
    if (missingField === key) {
      setMissingField(null);
      setBounceField(null);
      setError('');
    }
  };

  const getHighlightClass = (key: string) => {
    if (missingField !== key) return '';
    return `border-rose-500! ring-2 ring-rose-300 bg-rose-50/45! rounded-xl transition-colors ${
      bounceField === key ? 'field-attention-bounce relative z-10' : ''
    }`;
  };

  const mergeUnique = (base: string[], extra: string[], excludeOther = false) =>
    [...base, ...extra]
      .map((x) => x.trim())
      .filter(
        (x) =>
          x &&
          (!excludeOther || (x.toLowerCase() !== 'other' && x.toLowerCase() !== 'other location'))
      )
      .filter((v, idx, arr) => arr.findIndex((o) => o.toLowerCase() === v.toLowerCase()) === idx);

  const currency = config?.currency || 'AED';
  const baseLocations =
    config?.workLocations && config.workLocations.length > 0
      ? config.workLocations
      : STARTER_WORK_LOCATIONS;
  const locationList = useMemo(
    () => mergeUnique(baseLocations, extraLocations, true),
    [baseLocations, extraLocations]
  );

  const baseBuildings =
    config?.buildingOptions && config.buildingOptions.length > 0
      ? config.buildingOptions
      : STARTER_BUILDING_OPTIONS;
  const buildingList = useMemo(
    () => mergeUnique(baseBuildings, extraBuildings, true),
    [baseBuildings, extraBuildings]
  );

  const baseRooms =
    config?.roomOptions && config.roomOptions.length > 0
      ? config.roomOptions
      : STARTER_ROOM_OPTIONS;
  const roomList = useMemo(
    () => mergeUnique(baseRooms, extraRooms, true),
    [baseRooms, extraRooms]
  );

  const formReady = Boolean(config && config.formEnabled);

  const handleAddOption = async (
    val: string,
    setExtra: React.Dispatch<React.SetStateAction<string[]>>,
    persistFn?: (v: string) => Promise<void> | void
  ) => {
    setExtra((prev) =>
      prev.some((x) => x.toLowerCase() === val.toLowerCase()) ? prev : [...prev, val]
    );
    if (persistFn) {
      try {
        await persistFn(val);
      } catch (err) {
        setError(parseFriendlyError(err));
      }
    }
  };

  const totalAmountAed = useMemo(() => {
    if (!config) return 0;
    return calculateMealTotal(
      { breakfast, lunch, dinner },
      {
        breakfastPriceAed: config.breakfastPriceAed,
        lunchPriceAed: config.lunchPriceAed,
        dinnerPriceAed: config.dinnerPriceAed,
      }
    );
  }, [config, breakfast, lunch, dinner]);

  const selectedMealNames = useMemo(() => {
    const names: string[] = [];
    if (breakfast) names.push(t.meals.breakfast);
    if (lunch) names.push(t.meals.lunch);
    if (dinner) names.push(t.meals.dinner);
    return names;
  }, [breakfast, lunch, dinner, t.meals.breakfast, t.meals.lunch, t.meals.dinner]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(t.form.errPhotoType);
      return;
    }
    setError('');
    setPhotoBusy(true);
    try {
      const compressed = await compressImageFile(file, 600, 0.68, 165000);
      setPhotoData(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process photo.');
    } finally {
      setPhotoBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleEidPhotoChange = async (
    side: 'front' | 'back',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(t.form.errEidPhotoType);
      return;
    }
    setError('');
    setEidBusySide(side);
    try {
      const compressed = await compressImageFile(file, 960, 0.72, 220000);
      if (side === 'front') {
        setEidFrontData(compressed);
        if (eidBackData) clearMissingIf('eidPhotos');
      } else {
        setEidBackData(compressed);
        if (eidFrontData) clearMissingIf('eidPhotos');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process Emirates ID photo.');
    } finally {
      setEidBusySide(null);
      e.target.value = '';
    }
  };

  const handleReset = () => {
    setPhotoData('');
    setEidFrontData('');
    setEidBackData('');
    setEmployeeName('');
    setNationality('');
    setPhone('');
    setStaffId('');
    setEmiratesId('');
    setCompanyName('');
    setLocation('');
    setOtherLocation('');
    setBuildingFlat('');
    setRoomNumber('');
    setStartDate(todayKey());
    setEndDate('');
    setRequestType('kitchen_meal');
    setOtherRequestDetails('');
    setBreakfast(false);
    setLunch(false);
    setDinner(false);
    setDeclarationAccepted(true);
    setError('');
    setMissingField(null);
    setBounceField(null);
    setSubmittedRecord(null);
  };

  const showFormError = (msg: string) => {
    setError(msg);
    setMissingField(null);
    setBounceField(null);
    window.setTimeout(() => {
      bottomErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);
  };

  const focusMissingField = (key: string, msg: string) => {
    setError(msg);
    setMissingField(key);
    setBounceField(null);
    window.setTimeout(() => {
      const target = fieldRefs.current[key];
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setBounceField(key);
        const focusable = target.querySelector<HTMLElement>(
          'input:not([type="file"]):not([type="checkbox"]), select, textarea'
        );
        if (focusable) {
          focusable.focus({ preventScroll: true });
        }
      } else {
        bottomErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 50);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMissingField(null);
    setBounceField(null);

    if (!config) {
      showFormError(t.form.errNotConfigured);
      return;
    }
    if (!config.formEnabled) {
      showFormError(t.form.errPaused);
      return;
    }
    if (employeeName.trim().length < 2) {
      focusMissingField('employeeName', t.form.errName);
      return;
    }
    if (!staffId.trim()) {
      focusMissingField('staffId', t.form.errStaffId);
      return;
    }
    if (phone.trim().length < 6) {
      focusMissingField('phone', t.form.errPhone);
      return;
    }
    if (emiratesIdReqState && !emiratesId.trim()) {
      focusMissingField('emiratesId', t.form.errEmiratesId);
      return;
    }
    if (companyNameReqState && !companyName.trim()) {
      focusMissingField('companyName', t.form.errCompany);
      return;
    }
    if (!location.trim()) {
      focusMissingField('location', t.form.errLocation);
      return;
    }
    if (!otherLocation.trim()) {
      focusMissingField('otherLocation', t.form.errProject);
      return;
    }
    const finalBuilding = buildingFlat.trim();
    const finalRoom = roomNumber.trim();
    if (!finalBuilding) {
      focusMissingField('buildingFlat', t.form.errBuilding);
      return;
    }
    if (!finalRoom) {
      focusMissingField('roomNumber', t.form.errRoom);
      return;
    }
    if (!startDate.trim()) {
      focusMissingField('dates', t.form.errStartDate);
      return;
    }
    if (endDate.trim() && endDate < startDate) {
      focusMissingField('dates', t.form.errEndDate);
      return;
    }
    if (eidPhotoVisibleState && eidPhotoRequiredState) {
      if (!eidFrontData || !eidBackData) {
        focusMissingField('eidPhotos', t.form.errEidPhotos);
        return;
      }
    }
    if (!breakfast && !lunch && !dinner) {
      focusMissingField('meals', t.form.errMeals);
      return;
    }
    if (!declarationAccepted) {
      focusMissingField('declaration', t.form.errDeclaration);
      return;
    }

    setSubmitting(true);
    try {
      const saved = await submitMealRequest({
        employeeName,
        nationality: nationality.trim() || undefined,
        phone,
        staffId,
        emiratesId: emiratesId.trim() || undefined,
        companyName: companyName.trim() || undefined,
        location,
        otherLocation: otherLocation.trim() || undefined,
        buildingFlat: finalBuilding,
        roomNumber: finalRoom,
        startDate,
        endDate: endDate.trim() || undefined,
        requestType: 'kitchen_meal',
        breakfast,
        lunch,
        dinner,
        declarationAccepted,
        photoData: photoData || undefined,
        emiratesIdFrontData: eidPhotoVisibleState ? eidFrontData || undefined : undefined,
        emiratesIdBackData: eidPhotoVisibleState ? eidBackData || undefined : undefined,
        config,
      });
      setSubmittedRecord(saved);
      if (onSubmitted) onSubmitted(saved);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showFormError(parseFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={embedded ? 'w-full overflow-x-clip' : 'min-h-screen bg-[#EDF3FA] flex flex-col overflow-x-clip'}>
      {/* Slim Utility Bar for Admin Login / Return */}
      {!embedded && (
        <div className="no-print w-full bg-white/95 border-b border-slate-200/80 px-4 py-2 flex items-center justify-between gap-4">
          <span className="text-xs font-semibold text-[#0A3B7A] truncate">
            {config?.companyName || 'AL WAFA STER'} · Online Meal Request Portal
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {isAdminView && onBackToAdmin ? (
              <button
                type="button"
                onClick={onBackToAdmin}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0A3B7A] text-white hover:bg-[#082E5F] transition-colors whitespace-nowrap"
              >
                Back to Admin Dashboard
              </button>
            ) : onAdminLogin ? (
              <button
                type="button"
                onClick={onAdminLogin}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#0A3B7A]/20 text-[#0A3B7A] bg-[#F0F6FD] hover:bg-[#E0EEFC] transition-colors whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                Admin Login
              </button>
            ) : null}
          </div>
        </div>
      )}

      {/* Main Centered Form Card (Mobile-First, Crisp Desktop Width) */}
      <div className={embedded ? 'w-full max-w-2xl mx-auto' : 'flex-1 w-full max-w-2xl mx-auto px-1.5 sm:px-6 py-2.5 sm:py-7'}>
        <div className="light-form bg-white rounded-xl sm:rounded-2xl shadow-[0_10px_34px_rgba(10,59,122,0.12)] border border-slate-200/90 overflow-hidden">
          {/* Corporate Header Matching Attached Design */}
          <div className="relative bg-white px-3 sm:px-7 pt-3.5 sm:pt-5 pb-3 sm:pb-4 overflow-hidden">
            {/* Top-right Navy & Lime Swoosh (sized cleanly behind tagline) */}
            <svg
              viewBox="0 0 280 120"
              className="pointer-events-none hidden sm:block absolute top-0 right-0 w-60 h-full"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M16 0 L280 0 L280 120 L86 120 C48 98, 28 60, 16 0 Z"
                fill="#8DC63F"
              />
              <path
                d="M34 0 L280 0 L280 120 L104 120 C66 96, 46 58, 34 0 Z"
                fill="#0A3B7A"
              />
            </svg>
            <svg
              viewBox="0 0 120 72"
              className="pointer-events-none sm:hidden absolute top-0 right-0 w-20 h-16"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M12 0 L120 0 L120 72 C76 60, 38 38, 12 0 Z" fill="#8DC63F" />
              <path d="M28 0 L120 0 L120 62 C82 50, 48 30, 28 0 Z" fill="#0A3B7A" />
            </svg>

            <div className="relative z-10 flex items-center justify-between gap-2 sm:gap-4">
              <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 pr-10 sm:pr-6">
                <AlWafaLogoMark />
                <div className="min-w-0">
                  <p className="font-display text-base sm:text-2xl font-extrabold tracking-tight text-[#0A3B7A] leading-tight">
                    {config?.companyName || 'AL WAFA STER'}
                  </p>
                  <p className="text-[11px] sm:text-sm font-semibold text-[#11335E] leading-snug">
                    {config?.companySubtitle || 'Cleaning & Security Services LLC'}
                  </p>
                </div>
              </div>
              <p className="hidden sm:block shrink-0 text-right text-xs font-semibold italic text-white leading-snug max-w-[144px] self-center">
                {lang === 'en'
                  ? config?.tagline || t.form.tagline
                  : t.form.tagline}
              </p>
            </div>
            <p className="sm:hidden relative z-10 mt-1.5 text-[11px] font-semibold italic text-[#0E7C3A]">
              {lang === 'en'
                ? config?.tagline || t.form.tagline
                : t.form.tagline}
            </p>
          </div>

          {/* Navy Title Banner */}
          <div className="mx-2.5 sm:mx-6 rounded-xl bg-gradient-to-r from-[#072C66] via-[#0A3B7A] to-[#0E4A94] text-white px-3 sm:px-6 py-2.5 sm:py-3.5 flex items-center justify-center gap-2.5 sm:gap-3 shadow-sm">
            <ChefHat className="w-5 h-5 sm:w-7 sm:h-7 shrink-0 text-white" />
            <span className="h-5 sm:h-6 w-px bg-white/40 shrink-0" aria-hidden="true" />
            <h1 className="font-display text-base sm:text-2xl font-bold tracking-tight text-center leading-tight">
              {lang === 'en'
                ? config?.formTitle || t.form.title
                : t.form.title}
            </h1>
          </div>

          {/* Confirmation Screen after Successful Submission */}
          {submittedRecord ? (
            <div className="p-5 sm:p-8 space-y-5">
              <div className="rounded-xl bg-[#EBF7EB] border border-[#9CD3A2] p-5 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-[#0E7C3A] text-white flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h2 className="text-xl font-bold text-[#0E7C3A]">
                  {t.form.successTitle}
                </h2>
                <p className="text-sm text-slate-700">
                  {t.form.successMsgBefore} <strong>{submittedRecord.employeeName}</strong>.{' '}
                  {t.form.successMsgAfter}
                </p>
                <p className="text-xs font-mono text-[#0A3B7A] pt-1" dir="ltr">
                  {t.quick.referenceId} {submittedRecord.id}
                </p>
                {(isPendingOffline(submittedRecord.id) ||
                  (typeof navigator !== 'undefined' && !navigator.onLine)) && (
                  <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 inline-block mt-1">
                    {t.quick.offlineSaved}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-sm">
                {[
                  [t.form.employeeName, submittedRecord.employeeName],
                  ...(submittedRecord.nationality
                    ? [[t.form.nationality, submittedRecord.nationality] as [string, string]]
                    : []),
                  [t.form.staffId, submittedRecord.staffId],
                  ...(submittedRecord.emiratesId
                    ? [[t.form.emiratesId, submittedRecord.emiratesId] as [string, string]]
                    : []),
                  ...(submittedRecord.companyName
                    ? [[t.form.company, submittedRecord.companyName] as [string, string]]
                    : []),
                  [`${t.form.phone} ${t.form.numberWord}`, submittedRecord.phone],
                  [
                    t.form.workLocation,
                    submittedRecord.otherLocation
                      ? `${submittedRecord.location} (${submittedRecord.otherLocation})`
                      : submittedRecord.location,
                  ],
                  [
                    t.form.buildingRoomSummary,
                    `${submittedRecord.buildingFlat} · ${submittedRecord.roomNumber}`,
                  ],
                  [t.form.startDate, submittedRecord.startDate],
                  ...(submittedRecord.endDate
                    ? [[t.form.endDate, submittedRecord.endDate] as [string, string]]
                    : []),
                  [
                    t.form.selectedMealsSummary,
                    [
                      submittedRecord.breakfast ? t.meals.breakfast : null,
                      submittedRecord.lunch ? t.meals.lunch : null,
                      submittedRecord.dinner ? t.meals.dinner : null,
                    ]
                      .filter(Boolean)
                      .join(', ') || t.form.none,
                  ],
                  [t.form.submittedDate, submittedRecord.submittedDate],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="px-4 py-2.5 flex items-center justify-between gap-4"
                  >
                    <span className="text-slate-500 text-xs font-medium">{label}</span>
                    <span className="text-slate-900 font-semibold text-right" dir="auto">
                      {val}
                    </span>
                  </div>
                ))}
                <div className="px-4 py-3 bg-[#EDF5FF] flex items-center justify-between gap-4">
                  <span className="text-[#0A3B7A] font-bold">{t.form.totalAmount}</span>
                  <span className="text-lg font-extrabold font-mono tabular-nums text-[#0A3B7A]" dir="ltr">
                    {formatPrice(submittedRecord.totalAmountAed, currency)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                {onReturnToDashboard && (
                  <button
                    type="button"
                    onClick={onReturnToDashboard}
                    className="flex-1 min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                    {getWorkerSelfServiceStrings(lang).dashboard.backToDashboard}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleReset}
                  className={`${
                    onReturnToDashboard
                      ? 'min-h-[46px] bg-white hover:bg-slate-50 text-[#0A3B7A] border border-slate-300'
                      : 'flex-1 min-h-[46px] bg-[#0057C2] hover:bg-[#00449E] text-white'
                  } inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm transition-colors cursor-pointer`}
                >
                  <RotateCcw className="w-4 h-4" />
                  {t.form.submitAnotherRequest}
                </button>
                {isAdminView && onBackToAdmin && (
                  <button
                    type="button"
                    onClick={onBackToAdmin}
                    className="min-h-[46px] inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-slate-600 hover:bg-slate-700 text-white font-semibold text-sm transition-colors cursor-pointer"
                  >
                    View in Admin Dashboard
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="p-2.5 sm:p-6 space-y-2.5 sm:space-y-5"
            >
              {/* Closed Notice */}
              {!loadingConfig && config && !config.formEnabled && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs sm:text-sm text-amber-900 flex items-center gap-2.5">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                  <span>{t.form.closedNotice}</span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-800 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* SECTION 1: Employee Photo + Name + Staff ID (Same 3-Column Row on Phone & Tablet) */}
              <div className="grid grid-cols-[72px_1fr_76px] sm:grid-cols-[144px_1fr_136px] gap-1.5 sm:gap-3 items-stretch">
                {/* Photo Upload Card */}
                <div className="relative rounded-xl border border-[#BBD9FA] bg-[#EAF4FF] p-1.5 sm:p-3 flex flex-col items-center justify-center text-center min-h-[84px] sm:min-h-[126px] min-w-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handlePhotoChange(e)}
                    className="sr-only"
                    id="employee-photo-upload"
                  />
                  {photoData ? (
                    <div className="relative w-full flex flex-col items-center justify-center">
                      <img
                        src={photoData}
                        alt="Employee preview"
                        className="w-11 h-11 sm:w-20 sm:h-20 rounded-lg sm:rounded-xl object-cover border-2 border-white shadow-sm shrink-0"
                      />
                      <div className="mt-1 sm:mt-1.5 flex items-center gap-1 sm:gap-2">
                        <label
                          htmlFor="employee-photo-upload"
                          className="text-[9px] sm:text-[11px] font-semibold text-[#0057C2] hover:underline cursor-pointer"
                        >
                          {t.form.edit}
                        </label>
                        <span className="text-slate-300 text-[9px]">·</span>
                        <button
                          type="button"
                          onClick={() => setPhotoData('')}
                          className="text-[9px] sm:text-[11px] font-semibold text-rose-600 hover:underline inline-flex items-center"
                          title="Remove photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label
                      htmlFor="employee-photo-upload"
                      className="cursor-pointer flex flex-col items-center justify-center w-full h-full"
                    >
                      <div className="w-9 h-9 sm:w-14 sm:h-14 rounded-full bg-[#DCEBFC] flex items-center justify-center text-[#0A3B7A] shrink-0">
                        <User className="w-5 h-5 sm:w-8 sm:h-8" />
                      </div>
                      <span className="mt-1 sm:mt-1.5 inline-flex items-center gap-0.5 sm:gap-1 text-[9px] sm:text-xs font-bold text-[#0A3B7A] leading-tight whitespace-nowrap">
                        <Camera className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 shrink-0" />
                        {photoBusy ? '...' : t.form.upload}
                        <span className="hidden sm:inline">{t.form.photo}</span>
                      </span>
                      <span className="text-[8px] sm:text-[10px] font-medium text-[#1E569E] leading-tight">
                        (JPG, PNG)
                      </span>
                    </label>
                  )}
                </div>

                {/* Employee Name Card */}
                <div
                  ref={registerFieldRef('employeeName')}
                  className={`rounded-xl border border-slate-200 overflow-hidden flex flex-col min-w-0 bg-white ${getHighlightClass('employeeName')}`}
                >
                  <div className="h-8 sm:h-10 bg-[#DFEEFF] px-2 sm:px-3.5 flex items-center gap-1 sm:gap-2 border-b border-[#CBE0FA] min-w-0">
                    <User className="w-3 h-3 sm:w-4 sm:h-4 text-[#0A3B7A] shrink-0" />
                    <label
                      htmlFor="emp-name"
                      className="text-[10px] sm:text-sm font-bold text-[#0A3B7A] truncate"
                    >
                      {t.form.employeeName} <span className="text-rose-600">*</span>
                    </label>
                  </div>
                  <div className="flex-1 px-1.5 pt-2 pb-1.5 sm:px-3 sm:pt-3 sm:pb-2 bg-white flex flex-col justify-start gap-1">
                    <input
                      id="emp-name"
                      type="text"
                      required
                      value={employeeName}
                      onChange={(e) => {
                        setEmployeeName(e.target.value);
                        if (e.target.value.trim().length >= 2) clearMissingIf('employeeName');
                      }}
                      placeholder={t.form.enterYourName}
                      className="w-full min-w-0 h-[38px] sm:h-[42px] px-2 sm:px-3 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
                    />
                    <div className="relative flex items-center h-5 sm:h-[22px]">
                      <select
                        id="emp-nationality"
                        value={nationality}
                        data-empty={!nationality}
                        onChange={(e) => setNationality(e.target.value)}
                        aria-label={t.form.nationality}
                        className={`nat-select w-full min-w-0 h-full appearance-none pl-1 pr-5 text-[10px] sm:text-xs rounded focus:outline-none cursor-pointer truncate ${
                          nationality ? 'font-semibold' : 'font-medium'
                        }`}
                      >
                        <option value="">{t.form.nationality}</option>
                        {NATIONALITY_OPTIONS.map((nat) => (
                          <option key={nat} value={nat}>
                            {nat}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none w-3 h-3 text-slate-400 absolute right-1 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </div>

                {/* Staff ID Card (Separate Compact Card — Identical Header & Input Baseline) */}
                <div
                  ref={registerFieldRef('staffId')}
                  className={`rounded-xl border border-slate-200 overflow-hidden flex flex-col min-w-0 bg-white ${getHighlightClass('staffId')}`}
                >
                  <div className="h-8 sm:h-10 bg-[#DFEEFF] px-1 sm:px-3 flex items-center justify-center border-b border-[#CBE0FA]">
                    <label
                      htmlFor="emp-staff-id"
                      className="text-[10px] sm:text-sm font-bold text-[#0A3B7A] whitespace-nowrap"
                    >
                      {t.form.staffId} <span className="text-rose-600">*</span>
                    </label>
                  </div>
                  <div className="flex-1 px-1.5 pt-2 pb-1.5 sm:px-3 sm:pt-3 sm:pb-2 bg-white flex flex-col justify-start gap-1">
                    <input
                      id="emp-staff-id"
                      type="text"
                      required
                      dir="ltr"
                      value={staffId}
                      onChange={(e) => {
                        setStaffId(e.target.value);
                        if (e.target.value.trim()) clearMissingIf('staffId');
                      }}
                      placeholder={t.form.idPlaceholder}
                      aria-label={t.form.staffId}
                      maxLength={40}
                      className="w-full min-w-0 h-[38px] sm:h-[42px] px-1.5 sm:px-3 text-xs sm:text-sm font-mono text-center text-slate-900 placeholder:text-slate-400 placeholder:font-sans bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
                    />
                    <span
                      className="h-5 sm:h-[22px] text-[9px] sm:text-[10px] text-slate-400 font-medium flex items-center justify-center select-none truncate"
                      aria-hidden="true"
                    >
                      {t.form.empCode}
                    </span>
                  </div>
                </div>
              </div>

              {/* Employee Details Table Card (Horizontal Label + Input on Both Phone & Tablet) */}
              <div className="rounded-xl border border-slate-200 divide-y divide-slate-200 bg-white">
                {/* Phone Number */}
                <div
                  ref={registerFieldRef('phone')}
                  className={`px-2 py-2 sm:px-4 sm:py-3 grid grid-cols-[96px_1fr] sm:grid-cols-[170px_1fr] gap-1.5 sm:gap-3 items-center ${getHighlightClass('phone')}`}
                >
                  <label
                    htmlFor="emp-phone"
                    className="flex items-center gap-1.5 sm:gap-2.5 text-[11px] sm:text-sm font-bold text-slate-900 leading-tight min-w-0"
                  >
                    <Phone className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0A3B7A] shrink-0" />
                    <span className="min-w-0">
                      {t.form.phone} <span className="hidden sm:inline">{t.form.numberWord}</span>{' '}
                      <span className="text-rose-600">*</span>
                    </span>
                  </label>
                  <input
                    id="emp-phone"
                    type="tel"
                    required
                    dir="ltr"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (e.target.value.trim().length >= 6) clearMissingIf('phone');
                    }}
                    placeholder="e.g. +971 50 123 4567"
                    className="w-full min-w-0 min-h-[38px] sm:min-h-[42px] px-2 sm:px-3 py-1.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
                  />
                </div>

                {/* Emirates ID (Top box = Optional, Bottom box = Required) */}
                <div
                  ref={registerFieldRef('emiratesId')}
                  className={`px-2 py-2 sm:px-4 sm:py-3 grid grid-cols-[96px_1fr] sm:grid-cols-[170px_1fr] gap-1.5 sm:gap-3 items-center ${getHighlightClass('emiratesId')}`}
                >
                  <div className="flex items-center justify-between gap-1 min-w-0">
                    <label
                      htmlFor="emp-emirates-id"
                      className="flex items-center gap-1.5 sm:gap-2.5 text-[11px] sm:text-sm font-bold text-slate-900 leading-tight min-w-0"
                    >
                      <IdCard className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0A3B7A] shrink-0" />
                      <span className="min-w-0">
                        {t.form.emiratesId}
                        {emiratesIdReqState ? (
                          <span className="text-rose-600"> *</span>
                        ) : (
                          <span className="hidden sm:inline text-[10px] font-normal text-slate-400">
                            {' '}
                            {t.optShort}
                          </span>
                        )}
                      </span>
                    </label>
                    {onUpdateFieldRequired && (
                      <FieldRequirementToggle
                        label="Emirates ID"
                        required={emiratesIdReqState}
                        disabled={savingFieldReq === 'emiratesId'}
                        onChange={(next) => void handleToggleFieldRequired('emiratesId', next)}
                      />
                    )}
                  </div>
                  <input
                    id="emp-emirates-id"
                    type="text"
                    dir="ltr"
                    required={emiratesIdReqState}
                    value={emiratesId}
                    onChange={(e) => {
                      setEmiratesId(e.target.value);
                      if (e.target.value.trim()) clearMissingIf('emiratesId');
                    }}
                    placeholder={
                      emiratesIdReqState
                        ? '784-XXXX-XXXXXXX-X'
                        : `784-XXXX-XXXXXXX-X ${t.form.optionalParen}`
                    }
                    maxLength={24}
                    className="w-full min-w-0 min-h-[38px] sm:min-h-[42px] px-2 sm:px-3 py-1.5 text-xs sm:text-sm font-mono text-slate-900 placeholder:text-slate-400 placeholder:font-sans bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
                  />
                </div>

                {/* Company Name (Top box = Optional, Bottom box = Required) */}
                <div
                  ref={registerFieldRef('companyName')}
                  className={`px-2 py-2 sm:px-4 sm:py-3 grid grid-cols-[96px_1fr] sm:grid-cols-[170px_1fr] gap-1.5 sm:gap-3 items-center ${getHighlightClass('companyName')}`}
                >
                  <div className="flex items-center justify-between gap-1 min-w-0">
                    <label
                      htmlFor="emp-company-name"
                      className="flex items-center gap-1.5 sm:gap-2.5 text-[11px] sm:text-sm font-bold text-slate-900 leading-tight min-w-0"
                    >
                      <Briefcase className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0A3B7A] shrink-0" />
                      <span className="min-w-0">
                        {t.form.company}
                        {companyNameReqState ? (
                          <span className="text-rose-600"> *</span>
                        ) : (
                          <span className="hidden sm:inline text-[10px] font-normal text-slate-400">
                            {' '}
                            {t.optShort}
                          </span>
                        )}
                      </span>
                    </label>
                    {onUpdateFieldRequired && (
                      <FieldRequirementToggle
                        label="Company Name"
                        required={companyNameReqState}
                        disabled={savingFieldReq === 'companyName'}
                        onChange={(next) => void handleToggleFieldRequired('companyName', next)}
                      />
                    )}
                  </div>
                  <input
                    id="emp-company-name"
                    type="text"
                    required={companyNameReqState}
                    value={companyName}
                    onChange={(e) => {
                      setCompanyName(e.target.value);
                      if (e.target.value.trim()) clearMissingIf('companyName');
                    }}
                    placeholder={
                      companyNameReqState
                        ? t.form.enterCompany
                        : `${t.form.enterCompany} ${t.form.optionalParen}`
                    }
                    maxLength={120}
                    className="w-full min-w-0 min-h-[38px] sm:min-h-[42px] px-2 sm:px-3 py-1.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0057C2]/30 focus:border-[#0057C2]"
                  />
                </div>

                {/* Work Location (Split 2-Column Row: 7 UAE Emirates + Custom Area/Location Menu Card with Add Button) */}
                <div
                  ref={(el) => {
                    fieldRefs.current.location = el;
                    fieldRefs.current.otherLocation = el;
                  }}
                  className={`px-2 py-2 sm:px-4 sm:py-3 grid grid-cols-[96px_1fr] sm:grid-cols-[170px_1fr] gap-1.5 sm:gap-3 items-center ${
                    missingField === 'location'
                      ? getHighlightClass('location')
                      : getHighlightClass('otherLocation')
                  }`}
                >
                  <label
                    htmlFor="emp-location"
                    className="flex items-center gap-1.5 sm:gap-2.5 text-[11px] sm:text-sm font-bold text-slate-900 leading-tight min-w-0"
                  >
                    <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0A3B7A] shrink-0" />
                    <span className="min-w-0">
                      {t.form.workLocation} <span className="text-rose-600">*</span>
                    </span>
                  </label>
                  <div className="w-full min-w-0">
                    <div className="grid grid-cols-2 divide-x divide-slate-200 rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-[#0057C2]/30 focus-within:border-[#0057C2]">
                      {/* Left: 7 UAE Emirates */}
                      <div className="flex flex-col min-w-0">
                        <span className="h-[22px] sm:h-[24px] px-1.5 sm:px-2.5 flex items-center text-[9px] sm:text-[10px] font-bold uppercase tracking-wide text-[#0A3B7A] bg-[#F4F8FD] border-b border-slate-200/80 rounded-tl-lg truncate">
                          {t.form.emirateState}
                        </span>
                        <div className="relative">
                          <select
                            id="emp-location"
                            required
                            value={location}
                            onChange={(e) => {
                              setLocation(e.target.value);
                              if (e.target.value) clearMissingIf('location');
                            }}
                            aria-label={t.form.emirateState}
                            className="w-full min-w-0 h-[36px] sm:h-[38px] pl-1.5 sm:pl-2.5 pr-5 sm:pr-7 text-xs sm:text-sm text-slate-900 bg-white border-0 rounded-bl-lg appearance-none focus:outline-none truncate"
                          >
                            <option value="">{t.form.select}</option>
                            {UAE_EMIRATES.map((em) => (
                              <option key={em} value={em}>
                                {em}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            className="pointer-events-none w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-500 absolute right-1.5 sm:right-2 top-1/2 -translate-y-1/2"
                            aria-hidden="true"
                          />
                        </div>
                      </div>

                      {/* Right: Custom Project Name Menu Card with Add Button */}
                      <AddableOptionMenu
                        label={t.form.projectName}
                        placeholder={t.form.selectAdd}
                        addPlaceholder={t.form.addProjectPlaceholder}
                        addLabel={t.form.add}
                        value={otherLocation}
                        options={locationList}
                        align="right"
                        onSelect={(val) => {
                          setOtherLocation(val);
                          if (val) clearMissingIf('otherLocation');
                        }}
                        onAdd={(val) =>
                          handleAddOption(val, setExtraLocations, onAddWorkLocation)
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* Building No. & Room No. (Split 2-Column Addable Menu Cards) */}
                <div
                  ref={(el) => {
                    fieldRefs.current.buildingFlat = el;
                    fieldRefs.current.roomNumber = el;
                  }}
                  className={`px-2 py-2 sm:px-4 sm:py-3 grid grid-cols-[96px_1fr] sm:grid-cols-[170px_1fr] gap-1.5 sm:gap-3 items-center ${
                    missingField === 'buildingFlat'
                      ? getHighlightClass('buildingFlat')
                      : getHighlightClass('roomNumber')
                  }`}
                >
                  <label className="flex items-center gap-1.5 sm:gap-2.5 text-[11px] sm:text-sm font-bold text-slate-900 leading-tight min-w-0">
                    <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0A3B7A] shrink-0" />
                    <span className="min-w-0">
                      {t.form.buildingRoom} <span className="text-rose-600">*</span>
                    </span>
                  </label>
                  <div className="w-full min-w-0">
                    <div className="grid grid-cols-2 divide-x divide-slate-200 rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-[#0057C2]/30 focus-within:border-[#0057C2]">
                      <AddableOptionMenu
                        label={t.form.buildingNo}
                        placeholder={t.form.selectAdd}
                        addPlaceholder={t.form.addBuildingPlaceholder}
                        addLabel={t.form.add}
                        value={buildingFlat}
                        options={buildingList}
                        align="left"
                        onSelect={(val) => {
                          setBuildingFlat(val);
                          if (val) clearMissingIf('buildingFlat');
                        }}
                        onAdd={(val) =>
                          handleAddOption(val, setExtraBuildings, onAddBuildingOption)
                        }
                      />
                      <AddableOptionMenu
                        label={t.form.roomNo}
                        placeholder={t.form.selectAdd}
                        addPlaceholder={t.form.addRoomPlaceholder}
                        addLabel={t.form.add}
                        value={roomNumber}
                        options={roomList}
                        align="right"
                        onSelect={(val) => {
                          setRoomNumber(val);
                          if (val) clearMissingIf('roomNumber');
                        }}
                        onAdd={(val) =>
                          handleAddOption(val, setExtraRooms, onAddRoomOption)
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* Start Date & End Date (Split 2-Column Row) */}
                <div
                  ref={registerFieldRef('dates')}
                  className={`px-2 py-2 sm:px-4 sm:py-3 grid grid-cols-[96px_1fr] sm:grid-cols-[170px_1fr] gap-1.5 sm:gap-3 items-center ${getHighlightClass('dates')}`}
                >
                  <label
                    htmlFor="emp-start-date"
                    className="flex items-center gap-1.5 sm:gap-2.5 text-[11px] sm:text-sm font-bold text-slate-900 leading-tight min-w-0"
                  >
                    <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0A3B7A] shrink-0" />
                    <span className="min-w-0">
                      {t.form.startEndDate} <span className="text-rose-600">*</span>
                    </span>
                  </label>
                  <div className="grid grid-cols-2 divide-x divide-slate-200 rounded-lg border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-[#0057C2]/30 focus-within:border-[#0057C2]">
                    <div className="flex flex-col min-w-0">
                      <span className="h-[22px] sm:h-[24px] px-1.5 sm:px-2.5 flex items-center text-[9px] sm:text-[10px] font-bold uppercase tracking-wide text-[#0A3B7A] bg-[#F4F8FD] border-b border-slate-200/80 truncate">
                        {t.form.startDate}
                      </span>
                      <input
                        id="emp-start-date"
                        type="date"
                        required
                        dir="ltr"
                        value={startDate}
                        onChange={(e) => {
                          const val = e.target.value;
                          setStartDate(val);
                          if (val) clearMissingIf('dates');
                          if (endDate && val && endDate < val) {
                            setEndDate('');
                          }
                        }}
                        aria-label={t.form.startDate}
                        className="w-full min-w-0 h-[36px] sm:h-[38px] px-1 sm:px-2 text-[10px] sm:text-sm font-mono tabular-nums text-slate-900 bg-white border-0 focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="h-[22px] sm:h-[24px] px-1.5 sm:px-2.5 flex items-center text-[9px] sm:text-[10px] font-bold uppercase tracking-wide text-[#0A3B7A] bg-[#F4F8FD] border-b border-slate-200/80 truncate">
                        {t.form.endDate}
                      </span>
                      <input
                        id="emp-end-date"
                        type="date"
                        dir="ltr"
                        min={startDate || undefined}
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        aria-label={t.form.endDate}
                        className="w-full min-w-0 h-[36px] sm:h-[38px] px-1 sm:px-2 text-[10px] sm:text-sm font-mono tabular-nums text-slate-900 bg-white border-0 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Emirates ID Front & Back Photo Card (Hidden from workers unless admin ticks Show) */}
              {(eidPhotoVisibleState || Boolean(onUpdateEidPhotoSettings)) && (
                <div className="flex items-center gap-2 sm:gap-2.5">
                  {onUpdateEidPhotoSettings && (
                    <EidPhotoControlToggle
                      visible={eidPhotoVisibleState}
                      required={eidPhotoRequiredState}
                      disabled={savingEidPhotoCfg}
                      onChange={(next) => void handleToggleEidPhotoSettings(next)}
                    />
                  )}
                  <div
                    ref={registerFieldRef('eidPhotos')}
                    className={`flex-1 min-w-0 rounded-xl border overflow-hidden bg-white transition-opacity ${
                      eidPhotoVisibleState
                        ? 'border-slate-200'
                        : 'border-dashed border-slate-300 opacity-70'
                    } ${getHighlightClass('eidPhotos')}`}
                  >
                    <div className="bg-[#DFEEFF] px-3 sm:px-4 py-2 flex items-center justify-between gap-2 border-b border-[#CBE0FA]">
                      <div className="flex items-center gap-2 min-w-0">
                        <IdCard className="w-4 h-4 text-[#0A3B7A] shrink-0" />
                        <h2 className="text-xs sm:text-sm font-bold text-[#0A3B7A] truncate">
                          {t.form.emiratesIdPhoto}
                          {eidPhotoVisibleState && eidPhotoRequiredState ? (
                            <span className="text-rose-600"> *</span>
                          ) : eidPhotoVisibleState ? (
                            <span className="text-[10px] sm:text-[11px] font-medium text-[#1E569E]">
                              {' '}
                              {t.form.optionalParen}
                            </span>
                          ) : null}
                        </h2>
                      </div>
                      {!eidPhotoVisibleState && onUpdateEidPhotoSettings && (
                        <span className="text-[10px] font-semibold text-slate-600 bg-white/80 border border-slate-200 rounded px-1.5 py-0.5 shrink-0">
                          Hidden
                        </span>
                      )}
                    </div>

                    <div className="p-2.5 sm:p-3 grid grid-cols-2 gap-2.5 sm:gap-3">
                      {(
                        [
                          {
                            side: 'front' as const,
                            label: t.form.frontSide,
                            value: eidFrontData,
                            setVal: setEidFrontData,
                            fileRef: eidFrontFileRef,
                            camRef: eidFrontCamRef,
                          },
                          {
                            side: 'back' as const,
                            label: t.form.backSide,
                            value: eidBackData,
                            setVal: setEidBackData,
                            fileRef: eidBackFileRef,
                            camRef: eidBackCamRef,
                          },
                        ] as const
                      ).map((slot) => (
                        <div
                          key={slot.side}
                          className="rounded-lg border border-dashed border-[#9EC4F2] bg-[#F5F9FF] p-2 sm:p-2.5 flex flex-col items-center justify-center gap-1.5 min-h-[82px] sm:min-h-[92px] min-w-0"
                        >
                          <input
                            ref={slot.fileRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) => void handleEidPhotoChange(slot.side, e)}
                            className="sr-only"
                          />
                          <input
                            ref={slot.camRef}
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={(e) => void handleEidPhotoChange(slot.side, e)}
                            className="sr-only"
                          />

                          {slot.value ? (
                            <div className="w-full flex flex-col items-center gap-1.5">
                              <img
                                src={slot.value}
                                alt={`Emirates ID ${slot.label}`}
                                className="w-full h-14 sm:h-16 object-cover rounded-md border border-slate-200 bg-white"
                              />
                              <div className="flex items-center justify-center gap-2 text-[10px] sm:text-[11px] font-semibold">
                                <button
                                  type="button"
                                  onClick={() => slot.fileRef.current?.click()}
                                  className="text-[#0057C2] hover:underline"
                                >
                                  {t.form.change}
                                </button>
                                <span className="text-slate-300">·</span>
                                <button
                                  type="button"
                                  onClick={() => slot.camRef.current?.click()}
                                  className="text-[#0057C2] hover:underline"
                                >
                                  {t.form.camera}
                                </button>
                                <span className="text-slate-300">·</span>
                                <button
                                  type="button"
                                  onClick={() => slot.setVal('')}
                                  className="text-rose-600 hover:underline inline-flex items-center"
                                  aria-label={`Remove Emirates ID ${slot.label}`}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <span className="text-[11px] sm:text-xs font-bold text-[#0A3B7A] truncate max-w-full">
                                {slot.label}
                                {eidPhotoVisibleState && eidPhotoRequiredState && (
                                  <span className="text-rose-600"> *</span>
                                )}
                              </span>
                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-1.5 w-full">
                                <button
                                  type="button"
                                  disabled={eidBusySide === slot.side}
                                  onClick={() => slot.fileRef.current?.click()}
                                  className="w-full sm:flex-1 min-w-0 h-8 px-2.5 rounded-md border border-[#BBD9FA] bg-white hover:bg-[#EAF4FF] text-[#0A3B7A] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
                                >
                                  <Upload className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {eidBusySide === slot.side
                                      ? t.form.loadingShort
                                      : t.form.upload}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={eidBusySide === slot.side}
                                  onClick={() => slot.camRef.current?.click()}
                                  className="w-full sm:flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#0057C2] hover:bg-[#00449E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
                                >
                                  <Camera className="w-3.5 h-3.5 shrink-0" />
                                  <span>{t.form.camera}</span>
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 2: Meal Selection (Prices Controlled Live by Admin) */}
              <div
                ref={registerFieldRef('meals')}
                className={`rounded-xl border border-slate-200 overflow-hidden bg-white ${getHighlightClass('meals')}`}
              >
                <div className="bg-[#DFEEFF] px-4 py-2.5 flex items-center justify-between gap-2 border-b border-[#CBE0FA]">
                  <div className="flex items-center gap-2">
                    <Utensils className="w-4 h-4 text-[#0A3B7A]" />
                    <h2 className="text-sm sm:text-base font-bold text-[#0A3B7A]">
                      {t.form.mealSelection}
                    </h2>
                  </div>
                  <span className="text-[11px] font-medium text-[#1E569E]">
                    {t.form.selectOneTwoThree}
                  </span>
                </div>

                <div className="p-2 sm:p-4 space-y-2.5 sm:space-y-3.5">
                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                    {(
                      [
                        {
                          key: 'breakfast',
                          label: t.meals.breakfast,
                          checked: breakfast,
                          toggle: () => setBreakfast((v) => !v),
                          price: config?.breakfastPriceAed ?? 0,
                          icon: Coffee,
                        },
                        {
                          key: 'lunch',
                          label: t.meals.lunch,
                          checked: lunch,
                          toggle: () => setLunch((v) => !v),
                          price: config?.lunchPriceAed ?? 0,
                          icon: Sun,
                        },
                        {
                          key: 'dinner',
                          label: t.meals.dinner,
                          checked: dinner,
                          toggle: () => setDinner((v) => !v),
                          price: config?.dinnerPriceAed ?? 0,
                          icon: Moon,
                        },
                      ] as const
                    ).map((item) => {
                      const Icon = item.icon;
                      const isEditingThis = editingMeal === item.key;

                      const savePrice = async () => {
                        if (!onUpdateMealPrice) return;
                        const num = Math.max(0, Math.min(5000, Number(editingMealPrice || 0)));
                        if (!Number.isFinite(num)) return;
                        setSavingMealPrice(true);
                        setError('');
                        try {
                          await onUpdateMealPrice(item.key, Number(num.toFixed(2)));
                          setEditingMeal(null);
                        } catch (err) {
                          setError(parseFriendlyError(err));
                        } finally {
                          setSavingMealPrice(false);
                        }
                      };

                      return (
                        <div
                          key={item.key}
                          className={`min-h-[60px] sm:min-h-[76px] p-1.5 sm:p-3 rounded-lg sm:rounded-xl border-2 transition-colors flex flex-col justify-between gap-1.5 sm:gap-2 select-none min-w-0 ${
                            item.checked
                              ? 'border-[#0057C2] bg-[#EDF5FF] text-[#0A3B7A]'
                              : 'border-slate-200 bg-white hover:border-[#9EC4F2] text-slate-800'
                          }`}
                        >
                          <label className="flex items-center justify-between gap-1 sm:gap-2 cursor-pointer min-w-0">
                            <span className="inline-flex items-center gap-1 sm:gap-2 text-[11px] sm:text-sm font-bold min-w-0">
                              <input
                                type="checkbox"
                                checked={item.checked}
                                onChange={() => {
                                  item.toggle();
                                  clearMissingIf('meals');
                                }}
                                className="w-3.5 h-3.5 sm:w-4 sm:h-4 accent-[#0057C2] rounded shrink-0"
                              />
                              <span className="truncate">{item.label}</span>
                            </span>
                            <Icon
                              className={`hidden sm:block w-4 h-4 shrink-0 ${
                                item.checked ? 'text-[#0057C2]' : 'text-slate-400'
                              }`}
                            />
                          </label>

                          {isEditingThis ? (
                            <div
                              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="number"
                                min={0}
                                max={5000}
                                step="0.01"
                                autoFocus
                                value={editingMealPrice}
                                onChange={(e) => setEditingMealPrice(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void savePrice();
                                  } else if (e.key === 'Escape') {
                                    setEditingMeal(null);
                                  }
                                }}
                                aria-label={`${item.label} price in ${currency}`}
                                className="w-full min-w-0 px-1.5 sm:px-2 py-1 text-[11px] sm:text-xs font-mono tabular-nums font-bold text-slate-900 bg-white border border-[#0057C2] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0057C2]/25"
                              />
                              <div className="flex items-center justify-end gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={savingMealPrice}
                                  onClick={() => void savePrice()}
                                  aria-label="Save price"
                                  title="Save"
                                  className="p-1 sm:p-1.5 rounded-md bg-[#0E7C3A] hover:bg-[#0B662F] text-white shrink-0 disabled:opacity-50"
                                >
                                  <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={savingMealPrice}
                                  onClick={() => setEditingMeal(null)}
                                  aria-label="Cancel price edit"
                                  title="Cancel"
                                  className="p-1 sm:p-1.5 rounded-md bg-slate-200 hover:bg-slate-300 text-slate-700 shrink-0"
                                >
                                  <X className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between gap-1 sm:pl-6 min-w-0">
                              <span className="text-[10px] sm:text-xs font-mono tabular-nums font-semibold truncate" dir="ltr">
                                {loadingConfig
                                  ? '...'
                                  : config || onUpdateMealPrice
                                    ? formatPrice(item.price, currency)
                                    : t.form.notSet}
                              </span>
                              {onUpdateMealPrice && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setEditingMeal(item.key);
                                    setEditingMealPrice(String(item.price ?? 0));
                                  }}
                                  aria-label={`Edit ${item.label} price`}
                                  title={`Edit ${item.label} price`}
                                  className="inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-md border border-[#BBD9FA] bg-[#F0F6FD] hover:bg-[#0057C2] text-[#0057C2] hover:text-white transition-colors shrink-0"
                                >
                                  <Pencil className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Price Breakdown + Instant Total */}
                  <div className="rounded-xl bg-[#F5F9FF] border border-[#D4E6FA] p-3.5 space-y-2 text-xs sm:text-sm">
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2 pb-2 border-b border-[#D4E6FA] text-center">
                      <div className="min-w-0">
                        <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                          {t.meals.breakfast}
                        </p>
                        <p
                          dir="ltr"
                          className={`text-xs sm:text-sm font-mono tabular-nums font-bold truncate ${
                            breakfast ? 'text-[#0057C2]' : 'text-slate-400'
                          }`}
                        >
                          {config
                            ? formatPrice(config.breakfastPriceAed, currency)
                            : '—'}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                          {t.meals.lunch}
                        </p>
                        <p
                          dir="ltr"
                          className={`text-xs sm:text-sm font-mono tabular-nums font-bold truncate ${
                            lunch ? 'text-[#0057C2]' : 'text-slate-400'
                          }`}
                        >
                          {config ? formatPrice(config.lunchPriceAed, currency) : '—'}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">
                          {t.meals.dinner}
                        </p>
                        <p
                          dir="ltr"
                          className={`text-xs sm:text-sm font-mono tabular-nums font-bold truncate ${
                            dinner ? 'text-[#0057C2]' : 'text-slate-400'
                          }`}
                        >
                          {config ? formatPrice(config.dinnerPriceAed, currency) : '—'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-0.5">
                      <div className="min-w-0">
                        <p className="font-bold text-[#0A3B7A] text-sm">
                          {t.form.totalAmount} ({currency})
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {selectedMealNames.length > 0
                            ? `${t.form.selectedPrefix} ${selectedMealNames.join(' + ')}`
                            : t.form.noMealSelected}
                        </p>
                      </div>
                      <span
                        dir="ltr"
                        className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#0E7C3A] shrink-0"
                      >
                        {config ? formatPrice(totalAmountAed, currency) : '—'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Declaration Card (Green Corporate Box matching reference) */}
              <div
                ref={registerFieldRef('declaration')}
                className={`rounded-xl bg-[#EBF7EB] border border-[#9CD3A2] p-3.5 sm:p-4 space-y-2 ${getHighlightClass('declaration')}`}
              >
                <div className="flex items-center gap-2 text-[#0E7C3A]">
                  <ShieldCheck className="w-5 h-5 shrink-0" />
                  <h2 className="text-sm sm:text-base font-bold">{t.form.declarationTitle}</h2>
                </div>
                <label className="flex items-start gap-2.5 cursor-pointer text-xs sm:text-sm text-slate-800 leading-relaxed">
                  <input
                    type="checkbox"
                    checked={declarationAccepted}
                    onChange={(e) => {
                      setDeclarationAccepted(e.target.checked);
                      if (e.target.checked) clearMissingIf('declaration');
                    }}
                    className="w-4 h-4 mt-0.5 accent-[#0E7C3A] shrink-0"
                  />
                  <span>
                    {translateDefaultDeclaration(config?.declarationText, lang)}
                  </span>
                </label>
              </div>

              {/* Error banner right above Submit button so mobile users always see it */}
              {error && (
                <div
                  ref={bottomErrorRef}
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border-2 border-rose-300 text-xs sm:text-sm font-medium text-rose-800 flex items-start gap-2 shadow-sm"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* SECTION 3: Submit & Reset Buttons */}
              <div className="grid grid-cols-[1.45fr_1fr] sm:grid-cols-[1.5fr_1fr] gap-2.5 sm:gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submitting || !formReady}
                  className="min-h-[48px] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 rounded-xl bg-[#0057C2] hover:bg-[#00449E] active:scale-[0.99] text-white font-bold text-sm sm:text-base shadow-md shadow-blue-900/15 transition-all disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  <Send className="w-4 h-4 shrink-0 rtl:rotate-180" />
                  {submitting ? t.form.submitting : t.form.submitRequest}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={submitting}
                  className="min-h-[48px] inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 rounded-xl bg-[#64748B] hover:bg-[#475569] active:scale-[0.99] text-white font-bold text-sm sm:text-base transition-all disabled:opacity-50 whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  {t.form.reset}
                </button>
              </div>
            </form>
          )}

          {/* Corporate Footer Swoosh Matching Attached Design */}
          <div className="relative bg-gradient-to-r from-[#062B66] via-[#0A3B7A] to-[#062B66] text-white px-4 py-3 sm:py-3.5 text-center overflow-hidden">
            <svg
              viewBox="0 0 120 56"
              className="pointer-events-none absolute left-0 bottom-0 w-14 h-9 sm:w-24 sm:h-12"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 0 L0 56 L112 56 C62 48, 28 30, 0 0 Z" fill="#8DC63F" />
            </svg>
            <svg
              viewBox="0 0 120 56"
              className="pointer-events-none absolute right-0 bottom-0 w-14 h-9 sm:w-24 sm:h-12"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M120 0 L120 56 L8 56 C58 48, 92 30, 120 0 Z" fill="#8DC63F" />
            </svg>
            <div className="relative z-10 flex items-center justify-center gap-3">
              <span className="hidden sm:block h-px w-16 bg-white/40" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-semibold italic tracking-wide">
                {t.form.thankYouFooter}
              </p>
              <span className="hidden sm:block h-px w-16 bg-white/40" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
