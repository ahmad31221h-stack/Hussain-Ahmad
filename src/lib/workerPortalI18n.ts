export type WorkerPortalLang = 'en' | 'bn' | 'ne' | 'hi' | 'am' | 'ur' | 'ar';

export interface LanguageOption {
  code: WorkerPortalLang;
  nativeName: string;
  englishName: string;
  shortCode: string;
  dir: 'ltr' | 'rtl';
}

export const WORKER_PORTAL_LANGUAGES: LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', shortCode: 'EN', dir: 'ltr' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', shortCode: 'বাং', dir: 'ltr' },
  { code: 'ne', nativeName: 'नेपाली', englishName: 'Nepali', shortCode: 'ने', dir: 'ltr' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', shortCode: 'हि', dir: 'ltr' },
  { code: 'am', nativeName: 'አማርኛ', englishName: 'Amharic', shortCode: 'አማ', dir: 'ltr' },
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu', shortCode: 'اردو', dir: 'rtl' },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', shortCode: 'عربي', dir: 'rtl' },
];

const STORAGE_KEY = 'mesapro_worker_lang_v1';

export function loadSavedWorkerLang(): WorkerPortalLang {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw && WORKER_PORTAL_LANGUAGES.some((l) => l.code === raw)) {
      return raw as WorkerPortalLang;
    }
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export function saveWorkerLang(lang: WorkerPortalLang): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export interface WorkerPortalStrings {
  dir: 'ltr' | 'rtl';
  loading: string;
  selectLanguage: string;
  back: string;
  next: string;
  nextContinue: string;
  viewRules: string;
  chooseOption: string;
  optional: string;
  optShort: string;
  meals: {
    breakfast: string;
    lunch: string;
    dinner: string;
  };
  rules: {
    title: string;
    lines: string[];
  };
  menu: {
    form: { label: string; desc: string };
    pause_meal: { label: string; desc: string };
    restart_meal: { label: string; desc: string };
    complaint: { label: string; desc: string };
  };
  quick: {
    pauseTitle: string;
    pauseSubtitle: string;
    restartTitle: string;
    restartSubtitle: string;
    complaintTitle: string;
    complaintSubtitle: string;
    pauseSentTitle: string;
    restartSentTitle: string;
    complaintSentTitle: string;
    thankYouPrefix: string;
    adminReceived: string;
    referenceId: string;
    offlineSaved: string;
    submitAnother: string;
    backToOptions: string;
    fullName: string;
    fullNamePlaceholder: string;
    staffId: string;
    staffIdPlaceholder: string;
    phoneNumber: string;
    whichMealsPause: string;
    whichMealsRestart: string;
    stopFromDate: string;
    restartFromDate: string;
    returnDate: string;
    reason: string;
    note: string;
    reasonPlaceholder: string;
    notePlaceholder: string;
    issueCategory: string;
    complaintDetails: string;
    complaintPlaceholder: string;
    submitting: string;
    submitPause: string;
    submitRestart: string;
    submitComplaint: string;
    errName: string;
    errStaffId: string;
    errPhone: string;
    errMeals: string;
    errStopDate: string;
    errRestartDate: string;
    errReturnDate: string;
    errComplaint: string;
    categories: Record<string, string>;
  };
  form: {
    title: string;
    tagline: string;
    thankYouFooter: string;
    closedNotice: string;
    upload: string;
    photo: string;
    edit: string;
    employeeName: string;
    enterYourName: string;
    nationality: string;
    staffId: string;
    idPlaceholder: string;
    empCode: string;
    phone: string;
    numberWord: string;
    emiratesId: string;
    company: string;
    enterCompany: string;
    optionalParen: string;
    workLocation: string;
    emirateState: string;
    select: string;
    projectName: string;
    selectAdd: string;
    addProjectPlaceholder: string;
    buildingRoom: string;
    buildingNo: string;
    addBuildingPlaceholder: string;
    roomNo: string;
    addRoomPlaceholder: string;
    add: string;
    startEndDate: string;
    startDate: string;
    endDate: string;
    emiratesIdPhoto: string;
    frontSide: string;
    backSide: string;
    camera: string;
    change: string;
    loadingShort: string;
    mealSelection: string;
    selectOneTwoThree: string;
    notSet: string;
    totalAmount: string;
    selectedPrefix: string;
    noMealSelected: string;
    declarationTitle: string;
    declarationText: string;
    submitRequest: string;
    submitting: string;
    reset: string;
    successTitle: string;
    successMsgBefore: string;
    successMsgAfter: string;
    submitAnotherRequest: string;
    buildingRoomSummary: string;
    selectedMealsSummary: string;
    submittedDate: string;
    none: string;
    errNotConfigured: string;
    errPaused: string;
    errName: string;
    errStaffId: string;
    errPhone: string;
    errEmiratesId: string;
    errCompany: string;
    errLocation: string;
    errProject: string;
    errBuilding: string;
    errRoom: string;
    errStartDate: string;
    errEndDate: string;
    errEidPhotos: string;
    errMeals: string;
    errDeclaration: string;
    errPhotoType: string;
    errEidPhotoType: string;
  };
}

export const DEFAULT_RULE_KEYS = [
  'Please submit your meal request before 8:00 PM for the next day.',
  'Always carry your Staff ID when collecting meals from the kitchen.',
  'To pause or restart meals, submit your request at least 1 day in advance.',
  'Only collect meals assigned to your own Staff ID unless approved by admin.',
  'Please do not waste food — keep the dining area clean after every meal.',
  'For any issue with food quality, timing, or billing, use the Complaint option.',
];

const DEFAULT_DECLARATION =
  'I hereby request to start taking meals from the kitchen from the above date.';

const EN: WorkerPortalStrings = {
  dir: 'ltr',
  loading: 'Loading...',
  selectLanguage: 'Select Language',
  back: 'Back',
  next: 'Next',
  nextContinue: 'Next — Continue',
  viewRules: 'View Rules & Guidelines',
  chooseOption: 'Please choose an option to continue',
  optional: '(Optional)',
  optShort: '(Opt.)',
  meals: {
    breakfast: 'Breakfast',
    lunch: 'Lunch',
    dinner: 'Dinner',
  },
  rules: {
    title: 'Kitchen Rules & Guidelines',
    lines: DEFAULT_RULE_KEYS,
  },
  menu: {
    form: { label: 'Meal Form', desc: 'Request new daily kitchen meals' },
    pause_meal: { label: 'Pause Meal', desc: 'Temporarily stop your meals' },
    restart_meal: { label: 'Restart Meal', desc: 'Turn your paused meals back on' },
    complaint: { label: 'Complaint', desc: 'Report food or service issues' },
  },
  quick: {
    pauseTitle: 'Pause / Stop Meal',
    pauseSubtitle: 'Request to temporarily stop your daily kitchen meals.',
    restartTitle: 'Restart / Resume Meal',
    restartSubtitle: 'Request to turn your daily kitchen meals back on.',
    complaintTitle: 'Submit a Complaint',
    complaintSubtitle: 'Share any issue about food quality, timing, hygiene, or billing.',
    pauseSentTitle: 'Pause Request Sent',
    restartSentTitle: 'Restart Request Sent',
    complaintSentTitle: 'Complaint Submitted',
    thankYouPrefix: 'Thank you,',
    adminReceived: 'The kitchen admin has received your request.',
    referenceId: 'Reference ID:',
    offlineSaved: 'Saved locally on this device — will auto-sync when internet returns.',
    submitAnother: 'Submit Another',
    backToOptions: 'Back to Options',
    fullName: 'Full Name',
    fullNamePlaceholder: 'Enter your name',
    staffId: 'Staff ID',
    staffIdPlaceholder: 'e.g. 1045',
    phoneNumber: 'Phone Number',
    whichMealsPause: 'Which meals do you want to pause?',
    whichMealsRestart: 'Which meals do you want to restart?',
    stopFromDate: 'Stop From Date',
    restartFromDate: 'Restart From Date',
    returnDate: 'Return Date',
    reason: 'Reason',
    note: 'Note',
    reasonPlaceholder: 'e.g. Going on leave, shifted site...',
    notePlaceholder: 'Any note for the kitchen...',
    issueCategory: 'Issue Category',
    complaintDetails: 'Complaint Details',
    complaintPlaceholder: 'Describe your issue clearly so our team can fix it quickly...',
    submitting: 'Submitting...',
    submitPause: 'Submit Pause Request',
    submitRestart: 'Submit Restart Request',
    submitComplaint: 'Submit Complaint',
    errName: 'Please enter your full name.',
    errStaffId: 'Please enter your Staff ID.',
    errPhone: 'Please enter a valid phone number.',
    errMeals: 'Please select at least one meal (Breakfast, Lunch, or Dinner).',
    errStopDate: 'Please choose the date to stop meals.',
    errRestartDate: 'Please choose the date to restart meals.',
    errReturnDate: 'Return date cannot be earlier than stop date.',
    errComplaint: 'Please write your complaint details.',
    categories: {
      'Food Quality': 'Food Quality',
      'Food Quantity': 'Food Quantity',
      'Hygiene & Cleanliness': 'Hygiene & Cleanliness',
      'Late Serving / Timing': 'Late Serving / Timing',
      'Staff Behavior': 'Staff Behavior',
      'Billing / Payment': 'Billing / Payment',
      Other: 'Other',
    },
  },
  form: {
    title: 'Kitchen Meal Request Form',
    tagline: 'Together for a Healthier Workplace',
    thankYouFooter: 'Thank you for your cooperation',
    closedNotice:
      'The Kitchen Meal Request Form is temporarily closed by the administrator. Please try again later.',
    upload: 'Upload',
    photo: 'Photo',
    edit: 'Edit',
    employeeName: 'Employee Name',
    enterYourName: 'Enter Your Name',
    nationality: 'Nationality',
    staffId: 'Staff ID',
    idPlaceholder: 'ID',
    empCode: 'Emp. Code',
    phone: 'Phone',
    numberWord: 'Number',
    emiratesId: 'Emirates ID',
    company: 'Company',
    enterCompany: 'Enter Company Name',
    optionalParen: '(Optional)',
    workLocation: 'Work Location',
    emirateState: 'Emirate / State',
    select: 'Select',
    projectName: 'Project Name',
    selectAdd: 'Select / Add',
    addProjectPlaceholder: 'Add project name...',
    buildingRoom: 'Building / Room',
    buildingNo: 'Building No.',
    addBuildingPlaceholder: 'Add building...',
    roomNo: 'Room No.',
    addRoomPlaceholder: 'Add room...',
    add: 'Add',
    startEndDate: 'Start / End Date',
    startDate: 'Start Date',
    endDate: 'End Date',
    emiratesIdPhoto: 'Emirates ID Photo',
    frontSide: 'Front Side',
    backSide: 'Back Side',
    camera: 'Camera',
    change: 'Change',
    loadingShort: 'Loading...',
    mealSelection: 'Meal Selection',
    selectOneTwoThree: 'Select one, two, or all three',
    notSet: 'Not set',
    totalAmount: 'Total Amount',
    selectedPrefix: 'Selected:',
    noMealSelected: 'No meal selected yet',
    declarationTitle: 'Declaration',
    declarationText: DEFAULT_DECLARATION,
    submitRequest: 'Submit Request',
    submitting: 'Submitting...',
    reset: 'Reset',
    successTitle: 'Request Submitted Successfully',
    successMsgBefore: 'Thank you,',
    successMsgAfter: 'Your kitchen meal request has been saved and sent to Admin for review.',
    submitAnotherRequest: 'Submit Another Request',
    buildingRoomSummary: 'Building / Room',
    selectedMealsSummary: 'Selected Meals',
    submittedDate: 'Submitted Date',
    none: 'None',
    errNotConfigured: 'Meal prices and work locations have not been configured by the administrator yet.',
    errPaused: 'This form is temporarily paused by the administrator.',
    errName: 'Please enter your full Employee Name.',
    errStaffId: 'Please enter your Staff ID.',
    errPhone: 'Please enter a valid Phone Number.',
    errEmiratesId: 'Please enter your Emirates ID.',
    errCompany: 'Please enter your Company Name.',
    errLocation: 'Please select your State / Emirate.',
    errProject: 'Please select or add your Project Name.',
    errBuilding: 'Please select or add your Building / Flat Number.',
    errRoom: 'Please select or add your Room Number.',
    errStartDate: 'Please select a Start Date.',
    errEndDate: 'End Date cannot be earlier than Start Date.',
    errEidPhotos: 'Please upload or capture both Emirates ID Front and Back photos.',
    errMeals: 'Please select at least one meal option (Breakfast, Lunch, or Dinner).',
    errDeclaration: 'Please confirm the Declaration before submitting your request.',
    errPhotoType: 'Please upload a valid JPG or PNG image file.',
    errEidPhotoType: 'Please upload or capture a valid image file for Emirates ID.',
  },
};

