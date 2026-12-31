import { WorkerPortalLang } from './workerPortalI18n';

export interface WorkerSelfServiceStrings {
  menuMyInfo: { label: string; desc: string };
  menuMealPickup: { label: string; desc: string };
  myInfo: {
    title: string;
    subtitle: string;
    staffIdLabel: string;
    staffIdPlaceholder: string;
    phoneOptionalLabel: string;
    phonePlaceholder: string;
    searchBtn: string;
    searching: string;
    errStaffId: string;
    profileTitle: string;
    name: string;
    staffId: string;
    phone: string;
    nationality: string;
    emiratesId: string;
    company: string;
    location: string;
    buildingRoom: string;
    status: string;
    packagePlan: string;
    mealRequestsTitle: string;
    portalRequestsTitle: string;
    totalAmount: string;
    dates: string;
    meals: string;
    downloadTxt: string;
    downloadCsv: string;
    printPdf: string;
    noDataTitle: string;
    noDataDesc: string;
    goToMealForm: string;
    deviceOnlyNote: string;
    cloudSyncedNote: string;
    typePause: string;
    typeRestart: string;
    typeComplaint: string;
  };
  pickup: {
    title: string;
    subtitle: string;
    staffIdLabel: string;
    staffIdPlaceholder: string;
    checkBtn: string;
    checking: string;
    errStaffId: string;
    totalMeals: string;
    byYou: string;
    byOthers: string;
    filterAll: string;
    filterOthers: string;
    selfBadge: string;
    proxyBadge: string;
    collectedByPrefix: string;
    servedByPrefix: string;
    methodQr: string;
    methodManual: string;
    noRecordsTitle: string;
    noRecordsDesc: string;
    noRecordsHint: string;
    reportIssueBtn: string;
    deviceOnlyNote: string;
    cloudSyncedNote: string;
  };
  dashboard: {
    title: string;
    submittedBadge: string;
    backToDashboard: string;
    totalSubmitted: string;
    mealForm: string;
    pauseRestart: string;
    complaints: string;
    notYet: string;
    recentTitle: string;
    viewDownload: string;
    statusPending: string;
    statusApproved: string;
    statusRejected: string;
    statusCompleted: string;
    statusResolved: string;
    statusOffline: string;
    welcomeBack: string;
  };
}

const EN: WorkerSelfServiceStrings = {
  menuMyInfo: { label: 'My Info & Download', desc: 'View & download your saved details' },
  menuMealPickup: { label: 'Who Took My Meal', desc: 'Check who collected your meals' },
  myInfo: {
    title: 'My Info & Download',
    subtitle: 'Enter your Staff ID to view and download your details and requests.',
    staffIdLabel: 'Staff ID',
    staffIdPlaceholder: 'e.g. 1045',
    phoneOptionalLabel: 'Phone / Last 4 digits (Optional)',
    phonePlaceholder: 'e.g. 4567',
    searchBtn: 'Find My Info',
    searching: 'Searching...',
    errStaffId: 'Please enter your Staff ID.',
    profileTitle: 'Your Saved Profile',
    name: 'Name',
    staffId: 'Staff ID',
    phone: 'Phone',
    nationality: 'Nationality',
    emiratesId: 'Emirates ID',
    company: 'Company',
    location: 'Location',
    buildingRoom: 'Building / Room',
    status: 'Status',
    packagePlan: 'Meal Plan',
    mealRequestsTitle: 'Meal Request Applications',
    portalRequestsTitle: 'Pause / Restart / Complaint History',
    totalAmount: 'Total',
    dates: 'Dates',
    meals: 'Meals',
    downloadTxt: 'Download Text',
    downloadCsv: 'Download Excel (CSV)',
    printPdf: 'Print / PDF',
    noDataTitle: 'No saved details found for this Staff ID',
    noDataDesc:
      'Records submitted from this device appear here right away. If you applied from another phone, please check with the kitchen admin.',
    goToMealForm: 'Open Meal Form',
    deviceOnlyNote: 'Showing records saved on this device.',
    cloudSyncedNote: 'Connected to live kitchen records.',
    typePause: 'Pause Meal',
    typeRestart: 'Restart Meal',
    typeComplaint: 'Complaint',
  },
  pickup: {
    title: 'Who Took My Meal?',
    subtitle: 'Enter your Staff ID to check whether you or someone else collected each meal.',
    staffIdLabel: 'Staff ID',
    staffIdPlaceholder: 'e.g. 1045',
    checkBtn: 'Check History',
    checking: 'Checking...',
    errStaffId: 'Please enter your Staff ID.',
    totalMeals: 'Total Meals',
    byYou: 'Picked by You',
    byOthers: 'By Someone Else',
    filterAll: 'All Meals',
    filterOthers: 'By Others Only',
    selfBadge: 'Picked up by you',
    proxyBadge: 'Picked up by someone else',
    collectedByPrefix: 'Collected by:',
    servedByPrefix: 'Served by:',
    methodQr: 'QR Scan',
    methodManual: 'Manual ID',
    noRecordsTitle: 'No meal pickup records found yet',
    noRecordsDesc: 'No meal collection logs were found for this Staff ID on this device.',
    noRecordsHint:
      'For full kitchen counter pickup records across all devices, please check with the kitchen admin or submit a complaint below.',
    reportIssueBtn: 'Wrong pickup? Send Complaint',
    deviceOnlyNote: 'Showing pickup records cached on this device.',
    cloudSyncedNote: 'Connected to live kitchen pickup records.',
  },
  dashboard: {
    title: 'My Dashboard',
    submittedBadge: 'Submitted',
    backToDashboard: 'Back to Dashboard',
    totalSubmitted: 'Total Sent',
    mealForm: 'Meal Form',
    pauseRestart: 'Pause / Start',
    complaints: 'Complaints',
    notYet: 'Not yet',
    recentTitle: 'Your Submitted Records',
    viewDownload: 'View & Download',
    statusPending: 'Pending',
    statusApproved: 'Approved',
    statusRejected: 'Rejected',
    statusCompleted: 'Completed',
    statusResolved: 'Resolved',
    statusOffline: 'Queued',
    welcomeBack: 'Worker Dashboard',
  },
};

