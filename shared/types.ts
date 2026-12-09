export type AuthMode = 'facebook_oauth' | 'tester_token' | 'sandbox';

export type PageStatus = 'connected' | 'expired' | 'disconnected' | 'sandbox';

export type PlanId = 'trial' | 'basic' | 'pro';

export type SubscriptionStatus = 'active' | 'past_due' | 'cancelled' | 'expired';

export interface UserPublic {
  id: string;
  facebookUserId: string | null;
  email: string | null;
  name: string;
  avatarUrl: string | null;
  authMode: AuthMode;
  role: 'user' | 'admin';
  isDisabled: boolean;
  createdAt: string;
}

export interface FacebookPagePublic {
  id: string;
  pageId: string;
  pageName: string;
  category: string | null;
  pictureUrl: string | null;
  scopes: string[];
  status: PageStatus;
  isActive: boolean;
  lastError: string | null;
  tokenExpiresAt: string | null;
  updatedAt: string;
}

export interface BusinessProfile {
  id: string;
  userId: string;
  pageId: string;
  businessName: string;
  productsServices: string;
  targetAudience: string;
  cityCountry: string;
  language: string;
  tone: string;
  offers: string;
  defaultHashtags: string;
  primaryColor: string;
  accentColor: string;
  logoDataUrl: string | null;
  whatsappNumber: string;
  whatsappPrefill: string;
  includeWhatsappCta: boolean;
  phoneNumber: string;
  includeCallCta: boolean;
  websiteUrl: string;
  updatedAt: string;
}

export interface SubscriptionPublic {
  planId: PlanId;
  status: SubscriptionStatus;
  postsUsedThisMonth: number;
  postsLimitPerMonth: number;
  pagesLimit: number;
  currentPeriodEnd: string | null;
}

export interface SessionResponse {
  authenticated: boolean;
  user: UserPublic | null;
  pages: FacebookPagePublic[];
  activePage: FacebookPagePublic | null;
  subscription: SubscriptionPublic | null;
  facebookConfigured: boolean;
  appUrl: string;
  callbackUrl: string;
}
