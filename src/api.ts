import type { BusinessProfile, FacebookPagePublic, SessionResponse } from '../shared/types';

// Session token is held strictly in memory (never localStorage or sessionStorage).
let inMemorySessionToken: string | null = null;

export function setInMemorySessionToken(token: string | null): void {
  inMemorySessionToken = token;
}

export function getInMemorySessionToken(): string | null {
  return inMemorySessionToken;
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
      typeof data?.error === 'string'
        ? data.error
        : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const api = {
  getSession: () => apiFetch<SessionResponse>('/api/auth/session'),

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

  startSandboxSession: () =>
    apiFetch<{ sessionToken: string; pages: FacebookPagePublic[] }>('/api/auth/sandbox', {
      method: 'POST',
    }),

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

  getBusinessProfile: (pageId?: string) =>
    apiFetch<{ profile: BusinessProfile | null; pageId: string | null }>(
      `/api/business-profile${pageId ? `?pageId=${encodeURIComponent(pageId)}` : ''}`
    ),

  saveBusinessProfile: (
    payload: Omit<BusinessProfile, 'id' | 'userId' | 'updatedAt'>
  ) =>
    apiFetch<{ profile: BusinessProfile }>('/api/business-profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteAccount: () =>
    apiFetch<{ ok: boolean; message: string }>('/api/account/delete', {
      method: 'POST',
    }),
};
