import { z } from 'zod';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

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
  if (value.length > 1_400_000) return false;
  return SAFE_DATA_IMAGE_RE.test(value);
}

export function sanitizeWhatsappDigits(raw: string): string {
  return raw.replace(/[^\d]/g, '');
}

export const businessProfileSchema = z.object({
  pageId: z.string().trim().min(1, 'Select a connected Facebook Page first').max(120),
  businessName: z.string().trim().min(2, 'Business name is required').max(120),
  productsServices: z.string().trim().min(5, 'Describe your products or services').max(1000),
  targetAudience: z.string().trim().min(3, 'Describe your target audience').max(500),
  cityCountry: z.string().trim().min(2, 'Enter your city and country').max(120),
  language: z.string().trim().min(2).max(60),
  tone: z.string().trim().min(2).max(60),
  offers: z.string().trim().max(500).default(''),
  defaultHashtags: z.string().trim().max(400).default(''),
  primaryColor: z.string().trim().regex(HEX_COLOR_RE, 'Use a valid 6-digit hex color'),
  accentColor: z.string().trim().regex(HEX_COLOR_RE, 'Use a valid 6-digit hex color'),
  logoDataUrl: z
    .string()
    .nullable()
    .optional()
    .refine((val) => isSafeLogoDataUrl(val), {
      message: 'Logo must be a valid PNG, JPG, WebP, or SVG image under 1 MB',
    }),
  whatsappNumber: z.string().trim().max(32).default(''),
  whatsappPrefill: z.string().trim().max(250).default(''),
  includeWhatsappCta: z.boolean().default(true),
  phoneNumber: z.string().trim().max(32).default(''),
  includeCallCta: z.boolean().default(false),
  websiteUrl: z
    .string()
    .trim()
    .max(300)
    .default('')
    .refine((val) => isSafeHttpUrl(val), {
      message: 'Website URL must start with http:// or https://',
    }),
});

export const testerTokenSchema = z.object({
  accessToken: z.string().trim().min(20, 'Paste a valid Meta Graph API Explorer access token').max(2048),
});

export const selectPageSchema = z.object({
  pageId: z.string().trim().min(1).max(120),
});