const BN: WorkerPortalStrings = {
  dir: 'ltr',
  loading: 'লোড হচ্ছে...',
  selectLanguage: 'ভাষা নির্বাচন করুন',
  back: 'পিছনে',
  next: 'পরবর্তী',
  nextContinue: 'পরবর্তী — এগিয়ে যান',
  viewRules: 'নিয়ম ও নির্দেশিকা দেখুন',
  chooseOption: 'এগিয়ে যেতে একটি অপশন বেছে নিন',
  optional: '(ঐচ্ছিক)',
  optShort: '(ঐচ্ছিক)',
  meals: {
    breakfast: 'নাস্তা',
    lunch: 'দুপুরের খাবার',
    dinner: 'রাতের খাবার',
  },
  rules: {
    title: 'কিচেনের নিয়ম ও নির্দেশিকা',
    lines: [
      'পরের দিনের খাবারের আবেদন রাত ৮:০০টার আগে জমা দিন।',
      'কিচেন থেকে খাবার নেওয়ার সময় সবসময় স্টাফ আইডি সাথে রাখুন।',
      'খাবার বন্ধ বা আবার চালু করতে কমপক্ষে ১ দিন আগে আবেদন করুন।',
      'অ্যাডমিনের অনুমতি ছাড়া অন্য কারো স্টাফ আইডিতে খাবার নেবেন না।',
      'খাবার নষ্ট করবেন না — খাওয়ার পর জায়গা পরিষ্কার রাখুন।',
      'খাবারের মান, সময় বা বিল নিয়ে কোনো সমস্যা হলে অভিযোগ অপশন ব্যবহার করুন।',
    ],
  },
  menu: {
    form: { label: 'খাবারের ফর্ম', desc: 'নতুন প্রতিদিনের খাবারের আবেদন করুন' },
    pause_meal: { label: 'খাবার বন্ধ করুন', desc: 'সাময়িকভাবে আপনার খাবার বন্ধ রাখুন' },
    restart_meal: { label: 'খাবার চালু করুন', desc: 'বন্ধ থাকা খাবার আবার চালু করুন' },
    complaint: { label: 'অভিযোগ', desc: 'খাবার বা সেবা নিয়ে সমস্যা জানান' },
  },
  quick: {
    pauseTitle: 'খাবার বন্ধ করুন',
    pauseSubtitle: 'সাময়িকভাবে প্রতিদিনের খাবার বন্ধ রাখার আবেদন করুন।',
    restartTitle: 'খাবার পুনরায় চালু করুন',
    restartSubtitle: 'বন্ধ থাকা প্রতিদিনের খাবার আবার চালু করার আবেদন করুন।',
    complaintTitle: 'অভিযোগ জমা দিন',
    complaintSubtitle: 'খাবারের মান, সময়, পরিষ্কার-পরিচ্ছন্নতা বা বিল নিয়ে সমস্যা জানান।',
    pauseSentTitle: 'খাবার বন্ধের আবেদন পাঠানো হয়েছে',
    restartSentTitle: 'খাবার চালুর আবেদন পাঠানো হয়েছে',
    complaintSentTitle: 'অভিযোগ জমা হয়েছে',
    thankYouPrefix: 'ধন্যবাদ,',
    adminReceived: 'কিচেন অ্যাডমিন আপনার আবেদনটি পেয়েছেন।',
    referenceId: 'রেফারেন্স আইডি:',
    offlineSaved: 'এই ফোনে সেভ করা হয়েছে — ইন্টারনেট এলে নিজে থেকেই আপলোড হবে।',
    submitAnother: 'আরেকটি জমা দিন',
    backToOptions: 'অপশনে ফিরে যান',
    fullName: 'পূর্ণ নাম',
    fullNamePlaceholder: 'আপনার নাম লিখুন',
    staffId: 'স্টাফ আইডি',
    staffIdPlaceholder: 'যেমন: 1045',
    phoneNumber: 'ফোন নম্বর',
    whichMealsPause: 'কোন কোন বেলার খাবার বন্ধ করতে চান?',
    whichMealsRestart: 'কোন কোন বেলার খাবার চালু করতে চান?',
    stopFromDate: 'যে তারিখ থেকে বন্ধ',
    restartFromDate: 'যে তারিখ থেকে চালু',
    returnDate: 'ফিরে আসার তারিখ',
    reason: 'কারণ',
    note: 'মন্তব্য',
    reasonPlaceholder: 'যেমন: ছুটিতে যাচ্ছি, সাইট বদল হয়েছে...',
    notePlaceholder: 'কিচেনের জন্য কোনো মন্তব্য...',
    issueCategory: 'সমস্যার ধরন',
    complaintDetails: 'অভিযোগের বিবরণ',
    complaintPlaceholder: 'আপনার সমস্যাটি স্পষ্টভাবে লিখুন যাতে দ্রুত সমাধান করা যায়...',
    submitting: 'জমা হচ্ছে...',
    submitPause: 'বন্ধের আবেদন জমা দিন',
    submitRestart: 'চালুর আবেদন জমা দিন',
    submitComplaint: 'অভিযোগ জমা দিন',
    errName: 'অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।',
    errStaffId: 'অনুগ্রহ করে আপনার স্টাফ আইডি লিখুন।',
    errPhone: 'অনুগ্রহ করে সঠিক ফোন নম্বর লিখুন।',
    errMeals: 'কমপক্ষে এক বেলার খাবার (নাস্তা, দুপুর বা রাত) নির্বাচন করুন।',
    errStopDate: 'খাবার বন্ধ করার তারিখ নির্বাচন করুন।',
    errRestartDate: 'খাবার চালু করার তারিখ নির্বাচন করুন।',
    errReturnDate: 'ফিরে আসার তারিখ বন্ধের তারিখের আগে হতে পারবে না।',
    errComplaint: 'অনুগ্রহ করে আপনার অভিযোগের বিবরণ লিখুন।',
    categories: {
      'Food Quality': 'খাবারের মান',
      'Food Quantity': 'খাবারের পরিমাণ',
      'Hygiene & Cleanliness': 'পরিষ্কার-পরিচ্ছন্নতা',
      'Late Serving / Timing': 'দেরি করে খাবার দেওয়া',
      'Staff Behavior': 'কর্মীদের ব্যবহার',
      'Billing / Payment': 'বিল / পেমেন্ট',
      Other: 'অন্যান্য',
    },
  },
  form: {
    title: 'কিচেন খাবারের আবেদন ফর্ম',
    tagline: 'সুস্থ কর্মক্ষেত্রের জন্য একসাথে',
    thankYouFooter: 'আপনার সহযোগিতার জন্য ধন্যবাদ',
    closedNotice: 'কিচেন খাবারের ফর্মটি অ্যাডমিন সাময়িকভাবে বন্ধ রেখেছেন। পরে আবার চেষ্টা করুন।',
    upload: 'আপলোড',
    photo: 'ছবি',
    edit: 'বদলান',
    employeeName: 'কর্মীর নাম',
    enterYourName: 'আপনার নাম লিখুন',
    nationality: 'দেশ / জাতীয়তা',
    staffId: 'স্টাফ আইডি',
    idPlaceholder: 'আইডি',
    empCode: 'কর্মী কোড',
    phone: 'ফোন',
    numberWord: 'নম্বর',
    emiratesId: 'এমিরেটস আইডি',
    company: 'কোম্পানি',
    enterCompany: 'কোম্পানির নাম লিখুন',
    optionalParen: '(ঐচ্ছিক)',
    workLocation: 'কাজের স্থান',
    emirateState: 'আমিরাত / শহর',
    select: 'বেছে নিন',
    projectName: 'প্রজেক্টের নাম',
    selectAdd: 'বেছে নিন / যোগ',
    addProjectPlaceholder: 'প্রজেক্টের নাম লিখুন...',
    buildingRoom: 'বিল্ডিং / রুম',
    buildingNo: 'বিল্ডিং নং',
    addBuildingPlaceholder: 'বিল্ডিং লিখুন...',
    roomNo: 'রুম নং',
    addRoomPlaceholder: 'রুম লিখুন...',
    add: 'যোগ',
    startEndDate: 'শুরু / শেষ তারিখ',
    startDate: 'শুরুর তারিখ',
    endDate: 'শেষ তারিখ',
    emiratesIdPhoto: 'এমিরেটস আইডির ছবি',
    frontSide: 'সামনের দিক',
    backSide: 'পিছনের দিক',
    camera: 'ক্যামেরা',
    change: 'বদলান',
    loadingShort: 'লোড হচ্ছে...',
    mealSelection: 'খাবার নির্বাচন',
    selectOneTwoThree: 'এক, দুই বা তিন বেলা বেছে নিন',
    notSet: 'সেট হয়নি',
    totalAmount: 'মোট টাকা',
    selectedPrefix: 'নির্বাচিত:',
    noMealSelected: 'এখনও কোনো খাবার বেছে নেননি',
    declarationTitle: 'ঘোষণা',
    declarationText: 'আমি উপরের তারিখ থেকে কিচেনের খাবার নেওয়ার জন্য আবেদন করছি।',
    submitRequest: 'আবেদন জমা দিন',
    submitting: 'জমা হচ্ছে...',
    reset: 'রিসেট',
    successTitle: 'আবেদন সফলভাবে জমা হয়েছে',
    successMsgBefore: 'ধন্যবাদ,',
    successMsgAfter: 'আপনার খাবারের আবেদনটি অ্যাডমিনের অনুমোদনের জন্য পাঠানো হয়েছে।',
    submitAnotherRequest: 'আরেকটি আবেদন জমা দিন',
    buildingRoomSummary: 'বিল্ডিং / রুম',
    selectedMealsSummary: 'নির্বাচিত খাবার',
    submittedDate: 'জমার তারিখ',
    none: 'নেই',
    errNotConfigured: 'অ্যাডমিন এখনও খাবারের দাম ও লোকেশন সেট করেননি।',
    errPaused: 'এই ফর্মটি অ্যাডমিন সাময়িকভাবে বন্ধ রেখেছেন।',
    errName: 'অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।',
    errStaffId: 'অনুগ্রহ করে আপনার স্টাফ আইডি লিখুন।',
    errPhone: 'অনুগ্রহ করে সঠিক ফোন নম্বর লিখুন।',
    errEmiratesId: 'অনুগ্রহ করে আপনার এমিরেটস আইডি নম্বর লিখুন।',
    errCompany: 'অনুগ্রহ করে আপনার কোম্পানির নাম লিখুন।',
    errLocation: 'অনুগ্রহ করে আমিরাত / শহর নির্বাচন করুন।',
    errProject: 'অনুগ্রহ করে প্রজেক্টের নাম নির্বাচন করুন বা যোগ করুন।',
    errBuilding: 'অনুগ্রহ করে বিল্ডিং / ফ্ল্যাট নম্বর দিন।',
    errRoom: 'অনুগ্রহ করে রুম নম্বর দিন।',
    errStartDate: 'অনুগ্রহ করে শুরুর তারিখ নির্বাচন করুন।',
    errEndDate: 'শেষ তারিখ শুরুর তারিখের আগে হতে পারবে না।',
    errEidPhotos: 'এমিরেটস আইডির সামনের ও পিছনের উভয় ছবি আপলোড করুন।',
    errMeals: 'কমপক্ষে এক বেলার খাবার (নাস্তা, দুপুর বা রাত) বেছে নিন।',
    errDeclaration: 'জমা দেওয়ার আগে ঘোষণায় টিক চিহ্ন দিন।',
    errPhotoType: 'অনুগ্রহ করে সঠিক JPG বা PNG ছবি আপলোড করুন।',
    errEidPhotoType: 'এমিরেটস আইডির জন্য সঠিক ছবি আপলোড বা তুলুন।',
  },
};

