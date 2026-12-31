import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, Printer, Upload, UserCheck } from 'lucide-react';
import { parseFriendlyError } from '../lib/firebase';
import { Lang } from '../lib/i18n';
import { compressImageFile, formatAed, todayKey } from '../lib/imageUtils';
import {
  getWorkerKyc,
  submitWorkerRegistration,
} from '../services/cateringService';
import {
  DEFAULT_APP_SETTINGS,
  FoodPackage,
  MEAL_PLAN_META,
  MealPlan,
  Worker,
  WorkerFormSettings,
} from '../types/catering';
import { QrDisplay } from './QrDisplay';

interface WorkerRegistrationPortalProps {
  lang: Lang;
  packages: FoodPackage[];
  isSignedIn: boolean;
  isStaff: boolean;
  ownWorker: Worker | null;
  formSettings?: WorkerFormSettings;
  supportContact?: string;
  onSignIn: () => void;
  onSubmitted: () => void;
}

export function WorkerRegistrationPortal({
  lang,
  packages,
  isSignedIn,
  isStaff,
  ownWorker,
  formSettings,
  supportContact,
  onSignIn,
  onSubmitted,
}: WorkerRegistrationPortalProps) {
  const isBn = lang === 'bn';
  const cfg = formSettings || DEFAULT_APP_SETTINGS.workerForm;
  const activePackages = packages.filter((p) => p.active);

  const [fullName, setFullName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [emiratesIdNumber, setEmiratesIdNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [villaNumber, setVillaNumber] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [projectName, setProjectName] = useState('');
  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('');
  const [nationality, setNationality] = useState('');
  const [joiningDate, setJoiningDate] = useState(todayKey());

  const [profilePhotoData, setProfilePhotoData] = useState('');
  const [eidFrontData, setEidFrontData] = useState('');
  const [eidBackData, setEidBackData] = useState('');

  const [selectedPkgId, setSelectedPkgId] = useState(activePackages[0]?.id || '');
  const [customDays, setCustomDays] = useState(20);
  const [customMealPlan, setCustomMealPlan] = useState<MealPlan>('all_meals');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const registrationUrl = `${window.location.origin}${window.location.pathname}?register=1`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(registrationUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  useEffect(() => {
    if (!selectedPkgId && activePackages.length > 0) {
      setSelectedPkgId(activePackages[0].id);
    }
  }, [activePackages, selectedPkgId]);

  // Pre-fill when worker has correction requested
  useEffect(() => {
    if (ownWorker && !isStaff && ownWorker.applicationStatus === 'correction_requested') {
      setFullName(ownWorker.fullName);
      setEmployeeId(ownWorker.employeeId);
      setPhone(ownWorker.phone);
      setRoomNumber(ownWorker.roomNumber);
      setVillaNumber(ownWorker.villaNumber);
      setCompanyName(ownWorker.companyName);
      setProjectName(ownWorker.projectName || '');
      setDepartment(ownWorker.department);
      setDesignation(ownWorker.designation);
      setNationality(ownWorker.nationality);
      setJoiningDate(ownWorker.joiningDate);
      if (ownWorker.activePackageId) setSelectedPkgId(ownWorker.activePackageId);
      void getWorkerKyc(ownWorker.id).then((kyc) => {
        if (kyc) {
          setEmiratesIdNumber(kyc.emiratesIdNumber);
          if (kyc.profilePhotoData) setProfilePhotoData(kyc.profilePhotoData);
          if (kyc.eidFrontData) setEidFrontData(kyc.eidFrontData);
          if (kyc.eidBackData) setEidBackData(kyc.eidBackData);
        }
      });
    }
  }, [ownWorker, isStaff]);

  const selectedPackage =
    activePackages.find((p) => p.id === selectedPkgId) || activePackages[0];

  const handleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (v: string) => void,
    maxChars: number
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFile(file, 720, 0.65, maxChars);
      setter(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!isSignedIn) {
      setError(isBn ? 'আবেদন জমা দেওয়ার আগে অনুগ্রহ করে সাইন ইন করুন।' : 'Please sign in before submitting your registration.');
      return;
    }
    if (!selectedPackage) {
      setError(isBn ? 'একটি খাবারের প্যাকেজ নির্বাচন করুন।' : 'Please select a food subscription package.');
      return;
    }
    if (cfg.showProfilePhoto && cfg.requireProfilePhoto && !profilePhotoData) {
      setError(isBn ? 'অনুগ্রহ করে প্রোফাইল ছবি আপলোড করুন।' : 'Please upload a profile photo.');
      return;
    }
    if (cfg.showEidFront && cfg.requireEidFront && !eidFrontData) {
      setError(isBn ? 'অনুগ্রহ করে এমিরেটস আইডির সামনের ছবি আপলোড করুন।' : 'Please upload the front photo of your Emirates ID.');
      return;
    }
    if (cfg.showEidBack && cfg.requireEidBack && !eidBackData) {
      setError(isBn ? 'অনুগ্রহ করে এমিরেটস আইডির পিছনের ছবি আপলোড করুন।' : 'Please upload the back photo of your Emirates ID.');
      return;
    }
    setSubmitting(true);
    try {
      const editingCorrection =
        !isStaff && ownWorker && ownWorker.applicationStatus === 'correction_requested';
      await submitWorkerRegistration({
        workerId: editingCorrection ? ownWorker.id : undefined,
        fullName,
        employeeId,
        emiratesIdNumber,
        phone,
        roomNumber,
        villaNumber,
        companyName,
        projectName,
        department,
        designation,
        nationality,
        joiningDate,
        profilePhotoData: profilePhotoData || undefined,
        eidFrontData: eidFrontData || undefined,
        eidBackData: eidBackData || undefined,
        selectedPackage,
        customDays: selectedPackage.durationType === 'custom' ? customDays : undefined,
        customMealPlan: selectedPackage.durationType === 'custom' ? customMealPlan : undefined,
        isAdminCreated: isStaff,
      });
      setSuccessMsg(
        isBn
          ? 'রেজিস্ট্রেশন সফলভাবে জমা হয়েছে! ম্যানেজমেন্ট অনুমোদনের পর আপনার সাবস্ক্রিপশন ও QR কোড সক্রিয় হবে।'
          : 'Registration submitted successfully! Your subscription and unique QR code will activate once Management approves your application.'
      );
      if (isStaff) {
        setFullName('');
        setEmployeeId('');
        setEmiratesIdNumber('');
        setPhone('');
        setRoomNumber('');
        setVillaNumber('');
        setProjectName('');
        setProfilePhotoData('');
        setEidFrontData('');
        setEidBackData('');
      }
      onSubmitted();
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header with Optional Registration QR Banner */}
      <div className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden grid grid-cols-1 ${cfg.showQrBanner ? 'lg:grid-cols-3' : ''} items-stretch`}>
        <div className={`${cfg.showQrBanner ? 'lg:col-span-2' : ''} p-6 sm:p-8 flex flex-col justify-center`}>
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
            {isBn ? 'কর্মী রেজিস্ট্রেশন ও ফুড সাবস্ক্রিপশন পোর্টাল' : 'Worker Registration & Meal Subscription Portal'}
          </p>
          <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {isBn ? cfg.titleBn || DEFAULT_APP_SETTINGS.workerForm.titleBn : cfg.titleEn || DEFAULT_APP_SETTINGS.workerForm.titleEn}
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            {isBn ? cfg.subtitleBn || DEFAULT_APP_SETTINGS.workerForm.subtitleBn : cfg.subtitleEn || DEFAULT_APP_SETTINGS.workerForm.subtitleEn}
          </p>
          {supportContact && (
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
              {isBn ? 'সহায়তা:' : 'Support:'} {supportContact}
            </p>
          )}
          {!isSignedIn && (
            <div className="mt-5">
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2.5 text-sm font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors"
              >
                {isBn ? 'Google দিয়ে সাইন ইন করে আবেদন শুরু করুন' : 'Sign in with Google to Submit Registration'}
              </button>
            </div>
          )}
        </div>
        {cfg.showQrBanner && (
          <div className="bg-slate-50 dark:bg-slate-900/70 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 p-6 flex flex-col items-center justify-center text-center">
            <QrDisplay value={registrationUrl} size={136} />
            <p className="mt-3 text-xs font-semibold text-slate-900 dark:text-slate-100">
              {isBn ? 'রেজিস্ট্রেশন QR কোড' : 'Direct Registration QR'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-[220px] leading-relaxed">
              {isBn
                ? '১. স্ক্যান করে ফর্ম পূরণ → ২. ওয়েবসাইটে আবেদন আসবে → ৩. টাকা গ্রহণ ও অনুমোদনে চালু হবে।'
                : '1. Scan & submit form → 2. Shows in Approvals → 3. Accept payment & approve to activate.'}
            </p>
            <div className="no-print mt-3 flex items-center gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800"
              >
                <Printer className="w-3.5 h-3.5" />
                {isBn ? 'QR প্রিন্ট' : 'Print QR'}
              </button>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:text-blue-800"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink
                  ? isBn
                    ? 'কপি হয়েছে'
                    : 'Copied!'
                  : isBn
                    ? 'লিঙ্ক কপি'
                    : 'Copy Link'}
              </button>
            </div>
          </div>
        )}
      </div>

      {cfg.noticeText && (
        <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/70 text-xs sm:text-sm text-blue-900 dark:text-sky-200 font-medium">
          {cfg.noticeText}
        </div>
      )}

      {!cfg.enabled && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/70 text-sm text-amber-900 dark:text-amber-200">
          {isStaff
            ? isBn
              ? 'সতর্কতা: সেটিংস থেকে সাধারণ লেবারদের জন্য এই ফর্মটি বর্তমানে বন্ধ রাখা হয়েছে (স্টাফ প্রিভিউ চালু আছে)।'
              : 'Notice: Public registration is currently paused in Settings (staff preview remains accessible).'
            : cfg.closedMessage || DEFAULT_APP_SETTINGS.workerForm.closedMessage}
        </div>
      )}

      {/* Existing Worker Status Card (for worker accounts) */}
      {!isStaff && ownWorker && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <UserCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {isBn ? 'আপনার বর্তমান আবেদন স্ট্যাটাস' : 'Your Catering Application'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{ownWorker.employeeId}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{ownWorker.fullName}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {isBn ? 'আবেদন স্ট্যাটাস:' : 'Application Status:'}{' '}
              <strong
                className={
                  ownWorker.applicationStatus === 'approved'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : ownWorker.applicationStatus === 'rejected' || ownWorker.applicationStatus === 'suspended'
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-amber-700 dark:text-amber-400'
                }
              >
                {ownWorker.applicationStatus.replace('_', ' ')}
              </strong>{' '}
              · {isBn ? 'সাবস্ক্রিপশন:' : 'Subscription:'}{' '}
              <strong className={ownWorker.subscriptionStatus === 'active' ? 'text-teal-700 dark:text-teal-400' : 'text-slate-700 dark:text-slate-300'}>
                {ownWorker.subscriptionStatus}
              </strong>
            </p>
            {ownWorker.reviewNotes && (
              <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 rounded-lg px-3 py-2 mt-2">
                {isBn ? 'ম্যানেজমেন্ট নোট:' : 'Management note:'} {ownWorker.reviewNotes}
              </p>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {ownWorker.activePackageName} · {ownWorker.subscriptionStartDate} → {ownWorker.subscriptionEndDate} · Villa {ownWorker.villaNumber} / Room {ownWorker.roomNumber}
            </p>
          </div>
          {ownWorker.applicationStatus === 'approved' && ownWorker.qrToken && (
            <div className="flex flex-col items-center shrink-0">
              <QrDisplay value={ownWorker.qrToken} size={128} />
              <span className="mt-1.5 text-[11px] font-mono text-slate-600 dark:text-slate-400">{ownWorker.qrToken}</span>
            </div>
          )}
        </div>
      )}

      {/* Hide form if closed (for public users) or if worker already submitted */}
      {(isStaff || (cfg.enabled && (!ownWorker || ownWorker.applicationStatus === 'correction_requested' || ownWorker.applicationStatus === 'rejected'))) && (
        <form onSubmit={handleSubmit} className="space-y-8">
          {error && (
            <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-sm text-rose-800 dark:text-rose-300">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-sm text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {successMsg}
            </div>
          )}

          {/* Section 1: Worker Personal & Employment Details */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800/80 pb-3">
              {isBn ? '১. কর্মীর ব্যক্তিগত ও কোম্পানির তথ্য' : '01. Worker Identity & Employment Information'}
            </h2>
            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                { show: true, label: isBn ? 'পূর্ণ নাম (Full Name) *' : 'Full Name *', val: fullName, set: setFullName, req: true, ph: 'e.g. Mohammad Rahim' },
                { show: true, label: isBn ? 'এমপ্লয়ি আইডি (Employee ID) *' : 'Employee ID Number *', val: employeeId, set: setEmployeeId, req: true, ph: 'e.g. EMP-1045' },
                { show: cfg.showEid, label: `${isBn ? 'এমিরেটস আইডি (Emirates ID)' : 'Emirates ID Number'}${cfg.requireEid ? ' *' : ''}`, val: emiratesIdNumber, set: setEmiratesIdNumber, req: cfg.requireEid, ph: '784-1992-1234567-1' },
                { show: true, label: isBn ? 'মোবাইল নম্বর (Phone) *' : 'Phone Number *', val: phone, set: setPhone, req: true, ph: '+971 50 123 4567' },
                { show: cfg.showRoom, label: `${isBn ? 'রুম নম্বর (Room Number)' : 'Room Number'}${cfg.requireRoom ? ' *' : ''}`, val: roomNumber, set: setRoomNumber, req: cfg.requireRoom, ph: '204' },
                { show: cfg.showCompany, label: `${isBn ? 'কোম্পানির নাম (Company)' : 'Company Name'}${cfg.requireCompany ? ' *' : ''}`, val: companyName, set: setCompanyName, req: cfg.requireCompany, ph: 'Gulf Horizon Contracting' },
                { show: cfg.showDepartment, label: `${isBn ? 'ডিপার্টমেন্ট (Department)' : 'Department'}${cfg.requireDepartment ? ' *' : ''}`, val: department, set: setDepartment, req: cfg.requireDepartment, ph: 'Civil / MEP' },
                { show: cfg.showDesignation, label: `${isBn ? 'পদবি (Designation)' : 'Designation'}${cfg.requireDesignation ? ' *' : ''}`, val: designation, set: setDesignation, req: cfg.requireDesignation, ph: 'Technician' },
                { show: cfg.showNationality, label: `${isBn ? 'জাতীয়তা (Nationality)' : 'Nationality'}${cfg.requireNationality ? ' *' : ''}`, val: nationality, set: setNationality, req: cfg.requireNationality, ph: 'Bangladesh' },
              ]
                .filter((f) => f.show)
                .map((f) => (
                  <label key={f.label} className="block">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{f.label}</span>
                    <input
                      type="text"
                      required={f.req}
                      value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      placeholder={f.ph}
                      className="mt-1.5 w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                    />
                  </label>
                ))}
              {cfg.showVilla && (
                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {isBn ? 'ভিলা নম্বর (Villa Number)' : 'Villa Number'}{cfg.requireVilla ? ' *' : ''}
                  </span>
                  <input
                    type="text"
                    required={cfg.requireVilla}
                    list="villa-suggestions"
                    value={villaNumber}
                    onChange={(e) => setVillaNumber(e.target.value)}
                    placeholder="Villa-12"
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                  />
                  <datalist id="villa-suggestions">
                    {cfg.villaPresets.map((v) => (
                      <option key={v} value={v} />
                    ))}
                  </datalist>
                </label>
              )}
              {cfg.showProject && (
                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {isBn ? 'প্রজেক্টের নাম (Project Name)' : 'Project Name'}{cfg.requireProject ? ' *' : ''}
                  </span>
                  <input
                    type="text"
                    required={cfg.requireProject}
                    list="project-suggestions"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder={isBn ? 'যেমন: DTC, Medical, Metro' : 'e.g. DTC, Medical, Metro'}
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                  />
                  <datalist id="project-suggestions">
                    {cfg.projectPresets.map((preset) => (
                      <option key={preset} value={preset} />
                    ))}
                  </datalist>
                  {cfg.projectPresets.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {cfg.projectPresets.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setProjectName(preset)}
                          className={`px-2 py-0.5 text-[10px] font-semibold rounded border transition-colors ${
                            projectName.trim().toLowerCase() === preset.toLowerCase()
                              ? 'bg-teal-700 text-white border-teal-700'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-600'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  )}
                </label>
              )}
              {cfg.showJoiningDate && (
                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {isBn ? 'যোগদানের তারিখ (Joining Date)' : 'Joining Date'}{cfg.requireJoiningDate ? ' *' : ''}
                  </span>
                  <input
                    type="date"
                    required={cfg.requireJoiningDate}
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="mt-1.5 w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
                  />
                </label>
              )}
            </div>
          </div>

          {/* Section 2: Photos & Emirates ID Uploads (conditionally rendered from Settings) */}
          {(cfg.showProfilePhoto || cfg.showEidFront || cfg.showEidBack) && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800/80 pb-3">
                {isBn ? '২. ছবি এবং এমিরেটস আইডি আপলোড' : '02. Profile Photo & Emirates ID Documents'}
              </h2>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {isBn
                  ? 'সব ডকুমেন্ট স্বয়ংক্রিয়ভাবে কম্প্রেস করে নিরাপদ ব্যক্তিগত সাব-কালেকশনে সংরক্ষণ করা হয়।'
                  : 'Documents are compressed and isolated inside a restricted KYC record accessible only to you and verified Management.'}
              </p>
              <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-5">
                {[
                  {
                    show: cfg.showProfilePhoto,
                    title: `${isBn ? 'প্রোফাইল ছবি' : 'Profile Photo'}${cfg.requireProfilePhoto ? ' *' : ''}`,
                    preview: profilePhotoData,
                    setter: setProfilePhotoData,
                    maxChars: 170000,
                  },
                  {
                    show: cfg.showEidFront,
                    title: `${isBn ? 'এমিরেটস আইডি (সামনের দিক)' : 'Emirates ID Front'}${cfg.requireEidFront ? ' *' : ''}`,
                    preview: eidFrontData,
                    setter: setEidFrontData,
                    maxChars: 210000,
                  },
                  {
                    show: cfg.showEidBack,
                    title: `${isBn ? 'এমিরেটস আইডি (পিছনের দিক)' : 'Emirates ID Back'}${cfg.requireEidBack ? ' *' : ''}`,
                    preview: eidBackData,
                    setter: setEidBackData,
                    maxChars: 210000,
                  },
                ]
                  .filter((u) => u.show)
                  .map((u) => (
                    <label
                      key={u.title}
                      className="block border border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 hover:border-teal-600 transition-colors cursor-pointer bg-slate-50/60 dark:bg-slate-800/50"
                    >
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200 block mb-2">{u.title}</span>
                      {u.preview ? (
                        <img
                          src={u.preview}
                          alt={u.title}
                          className="w-full h-36 object-cover rounded-lg border border-slate-200 dark:border-slate-800"
                        />
                      ) : (
                        <div className="w-full h-36 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-slate-400">
                          <Upload className="w-5 h-5 mb-1.5" />
                          <span className="text-xs">{isBn ? 'ছবি নির্বাচন করুন' : 'Select image'}</span>
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => void handleImageUpload(e, u.setter, u.maxChars)}
                      />
                    </label>
                  ))}
              </div>
            </div>
          )}

          {/* Section 3: Food Subscription Selection */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800/80 pb-3">
              {isBn ? '৩. খাবারের প্যাকেজ নির্বাচন করুন' : '03. Select Food Subscription Package'}
            </h2>
            {activePackages.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                {isBn
                  ? 'এখনো কোনো খাবারের প্যাকেজ যুক্ত করা হয়নি। অ্যাডমিন ড্যাশবোর্ড থেকে "Initialize Catalog" বাটনে ক্লিক করুন।'
                  : 'No active food packages configured yet. An administrator can initialize default packages from the Overview Dashboard.'}
              </p>
            ) : (
              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {activePackages.map((pkg) => {
                  const meta = MEAL_PLAN_META[pkg.mealPlan];
                  const selected = pkg.id === selectedPkgId;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPkgId(pkg.id)}
                      className={`text-left rounded-xl border overflow-hidden transition-colors flex flex-col ${
                        selected
                          ? 'border-teal-700 ring-2 ring-teal-700/20 bg-teal-50/30 dark:bg-teal-950/25'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                      }`}
                    >
                      <div className="h-32 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <img
                          src={meta.image}
                          alt={pkg.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {isBn && pkg.nameBn ? pkg.nameBn : pkg.name}
                            </h3>
                            <span className="text-sm font-bold font-mono tabular-nums text-teal-800 dark:text-teal-300 shrink-0">
                              {formatAed(pkg.priceAed)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {pkg.durationDays} {isBn ? 'দিন' : 'days'} · {isBn ? meta.labelBn : meta.label} · {pkg.totalMeals} {isBn ? 'বেলা' : 'meals'}
                          </p>
                          {pkg.description && (
                            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{pkg.description}</p>
                          )}
                        </div>
                        <p className="mt-3 text-xs font-medium text-teal-700 dark:text-teal-400">
                          {selected
                            ? isBn
                              ? 'নির্বাচিত প্যাকেজ'
                              : 'Selected'
                            : isBn
                              ? 'নির্বাচন করুন'
                              : 'Select package'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {cfg.allowCustomPackage && selectedPackage?.durationType === 'custom' && (
              <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {isBn ? 'কাস্টম মেয়াদ (দিন)' : 'Custom Duration (Days)'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={366}
                    value={customDays}
                    onChange={(e) => setCustomDays(Number(e.target.value))}
                    className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg font-mono"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {isBn ? 'খাবারের ধরন' : 'Meal Combination'}
                  </span>
                  <select
                    value={customMealPlan}
                    onChange={(e) => setCustomMealPlan(e.target.value as MealPlan)}
                    className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900"
                  >
                    {Object.entries(MEAL_PLAN_META).map(([key, meta]) => (
                      <option key={key} value={key}>
                        {isBn ? meta.labelBn : meta.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={submitting || !selectedPackage}
              className="px-6 py-2.5 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors disabled:opacity-60"
            >
              {submitting
                ? isBn
                  ? 'জমা হচ্ছে...'
                  : 'Submitting...'
                : isBn
                  ? 'আবেদন জমা দিন'
                  : 'Submit Application for Review'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