const BN: WorkerSelfServiceStrings = {
  menuMyInfo: { label: 'আমার তথ্য ও ডাউনলোড', desc: 'নিজের তথ্য দেখুন ও ডাউনলোড করুন' },
  menuMealPickup: { label: 'আমার খাবার কে নিয়েছে', desc: 'কে খাবার উঠিয়েছে চেক করুন' },
  myInfo: {
    title: 'আমার তথ্য ও ডাউনলোড',
    subtitle: 'আপনার স্টাফ আইডি দিয়ে তথ্য ও আবেদন দেখুন এবং ডাউনলোড করুন।',
    staffIdLabel: 'স্টাফ আইডি',
    staffIdPlaceholder: 'যেমন: 1045',
    phoneOptionalLabel: 'ফোন / শেষ ৪ সংখ্যা (ঐচ্ছিক)',
    phonePlaceholder: 'যেমন: 4567',
    searchBtn: 'তথ্য খুঁজুন',
    searching: 'খোঁজা হচ্ছে...',
    errStaffId: 'অনুগ্রহ করে আপনার স্টাফ আইডি লিখুন।',
    profileTitle: 'আপনার সংরক্ষিত তথ্য',
    name: 'নাম',
    staffId: 'স্টাফ আইডি',
    phone: 'ফোন',
    nationality: 'দেশ',
    emiratesId: 'এমিরেটস আইডি',
    company: 'কোম্পানি',
    location: 'লোকেশন',
    buildingRoom: 'বিল্ডিং / রুম',
    status: 'অবস্থা',
    packagePlan: 'খাবার প্যাকেজ',
    mealRequestsTitle: 'খাবারের আবেদনের তালিকা',
    portalRequestsTitle: 'বন্ধ / চালু / অভিযোগের তালিকা',
    totalAmount: 'মোট',
    dates: 'তারিখ',
    meals: 'খাবার',
    downloadTxt: 'ফাইল ডাউনলোড (.txt)',
    downloadCsv: 'এক্সেল ডাউনলোড (.csv)',
    printPdf: 'প্রিন্ট / PDF',
    noDataTitle: 'এই স্টাফ আইডিতে কোনো তথ্য পাওয়া যায়নি',
    noDataDesc:
      'এই ফোন থেকে জমা দেওয়া আবেদন এখানে সাথে সাথে দেখা যাবে। অন্য ফোন থেকে আবেদন করে থাকলে কিচেন অ্যাডমিনের সাথে যোগাযোগ করুন।',
    goToMealForm: 'খাবারের ফর্মে যান',
    deviceOnlyNote: 'এই ডিভাইসে সংরক্ষিত তথ্য দেখানো হচ্ছে।',
    cloudSyncedNote: 'লাইভ কিচেন রেকর্ডের সাথে যুক্ত।',
    typePause: 'খাবার বন্ধ',
    typeRestart: 'খাবার চালু',
    typeComplaint: 'অভিযোগ',
  },
  pickup: {
    title: 'আমার খাবার কে নিয়েছে?',
    subtitle: 'স্টাফ আইডি দিয়ে দেখুন আপনার খাবার আপনি নিয়েছেন নাকি অন্য কেউ উঠিয়েছে।',
    staffIdLabel: 'স্টাফ আইডি',
    staffIdPlaceholder: 'যেমন: 1045',
    checkBtn: 'চেক করুন',
    checking: 'চেক হচ্ছে...',
    errStaffId: 'অনুগ্রহ করে আপনার স্টাফ আইডি লিখুন।',
    totalMeals: 'মোট মিল',
    byYou: 'নিজে নিয়েছেন',
    byOthers: 'অন্য কেউ নিয়েছে',
    filterAll: 'সব খাবার',
    filterOthers: 'শুধু অন্যরা',
    selfBadge: 'আপনি নিজেই নিয়েছেন',
    proxyBadge: 'অন্য কেউ উঠিয়েছে',
    collectedByPrefix: 'নিয়েছেন:',
    servedByPrefix: 'পরিবেশন করেছেন:',
    methodQr: 'QR স্ক্যান',
    methodManual: 'ম্যানুয়াল আইডি',
    noRecordsTitle: 'এখনো কোনো খাবার তোলার তথ্য পাওয়া যায়নি',
    noRecordsDesc: 'এই ডিভাইসে এই স্টাফ আইডির কোনো খাবার বিতরণের রেকর্ড নেই।',
    noRecordsHint:
      'সব ডিভাইসের সম্পূর্ণ হিসাব জানতে কিচেন অ্যাডমিনকে জিজ্ঞেস করুন অথবা কোনো সন্দেহ হলে নিচ থেকে অভিযোগ পাঠান।',
    reportIssueBtn: 'ভুল হলে অভিযোগ পাঠান',
    deviceOnlyNote: 'এই ডিভাইসে সংরক্ষিত রেকর্ড দেখানো হচ্ছে।',
    cloudSyncedNote: 'লাইভ কিচেন রেকর্ডের সাথে যুক্ত।',
  },
  dashboard: {
    title: 'আমার ড্যাশবোর্ড',
    submittedBadge: 'জমা হয়েছে',
    backToDashboard: 'ড্যাশবোর্ডে ফিরুন',
    totalSubmitted: 'মোট জমা',
    mealForm: 'খাবারের ফর্ম',
    pauseRestart: 'বন্ধ / চালু',
    complaints: 'অভিযোগ',
    notYet: 'এখনো না',
    recentTitle: 'আপনার জমা দেওয়া তথ্য',
    viewDownload: 'দেখুন ও ডাউনলোড',
    statusPending: 'অপেক্ষমাণ',
    statusApproved: 'অনুমোদিত',
    statusRejected: 'বাতিল',
    statusCompleted: 'সম্পন্ন',
    statusResolved: 'সমাধান হয়েছে',
    statusOffline: 'কিউতে আছে',
    welcomeBack: 'লেবার ড্যাশবোর্ড',
  },
};

