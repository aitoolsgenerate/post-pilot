import { Router, type Response } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../middleware.ts';
import { store } from '../store.ts';
import { businessProfileSchema, sanitizeWhatsappDigits } from '../validation.ts';

export const businessRouter = Router();

businessRouter.get(
  '/api/business-profile',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const requestedPageId = typeof req.query.pageId === 'string' ? req.query.pageId.trim() : '';
    const pages = await store.getPagesForUser(req.user!.id);
    const activePage =
      pages.find((p) => p.pageId === requestedPageId) ||
      pages.find((p) => p.isActive && p.status !== 'disconnected') ||
      pages[0];

    if (!activePage) {
      res.json({ profile: null, pageId: null });
      return;
    }

    const profile = await store.getBusinessProfile(req.user!.id, activePage.pageId);
    res.json({ profile, pageId: activePage.pageId });
  }
);

businessRouter.put(
  '/api/business-profile',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = businessProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Please check your business profile fields.',
        issues: parsed.error.issues,
      });
      return;
    }

    const data = parsed.data;
    const page = await store.getStoredPage(req.user!.id, data.pageId);
    if (!page) {
      res.status(404).json({ error: 'Selected Facebook Page does not belong to your account.' });
      return;
    }

    if (data.includeWhatsappCta && sanitizeWhatsappDigits(data.whatsappNumber).length < 8) {
      res.status(400).json({
        error: 'Enter a valid WhatsApp number with country code (e.g. 923001234567) or disable the WhatsApp CTA.',
      });
      return;
    }

    if (data.includeCallCta && data.phoneNumber.trim().length < 6) {
      res.status(400).json({
        error: 'Enter a phone number for "Call us" or disable the Call CTA.',
      });
      return;
    }

    const saved = await store.upsertBusinessProfile(req.user!.id, {
      pageId: data.pageId,
      businessName: data.businessName,
      productsServices: data.productsServices,
      targetAudience: data.targetAudience,
      cityCountry: data.cityCountry,
      language: data.language,
      tone: data.tone,
      offers: data.offers,
      defaultHashtags: data.defaultHashtags,
      primaryColor: data.primaryColor,
      accentColor: data.accentColor,
      logoDataUrl: data.logoDataUrl ?? null,
      whatsappNumber: sanitizeWhatsappDigits(data.whatsappNumber),
      whatsappPrefill: data.whatsappPrefill,
      includeWhatsappCta: data.includeWhatsappCta,
      phoneNumber: data.phoneNumber.trim(),
      includeCallCta: data.includeCallCta,
      websiteUrl: data.websiteUrl.trim(),
    });

    res.json({ profile: saved });
  }
);
