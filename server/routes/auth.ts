import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import type { SessionResponse } from '../../shared/types.ts';
import { config, isFacebookConfigured } from '../config.ts';
import {
  decryptToken,
  encryptToken,
  signSessionToken,
  verifyMetaSignedRequest,
} from '../crypto.ts';
import {
  buildFacebookOAuthUrl,
  exchangeCodeForLongLivedUserToken,
  fetchFacebookUserAndPages,
  MetaGraphError,
  verifyPageTokenHealth,
} from '../facebook.ts';
import {
  clearSessionCookie,
  rateLimit,
  requireAuth,
  setSessionCookie,
  type AuthenticatedRequest,
} from '../middleware.ts';
import { store } from '../store.ts';
import { selectPageSchema, testerTokenSchema } from '../validation.ts';

export const authRouter = Router();

function getCallbackUrl(): string {
  return `${config.appUrl}/auth/facebook/callback`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

authRouter.get('/api/auth/session', async (req: AuthenticatedRequest, res: Response) => {
  const callbackUrl = getCallbackUrl();
  if (!req.user) {
    const empty: SessionResponse = {
      authenticated: false,
      user: null,
      pages: [],
      activePage: null,
      subscription: null,
      facebookConfigured: isFacebookConfigured(),
      appUrl: config.appUrl,
      callbackUrl,
    };
    res.json(empty);
    return;
  }

  const pages = await store.getPagesForUser(req.user.id);
  const activePage = pages.find((p) => p.isActive && p.status !== 'disconnected') || null;
  const subscription = await store.getSubscriptionForUser(req.user.id);

  const payload: SessionResponse = {
    authenticated: true,
    user: req.user,
    pages,
    activePage,
    subscription,
    facebookConfigured: isFacebookConfigured(),
    appUrl: config.appUrl,
    callbackUrl,
  };
  res.json(payload);
});

authRouter.get(
  '/api/auth/facebook/url',
  rateLimit(20, 60_000),
  async (_req: Request, res: Response) => {
    const callbackUrl = getCallbackUrl();
    if (!isFacebookConfigured()) {
      res.json({
        configured: false,
        callbackUrl,
        message:
          'FACEBOOK_APP_ID and FACEBOOK_APP_SECRET are not set yet. Use Meta Tester Token mode or Sandbox Preview while setting up your Meta app.',
      });
      return;
    }

    const state = crypto.randomBytes(24).toString('hex');
    await store.createOAuthState(state, callbackUrl);
    const url = buildFacebookOAuthUrl(callbackUrl, state);

    res.json({
      configured: true,
      url,
      callbackUrl,
    });
  }
);

export async function handleFacebookCallback(req: Request, res: Response): Promise<void> {
  const error = typeof req.query.error === 'string' ? req.query.error : '';
  const errorDescription =
    typeof req.query.error_description === 'string' ? req.query.error_description : '';
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = typeof req.query.state === 'string' ? req.query.state : '';

  const renderPopupResult = (ok: boolean, message: string, sessionToken?: string) => {
    const payload = JSON.stringify(
      ok
        ? { type: 'POSTPILOT_OAUTH_SUCCESS', sessionToken }
        : { type: 'POSTPILOT_OAUTH_ERROR', error: message }
    ).replace(/</g, '\\u003c');

    res.status(ok ? 200 : 400).send(`<!doctype html>
<html lang="en">
  <head><meta charset="utf-8" /><title>PostPilot Authentication</title></head>
  <body style="font-family: system-ui, sans-serif; padding: 32px; color: #0f172a; background: #f8fafc;">
    <div style="max-width: 440px; margin: 40px auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px;">
      <h1 style="font-size: 18px; margin: 0 0 8px;">${ok ? 'Connected to Facebook' : 'Connection Failed'}</h1>
      <p style="font-size: 14px; color: #475569; margin: 0 0 16px;">${escapeHtml(message)}</p>
      <p style="font-size: 12px; color: #64748b; margin: 0;">You can close this window if it does not close automatically.</p>
    </div>
    <script>
      if (window.opener) {
        window.opener.postMessage(${payload}, '*');
        setTimeout(function () { window.close(); }, 350);
      }
    </script>
  </body>
</html>`);
  };

  if (error) {
    renderPopupResult(false, errorDescription || 'Facebook login was cancelled or denied.');
    return;
  }

  if (!code || !state) {
    renderPopupResult(false, 'Missing OAuth code or state parameter.');
    return;
  }

  if (!isFacebookConfigured()) {
    renderPopupResult(false, 'Facebook App credentials are not configured on the server.');
    return;
  }

  const stateRecord = await store.consumeOAuthState(state);
  if (!stateRecord) {
    renderPopupResult(false, 'Invalid or expired OAuth state parameter. Please try again.');
    return;
  }

  try {
    const { accessToken, expiresAt } = await exchangeCodeForLongLivedUserToken(
      code,
      stateRecord.redirectUri
    );
    const { user: fbUser, pages } = await fetchFacebookUserAndPages(accessToken);

    const savedUser = await store.upsertUser({
      facebookUserId: fbUser.id,
      email: fbUser.email,
      name: fbUser.name,
      avatarUrl: fbUser.avatarUrl,
      authMode: 'facebook_oauth',
    });

    await store.upsertPagesForUser(
      savedUser.id,
      pages.map((p) => ({
        pageId: p.id,
        pageName: p.name,
        category: p.category || null,
        pictureUrl: p.picture?.data?.url || null,
        encrypted: encryptToken(p.access_token!),
        scopes: config.requiredFacebookScopes,
        status: 'connected',
        tokenExpiresAt: expiresAt,
      }))
    );

    const sessionToken = signSessionToken(savedUser.id);
    setSessionCookie(res, sessionToken);
    renderPopupResult(
      true,
      pages.length > 0
        ? `Found ${pages.length} managed Facebook Page(s). Returning to PostPilot...`
        : 'Signed in, but no managed Facebook Pages were returned. Verify Page permissions.',
      sessionToken
    );
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Unable to complete Facebook Login exchange.';
    renderPopupResult(false, msg);
  }
}

// Meta App Testing Mode: lets app admins/developers/testers verify a real Graph API Explorer token
authRouter.post(
  '/api/auth/facebook/tester-token',
  rateLimit(10, 60_000),
  async (req: Request, res: Response) => {
    const parsed = testerTokenSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid token format' });
      return;
    }

    try {
      const { user: fbUser, pages } = await fetchFacebookUserAndPages(parsed.data.accessToken);
      if (pages.length === 0) {
        res.status(400).json({
          error:
            'No managed Facebook Pages were found for this token. In Graph API Explorer, grant pages_show_list, pages_manage_posts, and pages_read_engagement, or generate a Page Access Token.',
        });
        return;
      }

      const savedUser = await store.upsertUser({
        facebookUserId: fbUser.id,
        email: fbUser.email,
        name: fbUser.name,
        avatarUrl: fbUser.avatarUrl,
        authMode: 'tester_token',
      });

      const savedPages = await store.upsertPagesForUser(
        savedUser.id,
        pages.map((p) => ({
          pageId: p.id,
          pageName: p.name,
          category: p.category || null,
          pictureUrl: p.picture?.data?.url || null,
          encrypted: encryptToken(p.access_token!),
          scopes: config.requiredFacebookScopes,
          status: 'connected',
          tokenExpiresAt: null,
        }))
      );

      const sessionToken = signSessionToken(savedUser.id);
      setSessionCookie(res, sessionToken);
      res.json({ sessionToken, user: savedUser, pages: savedPages });
    } catch (err) {
      if (err instanceof MetaGraphError) {
        res.status(err.isRateLimited ? 429 : 400).json({
          error: `Meta Graph API error: ${err.message}`,
          expired: err.isTokenExpired,
          rateLimited: err.isRateLimited,
        });
        return;
      }
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to verify Meta tester token.',
      });
    }
  }
);

