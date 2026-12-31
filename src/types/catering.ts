import mealBreakfastTray from '../assets/images/meal_breakfast_tray_1798393012555.jpg';
import mealLunchSpread from '../assets/images/meal_lunch_spread_1798393012796.jpg';
import mealDinnerPlatter from '../assets/images/meal_dinner_platter_1798393026436.jpg';
import heroCateringHall from '../assets/images/hero_catering_hall_1798393012098.jpg';

export type UserRole = 'super_admin' | 'admin' | 'manager' | 'distributor' | 'worker';

export type DurationType = '15_days' | '30_days' | '1_month' | 'custom';
export type MealPlan =
  | 'breakfast'
  | 'lunch'
  | 'dinner'
  | 'breakfast_lunch'
  | 'lunch_dinner'
  | 'all_meals';

export type MealType = 'breakfast' | 'lunch' | 'dinner';

export type ApplicationStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'correction_requested'
  | 'suspended';

export type SubscriptionStatus = 'pending' | 'active' | 'expired' | 'cancelled' | 'suspended';
export type WorkerSubSummaryStatus = 'inactive' | 'active' | 'expired' | 'suspended';
export type PaymentStatus = 'unpaid' | 'partial' | 'paid';
export type PaymentMethod = 'cash' | 'bank_transfer' | 'payroll_deduction' | 'card';
export type StockCategory =
  | 'grains'
  | 'protein'
  | 'produce'
  | 'dairy'
  | 'spices'
  | 'beverages'
  | 'packaging';

export const BOOTSTRAP_ADMIN_EMAIL = 'hussainahmad13122@gmail.com';

export const MEAL_PLAN_META: Record<
  MealPlan,
  { label: string; labelBn: string; meals: MealType[]; mealsPerDay: number; image: string }
> = {
  breakfast: {
    label: 'Breakfast Only',
    labelBn: 'শুধু সকালের নাস্তা',
    meals: ['breakfast'],
    mealsPerDay: 1,
    image: mealBreakfastTray,
  },
  lunch: {
    label: 'Lunch Only',
    labelBn: 'শুধু দুপুরের খাবার',
    meals: ['lunch'],
    mealsPerDay: 1,
    image: mealLunchSpread,
  },
  dinner: {
    label: 'Dinner Only',
    labelBn: 'শুধু রাতের খাবার',
    meals: ['dinner'],
    mealsPerDay: 1,
    image: mealDinnerPlatter,
  },
  breakfast_lunch: {
    label: 'Breakfast + Lunch',
    labelBn: 'নাস্তা + দুপুরের খাবার',
    meals: ['breakfast', 'lunch'],
    mealsPerDay: 2,
    image: mealLunchSpread,
  },
  lunch_dinner: {
    label: 'Lunch + Dinner',
    labelBn: 'দুপুর + রাতের খাবার',
    meals: ['lunch', 'dinner'],
    mealsPerDay: 2,
    image: mealDinnerPlatter,
  },
  all_meals: {
    label: 'All Meals (3/Day)',
    labelBn: 'সব বেলা খাবার (৩ বেলা)',
    meals: ['breakfast', 'lunch', 'dinner'],
    mealsPerDay: 3,
    image: heroCateringHall,
  },
};

