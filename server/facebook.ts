import { config } from './config.ts';

export interface GraphErrorPayload {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
    error_user_msg?: string;
  };
}

export interface FacebookProfile {
  id: string;
  name: string;
  email?: string;
  picture?: { data?: { url?: string } };
  category?: string;
}

export interface FacebookManagedPage {
  id: string;
  name: string;
  category?: string;
  access_token?: string;
  tasks?: string[];
  picture?: { data?: { url?: string } };
}

export class MetaGraphError extends Error {
  code?: number;
  subcode?: number;
  isTokenExpired: boolean;
  isRateLimited: boolean;

  constructor(message: string, code?: number, subcode?: number) {
    super(message);
    this.name = 'MetaGraphError';
    this.code = code;
    this.subcode = subcode;
    this.isTokenExpired = code === 190;
    this.isRateLimited = code === 4 || code === 17 || code === 32 || code === 613;
  }
}

function graphBase(): string {
  return `https://graph.facebook.com/${config.facebookGraphVersion}`;
}

async function graphFetch<T>(pathWithQuery: string, accessToken?: string): Promise<T> {
  const url = new URL(`${graphBase()}/${pathWithQuery.replace(/^\/+/, '')}`);
  if (accessToken) {
    url.searchParams.set('access_token', accessToken);
  }
  const res = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
  });
  const data = (await res.json()) as T & GraphErrorPayload;
  if (!res.ok || data.error) {
    const err = data.error;
    throw new MetaGraphError(
      err?.error_user_msg || err?.message || `Facebook Graph API returned ${res.status}`,
      err?.code,
      err?.error_subcode
    );
  }
  return data;
}

export function buildFacebookOAuthUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: config.facebookAppId,
    redirect_uri: redirectUri,
    state,
    response_type: 'code',
    scope: config.requiredFacebookScopes.join(','),
  });
  return `https://www.facebook.com/${config.facebookGraphVersion}/dialog/oauth?${params.toString()}`;
}

export async function exchangeCodeForLongLivedUserToken(
  code: string,
  redirectUri: string
): Promise<{ accessToken: string; expiresAt: string | null }> {
  const tokenParams = new URLSearchParams({
    client_id: config.facebookAppId,
    client_secret: config.facebookAppSecret,
    redirect_uri: redirectUri,
    code,
  });

  const shortLived = await graphFetch<{ access_token: string; expires_in?: number }>(
    `oauth/access_token?${tokenParams.toString()}`
  );

  const exchangeParams = new URLSearchParams({
    grant_type: 'fb_exchange_token',
    client_id: config.facebookAppId,
    client_secret: config.facebookAppSecret,
    fb_exchange_token: shortLived.access_token,
  });

  const longLived = await graphFetch<{ access_token: string; expires_in?: number }>(
    `oauth/access_token?${exchangeParams.toString()}`
  );

  const expiresIn = longLived.expires_in ?? shortLived.expires_in;
  const expiresAt = expiresIn
    ? new Date(Date.now() + expiresIn * 1000).toISOString()
    : null;

  return { accessToken: longLived.access_token, expiresAt };
}

export async function fetchFacebookUserAndPages(userOrPageToken: string): Promise<{
  user: { id: string; name: string; email: string | null; avatarUrl: string | null };
  pages: FacebookManagedPage[];
}> {
  const me = await graphFetch<FacebookProfile>(
    'me?fields=id,name,email,category,picture{url}',
    userOrPageToken
  );

  if (me.category) {
    return {
      user: {
        id: `page_tester_${me.id}`,
        name: `${me.name} (Page Tester)`,
        email: null,
        avatarUrl: me.picture?.data?.url || null,
      },
      pages: [
        {
          id: me.id,
          name: me.name,
          category: me.category,
          access_token: userOrPageToken,
          picture: me.picture,
        },
      ],
    };
  }

  const accounts = await graphFetch<{ data?: FacebookManagedPage[] }>(
    'me/accounts?fields=id,name,category,access_token,tasks,picture{url}&limit=100',
    userOrPageToken
  );

  const pages = (accounts.data || []).filter((p) => Boolean(p.access_token));
  return {
    user: {
      id: me.id,
      name: me.name,
      email: me.email || null,
      avatarUrl: me.picture?.data?.url || null,
    },
    pages,
  };
}

export async function verifyPageTokenHealth(pageId: string, pageAccessToken: string): Promise<{
  ok: boolean;
  pageName?: string;
  error?: string;
  expired?: boolean;
  rateLimited?: boolean;
}> {
  try {
    const info = await graphFetch<{ id: string; name?: string }>(
      `${encodeURIComponent(pageId)}?fields=id,name`,
      pageAccessToken
    );
    return { ok: true, pageName: info.name };
  } catch (err) {
    if (err instanceof MetaGraphError) {
      return {
        ok: false,
        error: err.message,
        expired: err.isTokenExpired,
        rateLimited: err.isRateLimited,
      };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to reach Facebook Graph API',
    };
  }
}

export async function publishPhotoPostToPage(input: {
  pageId: string;
  pageAccessToken: string;
  caption: string;
  imageDataUrl: string;
}): Promise<{ facebookPostId: string }> {
  const match = input.imageDataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/);
  if (!match) {
    throw new Error('Unsupported image format for Facebook upload. Use PNG, JPG, or WebP.');
  }
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';

  const form = new FormData();
  form.append('source', new Blob([buffer], { type: mimeType }), `post-image.${ext}`);
  form.append('caption', input.caption);
  form.append('published', 'true');
  form.append('access_token', input.pageAccessToken);

  const res = await fetch(`${graphBase()}/${encodeURIComponent(input.pageId)}/photos`, {
    method: 'POST',
    body: form,
  });

  const data = (await res.json()) as { id?: string; post_id?: string } & GraphErrorPayload;
  if (!res.ok || data.error || (!data.post_id && !data.id)) {
    const err = data.error;
    throw new MetaGraphError(
      err?.error_user_msg || err?.message || `Facebook photo publish failed (${res.status})`,
      err?.code,
      err?.error_subcode
    );
  }

  return { facebookPostId: data.post_id || data.id! };
}

export async function publishFeedPostToPage(input: {
  pageId: string;
  pageAccessToken: string;
  message: string;
  link?: string;
}): Promise<{ facebookPostId: string }> {
  const body = new URLSearchParams({
    message: input.message,
    access_token: input.pageAccessToken,
  });
  if (input.link) {
    body.set('link', input.link);
  }

  const res = await fetch(`${graphBase()}/${encodeURIComponent(input.pageId)}/feed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const data = (await res.json()) as { id?: string } & GraphErrorPayload;
  if (!res.ok || data.error || !data.id) {
    const err = data.error;
    throw new MetaGraphError(
      err?.error_user_msg || err?.message || `Facebook feed publish failed (${res.status})`,
      err?.code,
      err?.error_subcode
    );
  }

  return { facebookPostId: data.id };
}