const NE: WorkerSelfServiceStrings = {
  menuMyInfo: { label: 'मेरो जानकारी र डाउनलोड', desc: 'आफ्नो विवरण हेर्नुहोस् र डाउनलोड गर्नुहोस्' },
  menuMealPickup: { label: 'मेरो खाना कसले लग्यो', desc: 'खाना कसले उठायो जाँच गर्नुहोस्' },
  myInfo: {
    title: 'मेरो जानकारी र डाउनलोड',
    subtitle: 'आफ्नो स्टाफ आईडी राखी विवरण हेर्नुहोस् र डाउनलोड गर्नुहोस्।',
    staffIdLabel: 'स्टाफ आईडी',
    staffIdPlaceholder: 'जस्तै: 1045',
    phoneOptionalLabel: 'फोन / अन्तिम ४ अंक (ऐच्छिक)',
    phonePlaceholder: 'जस्तै: 4567',
    searchBtn: 'जानकारी खोज्नुहोस्',
    searching: 'खोज्दैछ...',
    errStaffId: 'कृपया आफ्नो स्टाफ आईडी लेख्नुहोस्।',
    profileTitle: 'तपाईंको सुरक्षित विवरण',
    name: 'नाम',
    staffId: 'स्टाफ आईडी',
    phone: 'फोन',
    nationality: 'राष्ट्रियता',
    emiratesId: 'इमिरेट्स आईडी',
    company: 'कम्पनी',
    location: 'स्थान',
    buildingRoom: 'भवन / कोठा',
    status: 'अवस्था',
    packagePlan: 'खाना प्याकेज',
    mealRequestsTitle: 'खाना अनुरोध सूची',
    portalRequestsTitle: 'रोक / सुरु / गुनासो सूची',
    totalAmount: 'जम्मा',
    dates: 'मिति',
    meals: 'खाना',
    downloadTxt: 'डाउनलोड (.txt)',
    downloadCsv: 'एक्सेल डाउनलोड (.csv)',
    printPdf: 'प्रिन्ट / PDF',
    noDataTitle: 'यो स्टाफ आईडीमा कुनै जानकारी भेटिएन',
    noDataDesc:
      'यो फोनबाट पठाइएका विवरण यहाँ तुरुन्त देखिन्छन्। अर्को फोनबाट पठाउनुभएको भए किचन एड्मिनलाई सोध्नुहोस्।',
    goToMealForm: 'खाना फारम खोल्नुहोस्',
    deviceOnlyNote: 'यो डिभाइसमा सुरक्षित जानकारी देखाइँदैछ।',
    cloudSyncedNote: 'लाइभ किचन रेकर्डसँग जोडिएको।',
    typePause: 'खाना रोक्नुहोस्',
    typeRestart: 'खाना सुरु गर्नुहोस्',
    typeComplaint: 'गुनासो',
  },
  pickup: {
    title: 'मेरो खाना कसले लग्यो?',
    subtitle: 'स्टाफ आईडी राखी खाना तपाईंले लिनुभयो वा अरूले लग्यो जाँच गर्नुहोस्।',
    staffIdLabel: 'स्टाफ आईडी',
    staffIdPlaceholder: 'जस्तै: 1045',
    checkBtn: 'जाँच गर्नुहोस्',
    checking: 'जाँच हुँदैछ...',
    errStaffId: 'कृपया आफ्नो स्टाफ आईडी लेख्नुहोस्।',
    totalMeals: 'जम्मा खाना',
    byYou: 'आफैंले लिनुभएको',
    byOthers: 'अरूले लगेको',
    filterAll: 'सबै खाना',
    filterOthers: 'अरूले लगेको मात्र',
    selfBadge: 'तपाईं आफैंले लिनुभएको',
    proxyBadge: 'अरू व्यक्तिले लगेको',
    collectedByPrefix: 'लैजाने व्यक्ति:',
    servedByPrefix: 'दिने कर्मचारी:',
    methodQr: 'QR स्क्यान',
    methodManual: 'म्यानुअल आईडी',
    noRecordsTitle: 'खाना लगेको कुनै रेकर्ड भेटिएन',
    noRecordsDesc: 'यो डिभाइसमा यस स्टाफ आईडीको खाना वितरण रेकर्ड छैन।',
    noRecordsHint:
      'पूर्ण रेकर्डका लागि किचन एड्मिनसँग सोध्नुहोस् वा शंका लागेमा तलबाट गुनासो पठाउनुहोस्।',
    reportIssueBtn: 'गलत भए गुनासो पठाउनुहोस्',
    deviceOnlyNote: 'यो डिभाइसमा सुरक्षित रेकर्ड देखाइँदैछ।',
    cloudSyncedNote: 'लाइभ किचन रेकर्डसँग जोडिएको।',
  },
  dashboard: {
    title: 'मेरो ड्यासबोर्ड',
    submittedBadge: 'पठाइयो',
    backToDashboard: 'ड्यासबोर्डमा फर्कनुहोस्',
    totalSubmitted: 'जम्मा पठाइएको',
    mealForm: 'खाना फारम',
    pauseRestart: 'रोक / सुरु',
    complaints: 'गुनासो',
    notYet: 'अहिले छैन',
    recentTitle: 'तपाईंले पठाउनुभएको विवरण',
    viewDownload: 'हेर्नुहोस् / डाउनलोड',
    statusPending: 'प्रतीक्षारत',
    statusApproved: 'स्वीकृत',
    statusRejected: 'अस्वीकृत',
    statusCompleted: 'सम्पन्न',
    statusResolved: 'समाधान भयो',
    statusOffline: 'लाइनमा सुरक्षित',
    welcomeBack: 'कामदार ड्यासबोर्ड',
  },
};