const NE: WorkerPortalStrings = {
  dir: 'ltr',
  loading: 'लोड हुँदैछ...',
  selectLanguage: 'भाषा छान्नुहोस्',
  back: 'पछाडि',
  next: 'अर्को',
  nextContinue: 'अर्को — अगाडि बढ्नुहोस्',
  viewRules: 'नियम र निर्देशिका हेर्नुहोस्',
  chooseOption: 'अगाडि बढ्न एउटा विकल्प छान्नुहोस्',
  optional: '(ऐच्छिक)',
  optShort: '(ऐच्छिक)',
  meals: {
    breakfast: 'नास्ता',
    lunch: 'दिउँसोको खाना',
    dinner: 'बेलुकाको खाना',
  },
  rules: {
    title: 'किचनका नियम र निर्देशिका',
    lines: [
      'भोलिको खानाको अनुरोध राति ८:०० बजे अघि नै पठाउनुहोस्।',
      'किचनबाट खाना लिँदा सधैं आफ्नो स्टाफ आईडी साथमा राख्नुहोस्।',
      'खाना रोक्न वा पुनः सुरु गर्न कम्तीमा १ दिन अगाडि अनुरोध गर्नुहोस्।',
      'एड्मिनको अनुमति बिना अरूको स्टाफ आईडीबाट खाना नलिनुहोस्।',
      'खाना खेर नफाल्नुहोस् — खाना खाएपछि ठाउँ सफा राख्नुहोस्।',
      'खानाको गुणस्तर, समय वा बिलमा समस्या भए गुनासो विकल्प प्रयोग गर्नुहोस्।',
    ],
  },
  menu: {
    form: { label: 'खाना फारम', desc: 'नयाँ दैनिक किचन खाना अनुरोध गर्नुहोस्' },
    pause_meal: { label: 'खाना रोक्नुहोस्', desc: 'आफ्नो खाना अस्थायी रूपमा रोक्नुहोस्' },
    restart_meal: { label: 'खाना सुरु गर्नुहोस्', desc: 'रोकिएको खाना फेरि सुरु गर्नुहोस्' },
    complaint: { label: 'गुनासो', desc: 'खाना वा सेवाको समस्या जानकारी दिनुहोस्' },
  },
  quick: {
    pauseTitle: 'खाना रोक्नुहोस् / बन्द गर्नुहोस्',
    pauseSubtitle: 'दैनिक किचन खाना अस्थायी रूपमा रोक्न अनुरोध गर्नुहोस्।',
    restartTitle: 'खाना पुनः सुरु गर्नुहोस्',
    restartSubtitle: 'रोकिएको दैनिक किचन खाना फेरि सुरु गर्न अनुरोध गर्नुहोस्।',
    complaintTitle: 'गुनासो पठाउनुहोस्',
    complaintSubtitle: 'खानाको गुणस्तर, समय, सरसफाइ वा बिल सम्बन्धी समस्या लेख्नुहोस्।',
    pauseSentTitle: 'खाना रोक्ने अनुरोध पठाइयो',
    restartSentTitle: 'खाना सुरु गर्ने अनुरोध पठाइयो',
    complaintSentTitle: 'गुनासो दर्ता भयो',
    thankYouPrefix: 'धन्यवाद,',
    adminReceived: 'किचन एड्मिनले तपाईंको अनुरोध प्राप्त गर्नुभयो।',
    referenceId: 'सन्दर्भ आईडी:',
    offlineSaved: 'यो फोनमा सुरक्षित गरियो — इन्टरनेट आएपछि आफैं पठाइनेछ।',
    submitAnother: 'अर्को पठाउनुहोस्',
    backToOptions: 'विकल्पमा फर्कनुहोस्',
    fullName: 'पूरा नाम',
    fullNamePlaceholder: 'आफ्नो नाम लेख्नुहोस्',
    staffId: 'स्टाफ आईडी',
    staffIdPlaceholder: 'जस्तै: 1045',
    phoneNumber: 'फोन नम्बर',
    whichMealsPause: 'कुन खाना रोक्न चाहनुहुन्छ?',
    whichMealsRestart: 'कुन खाना पुनः सुरु गर्न चाहनुहुन्छ?',
    stopFromDate: 'रोक्ने मिति',
    restartFromDate: 'सुरु गर्ने मिति',
    returnDate: 'फर्कने मिति',
    reason: 'कारण',
    note: 'नोट',
    reasonPlaceholder: 'जस्तै: बिदामा जाने, साइट परिवर्तन...',
    notePlaceholder: 'किचनको लागि कुनै सन्देश...',
    issueCategory: 'समस्याको प्रकार',
    complaintDetails: 'गुनासोको विवरण',
    complaintPlaceholder: 'तपाईंको समस्या स्पष्ट रूपमा लेख्नुहोस्...',
    submitting: 'पठाउँदैछ...',
    submitPause: 'रोक्ने अनुरोध पठाउनुहोस्',
    submitRestart: 'सुरु गर्ने अनुरोध पठाउनुहोस्',
    submitComplaint: 'गुनासो पठाउनुहोस्',
    errName: 'कृपया आफ्नो पूरा नाम लेख्नुहोस्।',
    errStaffId: 'कृपया आफ्नो स्टाफ आईडी लेख्नुहोस्।',
    errPhone: 'कृपया सही फोन नम्बर लेख्नुहोस्।',
    errMeals: 'कम्तीमा एक छाक खाना (नास्ता, दिउँसो वा बेलुका) छान्नुहोस्।',
    errStopDate: 'खाना रोक्ने मिति छान्नुहोस्।',
    errRestartDate: 'खाना सुरु गर्ने मिति छान्नुहोस्।',
    errReturnDate: 'फर्कने मिति रोक्ने मिति भन्दा अगाडि हुन सक्दैन।',
    errComplaint: 'कृपया गुनासोको विवरण लेख्नुहोस्।',
    categories: {
      'Food Quality': 'खानाको गुणस्तर',
      'Food Quantity': 'खानाको मात्रा',
      'Hygiene & Cleanliness': 'सरसफाइ',
      'Late Serving / Timing': 'ढिलो खाना वितरण',
      'Staff Behavior': 'कर्मचारीको व्यवहार',
      'Billing / Payment': 'बिल / भुक्तानी',
      Other: 'अन्य',
    },
  },
  form: {
    title: 'किचन खाना अनुरोध फारम',
    tagline: 'स्वस्थ कार्यस्थलको लागि सँगै',
    thankYouFooter: 'तपाईंको सहयोगको लागि धन्यवाद',
    closedNotice: 'किचन खाना फारम एड्मिनद्वारा अस्थायी रूपमा बन्द गरिएको छ। पछि प्रयास गर्नुहोस्।',
    upload: 'अपलोड',
    photo: 'फोटो',
    edit: 'फेर्नुहोस्',
    employeeName: 'कर्मचारीको नाम',
    enterYourName: 'आफ्नो नाम लेख्नुहोस्',
    nationality: 'राष्ट्रियता',
    staffId: 'स्टाफ आईडी',
    idPlaceholder: 'आईडी',
    empCode: 'कर्मचारी कोड',
    phone: 'फोन',
    numberWord: 'नम्बर',
    emiratesId: 'इमिरेट्स आईडी',
    company: 'कम्पनी',
    enterCompany: 'कम्पनीको नाम लेख्नुहोस्',
    optionalParen: '(ऐच्छिक)',
    workLocation: 'काम गर्ने ठाउँ',
    emirateState: 'इमिरेट / राज्य',
    select: 'छान्नुहोस्',
    projectName: 'प्रोजेक्ट नाम',
    selectAdd: 'छान्नुहोस् / थप्नुहोस्',
    addProjectPlaceholder: 'प्रोजेक्ट नाम थप्नुहोस्...',
    buildingRoom: 'भवन / कोठा',
    buildingNo: 'भवन नं.',
    addBuildingPlaceholder: 'भवन थप्नुहोस्...',
    roomNo: 'कोठा नं.',
    addRoomPlaceholder: 'कोठा थप्नुहोस्...',
    add: 'थप्नुहोस्',
    startEndDate: 'सुरु / अन्त्य मिति',
    startDate: 'सुरु मिति',
    endDate: 'अन्त्य मिति',
    emiratesIdPhoto: 'इमिरेट्स आईडी फोटो',
    frontSide: 'अगाडि भाग',
    backSide: 'पछाडि भाग',
    camera: 'क्यामेरा',
    change: 'फेर्नुहोस्',
    loadingShort: 'लोड हुँदैछ...',
    mealSelection: 'खाना छनौट',
    selectOneTwoThree: 'एक, दुई वा तीनै छाक छान्नुहोस्',
    notSet: 'सेट छैन',
    totalAmount: 'जम्मा रकम',
    selectedPrefix: 'छानिएको:',
    noMealSelected: 'अहिलेसम्म खाना छानिएको छैन',
    declarationTitle: 'घोषणा',
    declarationText: 'म माथिको मितिदेखि किचनबाट खाना लिन अनुरोध गर्दछु।',
    submitRequest: 'अनुरोध पठाउनुहोस्',
    submitting: 'पठाउँदैछ...',
    reset: 'रिसेट',
    successTitle: 'अनुरोध सफलतापूर्वक पठाइयो',
    successMsgBefore: 'धन्यवाद,',
    successMsgAfter: 'तपाईंको खाना अनुरोध सुरक्षित गरी एड्मिनसमक्ष पठाइएको छ।',
    submitAnotherRequest: 'अर्को अनुरोध पठाउनुहोस्',
    buildingRoomSummary: 'भवन / कोठा',
    selectedMealsSummary: 'छानिएको खाना',
    submittedDate: 'पठाएको मिति',
    none: 'छैन',
    errNotConfigured: 'एड्मिनले खानाको मूल्य र स्थान अझै सेट गर्नुभएको छैन।',
    errPaused: 'यो फारम अस्थायी रूपमा रोकिएको छ।',
    errName: 'कृपया आफ्नो पूरा नाम लेख्नुहोस्।',
    errStaffId: 'कृपया आफ्नो स्टाफ आईडी लेख्नुहोस्।',
    errPhone: 'कृपया सही फोन नम्बर लेख्नुहोस्।',
    errEmiratesId: 'कृपया आफ्नो इमिरेट्स आईडी लेख्नुहोस्।',
    errCompany: 'कृपया आफ्नो कम्पनीको नाम लेख्नुहोस्।',
    errLocation: 'कृपया इमिरेट / राज्य छान्नुहोस्।',
    errProject: 'कृपया प्रोजेक्ट नाम छान्नुहोस् वा थप्नुहोस्।',
    errBuilding: 'कृपया भवन / फ्ल्याट नम्बर छान्नुहोस् वा थप्नुहोस्।',
    errRoom: 'कृपया कोठा नम्बर छान्नुहोस् वा थप्नुहोस्।',
    errStartDate: 'कृपया सुरु मिति छान्नुहोस्।',
    errEndDate: 'अन्त्य मिति सुरु मिति भन्दा अगाडि हुन सक्दैन।',
    errEidPhotos: 'कृपया इमिरेट्स आईडीको अगाडि र पछाडि दुबै फोटो अपलोड गर्नुहोस्।',
    errMeals: 'कम्तीमा एक छाक खाना छान्नुहोस्।',
    errDeclaration: 'पठाउनु अघि कृपया घोषणामा चिन्ह लगाउनुहोस्।',
    errPhotoType: 'कृपया सही JPG वा PNG फोटो अपलोड गर्नुहोस्।',
    errEidPhotoType: 'इमिरेट्स आईडीको लागि सही फोटो अपलोड गर्नुहोस्।',
  },
};

