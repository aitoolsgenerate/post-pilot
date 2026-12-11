import { Router, type Response } from 'express';
import { generateBusinessPost, generateFreeBackgroundImage } from '../ai.ts';
import { decryptToken } from '../crypto.ts';
import {
  MetaGraphError,
  publishFeedPostToPage,
  publishPhotoPostToPage,
} from '../facebook.ts';
import { rateLimit, requireAuth, type AuthenticatedRequest } from '../middleware.ts';
import { store } from '../store.ts';
import {
  generateBgSchema,
  generatePostSchema,
  publishFacebookSchema,
  saveDraftSchema,
  saveImageSchema,
} from '../validation.ts';

export const postsRouter = Router();

// 1. Generate AI Marketing Post via Gemini (server-side only)
postsRouter.post(
  '/api/ai/generate-post',
  requireAuth,
  rateLimit(20, 60_000),
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = generatePostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid post generation options.',
      });
      return;
    }

    const profile = await store.getBusinessProfile(req.user!.id);
    if (!profile) {
      res.status(400).json({
        error: 'Complete and save your Business Setup Form before generating posts.',
      });
      return;
    }

    try {
      const generated = await generateBusinessPost({
        profile,
        purpose: parsed.data.purpose,
        language: parsed.data.language,
        tone: parsed.data.tone,
        customFocus: parsed.data.customFocus,
        ctaOption: parsed.data.ctaOption,
        includeContactInfo: parsed.data.includeContactInfo,
      });

      const sections = [
        generated.headline,
        '',
        generated.caption,
        generated.productDescription ? `\n${generated.productDescription}` : '',
        generated.marketingMessage ? `\n${generated.marketingMessage}` : '',
        generated.callToAction ? `\n${generated.callToAction}` : '',
        generated.contactInfo ? `\n${generated.contactInfo}` : '',
        generated.hashtags.length ? `\n${generated.hashtags.join(' ')}` : '',
      ]
        .filter((part, idx, arr) => !(part === '' && arr[idx - 1] === ''))
        .join('\n')
        .trim();

      res.json({
        generated: {
          ...generated,
          purpose: parsed.data.purpose,
          language: parsed.data.language,
          tone: parsed.data.tone,
          ctaOption: parsed.data.ctaOption,
          fullText: sections,
        },
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to generate post right now.',
      });
    }
  }
);

// 2. Free AI Background Image Generator (honest availability reporting)
postsRouter.post(
  '/api/ai/generate-image-bg',
  requireAuth,
  rateLimit(10, 60_000),
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = generateBgSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid image request.',
      });
      return;
    }

    const result = await generateFreeBackgroundImage(parsed.data);
    res.json(result);
  }
);

// 3. Drafts CRUD
postsRouter.get('/api/drafts', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const drafts = await store.listDrafts(req.user!.id);
  res.json({ drafts });
});

postsRouter.post('/api/drafts', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = saveDraftSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid draft payload.',
    });
    return;
  }

  const saved = await store.saveDraft(req.user!.id, {
    id: parsed.data.id,
    pageId: parsed.data.pageId ?? null,
    purpose: parsed.data.purpose,
    language: parsed.data.language,
    tone: parsed.data.tone,
    headline: parsed.data.headline,
    caption: parsed.data.caption,
    productDescription: parsed.data.productDescription,
    marketingMessage: parsed.data.marketingMessage,
    hashtags: parsed.data.hashtags,
    contactInfo: parsed.data.contactInfo,
    callToAction: parsed.data.callToAction,
    ctaOption: parsed.data.ctaOption,
    visualPrompt: parsed.data.visualPrompt,
    fullText: parsed.data.fullText,
  });

  res.json({ draft: saved });
});

postsRouter.delete(
  '/api/drafts/:draftId',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const ok = await store.deleteDraft(req.user!.id, String(req.params.draftId || ''));
    res.json({ ok });
  }
);

// 4. Saved Images CRUD
postsRouter.get('/api/images', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const images = await store.listImages(req.user!.id);
  res.json({ images });
});

postsRouter.post('/api/images', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = saveImageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid image payload.',
    });
    return;
  }

  const saved = await store.saveImage(req.user!.id, {
    title: parsed.data.title,
    size: parsed.data.size,
    style: parsed.data.style,
    source: parsed.data.source,
    dataUrl: parsed.data.dataUrl,
    headline: parsed.data.headline,
    marketingMessage: parsed.data.marketingMessage,
  });

  res.json({ image: saved });
});

