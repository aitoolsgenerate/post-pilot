import { Router, type Response } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../middleware.ts';
import { store } from '../store.ts';
import { businessProfileSchema, sanitizeWhatsappDigits } from '../validation.ts';

export const businessRouter = Router();

businessRouter.get(
  '/api/business-profile',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const profile = await store.getBusinessProfile(req.user!.id);
    res.json({ profile });
  }
);

businessRouter.put(
  '/api/business-profile',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = businessProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please check your business information fields.',
        issues: parsed.error.issues,
      });
      return;
    }

    const data = parsed.data;
    if (data.pageId) {
      const page = await store.getStoredPage(req.user!.id, data.pageId);
      if (!page) {
        res.status(404).json({ error: 'Selected Facebook Page does not belong to your account.' });
        return;
      }
    }

    const saved = await store.upsertBusinessProfile(req.user!.id, {
      pageId: data.pageId ?? null,
      businessName: data.businessName,
      businessCategory: data.businessCategory,
      businessDescription: data.businessDescription,
      productsServices: data.productsServices,
      targetAudience: data.targetAudience,
      cityCountry: data.cityCountry,
      businessContactNumber: data.businessContactNumber,
      websiteUrl: data.websiteUrl.trim(),
      businessAddress: data.businessAddress.trim(),
      primaryColor: data.primaryColor,
      accentColor: data.accentColor,
      logoDataUrl: data.logoDataUrl ?? null,
      language: data.language,
      businessFacebookPage: data.businessFacebookPage.trim(),
      tone: data.tone,
      offers: data.offers,
      defaultHashtags: data.defaultHashtags,
      whatsappNumber: sanitizeWhatsappDigits(data.whatsappNumber || data.businessContactNumber),
      whatsappPrefill: data.whatsappPrefill,
      includeWhatsappCta: data.includeWhatsappCta,
    });

    res.json({ profile: saved });
  }
);