const HI: WorkerPortalStrings = {
  dir: 'ltr',
  loading: 'लोड हो रहा है...',
  selectLanguage: 'भाषा चुनें',
  back: 'पीछे',
  next: 'आगे',
  nextContinue: 'आगे — जारी रखें',
  viewRules: 'नियम और दिशानिर्देश देखें',
  chooseOption: 'आगे बढ़ने के लिए एक विकल्प चुनें',
  optional: '(वैकल्पिक)',
  optShort: '(वैकल्पिक)',
  meals: {
    breakfast: 'नाश्ता',
    lunch: 'दोपहर का खाना',
    dinner: 'रात का खाना',
  },
  rules: {
    title: 'किचन के नियम और निर्देश',
    lines: [
      'अगले दिन के खाने का अनुरोध रात 8:00 बजे से पहले जमा करें।',
      'किचन से खाना लेते समय हमेशा अपना स्टाफ आईडी साथ रखें।',
      'खाना रोकने या फिर से शुरू करने के लिए कम से कम 1 दिन पहले आवेदन करें।',
      'एडमिन की अनुमति के बिना किसी और की स्टाफ आईडी पर खाना न लें।',
      'खाना बर्बाद न करें — खाने के बाद जगह साफ रखें।',
      'खाने की गुणवत्ता, समय या बिल की समस्या के लिए शिकायत विकल्प का उपयोग करें।',
    ],
  },
  menu: {
    form: { label: 'खाना फॉर्म', desc: 'नए दैनिक किचन खाने के लिए आवेदन करें' },
    pause_meal: { label: 'खाना रोकें', desc: 'अपना खाना अस्थायी रूप से बंद करें' },
    restart_meal: { label: 'खाना शुरू करें', desc: 'रुका हुआ खाना फिर से चालू करें' },
    complaint: { label: 'शिकायत', desc: 'खाने या सेवा की समस्या बताएं' },
  },
  quick: {
    pauseTitle: 'खाना रोकें / बंद करें',
    pauseSubtitle: 'अपने दैनिक किचन खाने को अस्थायी रूप से रोकने का अनुरोध करें।',
    restartTitle: 'खाना फिर से शुरू करें',
    restartSubtitle: 'बंद किए गए खाने को दोबारा चालू करने का अनुरोध करें।',
    complaintTitle: 'शिकायत दर्ज करें',
    complaintSubtitle: 'खाने की गुणवत्ता, समय, साफ-सफाई या बिल संबंधी समस्या लिखें।',
    pauseSentTitle: 'रोकने का अनुरोध भेजा गया',
    restartSentTitle: 'शुरू करने का अनुरोध भेजा गया',
    complaintSentTitle: 'शिकायत दर्ज हो गई',
    thankYouPrefix: 'धन्यवाद,',
    adminReceived: 'किचन एडमिन को आपका अनुरोध प्राप्त हो गया है।',
    referenceId: 'संदर्भ आईडी:',
    offlineSaved: 'इस फोन में सेव हो गया — इंटरनेट आने पर अपने आप सिंक हो जाएगा।',
    submitAnother: 'एक और भेजें',
    backToOptions: 'विकल्पों पर वापस जाएं',
    fullName: 'पूरा नाम',
    fullNamePlaceholder: 'अपना नाम लिखें',
    staffId: 'स्टाफ आईडी',
    staffIdPlaceholder: 'जैसे: 1045',
    phoneNumber: 'फोन नंबर',
    whichMealsPause: 'कौन सा खाना रोकना चाहते हैं?',
    whichMealsRestart: 'कौन सा खाना शुरू करना चाहते हैं?',
    stopFromDate: 'रोकने की तारीख',
    restartFromDate: 'शुरू करने की तारीख',
    returnDate: 'वापसी की तारीख',
    reason: 'कारण',
    note: 'नोट',
    reasonPlaceholder: 'जैसे: छुट्टी पर जा रहा हूँ, साइट बदल गई...',
    notePlaceholder: 'किचन के लिए कोई संदेश...',
    issueCategory: 'समस्या का प्रकार',
    complaintDetails: 'शिकायत का विवरण',
    complaintPlaceholder: 'अपनी समस्या साफ-साफ लिखें ताकि जल्दी समाधान हो सके...',
    submitting: 'जमा हो रहा है...',
    submitPause: 'रोकने का अनुरोध भेजें',
    submitRestart: 'शुरू करने का अनुरोध भेजें',
    submitComplaint: 'शिकायत जमा करें',
    errName: 'कृपया अपना पूरा नाम लिखें।',
    errStaffId: 'कृपया अपना स्टाफ आईडी लिखें।',
    errPhone: 'कृपया सही फोन नंबर लिखें।',
    errMeals: 'कम से कम एक समय का खाना (नाश्ता, दोपहर या रात) चुनें।',
    errStopDate: 'खाना रोकने की तारीख चुनें।',
    errRestartDate: 'खाना शुरू करने की तारीख चुनें।',
    errReturnDate: 'वापसी की तारीख रोकने की तारीख से पहले नहीं हो सकती।',
    errComplaint: 'कृपया अपनी शिकायत का विवरण लिखें।',
    categories: {
      'Food Quality': 'खाने की गुणवत्ता',
      'Food Quantity': 'खाने की मात्रा',
      'Hygiene & Cleanliness': 'साफ-सफाई',
      'Late Serving / Timing': 'देर से खाना मिलना',
      'Staff Behavior': 'कर्मचारी का व्यवहार',
      'Billing / Payment': 'बिल / भुगतान',
      Other: 'अन्य',
    },
  },
  form: {
    title: 'किचन खाना अनुरोध फॉर्म',
    tagline: 'स्वस्थ कार्यस्थल के लिए एक साथ',
    thankYouFooter: 'आपके सहयोग के लिए धन्यवाद',
    closedNotice: 'किचन खाना फॉर्म एडमिन द्वारा अस्थायी रूप से बंद है। कृपया बाद में प्रयास करें।',
    upload: 'अपलोड',
    photo: 'फोटो',
    edit: 'बदलें',
    employeeName: 'कर्मचारी का नाम',
    enterYourName: 'अपना नाम लिखें',
    nationality: 'राष्ट्रीयता',
    staffId: 'स्टाफ आईडी',
    idPlaceholder: 'आईडी',
    empCode: 'कर्मचारी कोड',
    phone: 'फोन',
    numberWord: 'नंबर',
    emiratesId: 'एमिरेट्स आईडी',
    company: 'कंपनी',
    enterCompany: 'कंपनी का नाम लिखें',
    optionalParen: '(वैकल्पिक)',
    workLocation: 'काम की जगह',
    emirateState: 'अमीरात / राज्य',
    select: 'चुनें',
    projectName: 'प्रोजेक्ट नाम',
    selectAdd: 'चुनें / जोड़ें',
    addProjectPlaceholder: 'प्रोजेक्ट नाम लिखें...',
    buildingRoom: 'बिल्डिंग / कमरा',
    buildingNo: 'बिल्डिंग नं.',
    addBuildingPlaceholder: 'बिल्डिंग लिखें...',
    roomNo: 'कमरा नं.',
    addRoomPlaceholder: 'कमरा लिखें...',
    add: 'जोड़ें',
    startEndDate: 'शुरू / खत्म तारीख',
    startDate: 'शुरू तारीख',
    endDate: 'खत्म तारीख',
    emiratesIdPhoto: 'एमिरेट्स आईडी फोटो',
    frontSide: 'आगे का हिस्सा',
    backSide: 'पीछे का हिस्सा',
    camera: 'कैमरा',
    change: 'बदलें',
    loadingShort: 'लोड हो रहा है...',
    mealSelection: 'खाना चुनें',
    selectOneTwoThree: 'एक, दो या तीनों समय चुनें',
    notSet: 'सेट नहीं',
    totalAmount: 'कुल राशि',
    selectedPrefix: 'चयनित:',
    noMealSelected: 'अभी कोई खाना नहीं चुना गया',
    declarationTitle: 'घोषणा',
    declarationText: 'मैं ऊपर दी गई तारीख से किचन से खाना लेने का अनुरोध करता/करती हूँ।',
    submitRequest: 'अनुरोध जमा करें',
    submitting: 'जमा हो रहा है...',
    reset: 'रीसेट',
    successTitle: 'अनुरोध सफलतापूर्वक जमा हुआ',
    successMsgBefore: 'धन्यवाद,',
    successMsgAfter: 'आपका खाना अनुरोध एडमिन के पास स्वीकृति के लिए भेज दिया गया है।',
    submitAnotherRequest: 'एक और अनुरोध भेजें',
    buildingRoomSummary: 'बिल्डिंग / कमरा',
    selectedMealsSummary: 'चयनित खाना',
    submittedDate: 'जमा तारीख',
    none: 'कोई नहीं',
    errNotConfigured: 'एडमिन ने अभी खाने की कीमत और स्थान सेट नहीं किए हैं।',
    errPaused: 'यह फॉर्म अस्थायी रूप से बंद है।',
    errName: 'कृपया अपना पूरा नाम लिखें।',
    errStaffId: 'कृपया अपना स्टाफ आईडी लिखें।',
    errPhone: 'कृपया सही फोन नंबर लिखें।',
    errEmiratesId: 'कृपया अपना एमिरेट्स आईडी लिखें।',
    errCompany: 'कृपया अपनी कंपनी का नाम लिखें।',
    errLocation: 'कृपया अमीरात / राज्य चुनें।',
    errProject: 'कृपया प्रोजेक्ट नाम चुनें या जोड़ें।',
    errBuilding: 'कृपया बिल्डिंग / फ्लैट नंबर चुनें या जोड़ें।',
    errRoom: 'कृपया कमरा नंबर चुनें या जोड़ें।',
    errStartDate: 'कृपया शुरू तारीख चुनें।',
    errEndDate: 'खत्म तारीख शुरू तारीख से पहले नहीं हो सकती।',
    errEidPhotos: 'कृपया एमिरेट्स आईडी के आगे और पीछे दोनों फोटो अपलोड करें।',
    errMeals: 'कम से कम एक समय का खाना चुनें।',
    errDeclaration: 'जमा करने से पहले कृपया घोषणा पर टिक करें।',
    errPhotoType: 'कृपया सही JPG या PNG फोटो अपलोड करें।',
    errEidPhotoType: 'एमिरेट्स आईडी के लिए सही फोटो अपलोड करें।',
  },
};