export interface FoodPackage {
  id: string;
  name: string;
  nameBn?: string;
  durationType: DurationType;
  durationDays: number;
  mealPlan: MealPlan;
  mealsPerDay: number;
  totalMeals: number;
  priceAed: number;
  description?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Worker {
  id: string;
  ownerUid: string;
  fullName: string;
  employeeId: string;
  phone: string;
  roomNumber: string;
  villaNumber: string;
  companyName: string;
  projectName?: string;
  department: string;
  designation: string;
  nationality: string;
  joiningDate: string;
  emiratesIdLast4: string;
  applicationStatus: ApplicationStatus;
  reviewNotes?: string;
  reviewedBy?: string;
  hasProfilePhoto: boolean;
  hasEidFront: boolean;
  hasEidBack: boolean;
  qrToken?: string;
  activeSubscriptionId?: string;
  activePackageId?: string;
  activePackageName?: string;
  activeMealPlan?: MealPlan;
  subscriptionStartDate?: string;
  subscriptionEndDate?: string;
  subscriptionStatus: WorkerSubSummaryStatus;
  totalPaidAed: number;
  lastMealDate?: string;
  lastMealType?: MealType;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkerKyc {
  ownerUid: string;
  emiratesIdNumber: string;
  profilePhotoData?: string;
  eidFrontData?: string;
  eidBackData?: string;
  updatedAt?: unknown;
}

export interface Subscription {
  id: string;
  workerId: string;
  workerName: string;
  employeeId: string;
  ownerUid: string;
  packageId: string;
  packageName: string;
  durationType: DurationType;
  durationDays: number;
  mealPlan: MealPlan;
  mealsPerDay: number;
  totalMeals: number;
  mealsConsumed: number;
  priceAed: number;
  amountPaidAed: number;
  paymentStatus: PaymentStatus;
  status: SubscriptionStatus;
  startDate: string;
  endDate: string;
  activatedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MealLog {
  id: string;
  workerId: string;
  workerName: string;
  employeeId: string;
  ownerUid: string;
  companyName?: string;
  villaNumber?: string;
  roomNumber?: string;
  subscriptionId: string;
  mealPlan: MealPlan;
  dateKey: string;
  mealType: MealType;
  servedByUid: string;
  servedByName?: string;
  method: 'qr_scan' | 'manual_id';
  collectedByWorkerId?: string;
  collectedByEmployeeId?: string;
  collectedByName?: string;
  servedAt?: unknown;
}

export interface Payment {
  id: string;
  workerId: string;
  workerName: string;
  employeeId: string;
  ownerUid: string;
  subscriptionId: string;
  packageName: string;
  amountAed: number;
  paymentMethod: PaymentMethod;
  receiptNumber: string;
  notes?: string;
  recordedByUid: string;
  paymentDate: string;
  monthKey: string;
  createdAt?: unknown;
}

export interface StockItem {
  id: string;
  name: string;
  category: StockCategory;
  unit: string;
  quantity: number;
  minThreshold: number;
  unitCostAed: number;
  supplier?: string;
  lastRestocked?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DailyStat {
  dateKey: string;
  breakfastCount: number;
  lunchCount: number;
  dinnerCount: number;
  totalMeals: number;
  revenueAed: number;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  workerId: string;
  workerName: string;
  employeeId: string;
  companyName?: string;
  department?: string;
  dateKey: string;
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  mealsTaken: number;
  updatedAt?: unknown;
}

export interface DashboardCounter {
  totalWorkers: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  correctionCount: number;
  suspendedCount: number;
  activeSubscriptions: number;
  totalRevenueAed: number;
  updatedAt?: unknown;
}

export interface AdminMember {
  uid: string;
  email: string;
  displayName: string;
  role: 'super_admin' | 'admin' | 'manager' | 'distributor';
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const FIELD_LIMITS = {
  fullName: 120,
  employeeId: 40,
  phone: 30,
  roomNumber: 30,
  villaNumber: 30,
  companyName: 120,
  department: 80,
  designation: 80,
  nationality: 60,
  emiratesIdNumber: 24,
  reviewNotes: 500,
  profilePhotoData: 180000,
  eidFrontData: 220000,
  eidBackData: 220000,
};

export interface WorkerFormSettings {
  enabled: boolean;
  closedMessage: string;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  noticeText: string;
  projectPresets: string[];
  villaPresets: string[];
  allowCustomPackage: boolean;
  showQrBanner: boolean;
  showEid: boolean;
  requireEid: boolean;
  showVilla: boolean;
  requireVilla: boolean;
  showRoom: boolean;
  requireRoom: boolean;
  showCompany: boolean;
  requireCompany: boolean;
  showProject: boolean;
  requireProject: boolean;
  showDepartment: boolean;
  requireDepartment: boolean;
  showDesignation: boolean;
  requireDesignation: boolean;
  showNationality: boolean;
  requireNationality: boolean;
  showJoiningDate: boolean;
  requireJoiningDate: boolean;
  showProfilePhoto: boolean;
  requireProfilePhoto: boolean;
  showEidFront: boolean;
  requireEidFront: boolean;
  showEidBack: boolean;
  requireEidBack: boolean;
}

export interface AppSettings {
  brandName: string;
  campLocation: string;
  supportContact: string;
  currency: string;
  defaultLang: 'en' | 'bn';
  breakfastStart: string;
  breakfastEnd: string;
  lunchStart: string;
  lunchEnd: string;
  dinnerStart: string;
  dinnerEnd: string;
  allowProxyPickup: boolean;
  autoDetectMealType: boolean;
  strictQrOnly: boolean;
  showDueWarningAtCounter: boolean;
  requirePaymentOnApproval: boolean;
  autoQrOnApproval: boolean;
  defaultPaymentMethod: PaymentMethod;
  receiptPrefix: string;
  expiryReminderDays: number;
  lowStockAlertEnabled: boolean;
  pendingBadgeEnabled: boolean;
  workerForm: WorkerFormSettings;
  updatedAt?: unknown;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  brandName: 'MesaPro',
  campLocation: 'Dubai Industrial Camp',
  supportContact: '+971 50 000 0000',
  currency: 'AED',
  defaultLang: 'en',
  breakfastStart: '05:30',
  breakfastEnd: '09:30',
  lunchStart: '12:00',
  lunchEnd: '15:00',
  dinnerStart: '18:30',
  dinnerEnd: '22:00',
  allowProxyPickup: true,
  autoDetectMealType: true,
  strictQrOnly: false,
  showDueWarningAtCounter: true,
  requirePaymentOnApproval: false,
  autoQrOnApproval: true,
  defaultPaymentMethod: 'cash',
  receiptPrefix: 'RCP',
  expiryReminderDays: 5,
  lowStockAlertEnabled: true,
  pendingBadgeEnabled: true,
  workerForm: {
    enabled: true,
    closedMessage: 'Worker registration is temporarily paused. Please contact the catering office.',
    titleEn: 'Enroll Workers for Daily Catering Service',
    titleBn: 'ক্যাটারিং মেম্বারশিপের জন্য আবেদন করুন',
    subtitleEn:
      'Complete employee identity details, attach Emirates ID photos, and pick a meal package. Subscriptions remain inactive until verified and approved by Management.',
    subtitleBn:
      'নিচের ফর্মটি সম্পূর্ণ তথ্য ও এমিরেটস আইডি সহ পূরণ করে জমা দিন। ম্যানেজমেন্ট যাচাই ও অনুমোদন করলে ইউনিক QR কোড তৈরি হবে।',
    noticeText: '',
    projectPresets: ['DTC', 'Medical', 'Metro', 'Airport', 'Head Office'],
    villaPresets: ['Villa 02', 'Villa 04', 'Villa 08', 'Villa 09', 'Villa 12', 'Villa 15'],
    allowCustomPackage: true,
    showQrBanner: true,
    showEid: true,
    requireEid: true,
    showVilla: true,
    requireVilla: true,
    showRoom: true,
    requireRoom: true,
    showCompany: true,
    requireCompany: true,
    showProject: true,
    requireProject: true,
    showDepartment: true,
    requireDepartment: true,
    showDesignation: true,
    requireDesignation: true,
    showNationality: true,
    requireNationality: true,
    showJoiningDate: true,
    requireJoiningDate: true,
    showProfilePhoto: true,
    requireProfilePhoto: false,
    showEidFront: true,
    requireEidFront: false,
    showEidBack: true,
    requireEidBack: false,
  },
};

export type MealRequestType = 'kitchen_meal' | 'other';
export type MealRequestStatus = 'pending' | 'approved' | 'rejected' | 'completed';

export interface KitchenConfig {
  companyName: string;
  companySubtitle: string;
  tagline: string;
  formTitle: string;
  currency: string;
  breakfastPriceAed: number;
  lunchPriceAed: number;
  dinnerPriceAed: number;
  workLocations: string[];
  buildingOptions?: string[];
  roomOptions?: string[];
  emiratesIdRequired?: boolean;
  companyNameRequired?: boolean;
  emiratesIdPhotoVisible?: boolean;
  emiratesIdPhotoRequired?: boolean;
  rulesEnabled?: boolean;
  rulesTitle?: string;
  rulesText?: string;
  formEnabled: boolean;
  declarationText: string;
  updatedAt?: unknown;
}

export const DEFAULT_KITCHEN_RULES_TITLE = 'Kitchen Rules & Guidelines';

export const DEFAULT_KITCHEN_RULES_TEXT = [
  'Please submit your meal request before 8:00 PM for the next day.',
  'Always carry your Staff ID when collecting meals from the kitchen.',
  'To pause or restart meals, submit your request at least 1 day in advance.',
  'Only collect meals assigned to your own Staff ID unless approved by admin.',
  'Please do not waste food — keep the dining area clean after every meal.',
  'For any issue with food quality, timing, or billing, use the Complaint option.',
].join('\n');

/** The 7 Emirates (States) of the UAE */
export const UAE_EMIRATES = [
  'Abu Dhabi',
  'Dubai',
  'Sharjah',
  'Ajman',
  'Umm Al Quwain',
  'Ras Al Khaimah',
  'Fujairah',
];

/** Starter area/site location options shown as defaults and in Admin Settings */
export const STARTER_WORK_LOCATIONS = [
  'Al Quoz',
  'Jebel Ali',
  'Production City',
  'Dubai Marina',
  'Deira',
  'Business Bay',
  'Sonapur',
  'Al Nahda',
];

export const STARTER_BUILDING_OPTIONS = [
  'Building A',
  'Building B',
  'Building C',
  'Villa 02',
  'Villa 04',
  'Villa 08',
  'Villa 12',
  'Flat 101',
  'Flat 202',
  'Flat 303',
  'Other',
];

export const STARTER_ROOM_OPTIONS = [
  '101',
  '102',
  '103',
  '104',
  '105',
  '201',
  '202',
  '203',
  '204',
  '205',
  '301',
  '302',
  '303',
  'Other',
];

export const NATIONALITY_OPTIONS = [
  'Bangladesh',
  'India',
  'Pakistan',
  'Nepal',
  'Philippines',
  'Sri Lanka',
  'Egypt',
  'UAE',
  'Sudan',
  'Ethiopia',
  'Uganda',
  'Kenya',
  'Ghana',
  'Nigeria',
  'Morocco',
  'Jordan',
  'Syria',
  'Other',
];

export interface MealRequest {
  id: string;
  employeeName: string;
  nationality?: string;
  phone: string;
  staffId: string;
  emiratesId?: string;
  companyName?: string;
  location: string;
  otherLocation?: string;
  buildingFlat: string;
  roomNumber: string;
  startDate: string;
  endDate?: string;
  requestType: MealRequestType;
  otherRequestDetails?: string;
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  breakfastPriceAed: number;
  lunchPriceAed: number;
  dinnerPriceAed: number;
  totalAmountAed: number;
  declarationAccepted: boolean;
  photoData?: string;
  emiratesIdFrontData?: string;
  emiratesIdBackData?: string;
  status: MealRequestStatus;
  adminNotes?: string;
  submittedDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WorkerPortalRequestType = 'pause_meal' | 'restart_meal' | 'complaint';
export type WorkerPortalRequestStatus = 'pending' | 'approved' | 'resolved' | 'rejected';

export const COMPLAINT_CATEGORIES = [
  'Food Quality',
  'Food Quantity',
  'Hygiene & Cleanliness',
  'Late Serving / Timing',
  'Staff Behavior',
  'Billing / Payment',
  'Other',
];

export interface WorkerPortalRequest {
  id: string;
  type: WorkerPortalRequestType;
  employeeName: string;
  staffId: string;
  phone: string;
  breakfast?: boolean;
  lunch?: boolean;
  dinner?: boolean;
  effectiveDate?: string;
  returnDate?: string;
  category?: string;
  message?: string;
  status: WorkerPortalRequestStatus;
  adminNotes?: string;
  submittedDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