const HI: WorkerSelfServiceStrings = {
  menuMyInfo: { label: 'मेरी जानकारी और डाउनलोड', desc: 'अपना विवरण देखें और डाउनलोड करें' },
  menuMealPickup: { label: 'मेरा खाना किसने लिया', desc: 'जांचें कि आपका खाना किसने उठाया' },
  myInfo: {
    title: 'मेरी जानकारी और डाउनलोड',
    subtitle: 'अपना स्टाफ आईडी डालकर जानकारी देखें और डाउनलोड करें।',
    staffIdLabel: 'स्टाफ आईडी',
    staffIdPlaceholder: 'जैसे: 1045',
    phoneOptionalLabel: 'फोन / अंतिम 4 अंक (वैकल्पिक)',
    phonePlaceholder: 'जैसे: 4567',
    searchBtn: 'जानकारी खोजें',
    searching: 'खोजा जा रहा है...',
    errStaffId: 'कृपया अपना स्टाफ आईडी लिखें।',
    profileTitle: 'आपकी सुरक्षित जानकारी',
    name: 'नाम',
    staffId: 'स्टाफ आईडी',
    phone: 'फोन',
    nationality: 'देश',
    emiratesId: 'एमिरेट्स आईडी',
    company: 'कंपनी',
    location: 'स्थान',
    buildingRoom: 'बिल्डिंग / कमरा',
    status: 'स्थिति',
    packagePlan: 'खाना पैकेज',
    mealRequestsTitle: 'खाने के अनुरोध',
    portalRequestsTitle: 'रोक / शुरू / शिकायत इतिहास',
    totalAmount: 'कुल',
    dates: 'तारीख',
    meals: 'खाना',
    downloadTxt: 'डाउनलोड (.txt)',
    downloadCsv: 'एक्सेल डाउनलोड (.csv)',
    printPdf: 'प्रिंट / PDF',
    noDataTitle: 'इस स्टाफ आईडी की कोई जानकारी नहीं मिली',
    noDataDesc:
      'इस फोन से भेजे गए रिकॉर्ड यहाँ तुरंत दिखते हैं। अगर किसी और फोन से आवेदन किया है तो किचन एडमिन से पूछें।',
    goToMealForm: 'खाना फॉर्म खोलें',
    deviceOnlyNote: 'इस डिवाइस पर सेव रिकॉर्ड दिखाए जा रहे हैं।',
    cloudSyncedNote: 'लाइव किचन रिकॉर्ड से जुड़ा है।',
    typePause: 'खाना रोकें',
    typeRestart: 'खाना शुरू करें',
    typeComplaint: 'शिकायत',
  },
  pickup: {
    title: 'मेरा खाना किसने लिया?',
    subtitle: 'स्टाफ आईडी डालकर जांचें कि खाना आपने लिया या किसी और ने उठाया।',
    staffIdLabel: 'स्टाफ आईडी',
    staffIdPlaceholder: 'जैसे: 1045',
    checkBtn: 'चेक करें',
    checking: 'जांच हो रही है...',
    errStaffId: 'कृपया अपना स्टाफ आईडी लिखें।',
    totalMeals: 'कुल मील',
    byYou: 'आपने लिया',
    byOthers: 'किसी और ने लिया',
    filterAll: 'सभी खाना',
    filterOthers: 'सिर्फ दूसरों ने',
    selfBadge: 'आपने खुद लिया',
    proxyBadge: 'किसी और ने उठाया',
    collectedByPrefix: 'लेने वाले:',
    servedByPrefix: 'देने वाले:',
    methodQr: 'QR स्कैन',
    methodManual: 'मैनुअल आईडी',
    noRecordsTitle: 'अभी कोई खाना लेने का रिकॉर्ड नहीं मिला',
    noRecordsDesc: 'इस डिवाइस पर इस स्टाफ आईडी का कोई खाना वितरण रिकॉर्ड नहीं है।',
    noRecordsHint:
      'पूरे रिकॉर्ड के लिए किचन एडमिन से पूछें या कोई गड़बड़ लगे तो नीचे से शिकायत भेजें।',
    reportIssueBtn: 'गलत होने पर शिकायत भेजें',
    deviceOnlyNote: 'इस डिवाइस पर सेव रिकॉर्ड दिखाए जा रहे हैं।',
    cloudSyncedNote: 'लाइव किचन रिकॉर्ड से जुड़ा है।',
  },
  dashboard: {
    title: 'मेरा डैशबोर्ड',
    submittedBadge: 'जमा हो गया',
    backToDashboard: 'डैशबोर्ड पर वापस जाएं',
    totalSubmitted: 'कुल जमा',
    mealForm: 'खाना फॉर्म',
    pauseRestart: 'रोक / शुरू',
    complaints: 'शिकायत',
    notYet: 'अभी नहीं',
    recentTitle: 'आपकी जमा की गई जानकारी',
    viewDownload: 'देखें और डाउनलोड',
    statusPending: 'लंबित',
    statusApproved: 'मंजूर',
    statusRejected: 'अस्वीकृत',
    statusCompleted: 'पूर्ण',
    statusResolved: 'हल हो गया',
    statusOffline: 'कतार में',
    welcomeBack: 'वर्कर डैशबोर्ड',
  },
};