const AM: WorkerPortalStrings = {
  dir: 'ltr',
  loading: 'በመጫን ላይ...',
  selectLanguage: 'ቋንቋ ይምረጡ',
  back: 'ተመለስ',
  next: 'ቀጣይ',
  nextContinue: 'ቀጣይ — ይቀጥሉ',
  viewRules: 'ደንቦችን እና መመሪያዎችን ይመልከቱ',
  chooseOption: 'ለመቀጠል አንድ አማራጭ ይምረጡ',
  optional: '(አማራጭ)',
  optShort: '(አማራጭ)',
  meals: {
    breakfast: 'ቁርስ',
    lunch: 'ምሳ',
    dinner: 'እራት',
  },
  rules: {
    title: 'የማዕድ ቤት ደንቦች እና መመሪያዎች',
    lines: [
      'የነገውን የምግብ ጥያቄ ከምሽቱ 8:00 ሰዓት በፊት ያስገቡ።',
      'ከማዕድ ቤት ምግብ ሲወስዱ ሁልጊዜ የስራ መታወቂያዎን (Staff ID) ይያዙ።',
      'ምግብ ለማቆም ወይም እንደገና ለመጀመር ቢያንስ 1 ቀን አስቀድመው ያመልክቱ።',
      'ያለ አድሚን ፈቃድ በሌላ ሰው የስራ መታወቂያ ምግብ አይውሰዱ።',
      'ምግብ አያባክኑ — ከበሉ በኋላ የመመገቢያ ቦታውን ንጹህ ያድርጉ።',
      'ስለ ምግብ ጥራት፣ ሰዓት ወይም ክፍያ ማንኛውም ችግር ካለ የቅሬታ አማራጩን ይጠቀሙ።',
    ],
  },
  menu: {
    form: { label: 'የምግብ ቅጽ', desc: 'አዲስ የዕለት ምግብ ይጠይቁ' },
    pause_meal: { label: 'ምግብ አቁም', desc: 'ምግብዎን ለጊዜው ያቁሙ' },
    restart_meal: { label: 'ምግብ ጀምር', desc: 'የቆመውን ምግብ እንደገና ይጀምሩ' },
    complaint: { label: 'ቅሬታ', desc: 'የምግብ ወይም የአገልግሎት ችግር ያሳውቁ' },
  },
  quick: {
    pauseTitle: 'ምግብ አቁም / ለጊዜው አቋርጥ',
    pauseSubtitle: 'የዕለት ምግብዎን ለጊዜው ለማቆም ጥያቄ ያቅርቡ።',
    restartTitle: 'ምግብ እንደገና ጀምር',
    restartSubtitle: 'የቆመውን የዕለት ምግብ እንደገና ለመጀመር ጥያቄ ያቅርቡ።',
    complaintTitle: 'ቅሬታ ያስገቡ',
    complaintSubtitle: 'ስለ ምግብ ጥራት፣ ሰዓት፣ ንጽህና ወይም ክፍያ ችግር ያሳውቁ።',
    pauseSentTitle: 'የማቆም ጥያቄ ተልኳል',
    restartSentTitle: 'የመጀመር ጥያቄ ተልኳል',
    complaintSentTitle: 'ቅሬታዎ ገብቷል',
    thankYouPrefix: 'እናመሰግናለን፣',
    adminReceived: 'የማዕድ ቤቱ አድሚን ጥያቄዎን ተቀብሏል።',
    referenceId: 'የማጣቀሻ ቁጥር:',
    offlineSaved: 'በዚህ ስልክ ላይ ተቀምጧል — ኢንተርኔት ሲመጣ በራሱ ይላካል።',
    submitAnother: 'ሌላ ያስገቡ',
    backToOptions: 'ወደ አማራጮች ተመለስ',
    fullName: 'ሙሉ ስም',
    fullNamePlaceholder: 'ስምዎን ያስገቡ',
    staffId: 'ስታፍ አይዲ (Staff ID)',
    staffIdPlaceholder: 'ምሳሌ: 1045',
    phoneNumber: 'ስልክ ቁጥር',
    whichMealsPause: 'የትኛውን ምግብ ማቆም ይፈልጋሉ?',
    whichMealsRestart: 'የትኛውን ምግብ እንደገና መጀመር ይፈልጋሉ?',
    stopFromDate: 'የሚቆምበት ቀን',
    restartFromDate: 'የሚጀምርበት ቀን',
    returnDate: 'የመመለሻ ቀን',
    reason: 'ምክንያት',
    note: 'ማስታወሻ',
    reasonPlaceholder: 'ምሳሌ: ለእረፍት እየሄድኩ ነው፣ ቦታ ተቀይሯል...',
    notePlaceholder: 'ለማዕድ ቤቱ ማንኛውም መልዕክት...',
    issueCategory: 'የችግሩ አይነት',
    complaintDetails: 'የቅሬታው ዝርዝር',
    complaintPlaceholder: 'ቡድናችን በፍጥነት እንዲፈታው ችግርዎን በግልጽ ይጻፉ...',
    submitting: 'በመላክ ላይ...',
    submitPause: 'የማቆም ጥያቄ ላክ',
    submitRestart: 'የመጀመር ጥያቄ ላክ',
    submitComplaint: 'ቅሬታ ላክ',
    errName: 'እባክዎ ሙሉ ስምዎን ያስገቡ።',
    errStaffId: 'እባክዎ የስራ መታወቂያዎን (Staff ID) ያስገቡ።',
    errPhone: 'እባክዎ ትክክለኛ ስልክ ቁጥር ያስገቡ።',
    errMeals: 'ቢያንስ አንድ ምግብ (ቁርስ፣ ምሳ ወይም እራት) ይምረጡ።',
    errStopDate: 'ምግብ የሚቆምበትን ቀን ይምረጡ።',
    errRestartDate: 'ምግብ የሚጀምርበትን ቀን ይምረጡ።',
    errReturnDate: 'የመመለሻ ቀን ከማቆሚያው ቀን ቀድሞ ሊሆን አይችልም።',
    errComplaint: 'እባክዎ የቅሬታዎን ዝርዝር ይጻፉ።',
    categories: {
      'Food Quality': 'የምግብ ጥራት',
      'Food Quantity': 'የምግብ መጠን',
      'Hygiene & Cleanliness': 'ንጽህና',
      'Late Serving / Timing': 'የምግብ ሰዓት መዘግየት',
      'Staff Behavior': 'የሰራተኛ ባህሪ',
      'Billing / Payment': 'ክፍያ / ሂሳብ',
      Other: 'ሌላ',
    },
  },
  form: {
    title: 'የማዕድ ቤት ምግብ መጠየቂያ ቅጽ',
    tagline: 'ለጤናማ የስራ ቦታ በጋራ',
    thankYouFooter: 'ስለ ትብብርዎ እናመሰግናለን',
    closedNotice: 'የምግብ መጠየቂያ ቅጹ በአድሚኑ ለጊዜው ተዘግቷል። እባክዎ ቆይተው ይሞክሩ።',
    upload: 'ጫን',
    photo: 'ፎቶ',
    edit: 'ቀይር',
    employeeName: 'የሰራተኛ ስም',
    enterYourName: 'ስምዎን ያስገቡ',
    nationality: 'ዜግነት',
    staffId: 'ስታፍ አይዲ',
    idPlaceholder: 'መታወቂያ',
    empCode: 'የሰራተኛ ኮድ',
    phone: 'ስልክ',
    numberWord: 'ቁጥር',
    emiratesId: 'ኤሚሬትስ አይዲ',
    company: 'ድርጅት',
    enterCompany: 'የድርጅት ስም ያስገቡ',
    optionalParen: '(አማራጭ)',
    workLocation: 'የስራ ቦታ',
    emirateState: 'ኢሚሬት / ክልል',
    select: 'ይምረጡ',
    projectName: 'የፕሮጀክት ስም',
    selectAdd: 'ይምረጡ / ያክሉ',
    addProjectPlaceholder: 'የፕሮጀክት ስም ያክሉ...',
    buildingRoom: 'ሕንፃ / ክፍል',
    buildingNo: 'ሕንፃ ቁ.',
    addBuildingPlaceholder: 'ሕንፃ ያክሉ...',
    roomNo: 'ክፍል ቁ.',
    addRoomPlaceholder: 'ክፍል ያክሉ...',
    add: 'አክል',
    startEndDate: 'መጀመሪያ / መጨረሻ ቀን',
    startDate: 'መጀመሪያ ቀን',
    endDate: 'መጨረሻ ቀን',
    emiratesIdPhoto: 'የኤሚሬትስ አይዲ ፎቶ',
    frontSide: 'የፊት ገጽ',
    backSide: 'የኋላ ገጽ',
    camera: 'ካሜራ',
    change: 'ቀይር',
    loadingShort: 'በመጫን ላይ...',
    mealSelection: 'የምግብ ምርጫ',
    selectOneTwoThree: 'አንድ፣ ሁለት ወይም ሦስቱንም ይምረጡ',
    notSet: 'አልተሞላም',
    totalAmount: 'ጠቅላላ ዋጋ',
    selectedPrefix: 'የተመረጠ:',
    noMealSelected: 'እስካሁን ምንም ምግብ አልተመረጠም',
    declarationTitle: 'ማረጋገጫ',
    declarationText: 'ከላይ ከተጠቀሰው ቀን ጀምሮ ከማዕድ ቤቱ ምግብ ለመውሰድ እጠይቃለሁ።',
    submitRequest: 'ጥያቄውን ላክ',
    submitting: 'በመላክ ላይ...',
    reset: 'አጽዳ',
    successTitle: 'ጥያቄው በተሳካ ሁኔታ ተልኳል',
    successMsgBefore: 'እናመሰግናለን፣',
    successMsgAfter: 'የምግብ ጥያቄዎ ተቀምጦ ለአድሚን ማረጋገጫ ተልኳል።',
    submitAnotherRequest: 'ሌላ ጥያቄ አስገባ',
    buildingRoomSummary: 'ሕንፃ / ክፍል',
    selectedMealsSummary: 'የተመረጡ ምግቦች',
    submittedDate: 'የተላከበት ቀን',
    none: 'ምንም',
    errNotConfigured: 'አድሚኑ የምግብ ዋጋዎችን እና ቦታዎችን ገና አላዘጋጀም።',
    errPaused: 'ይህ ቅጽ ለጊዜው ቆሟል።',
    errName: 'እባክዎ ሙሉ ስምዎን ያስገቡ።',
    errStaffId: 'እባክዎ የስራ መታወቂያዎን ያስገቡ።',
    errPhone: 'እባክዎ ትክክለኛ ስልክ ቁጥር ያስገቡ።',
    errEmiratesId: 'እባክዎ የኤሚሬትስ አይዲ ቁጥርዎን ያስገቡ።',
    errCompany: 'እባክዎ የድርጅትዎን ስም ያስገቡ።',
    errLocation: 'እባክዎ ኢሚሬት / ክልል ይምረጡ።',
    errProject: 'እባክዎ የፕሮጀክት ስም ይምረጡ ወይም ያክሉ።',
    errBuilding: 'እባክዎ የሕንፃ ቁጥር ይምረጡ ወይም ያክሉ።',
    errRoom: 'እባክዎ የክፍል ቁጥር ይምረጡ ወይም ያክሉ።',
    errStartDate: 'እባክዎ የመጀመሪያ ቀን ይምረጡ።',
    errEndDate: 'የመጨረሻ ቀን ከመጀመሪያው ቀን ቀድሞ ሊሆን አይችልም።',
    errEidPhotos: 'እባክዎ የኤሚሬትስ አይዲ የፊት እና የኋላ ፎቶዎችን ያስገቡ።',
    errMeals: 'ቢያንስ አንድ የምግብ አይነት ይምረጡ።',
    errDeclaration: 'ከመላክዎ በፊት እባክዎ ማረጋገጫውን ምልክት ያድርጉ።',
    errPhotoType: 'እባክዎ ትክክለኛ JPG ወይም PNG ፎቶ ይጫኑ።',
    errEidPhotoType: 'እባክዎ ለኤሚሬትስ አይዲ ትክክለኛ ፎቶ ይጫኑ።',
  },
};