// Explicitly labeled Sandbox Preview Mode for evaluating UI before Meta App Review
authRouter.post(
  '/api/auth/sandbox',
  rateLimit(15, 60_000),
  async (_req: Request, res: Response) => {
    const savedUser = await store.upsertUser({
      facebookUserId: null,
      email: 'sandbox@postpilot.local',
      name: 'Demo Business Owner',
      avatarUrl: null,
      authMode: 'sandbox',
    });

    const savedPages = await store.upsertPagesForUser(savedUser.id, [
      {
        pageId: 'sandbox_page_lahore_roastery',
        pageName: 'Karachi & Lahore Artisan Bakery',
        category: 'Bakery · Food & Beverage',
        pictureUrl: null,
        encrypted: encryptToken('sandbox-non-publishing-token'),
        scopes: config.requiredFacebookScopes,
        status: 'sandbox',
        tokenExpiresAt: null,
      },
      {
        pageId: 'sandbox_page_studio_wear',
        pageName: 'Noor Pret & Tailoring Studio',
        category: 'Clothing Brand',
        pictureUrl: null,
        encrypted: encryptToken('sandbox-non-publishing-token'),
        scopes: config.requiredFacebookScopes,
        status: 'sandbox',
        tokenExpiresAt: null,
      },
    ]);

    const sessionToken = signSessionToken(savedUser.id);
    setSessionCookie(res, sessionToken);
    res.json({ sessionToken, user: savedUser, pages: savedPages });
  }
);

