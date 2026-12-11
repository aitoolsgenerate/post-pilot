import type {
  BusinessProfile,
  CtaOption,
  FacebookPagePublic,
  GeneratedImageAsset,
  ImageSize,
  ImageStyle,
  PostDraft,
  PostPurpose,
  PostTone,
  PublishHistoryRecord,
  SessionResponse,
} from '../shared/types';

// Session token held strictly in JS memory (never localStorage or sessionStorage).
let inMemorySessionToken: string | null = null;

export function setInMemorySessionToken(token: string | null): void {
  inMemorySessionToken = token;
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body && typeof init.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'PostPilot');
  if (inMemorySessionToken) {
    headers.set('Authorization', `Bearer ${inMemorySessionToken}`);
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  getSession: () => apiFetch<SessionResponse>('/api/auth/session'),

  ensureWorkspaceSession: () =>
    apiFetch<{ sessionToken: string }>('/api/auth/workspace', { method: 'POST' }),

  getFacebookAuthUrl: () =>
    apiFetch<{ configured: boolean; url?: string; callbackUrl: string; message?: string }>(
      '/api/auth/facebook/url'
    ),

  connectWithTesterToken: (accessToken: string) =>
    apiFetch<{ sessionToken: string; pages: FacebookPagePublic[] }>(
      '/api/auth/facebook/tester-token',
      {
        method: 'POST',
        body: JSON.stringify({ accessToken }),
      }
    ),

  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  selectPage: (pageId: string) =>
    apiFetch<{ pages: FacebookPagePublic[]; activePage: FacebookPagePublic | null }>(
      '/api/pages/select',
      {
        method: 'POST',
        body: JSON.stringify({ pageId }),
      }
    ),

  disconnectPage: (pageId: string) =>
    apiFetch<{ pages: FacebookPagePublic[] }>(
      `/api/pages/${encodeURIComponent(pageId)}/disconnect`,
      { method: 'POST' }
    ),

  checkPageHealth: (pageId: string) =>
    apiFetch<{
      ok: boolean;
      status: string;
      error?: string;
      message?: string;
      pages?: FacebookPagePublic[];
    }>(`/api/pages/${encodeURIComponent(pageId)}/health`, { method: 'POST' }),

  getBusinessProfile: () =>
    apiFetch<{ profile: BusinessProfile | null }>('/api/business-profile'),

  saveBusinessProfile: (
    payload: Omit<BusinessProfile, 'id' | 'userId' | 'updatedAt'>
  ) =>
    apiFetch<{ profile: BusinessProfile }>('/api/business-profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  generatePost: (payload: {
    purpose: PostPurpose;
    language: string;
    tone: PostTone;
    customFocus: string;
    ctaOption: CtaOption;
    includeContactInfo: boolean;
  }) =>
    apiFetch<{
      generated: {
        headline: string;
        caption: string;
        productDescription: string;
        marketingMessage: string;
        hashtags: string[];
        contactInfo: string;
        callToAction: string;
        visualPrompt: string;
        purpose: PostPurpose;
        language: string;
        tone: PostTone;
        ctaOption: CtaOption;
        fullText: string;
      };
    }>('/api/ai/generate-post', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  generateImageBackground: (payload: {
    prompt: string;
    size: ImageSize;
    style: ImageStyle;
  }) =>
    apiFetch<
      | { available: true; provider: string; dataUrl: string }
      | { available: false; reason: string }
    >('/api/ai/generate-image-bg', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listDrafts: () => apiFetch<{ drafts: PostDraft[] }>('/api/drafts'),

  saveDraft: (
    payload: Omit<PostDraft, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) =>
    apiFetch<{ draft: PostDraft }>('/api/drafts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteDraft: (draftId: string) =>
    apiFetch<{ ok: boolean }>(`/api/drafts/${encodeURIComponent(draftId)}`, {
      method: 'DELETE',
    }),

  listImages: () => apiFetch<{ images: GeneratedImageAsset[] }>('/api/images'),

  saveImage: (
    payload: Omit<GeneratedImageAsset, 'id' | 'userId' | 'createdAt'>
  ) =>
    apiFetch<{ image: GeneratedImageAsset }>('/api/images', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteImage: (imageId: string) =>
    apiFetch<{ ok: boolean }>(`/api/images/${encodeURIComponent(imageId)}`, {
      method: 'DELETE',
    }),

  listPublishHistory: () =>
    apiFetch<{ history: PublishHistoryRecord[] }>('/api/publish/history'),

  publishToFacebook: (payload: {
    pageId: string;
    draftId?: string | null;
    imageId?: string | null;
    imageDataUrl?: string | null;
    caption: string;
    ctaOption: CtaOption;
    ctaUrl: string;
  }) =>
    apiFetch<{ record: PublishHistoryRecord }>('/api/publish/facebook', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteAccount: () =>
    apiFetch<{ ok: boolean; message: string }>('/api/account/delete', {
      method: 'POST',
    }),
};