const UR: WorkerPortalStrings = {
  dir: 'rtl',
  loading: 'لوڈ ہو رہا ہے...',
  selectLanguage: 'زبان منتخب کریں',
  back: 'واپس',
  next: 'اگلا',
  nextContinue: 'اگلا — جاری رکھیں',
  viewRules: 'قواعد و ہدایات دیکھیں',
  chooseOption: 'آگے بڑھنے کے لیے ایک آپشن منتخب کریں',
  optional: '(اختیاری)',
  optShort: '(اختیاری)',
  meals: {
    breakfast: 'ناشتہ',
    lunch: 'دوپہر کا کھانا',
    dinner: 'رات کا کھانا',
  },
  rules: {
    title: 'کچن کے قواعد و ہدایات',
    lines: [
      'اگلے دن کے کھانے کی درخواست رات 8:00 بجے سے پہلے جمع کرائیں۔',
      'کچن سے کھانا لیتے وقت ہمیشہ اپنا اسٹاف آئی ڈی ساتھ رکھیں۔',
      'کھانا روکنے یا دوبارہ شروع کرنے کے لیے کم از کم 1 دن پہلے درخواست دیں۔',
      'ایڈمن کی اجازت کے بغیر کسی اور کی اسٹاف آئی ڈی پر کھانا نہ لیں۔',
      'کھانا ضائع نہ کریں — کھانے کے بعد جگہ صاف رکھیں۔',
      'کھانے کے معیار، وقت یا بل کے مسئلے کے لیے شکایت کا آپشن استعمال کریں۔',
    ],
  },
  menu: {
    form: { label: 'کھانے کا فارم', desc: 'نئے روزانہ کھانے کی درخواست دیں' },
    pause_meal: { label: 'کھانا روکیں', desc: 'اپنا کھانا عارضی طور پر بند کریں' },
    restart_meal: { label: 'کھانا شروع کریں', desc: 'رکا ہوا کھانا دوبارہ چالو کریں' },
    complaint: { label: 'شکایت', desc: 'کھانے یا سروس کا مسئلہ بتائیں' },
  },
  quick: {
    pauseTitle: 'کھانا روکیں / بند کریں',
    pauseSubtitle: 'روزانہ کا کھانا عارضی طور پر روکنے کی درخواست دیں۔',
    restartTitle: 'کھانا دوبارہ شروع کریں',
    restartSubtitle: 'بند کھانا دوبارہ شروع کرنے کی درخواست دیں۔',
    complaintTitle: 'شکایت درج کریں',
    complaintSubtitle: 'کھانے کے معیار، وقت، صفائی یا بل کے بارے میں مسئلہ لکھیں۔',
    pauseSentTitle: 'کھانا روکنے کی درخواست بھیج دی گئی',
    restartSentTitle: 'کھانا شروع کرنے کی درخواست بھیج دی گئی',
    complaintSentTitle: 'شکایت درج ہو گئی',
    thankYouPrefix: 'شکریہ،',
    adminReceived: 'کچن ایڈمن کو آپ کی درخواست موصول ہو گئی ہے۔',
    referenceId: 'حوالہ نمبر:',
    offlineSaved: 'اس فون میں محفوظ ہو گیا — انٹرنیٹ آنے پر خود بخود اپلوڈ ہو جائے گا۔',
    submitAnother: 'ایک اور جمع کریں',
    backToOptions: 'آپشنز پر واپس جائیں',
    fullName: 'پورا نام',
    fullNamePlaceholder: 'اپنا نام لکھیں',
    staffId: 'اسٹاف آئی ڈی',
    staffIdPlaceholder: 'مثلاً: 1045',
    phoneNumber: 'فون نمبر',
    whichMealsPause: 'کون سا کھانا روکنا چاہتے ہیں؟',
    whichMealsRestart: 'کون سا کھانا شروع کرنا چاہتے ہیں؟',
    stopFromDate: 'روکنے کی تاریخ',
    restartFromDate: 'شروع کرنے کی تاریخ',
    returnDate: 'واپسی کی تاریخ',
    reason: 'وجہ',
    note: 'نوٹ',
    reasonPlaceholder: 'مثلاً: چھٹی پر جا رہا ہوں، سائٹ تبدیل ہوئی...',
    notePlaceholder: 'کچن کے لیے کوئی پیغام...',
    issueCategory: 'مسئلے کی قسم',
    complaintDetails: 'شکایت کی تفصیل',
    complaintPlaceholder: 'اپنا مسئلہ واضح طور پر لکھیں تاکہ جلد حل ہو سکے...',
    submitting: 'جمع ہو رہا ہے...',
    submitPause: 'روکنے کی درخواست بھیجیں',
    submitRestart: 'شروع کرنے کی درخواست بھیجیں',
    submitComplaint: 'شکایت جمع کریں',
    errName: 'براہ کرم اپنا پورا نام لکھیں۔',
    errStaffId: 'براہ کرم اپنا اسٹاف آئی ڈی لکھیں۔',
    errPhone: 'براہ کرم درست فون نمبر لکھیں۔',
    errMeals: 'کم از کم ایک وقت کا کھانا منتخب کریں۔',
    errStopDate: 'کھانا روکنے کی تاریخ منتخب کریں۔',
    errRestartDate: 'کھانا شروع کرنے کی تاریخ منتخب کریں۔',
    errReturnDate: 'واپسی کی تاریخ روکنے کی تاریخ سے پہلے نہیں ہو سکتی۔',
    errComplaint: 'براہ کرم شکایت کی تفصیل لکھیں۔',
    categories: {
      'Food Quality': 'کھانے کا معیار',
      'Food Quantity': 'کھانے کی مقدار',
      'Hygiene & Cleanliness': 'صفائی ستھرائی',
      'Late Serving / Timing': 'دیر سے کھانا ملنا',
      'Staff Behavior': 'عملے کا رویہ',
      'Billing / Payment': 'بل / ادائیگی',
      Other: 'دیگر',
    },
  },
  form: {
    title: 'کچن کھانے کی درخواست کا فارم',
    tagline: 'صحت مند کام کی جگہ کے لیے مل کر',
    thankYouFooter: 'آپ کے تعاون کا شکریہ',
    closedNotice: 'یہ فارم ایڈمن کی طرف سے عارضی طور پر بند ہے۔ بعد میں کوشش کریں۔',
    upload: 'اپلوڈ',
    photo: 'تصویر',
    edit: 'تبدیل',
    employeeName: 'ملازم کا نام',
    enterYourName: 'اپنا نام لکھیں',
    nationality: 'قومیت',
    staffId: 'اسٹاف آئی ڈی',
    idPlaceholder: 'آئی ڈی',
    empCode: 'ملازم کوڈ',
    phone: 'فون',
    numberWord: 'نمبر',
    emiratesId: 'امارات آئی ڈی',
    company: 'کمپنی',
    enterCompany: 'کمپنی کا نام لکھیں',
    optionalParen: '(اختیاری)',
    workLocation: 'کام کی جگہ',
    emirateState: 'امارت / صوبہ',
    select: 'منتخب کریں',
    projectName: 'پروجیکٹ کا نام',
    selectAdd: 'منتخب / شامل کریں',
    addProjectPlaceholder: 'پروجیکٹ لکھیں...',
    buildingRoom: 'عمارت / کمرہ',
    buildingNo: 'عمارت نمبر',
    addBuildingPlaceholder: 'عمارت لکھیں...',
    roomNo: 'کمرہ نمبر',
    addRoomPlaceholder: 'کمرہ لکھیں...',
    add: 'شامل',
    startEndDate: 'شروع / اختتامی تاریخ',
    startDate: 'شروع تاریخ',
    endDate: 'اختتامی تاریخ',
    emiratesIdPhoto: 'امارات آئی ڈی کی تصویر',
    frontSide: 'سامنے کا حصہ',
    backSide: 'پیچھے کا حصہ',
    camera: 'کیمرہ',
    change: 'تبدیل',
    loadingShort: 'لوڈ ہو رہا ہے...',
    mealSelection: 'کھانے کا انتخاب',
    selectOneTwoThree: 'ایک، دو یا تینوں منتخب کریں',
    notSet: 'مقرر نہیں',
    totalAmount: 'کل رقم',
    selectedPrefix: 'منتخب:',
    noMealSelected: 'ابھی کوئی کھانا منتخب نہیں کیا گیا',
    declarationTitle: 'اقرار نامہ',
    declarationText: 'میں مندرجہ بالا تاریخ سے کچن سے کھانا لینے کی درخواست کرتا/کرتی ہوں۔',
    submitRequest: 'درخواست جمع کریں',
    submitting: 'جمع ہو رہا ہے...',
    reset: 'ری سیٹ',
    successTitle: 'درخواست کامیابی سے جمع ہو گئی',
    successMsgBefore: 'شکریہ،',
    successMsgAfter: 'آپ کی درخواست محفوظ کر کے ایڈمن کو منظوری کے لیے بھیج دی گئی ہے۔',
    submitAnotherRequest: 'ایک اور درخواست بھیجیں',
    buildingRoomSummary: 'عمارت / کمرہ',
    selectedMealsSummary: 'منتخب کھانے',
    submittedDate: 'جمع کرنے کی تاریخ',
    none: 'کوئی نہیں',
    errNotConfigured: 'ایڈمن نے ابھی کھانے کی قیمتیں مقرر نہیں کیں۔',
    errPaused: 'یہ فارم عارضی طور پر بند ہے۔',
    errName: 'براہ کرم اپنا پورا نام لکھیں۔',
    errStaffId: 'براہ کرم اپنا اسٹاف آئی ڈی لکھیں۔',
    errPhone: 'براہ کرم درست فون نمبر لکھیں۔',
    errEmiratesId: 'براہ کرم اپنا امارات آئی ڈی لکھیں۔',
    errCompany: 'براہ کرم اپنی کمپنی کا نام لکھیں۔',
    errLocation: 'براہ کرم امارت / صوبہ منتخب کریں۔',
    errProject: 'براہ کرم پروجیکٹ کا نام منتخب یا شامل کریں۔',
    errBuilding: 'براہ کرم عمارت نمبر منتخب یا شامل کریں۔',
    errRoom: 'براہ کرم کمرہ نمبر منتخب یا شامل کریں۔',
    errStartDate: 'براہ کرم شروع تاریخ منتخب کریں۔',
    errEndDate: 'اختتامی تاریخ شروع تاریخ سے پہلے نہیں ہو سکتی۔',
    errEidPhotos: 'براہ کرم امارات آئی ڈی کے سامنے اور پیچھے کی دونوں تصاویر اپلوڈ کریں۔',
    errMeals: 'کم از کم ایک وقت کا کھانا منتخب کریں۔',
    errDeclaration: 'جمع کرنے سے پہلے اقرار نامہ پر نشان لگائیں۔',
    errPhotoType: 'براہ کرم درست JPG یا PNG تصویر اپلوڈ کریں۔',
    errEidPhotoType: 'امارات آئی ڈی کے لیے درست تصویر اپلوڈ کریں۔',
  },
};

