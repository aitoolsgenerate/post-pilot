import { z } from 'zod';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
const SAFE_RASTER_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

export function isSafeHttpUrl(value: string): boolean {
  if (!value.trim()) return true;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeLogoDataUrl(value: string | null | undefined): boolean {
  if (!value) return true;
  if (value.length > 1_600_000) return false;
  return SAFE_DATA_IMAGE_RE.test(value);
}

export function isSafeGeneratedImageDataUrl(value: string): boolean {
  if (!value || value.length > 5_500_000) return false;
  return SAFE_RASTER_IMAGE_RE.test(value);
}

export function sanitizeWhatsappDigits(raw: string): string {
  return raw.replace(/[^\d]/g, '');
}

export const businessProfileSchema = z.object({
  pageId: z.string().trim().max(120).nullable().optional(),
  businessName: z.string().trim().min(2, 'Business name is required').max(120),
  businessCategory: z.string().trim().min(2, 'Business category is required').max(120),
  businessDescription: z.string().trim().min(5, 'Business description is required').max(1500),
  productsServices: z.string().trim().min(3, 'Products or services are required').max(1200),
  targetAudience: z.string().trim().min(2, 'Target audience is required').max(500),
  cityCountry: z.string().trim().min(2, 'Country and city are required').max(120),
  businessContactNumber: z.string().trim().min(5, 'Business contact number is required').max(40),
  websiteUrl: z
    .string()
    .trim()
    .max(300)
    .default('')
    .refine((val) => isSafeHttpUrl(val), {
      message: 'Website URL must start with http:// or https://',
    }),
  businessAddress: z.string().trim().max(300).default(''),
  primaryColor: z.string().trim().regex(HEX_COLOR_RE, 'Use a valid 6-digit hex color'),
  accentColor: z.string().trim().regex(HEX_COLOR_RE, 'Use a valid 6-digit hex color'),
  logoDataUrl: z
    .string()
    .nullable()
    .optional()
    .refine((val) => isSafeLogoDataUrl(val), {
      message: 'Logo must be a valid PNG, JPG, WebP, or SVG image under 1.2 MB',
    }),
  language: z.string().trim().min(2).max(60),
  businessFacebookPage: z.string().trim().max(200).default(''),
  tone: z.string().trim().min(2).max(60).default('Professional'),
  offers: z.string().trim().max(500).default(''),
  defaultHashtags: z.string().trim().max(400).default(''),
  whatsappNumber: z.string().trim().max(32).default(''),
  whatsappPrefill: z.string().trim().max(250).default(''),
  includeWhatsappCta: z.boolean().default(true),
});

export const testerTokenSchema = z.object({
  accessToken: z
    .string()
    .trim()
    .min(20, 'Paste a valid Meta Graph API Explorer access token')
    .max(2048),
});

export const selectPageSchema = z.object({
  pageId: z.string().trim().min(1).max(120),
});

export const POST_PURPOSES = [
  'Product Promotion',
  'Service Promotion',
  'New Product Launch',
  'Special Offers',
  'Discounts',
  'Brand Awareness',
  'Customer Engagement',
  'Educational Posts',
  'Seasonal Marketing',
  'Business Announcements',
] as const;

export const POST_TONES = [
  'Professional',
  'Friendly',
  'Luxury',
  'Promotional',
  'Creative',
  'Informative',
] as const;

export const CTA_OPTIONS = [
  'None',
  'Shop Now',
  'Learn More',
  'Contact Us',
  'Book Now',
  'Send Message',
  'Call Now',
  'Sign Up',
] as const;

export const generatePostSchema = z.object({
  purpose: z.enum(POST_PURPOSES),
  language: z.string().trim().min(2).max(60),
  tone: z.enum(POST_TONES),
  customFocus: z.string().trim().max(500).default(''),
  ctaOption: z.enum(CTA_OPTIONS).default('Learn More'),
  includeContactInfo: z.boolean().default(true),
});

export const saveDraftSchema = z.object({
  id: z.string().trim().max(80).optional(),
  pageId: z.string().trim().max(120).nullable().optional(),
  purpose: z.enum(POST_PURPOSES),
  language: z.string().trim().min(2).max(60),
  tone: z.enum(POST_TONES),
  headline: z.string().trim().min(1).max(300),
  caption: z.string().trim().min(1).max(5000),
  productDescription: z.string().trim().max(1500).default(''),
  marketingMessage: z.string().trim().max(1000).default(''),
  hashtags: z.array(z.string().trim().max(80)).max(25).default([]),
  contactInfo: z.string().trim().max(300).default(''),
  callToAction: z.string().trim().max(300).default(''),
  ctaOption: z.enum(CTA_OPTIONS).default('Learn More'),
  visualPrompt: z.string().trim().max(1000).default(''),
  fullText: z.string().trim().min(1).max(6000),
});

export const IMAGE_SIZES = ['1080x1080', '1080x1350', '1200x630'] as const;
export const IMAGE_STYLES = [
  'Clean Commercial',
  'Luxury Editorial',
  'Bold Promo',
  'Minimal Studio',
] as const;

export const generateBgSchema = z.object({
  prompt: z.string().trim().min(3).max(800),
  size: z.enum(IMAGE_SIZES),
  style: z.enum(IMAGE_STYLES),
});

export const saveImageSchema = z.object({
  title: z.string().trim().min(1).max(160),
  size: z.enum(IMAGE_SIZES),
  style: z.enum(IMAGE_STYLES),
  source: z.enum(['ai_background_composed', 'uploaded_composed', 'studio_canvas', 'uploaded_raw']),
  dataUrl: z
    .string()
    .refine(isSafeGeneratedImageDataUrl, 'Image must be a PNG, JPG, or WebP under 4 MB'),
  headline: z.string().trim().max(240).default(''),
  marketingMessage: z.string().trim().max(400).default(''),
});

export const publishFacebookSchema = z.object({
  pageId: z.string().trim().min(1, 'Select a Facebook Page'),
  draftId: z.string().trim().max(80).nullable().optional(),
  imageId: z.string().trim().max(80).nullable().optional(),
  imageDataUrl: z
    .string()
    .nullable()
    .optional()
    .refine((val) => !val || isSafeGeneratedImageDataUrl(val), 'Invalid image payload'),
  caption: z.string().trim().min(1, 'Post caption cannot be empty').max(6000),
  ctaOption: z.enum(CTA_OPTIONS).default('None'),
  ctaUrl: z
    .string()
    .trim()
    .max(500)
    .default('')
    .refine((val) => isSafeHttpUrl(val), 'CTA URL must start with http:// or https://'),
});
