export type AuthMode = 'facebook_oauth' | 'tester_token' | 'sandbox';

export type PageStatus = 'connected' | 'expired' | 'disconnected' | 'sandbox';

export type PlanId = 'trial' | 'basic' | 'pro';

export type SubscriptionStatus = 'active' | 'past_due' | 'cancelled' | 'expired';

export type PostPurpose =
  | 'Product Promotion'
  | 'Service Promotion'
  | 'New Product Launch'
  | 'Special Offers'
  | 'Discounts'
  | 'Brand Awareness'
  | 'Customer Engagement'
  | 'Educational Posts'
  | 'Seasonal Marketing'
  | 'Business Announcements';

export type PostTone =
  | 'Professional'
  | 'Friendly'
  | 'Luxury'
  | 'Promotional'
  | 'Creative'
  | 'Informative';

export type ImageSize = '1080x1080' | '1080x1350' | '1200x630';

export type ImageStyle =
  | 'Clean Commercial'
  | 'Luxury Editorial'
  | 'Bold Promo'
  | 'Minimal Studio';

export type CtaOption =
  | 'None'
  | 'Shop Now'
  | 'Learn More'
  | 'Contact Us'
  | 'Book Now'
  | 'Send Message'
  | 'Call Now'
  | 'Sign Up';

export type PublishStatus =
  | 'ready'
  | 'publishing'
  | 'published'
  | 'failed';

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
  pageId: string | null;
  businessName: string;
  businessCategory: string;
  businessDescription: string;
  productsServices: string;
  targetAudience: string;
  cityCountry: string;
  businessContactNumber: string;
  websiteUrl: string;
  businessAddress: string;
  primaryColor: string;
  accentColor: string;
  logoDataUrl: string | null;
  language: string;
  businessFacebookPage: string;
  tone: string;
  offers: string;
  defaultHashtags: string;
  whatsappNumber: string;
  whatsappPrefill: string;
  includeWhatsappCta: boolean;
  updatedAt: string;
}

export interface PostDraft {
  id: string;
  userId: string;
  pageId: string | null;
  purpose: PostPurpose;
  language: string;
  tone: PostTone;
  headline: string;
  caption: string;
  productDescription: string;
  marketingMessage: string;
  hashtags: string[];
  contactInfo: string;
  callToAction: string;
  ctaOption: CtaOption;
  visualPrompt: string;
  fullText: string;
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedImageAsset {
  id: string;
  userId: string;
  title: string;
  size: ImageSize;
  style: ImageStyle;
  source: 'ai_background_composed' | 'uploaded_composed' | 'studio_canvas' | 'uploaded_raw';
  dataUrl: string;
  headline: string;
  marketingMessage: string;
  createdAt: string;
}

export interface PublishHistoryRecord {
  id: string;
  userId: string;
  pageId: string;
  pageName: string;
  draftId: string | null;
  imageId: string | null;
  caption: string;
  ctaOption: CtaOption;
  ctaUrl: string;
  status: PublishStatus;
  facebookPostId: string | null;
  errorMessage: string | null;
  createdAt: string;
  publishedAt: string | null;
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
  businessProfile: BusinessProfile | null;
  subscription: SubscriptionPublic | null;
  facebookConfigured: boolean;
  geminiConfigured: boolean;
  appUrl: string;
  callbackUrl: string;
}