authRouter.post('/api/auth/logout', (_req: Request, res: Response) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get('/api/pages', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const pages = await store.getPagesForUser(req.user!.id);
  res.json({ pages });
});

authRouter.post(
  '/api/pages/select',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const parsed = selectPageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid Page ID.' });
      return;
    }
    try {
      const pages = await store.selectActivePage(req.user!.id, parsed.data.pageId);
      const activePage = pages.find((p) => p.isActive) || null;
      res.json({ pages, activePage });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to select Page.' });
    }
  }
);

authRouter.post(
  '/api/pages/:pageId/disconnect',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const pageId = String(req.params.pageId || '').trim();
    if (!pageId) {
      res.status(400).json({ error: 'Page ID is required.' });
      return;
    }
    const pages = await store.updatePageStatus(
      req.user!.id,
      pageId,
      'disconnected',
      'Disconnected by account owner.'
    );
    res.json({ pages });
  }
);

authRouter.post(
  '/api/pages/:pageId/health',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    const pageId = String(req.params.pageId || '').trim();
    const page = await store.getStoredPage(req.user!.id, pageId);
    if (!page) {
      res.status(404).json({ error: 'Page not found.' });
      return;
    }

    if (page.status === 'sandbox') {
      res.json({
        ok: true,
        status: 'sandbox',
        message: 'Sandbox Page active for local preview. Connect a real Facebook Page to publish.',
      });
      return;
    }

    let rawToken: string;
    try {
      rawToken = decryptToken({
        ciphertext: page.encryptedAccessToken,
        iv: page.tokenIv,
        authTag: page.tokenAuthTag,
      });
    } catch {
      const pages = await store.updatePageStatus(
        req.user!.id,
        pageId,
        'expired',
        'Stored token could not be decrypted (key rotated). Reconnect your Page.'
      );
      res.json({ ok: false, status: 'expired', pages });
      return;
    }

    const health = await verifyPageTokenHealth(page.pageId, rawToken);
    if (!health.ok) {
      const nextStatus = health.expired ? 'expired' : page.status;
      const pages = await store.updatePageStatus(
        req.user!.id,
        pageId,
        nextStatus,
        health.error || 'Token check failed.'
      );
      res.json({ ok: false, status: nextStatus, error: health.error, pages });
      return;
    }

    const pages = await store.updatePageStatus(req.user!.id, pageId, 'connected', null);
    res.json({ ok: true, status: 'connected', pages });
  }
);

// Authenticated user-initiated full data deletion
authRouter.post(
  '/api/account/delete',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    await store.deleteUserAndData(req.user!.id);
    clearSessionCookie(res);
    res.json({ ok: true, message: 'Your account, tokens, and business profiles have been deleted.' });
  }
);

// Meta Data Deletion Callback (required by Meta App Dashboard)
authRouter.post('/api/meta/data-deletion', async (req: Request, res: Response) => {
  const signedRequest =
    typeof req.body?.signed_request === 'string' ? req.body.signed_request : '';

  if (!signedRequest || !config.facebookAppSecret) {
    res.status(400).json({ error: 'Invalid signed_request or Meta app secret missing.' });
    return;
  }

  const data = verifyMetaSignedRequest(signedRequest, config.facebookAppSecret);
  if (!data || typeof data.user_id !== 'string') {
    res.status(403).json({ error: 'Invalid signed_request signature.' });
    return;
  }

  await store.deleteUserByFacebookId(data.user_id);
  const confirmationCode = crypto.randomBytes(8).toString('hex');
  res.json({
    url: `${config.appUrl}/?view=data-deletion&code=${confirmationCode}`,
    confirmation_code: confirmationCode,
  });
});