const AM: WorkerSelfServiceStrings = {
  menuMyInfo: { label: 'መረጃዬ እና አውርድ', desc: 'መረጃዎን ይመልከቱ እና ያውርዱ' },
  menuMealPickup: { label: 'ምግቤን ማን ወሰደው', desc: 'ምግብዎን ማን እንደወሰደ ያረጋግጡ' },
  myInfo: {
    title: 'መረጃዬ እና አውርድ',
    subtitle: 'መረጃዎን እና ጥያቄዎችዎን ለማየት እና ለማውረድ ስታፍ አይዲዎን ያስገቡ።',
    staffIdLabel: 'ስታፍ አይዲ',
    staffIdPlaceholder: 'ምሳሌ: 1045',
    phoneOptionalLabel: 'ስልክ / የመጨረሻ 4 አሃዞች (አማራጭ)',
    phonePlaceholder: 'ምሳሌ: 4567',
    searchBtn: 'መረጃ ፈልግ',
    searching: 'በመፈለግ ላይ...',
    errStaffId: 'እባክዎ ስታፍ አይዲዎን ያስገቡ።',
    profileTitle: 'የተቀመጠ መረጃዎ',
    name: 'ስም',
    staffId: 'ስታፍ አይዲ',
    phone: 'ስልክ',
    nationality: 'ዜግነት',
    emiratesId: 'ኤሚሬትስ አይዲ',
    company: 'ድርጅት',
    location: 'ቦታ',
    buildingRoom: 'ሕንፃ / ክፍል',
    status: 'ሁኔታ',
    packagePlan: 'የምግብ እቅድ',
    mealRequestsTitle: 'የምግብ ጥያቄዎች',
    portalRequestsTitle: 'ማቆም / መጀመር / ቅሬታ ታሪክ',
    totalAmount: 'ጠቅላላ',
    dates: 'ቀኖች',
    meals: 'ምግቦች',
    downloadTxt: 'አውርድ (.txt)',
    downloadCsv: 'ኤክሴል አውርድ (.csv)',
    printPdf: 'አትም / PDF',
    noDataTitle: 'ለዚህ ስታፍ አይዲ መረጃ አልተገኘም',
    noDataDesc:
      'ከዚህ ስልክ የተላኩ መረጃዎች እዚህ ይታያሉ። በሌላ ስልክ ካመለከቱ የማዕድ ቤት አድሚኑን ይጠይቁ።',
    goToMealForm: 'የምግብ ቅጽ ክፈት',
    deviceOnlyNote: 'በዚህ ስልክ የተቀመጡ መረጃዎች እየታዩ ነው።',
    cloudSyncedNote: 'ከቀጥታ የማዕድ ቤት መረጃ ጋር ተገናኝቷል።',
    typePause: 'ምግብ አቁም',
    typeRestart: 'ምግብ ጀምር',
    typeComplaint: 'ቅሬታ',
  },
  pickup: {
    title: 'ምግቤን ማን ወሰደው?',
    subtitle: 'ምግብዎን እርስዎ ወይም ሌላ ሰው እንደወሰደው ለማየት ስታፍ አይዲዎን ያስገቡ።',
    staffIdLabel: 'ስታፍ አይዲ',
    staffIdPlaceholder: 'ምሳሌ: 1045',
    checkBtn: 'አረጋግጥ',
    checking: 'በማረጋገጥ ላይ...',
    errStaffId: 'እባክዎ ስታፍ አይዲዎን ያስገቡ።',
    totalMeals: 'ጠቅላላ ምግብ',
    byYou: 'በእርስዎ',
    byOthers: 'በሌላ ሰው',
    filterAll: 'ሁሉም ምግቦች',
    filterOthers: 'በሌላ ሰው ብቻ',
    selfBadge: 'በእርስዎ ተወስዷል',
    proxyBadge: 'በሌላ ሰው ተወስዷል',
    collectedByPrefix: 'የወሰደው:',
    servedByPrefix: 'ያቀረበው:',
    methodQr: 'QR ስካን',
    methodManual: 'በእጅ አይዲ',
    noRecordsTitle: 'ምንም የምግብ አወሳሰድ መረጃ አልተገኘም',
    noRecordsDesc: 'በዚህ ስልክ ለዚህ ስታፍ አይዲ የተመዘገበ የምግብ ታሪክ የለም።',
    noRecordsHint: 'ሙሉ ታሪክ ለማግኘት የማዕድ ቤት አድሚኑን ይጠይቁ ወይም ቅሬታ ይላኩ።',
    reportIssueBtn: 'ስህተት ካለ ቅሬታ ላክ',
    deviceOnlyNote: 'በዚህ ስልክ የተቀመጠ ታሪክ እየታየ ነው።',
    cloudSyncedNote: 'ከቀጥታ የማዕድ ቤት መረጃ ጋር ተገናኝቷል።',
  },
  dashboard: {
    title: 'ዳሽቦርዴ',
    submittedBadge: 'ተልኳል',
    backToDashboard: 'ወደ ዳሽቦርድ ተመለስ',
    totalSubmitted: 'ጠቅላላ የተላከ',
    mealForm: 'የምግብ ቅጽ',
    pauseRestart: 'ማቆም / መጀመር',
    complaints: 'ቅሬታ',
    notYet: 'ገና ነው',
    recentTitle: 'የላኩት መረጃ',
    viewDownload: 'ይመልከቱ / ያውርዱ',
    statusPending: 'በመጠባበቅ ላይ',
    statusApproved: 'ፀድቋል',
    statusRejected: 'ውድቅ ተደርጓል',
    statusCompleted: 'ተጠናቋል',
    statusResolved: 'ተፈትቷል',
    statusOffline: 'ተቀምጧል',
    welcomeBack: 'የሰራተኛ ዳሽቦርድ',
  },
};