postsRouter.delete(
  '/api/images/:imageId',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const ok = await store.deleteImage(req.user!.id, String(req.params.imageId || ''));
    res.json({ ok });
  }
);

// 5. Real Facebook Page Publishing + History
postsRouter.get(
  '/api/publish/history',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const history = await store.listPublishHistory(req.user!.id);
    res.json({ history });
  }
);

postsRouter.post(
  '/api/publish/facebook',
  requireAuth,
  rateLimit(10, 60_000),
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = publishFacebookSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid publish request.',
      });
      return;
    }

    const { pageId, draftId, imageId, imageDataUrl, caption, ctaOption, ctaUrl } = parsed.data;
    const storedPage = await store.getStoredPage(req.user!.id, pageId);
    if (!storedPage) {
      res.status(404).json({ error: 'Selected Facebook Page not found on your account.' });
      return;
    }

    if (storedPage.status === 'disconnected' || storedPage.status === 'expired') {
      res.status(400).json({
        error: `Facebook Page "${storedPage.pageName}" is ${storedPage.status}. Reconnect your Facebook account first.`,
      });
      return;
    }

    if (storedPage.status === 'sandbox') {
      const failedRecord = await store.createPublishRecord(req.user!.id, {
        pageId,
        pageName: storedPage.pageName,
        draftId: draftId ?? null,
        imageId: imageId ?? null,
        caption,
        ctaOption,
        ctaUrl,
        status: 'failed',
        facebookPostId: null,
        errorMessage:
          'Sandbox Page cannot publish to real Facebook. Connect a real Facebook Page via Facebook Login or a Meta Tester Token.',
        publishedAt: null,
      });
      res.status(400).json({
        error: failedRecord.errorMessage,
        record: failedRecord,
      });
      return;
    }

    let resolvedImageDataUrl = imageDataUrl || null;
    if (!resolvedImageDataUrl && imageId) {
      const savedImg = await store.getImageById(req.user!.id, imageId);
      resolvedImageDataUrl = savedImg?.dataUrl || null;
    }

    let pageAccessToken: string;
    try {
      pageAccessToken = decryptToken({
        ciphertext: storedPage.encryptedAccessToken,
        iv: storedPage.tokenIv,
        authTag: storedPage.tokenAuthTag,
      });
    } catch {
      await store.updatePageStatus(
        req.user!.id,
        pageId,
        'expired',
        'Stored Page token could not be decrypted. Reconnect your Facebook Page.'
      );
      res.status(401).json({
        error: 'Your Facebook Page token expired or rotated. Reconnect your Page and try again.',
      });
      return;
    }

    try {
      const result = resolvedImageDataUrl
        ? await publishPhotoPostToPage({
            pageId: storedPage.pageId,
            pageAccessToken,
            caption,
            imageDataUrl: resolvedImageDataUrl,
          })
        : await publishFeedPostToPage({
            pageId: storedPage.pageId,
            pageAccessToken,
            message: caption,
            link: ctaUrl || undefined,
          });

      const record = await store.createPublishRecord(req.user!.id, {
        pageId: storedPage.pageId,
        pageName: storedPage.pageName,
        draftId: draftId ?? null,
        imageId: imageId ?? null,
        caption,
        ctaOption,
        ctaUrl,
        status: 'published',
        facebookPostId: result.facebookPostId,
        errorMessage: null,
        publishedAt: new Date().toISOString(),
      });

      res.json({ record });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Facebook Graph API rejected the publish request.';
      if (err instanceof MetaGraphError && err.isTokenExpired) {
        await store.updatePageStatus(req.user!.id, pageId, 'expired', msg);
      }

      const failedRecord = await store.createPublishRecord(req.user!.id, {
        pageId: storedPage.pageId,
        pageName: storedPage.pageName,
        draftId: draftId ?? null,
        imageId: imageId ?? null,
        caption,
        ctaOption,
        ctaUrl,
        status: 'failed',
        facebookPostId: null,
        errorMessage: msg,
        publishedAt: null,
      });

      res.status(err instanceof MetaGraphError && err.isRateLimited ? 429 : 400).json({
        error: msg,
        record: failedRecord,
      });
    }
  }
);
