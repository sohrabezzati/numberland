export type LangCode = 'fa' | 'en';
export type CurrencyCode = 'AFN' | 'USD';
export type ThemeMode = 'light' | 'dark';

export interface User {
  id: number;
  email: string | null;
  phone: string | null;
  name: string;
  role: 'owner' | 'admin' | 'user';
  status: 'active' | 'blocked';
  referralCode: string;
  lang: LangCode;
  currency: CurrencyCode;
  emailVerified: boolean;
  createdAt: number;
  telegramId?: number | null;
  telegramUsername?: string | null;
  authKind?: 'password' | 'google' | 'telegram';
  hasPassword?: boolean;
}

export interface Wallet {
  userId: number;
  balanceCents: number;
  totalDepositedCents: number;
  totalSpentCents: number;
  pointsBalance: number;
  totalPointsEarned: number;
  totalPointsSpent: number;
}

export interface VnOrder {
  id: number;
  activationId: string;
  phoneNumber: string;
  serviceCode: string;
  serviceName: string;
  countryId: string;
  countryName: string;
  countryFlag: string;
  status: string;
  smsCode: string | null;
  retailCents: number;
  paymentMethod: string;
  pointsSpent: number;
  refunded?: boolean;
  createdAt: number;
  operator?: string | null;
  orderType?: 'activation' | 'rent';
  durationHours?: number | null;
  expiresAt?: number | null;
  otps?: VnOtp[];
  parentActivationId?: string | null;
  can?: { resend: boolean; finish: boolean; cancel: boolean; replace: boolean; reactivate: boolean; prolong: boolean };
}

export interface VnOtp {
  id: string;
  code: string | null;
  text: string | null;
  from: string | null;
  receivedAt: string | null;
  type: string;
}

export interface SmmOrder {
  id?: number;
  providerOrderId: string;
  serviceId: number;
  serviceNameEn: string;
  serviceNameFa: string;
  /** Purchase-time title in every locale. */
  title?: Record<string, string> | null;
  categoryEn: string;
  categoryFa: string;
  link: string;
  quantity: number;
  status: string;
  startCount?: string | null;
  remains?: string | null;
  retailCents: number;
  paymentMethod: string;
  pointsSpent: number;
  refillAllowed: boolean;
  cancelAllowed: boolean;
  createdAt?: number;
}

export interface SmmServiceItem {
  /** Unified catalog id (send this when buying). Absent when served by the Telegram runtime. */
  itemId?: number;
  serviceId: number;
  /** Localized by the server in the requested language. */
  title?: string;
  groupLabel?: string;
  /** AI-written product copy in the requested language. */
  tagline?: string | null;
  description?: string | null;
  highlights?: string[];
  platform: string;
  categoryEn: string;
  categoryFa: string;
  nameEn: string;
  nameFa: string;
  rateUsd: number;
  retailRatePer1000: number;
  pointsPer1000: number;
  minQty: number;
  maxQty: number;
  refill: boolean;
  cancel: boolean;
}

export interface DigitalProductItem {
  itemId?: number;
  id: string;
  title?: string;
  name: string;
  description: string;
  tagline?: string | null;
  highlights?: string[];
  imageUrl: string | null;
  category: string;
  deliveryType: string;
  sold: number;
  inStock: boolean;
  requiresEmailActivation: boolean;
  activationPrompt: string | null;
  retailPriceUsd: number;
  retailCents: number;
  requiredPoints: number;
}

export interface DigitalOrder {
  id: number;
  providerOrderId: string;
  productId: string;
  productName: string;
  title?: Record<string, string> | null;
  productImage: string | null;
  quantity: number;
  status: string;
  deliveryType: string;
  requiresEmailActivation: boolean;
  activationEmails: string[];
  deliveredKeys: string[];
  activationInstructions: string[];
  retailCents: number;
  paymentMethod: string;
  pointsSpent: number;
  createdAt: number;
}

export interface NotificationItem {
  id: number;
  titleEn: string;
  titleFa: string;
  bodyEn: string;
  bodyFa: string;
  kind: string;
  isRead: boolean;
  createdAt: number;
}

export interface FeaturedPromo {
  id: number;
  code: string;
  titleEn: string;
  titleFa: string;
  rewardType: 'wallet' | 'points';
  rewardValue: number;
}

export interface BootstrapData {
  user: User;
  wallet: Wallet;
  orders: VnOrder[];
  smmOrders: SmmOrder[];
  digitalOrders: DigitalOrder[];
  transactions: Array<{ id: number; type: string; amountCents: number; note: string; createdAt: number }>;
  notifications: NotificationItem[];
  featuredPromo: FeaturedPromo | null;
  referral: {
    inviteLink: string;
    referralCount: number;
    totalEarnedFromReferrals: number;
    pointsBalance: number;
    rewardPoints: number;
    welcomePoints: number;
    pointsPerUsd: number;
    pointTransactions: Array<{ id: number; type: string; amountPoints: number; note: string; createdAt: number }>;
  };
  popularServices: Array<{ code: string; name: string; emoji: string }>;
  popularCountries: Array<{ id: string; name: string; flag: string }>;
  services: Array<{ code: string; name: string; emoji: string }>;
  countries: Array<{ id: string; name: string; flag: string }>;
  catalogStats: { servicesCount: number; countriesCount: number };
  config: {
    markupPercent: number;
    smmMarkupPercent: number;
    digitalMarkupPercent?: number;
    afnPerUsd: number;
    pointsPerUsd: number;
    smmConfigured: boolean;
    vnConfigured: boolean;
    digitalConfigured?: boolean;
    starsPerUsd?: number;
    methods: { hesabpay?: boolean; stars?: boolean; binance: boolean; usdt_bep20: boolean; usdc_bep20: boolean };
  };
}