const UR: WorkerSelfServiceStrings = {
  menuMyInfo: { label: 'میری معلومات اور ڈاؤن لوڈ', desc: 'اپنی تفصیلات دیکھیں اور ڈاؤن لوڈ کریں' },
  menuMealPickup: { label: 'میرا کھانا کس نے لیا', desc: 'چیک کریں کھانا کس نے اٹھایا' },
  myInfo: {
    title: 'میری معلومات اور ڈاؤن لوڈ',
    subtitle: 'اپنی اسٹاف آئی ڈی درج کر کے اپنی معلومات دیکھیں اور ڈاؤن لوڈ کریں۔',
    staffIdLabel: 'اسٹاف آئی ڈی',
    staffIdPlaceholder: 'مثلاً: 1045',
    phoneOptionalLabel: 'فون / آخری 4 ہندسے (اختیاری)',
    phonePlaceholder: 'مثلاً: 4567',
    searchBtn: 'معلومات تلاش کریں',
    searching: 'تلاش جاری ہے...',
    errStaffId: 'براہ کرم اپنا اسٹاف آئی ڈی لکھیں۔',
    profileTitle: 'آپ کی محفوظ معلومات',
    name: 'نام',
    staffId: 'اسٹاف آئی ڈی',
    phone: 'فون',
    nationality: 'قومیت',
    emiratesId: 'امارات آئی ڈی',
    company: 'کمپنی',
    location: 'مقام',
    buildingRoom: 'عمارت / کمرہ',
    status: 'حیثیت',
    packagePlan: 'کھانے کا پیکج',
    mealRequestsTitle: 'کھانے کی درخواستیں',
    portalRequestsTitle: 'روکنے / شروع / شکایت کی تاریخ',
    totalAmount: 'کل',
    dates: 'تاریخ',
    meals: 'کھانا',
    downloadTxt: 'ڈاؤن لوڈ (.txt)',
    downloadCsv: 'ایکسل ڈاؤن لوڈ (.csv)',
    printPdf: 'پرنٹ / PDF',
    noDataTitle: 'اس اسٹاف آئی ڈی کے لیے کوئی معلومات نہیں ملی',
    noDataDesc:
      'اس فون سے جمع کرائی گئی درخواستیں فوراً یہاں نظر آتی ہیں۔ دوسرے فون کے لیے کچن ایڈمن سے رابطہ کریں۔',
    goToMealForm: 'کھانے کا فارم کھولیں',
    deviceOnlyNote: 'اس ڈیوائس پر محفوظ ریکارڈ دکھائے جا رہے ہیں۔',
    cloudSyncedNote: 'لائیو کچن ریکارڈ سے منسلک۔',
    typePause: 'کھانا روکیں',
    typeRestart: 'کھانا شروع کریں',
    typeComplaint: 'شکایت',
  },
  pickup: {
    title: 'میرا کھانا کس نے لیا؟',
    subtitle: 'اسٹاف آئی ڈی درج کر کے دیکھیں کہ کھانا آپ نے لیا یا کسی اور نے اٹھایا۔',
    staffIdLabel: 'اسٹاف آئی ڈی',
    staffIdPlaceholder: 'مثلاً: 1045',
    checkBtn: 'چیک کریں',
    checking: 'چیک ہو رہا ہے...',
    errStaffId: 'براہ کرم اپنا اسٹاف آئی ڈی لکھیں۔',
    totalMeals: 'کل کھانے',
    byYou: 'آپ نے لیا',
    byOthers: 'کسی اور نے لیا',
    filterAll: 'تمام کھانے',
    filterOthers: 'صرف دوسروں نے',
    selfBadge: 'آپ نے خود لیا',
    proxyBadge: 'کسی اور نے اٹھایا',
    collectedByPrefix: 'وصول کنندہ:',
    servedByPrefix: 'فراہم کنندہ:',
    methodQr: 'QR اسکین',
    methodManual: 'مینول آئی ڈی',
    noRecordsTitle: 'ابھی کوئی کھانا لینے کا ریکارڈ نہیں ملا',
    noRecordsDesc: 'اس ڈیوائس پر اس اسٹاف آئی ڈی کا کوئی ریکارڈ موجود نہیں۔',
    noRecordsHint: 'مکمل ریکارڈ کے لیے کچن ایڈمن سے پوچھیں یا نیچے سے شکایت بھیجیں۔',
    reportIssueBtn: 'غلط ہو تو شکایت بھیجیں',
    deviceOnlyNote: 'اس ڈیوائس پر محفوظ ریکارڈ دکھائے جا رہے ہیں۔',
    cloudSyncedNote: 'لائیو کچن ریکارڈ سے منسلک۔',
  },
  dashboard: {
    title: 'میرا ڈیش بورڈ',
    submittedBadge: 'جمع ہوگیا',
    backToDashboard: 'ڈیش بورڈ پر واپس جائیں',
    totalSubmitted: 'کل جمع شدہ',
    mealForm: 'کھانے کا فارم',
    pauseRestart: 'روکیں / شروع',
    complaints: 'شکایات',
    notYet: 'ابھی نہیں',
    recentTitle: 'آپ کی جمع کرائی گئی تفصیلات',
    viewDownload: 'دیکھیں اور ڈاؤن لوڈ',
    statusPending: 'زیر التواء',
    statusApproved: 'منظور شدہ',
    statusRejected: 'مسترد',
    statusCompleted: 'مکمل',
    statusResolved: 'حل ہوگیا',
    statusOffline: 'قطار میں',
    welcomeBack: 'ورکر ڈیش بورڈ',
  },
};