const AR: WorkerPortalStrings = {
  dir: 'rtl',
  loading: 'جارٍ التحميل...',
  selectLanguage: 'اختر اللغة',
  back: 'رجوع',
  next: 'التالي',
  nextContinue: 'التالي — متابعة',
  viewRules: 'عرض القواعد والإرشادات',
  chooseOption: 'يرجى اختيار خيار للمتابعة',
  optional: '(اختياري)',
  optShort: '(اختياري)',
  meals: {
    breakfast: 'فطور',
    lunch: 'غداء',
    dinner: 'عشاء',
  },
  rules: {
    title: 'قواعد وإرشادات المطبخ',
    lines: [
      'يرجى تقديم طلب الوجبة قبل الساعة 8:00 مساءً لليوم التالي.',
      'احمل بطاقة الموظف (Staff ID) دائماً عند استلام الوجبات من المطبخ.',
      'لإيقاف أو إعادة تشغيل الوجبات، قدّم طلبك قبل يوم واحد على الأقل.',
      'استلم الوجبات المخصصة لرقمك الوظيفي فقط إلا بموافقة الإدارة.',
      'يرجى عدم إهدار الطعام والحفاظ على نظافة مكان الأكل بعد كل وجبة.',
      'لأي مشكلة في جودة الطعام أو التوقيت أو الفاتورة، استخدم خيار الشكوى.',
    ],
  },
  menu: {
    form: { label: 'نموذج الوجبات', desc: 'اطلب وجبات المطبخ اليومية الجديدة' },
    pause_meal: { label: 'إيقاف الوجبة', desc: 'أوقف وجباتك مؤقتاً' },
    restart_meal: { label: 'إعادة تشغيل الوجبة', desc: 'أعد تفعيل وجباتك المتوقفة' },
    complaint: { label: 'شكوى', desc: 'أبلغ عن مشكلة في الطعام أو الخدمة' },
  },
  quick: {
    pauseTitle: 'إيقاف الوجبة مؤقتاً',
    pauseSubtitle: 'قدّم طلباً لإيقاف وجباتك اليومية مؤقتاً.',
    restartTitle: 'إعادة تشغيل الوجبة',
    restartSubtitle: 'قدّم طلباً لإعادة تشغيل وجباتك اليومية.',
    complaintTitle: 'تقديم شكوى',
    complaintSubtitle: 'شارك أي مشكلة تتعلق بجودة الطعام أو التوقيت أو النظافة أو الفاتورة.',
    pauseSentTitle: 'تم إرسال طلب الإيقاف',
    restartSentTitle: 'تم إرسال طلب إعادة التشغيل',
    complaintSentTitle: 'تم تقديم الشكوى',
    thankYouPrefix: 'شكراً لك،',
    adminReceived: 'لقد استلمت إدارة المطبخ طلبك.',
    referenceId: 'رقم المرجع:',
    offlineSaved: 'تم الحفظ على هذا الجهاز — سيتم الإرسال تلقائياً عند توفر الإنترنت.',
    submitAnother: 'إرسال طلب آخر',
    backToOptions: 'العودة إلى الخيارات',
    fullName: 'الاسم الكامل',
    fullNamePlaceholder: 'أدخل اسمك',
    staffId: 'الرقم الوظيفي',
    staffIdPlaceholder: 'مثال: 1045',
    phoneNumber: 'رقم الهاتف',
    whichMealsPause: 'أي وجبات تريد إيقافها؟',
    whichMealsRestart: 'أي وجبات تريد إعادة تشغيلها؟',
    stopFromDate: 'تاريخ الإيقاف',
    restartFromDate: 'تاريخ إعادة التشغيل',
    returnDate: 'تاريخ العودة',
    reason: 'السبب',
    note: 'ملاحظة',
    reasonPlaceholder: 'مثال: إجازة أو تغيير موقع العمل...',
    notePlaceholder: 'أي ملاحظة للمطبخ...',
    issueCategory: 'نوع المشكلة',
    complaintDetails: 'تفاصيل الشكوى',
    complaintPlaceholder: 'اشرح مشكلتك بوضوح ليتم حلها بسرعة...',
    submitting: 'جارٍ الإرسال...',
    submitPause: 'إرسال طلب الإيقاف',
    submitRestart: 'إرسال طلب التشغيل',
    submitComplaint: 'إرسال الشكوى',
    errName: 'يرجى إدخال اسمك الكامل.',
    errStaffId: 'يرجى إدخال الرقم الوظيفي.',
    errPhone: 'يرجى إدخال رقم هاتف صحيح.',
    errMeals: 'يرجى اختيار وجبة واحدة على الأقل.',
    errStopDate: 'يرجى اختيار تاريخ إيقاف الوجبات.',
    errRestartDate: 'يرجى اختيار تاريخ إعادة تشغيل الوجبات.',
    errReturnDate: 'لا يمكن أن يكون تاريخ العودة قبل تاريخ الإيقاف.',
    errComplaint: 'يرجى كتابة تفاصيل الشكوى.',
    categories: {
      'Food Quality': 'جودة الطعام',
      'Food Quantity': 'كمية الطعام',
      'Hygiene & Cleanliness': 'النظافة',
      'Late Serving / Timing': 'تأخر التقديم',
      'Staff Behavior': 'سلوك الموظفين',
      'Billing / Payment': 'الفواتير / الدفع',
      Other: 'أخرى',
    },
  },
  form: {
    title: 'نموذج طلب وجبات المطبخ',
    tagline: 'معاً من أجل بيئة عمل صحية',
    thankYouFooter: 'شكراً لتعاونكم',
    closedNotice: 'تم إغلاق نموذج طلب الوجبات مؤقتاً من قِبل الإدارة. يرجى المحاولة لاحقاً.',
    upload: 'تحميل',
    photo: 'صورة',
    edit: 'تعديل',
    employeeName: 'اسم الموظف',
    enterYourName: 'أدخل اسمك',
    nationality: 'الجنسية',
    staffId: 'الرقم الوظيفي',
    idPlaceholder: 'الرقم',
    empCode: 'رمز الموظف',
    phone: 'الهاتف',
    numberWord: 'الرقم',
    emiratesId: 'الهوية الإماراتية',
    company: 'الشركة',
    enterCompany: 'أدخل اسم الشركة',
    optionalParen: '(اختياري)',
    workLocation: 'موقع العمل',
    emirateState: 'الإمارة',
    select: 'اختر',
    projectName: 'اسم المشروع',
    selectAdd: 'اختر / أضف',
    addProjectPlaceholder: 'أضف اسم المشروع...',
    buildingRoom: 'المبنى / الغرفة',
    buildingNo: 'رقم المبنى',
    addBuildingPlaceholder: 'أضف المبنى...',
    roomNo: 'رقم الغرفة',
    addRoomPlaceholder: 'أضف الغرفة...',
    add: 'إضافة',
    startEndDate: 'تاريخ البدء / الانتهاء',
    startDate: 'تاريخ البدء',
    endDate: 'تاريخ الانتهاء',
    emiratesIdPhoto: 'صورة الهوية الإماراتية',
    frontSide: 'الوجه الأمامي',
    backSide: 'الوجه الخلفي',
    camera: 'كاميرا',
    change: 'تغيير',
    loadingShort: 'جارٍ التحميل...',
    mealSelection: 'اختيار الوجبات',
    selectOneTwoThree: 'اختر وجبة أو اثنتين أو الثلاث',
    notSet: 'غير محدد',
    totalAmount: 'المبلغ الإجمالي',
    selectedPrefix: 'المختار:',
    noMealSelected: 'لم يتم اختيار أي وجبة بعد',
    declarationTitle: 'إقرار',
    declarationText: 'أقرّ بطلب بدء استلام الوجبات من المطبخ اعتباراً من التاريخ الموضح أعلاه.',
    submitRequest: 'إرسال الطلب',
    submitting: 'جارٍ الإرسال...',
    reset: 'إعادة تعيين',
    successTitle: 'تم إرسال الطلب بنجاح',
    successMsgBefore: 'شكراً لك،',
    successMsgAfter: 'تم حفظ طلب الوجبات وإرساله إلى الإدارة للمراجعة.',
    submitAnotherRequest: 'إرسال طلب آخر',
    buildingRoomSummary: 'المبنى / الغرفة',
    selectedMealsSummary: 'الوجبات المختارة',
    submittedDate: 'تاريخ الإرسال',
    none: 'لا يوجد',
    errNotConfigured: 'لم تقم الإدارة بتحديد أسعار الوجبات بعد.',
    errPaused: 'هذا النموذج متوقف مؤقتاً.',
    errName: 'يرجى إدخال اسمك الكامل.',
    errStaffId: 'يرجى إدخال الرقم الوظيفي.',
    errPhone: 'يرجى إدخال رقم هاتف صحيح.',
    errEmiratesId: 'يرجى إدخال رقم الهوية الإماراتية.',
    errCompany: 'يرجى إدخال اسم الشركة.',
    errLocation: 'يرجى اختيار الإمارة.',
    errProject: 'يرجى اختيار أو إضافة اسم المشروع.',
    errBuilding: 'يرجى اختيار أو إضافة رقم المبنى.',
    errRoom: 'يرجى اختيار أو إضافة رقم الغرفة.',
    errStartDate: 'يرجى اختيار تاريخ البدء.',
    errEndDate: 'لا يمكن أن يكون تاريخ الانتهاء قبل تاريخ البدء.',
    errEidPhotos: 'يرجى تحميل صورتي الوجه الأمامي والخلفي للهوية الإماراتية.',
    errMeals: 'يرجى اختيار وجبة واحدة على الأقل.',
    errDeclaration: 'يرجى الموافقة على الإقرار قبل الإرسال.',
    errPhotoType: 'يرجى تحميل صورة صالحة بصيغة JPG أو PNG.',
    errEidPhotoType: 'يرجى تحميل صورة صالحة للهوية الإماراتية.',
  },
};

const TRANSLATIONS: Record<WorkerPortalLang, WorkerPortalStrings> = {
  en: EN,
  bn: BN,
  ne: NE,
  hi: HI,
  am: AM,
  ur: UR,
  ar: AR,
};

export function getWorkerTranslations(lang: WorkerPortalLang): WorkerPortalStrings {
  return TRANSLATIONS[lang] || EN;
}

export function translateDefaultRuleLine(line: string, lang: WorkerPortalLang): string {
  const trimmed = line.trim();
  const idx = DEFAULT_RULE_KEYS.findIndex(
    (k) => k.toLowerCase() === trimmed.toLowerCase()
  );
  if (idx >= 0) {
    return getWorkerTranslations(lang).rules.lines[idx] || line;
  }
  return line;
}

export function translateDefaultDeclaration(text: string | undefined, lang: WorkerPortalLang): string {
  const trimmed = (text || '').trim();
  if (!trimmed || trimmed.toLowerCase() === DEFAULT_DECLARATION.toLowerCase()) {
    return getWorkerTranslations(lang).form.declarationText;
  }
  return trimmed;
}