const AR: WorkerSelfServiceStrings = {
  menuMyInfo: { label: 'معلوماتي والتحميل', desc: 'عرض وتحميل بياناتك المحفوظة' },
  menuMealPickup: { label: 'من استلم وجبتي', desc: 'تحقق من الشخص الذي استلم وجباتك' },
  myInfo: {
    title: 'معلوماتي والتحميل',
    subtitle: 'أدخل الرقم الوظيفي لعرض وتحميل بياناتك وطلباتك.',
    staffIdLabel: 'الرقم الوظيفي',
    staffIdPlaceholder: 'مثال: 1045',
    phoneOptionalLabel: 'الهاتف / آخر 4 أرقام (اختياري)',
    phonePlaceholder: 'مثال: 4567',
    searchBtn: 'البحث عن بياناتي',
    searching: 'جارٍ البحث...',
    errStaffId: 'يرجى إدخال الرقم الوظيفي.',
    profileTitle: 'ملفك المحفوظ',
    name: 'الاسم',
    staffId: 'الرقم الوظيفي',
    phone: 'الهاتف',
    nationality: 'الجنسية',
    emiratesId: 'الهوية الإماراتية',
    company: 'الشركة',
    location: 'الموقع',
    buildingRoom: 'المبنى / الغرفة',
    status: 'الحالة',
    packagePlan: 'خطة الوجبات',
    mealRequestsTitle: 'طلبات الوجبات',
    portalRequestsTitle: 'سجل الإيقاف / التشغيل / الشكاوى',
    totalAmount: 'الإجمالي',
    dates: 'التواريخ',
    meals: 'الوجبات',
    downloadTxt: 'تحميل نص (.txt)',
    downloadCsv: 'تحميل إكسل (.csv)',
    printPdf: 'طباعة / PDF',
    noDataTitle: 'لم يتم العثور على بيانات لهذا الرقم الوظيفي',
    noDataDesc:
      'تظهر السجلات المقدمة من هذا الجهاز فوراً هنا. إذا قدمت من هاتف آخر، يرجى مراجعة إدارة المطبخ.',
    goToMealForm: 'فتح نموذج الوجبات',
    deviceOnlyNote: 'يتم عرض السجلات المحفوظة على هذا الجهاز.',
    cloudSyncedNote: 'متصل بسجلات المطبخ المباشرة.',
    typePause: 'إيقاف الوجبة',
    typeRestart: 'إعادة تشغيل الوجبة',
    typeComplaint: 'شكوى',
  },
  pickup: {
    title: 'من استلم وجبتي؟',
    subtitle: 'أدخل الرقم الوظيفي لمعرفة ما إذا كنت أنت أم شخص آخر قد استلم كل وجبة.',
    staffIdLabel: 'الرقم الوظيفي',
    staffIdPlaceholder: 'مثال: 1045',
    checkBtn: 'تحقق من السجل',
    checking: 'جارٍ التحقق...',
    errStaffId: 'يرجى إدخال الرقم الوظيفي.',
    totalMeals: 'إجمالي الوجبات',
    byYou: 'بواسطتك',
    byOthers: 'بواسطة شخص آخر',
    filterAll: 'كل الوجبات',
    filterOthers: 'الآخرون فقط',
    selfBadge: 'تم الاستلام بواسطتك',
    proxyBadge: 'تم الاستلام بواسطة شخص آخر',
    collectedByPrefix: 'المستلم:',
    servedByPrefix: 'المقدّم:',
    methodQr: 'مسح QR',
    methodManual: 'رقم يدوي',
    noRecordsTitle: 'لا توجد سجلات استلام وجبات بعد',
    noRecordsDesc: 'لم يتم العثور على سجلات استلام لهذا الرقم الوظيفي على هذا الجهاز.',
    noRecordsHint: 'للاطلاع على السجل الكامل يرجى مراجعة إدارة المطبخ أو إرسال شكوى.',
    reportIssueBtn: 'خطأ في الاستلام؟ أرسل شكوى',
    deviceOnlyNote: 'يتم عرض السجلات المحفوظة على هذا الجهاز.',
    cloudSyncedNote: 'متصل بسجلات المطبخ المباشرة.',
  },
  dashboard: {
    title: 'لوحة التحكم',
    submittedBadge: 'تم الإرسال',
    backToDashboard: 'العودة إلى لوحة التحكم',
    totalSubmitted: 'إجمالي المرسل',
    mealForm: 'نموذج الوجبات',
    pauseRestart: 'إيقاف / تشغيل',
    complaints: 'الشكاوى',
    notYet: 'ليس بعد',
    recentTitle: 'سجلاتك المرسلة',
    viewDownload: 'عرض وتحميل',
    statusPending: 'قيد الانتظار',
    statusApproved: 'معتمد',
    statusRejected: 'مرفوض',
    statusCompleted: 'مكتمل',
    statusResolved: 'تم الحل',
    statusOffline: 'في الانتظار',
    welcomeBack: 'لوحة العامل',
  },
};

const MAP: Record<WorkerPortalLang, WorkerSelfServiceStrings> = {
  en: EN,
  bn: BN,
  ne: NE,
  hi: HI,
  am: AM,
  ur: UR,
  ar: AR,
};

export function getWorkerSelfServiceStrings(lang: WorkerPortalLang): WorkerSelfServiceStrings {
  return MAP[lang] || EN;
}
