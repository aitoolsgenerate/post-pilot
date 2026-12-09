import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Unplug,
} from 'lucide-react';
import type { AuthMode, FacebookPagePublic } from '../../shared/types';

interface PageSelectorViewProps {
  authMode: AuthMode;
  pages: FacebookPagePublic[];
  activePage: FacebookPagePublic | null;
  onSelectPage: (pageId: string) => Promise<void>;
  onDisconnectPage: (pageId: string) => Promise<void>;
  onCheckHealth: (pageId: string) => Promise<{ ok: boolean; message?: string; error?: string }>;
  onReconnectFacebook: () => void;
  onContinueToProfile: () => void;
}

export const PageSelectorView: React.FC<PageSelectorViewProps> = ({
  authMode,
  pages,
  activePage,
  onSelectPage,
  onDisconnectPage,
  onCheckHealth,
  onReconnectFacebook,
  onContinueToProfile,
}) => {
  const [busyPageId, setBusyPageId] = useState<string | null>(null);
  const [healthBanner, setHealthBanner] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSelect = async (pageId: string) => {
    setErrorMsg(null);
    setBusyPageId(pageId);
    try {
      await onSelectPage(pageId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to select Page.');
    } finally {
      setBusyPageId(null);
    }
  };

  const handleDisconnect = async (pageId: string) => {
    setErrorMsg(null);
    setBusyPageId(pageId);
    try {
      await onDisconnectPage(pageId);
      setHealthBanner({ ok: true, text: 'Page disconnected and marked inactive.' });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to disconnect Page.');
    } finally {
      setBusyPageId(null);
    }
  };

  const handleCheck = async (pageId: string) => {
    setErrorMsg(null);
    setHealthBanner(null);
    setBusyPageId(pageId);
    try {
      const res = await onCheckHealth(pageId);
      setHealthBanner({
        ok: res.ok,
        text:
          res.message ||
          (res.ok
            ? 'Facebook Page token verified and ready for organic publishing.'
            : res.error || 'Token expired or permission revoked. Reconnect your Page.'),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Health check failed.');
    } finally {
      setBusyPageId(null);
    }
  };

  const statusLabel = (status: FacebookPagePublic['status']) => {
    switch (status) {
      case 'connected':
        return { text: 'Connected', cls: 'text-emerald-700' };
      case 'sandbox':
        return { text: 'Sandbox Preview', cls: 'text-amber-700' };
      case 'expired':
        return { text: 'Token Expired', cls: 'text-red-700' };
      case 'disconnected':
        return { text: 'Disconnected', cls: 'text-slate-500' };
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Connected Facebook Pages
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Choose which business Facebook Page PostPilot manages. Page tokens remain encrypted on
            the server.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onReconnectFacebook}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap min-h-[40px]"
          >
            Refresh Pages via Facebook
          </button>
          {activePage && (
            <button
              type="button"
              onClick={onContinueToProfile}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap min-h-[40px]"
            >
              Business Profile
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {authMode === 'sandbox' && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <span className="font-semibold">Sandbox Preview Mode: </span>
            These sample Pages let you test Page selection and your Business Profile form without
            Meta App credentials. Sandbox Pages do not publish to live Facebook.
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {healthBanner && (
        <div
          className={`flex items-start gap-3 rounded-xl border p-4 text-xs ${
            healthBanner.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{healthBanner.text}</span>
        </div>
      )}

      {pages.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            No Facebook Pages found
          </h2>
          <p className="mx-auto max-w-md text-sm text-slate-600">
            Meta Graph API only returns Facebook Pages where your account has a Page management
            task. Create a business Facebook Page or verify your permissions in Facebook Login.
          </p>
          <button
            type="button"
            onClick={onReconnectFacebook}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 min-h-[40px]"
          >
            Reconnect Facebook Account
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {pages.map((page) => {
            const st = statusLabel(page.status);
            const isBusy = busyPageId === page.pageId;
            return (
              <div
                key={page.pageId}
                className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-4 min-w-0">
                  {page.pictureUrl ? (
                    <img
                      src={page.pictureUrl}
                      alt={`${page.pageName} Page avatar`}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-lg border border-slate-200 object-cover shrink-0"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 font-display text-base font-bold text-slate-700">
                      {page.pageName.slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-semibold text-slate-900 truncate">
                        {page.pageName}
                      </h2>
                      {page.isActive && page.status !== 'disconnected' && (
                        <span className="text-xs font-semibold text-blue-700">
                          · Active Workspace
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{page.category || 'Business Page'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">ID {page.pageId}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium ${st.cls}`}>{st.text}</span>
                    </div>

                    {page.lastError && (
                      <p className="text-xs text-red-700">{page.lastError}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {page.status !== 'disconnected' && (
                    <button
                      type="button"
                      onClick={() => handleCheck(page.pageId)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap min-h-[40px]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Verify Token
                    </button>
                  )}

                  {page.status === 'disconnected' || page.status === 'expired' ? (
                    <button
                      type="button"
                      onClick={onReconnectFacebook}
                      className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap min-h-[40px]"
                    >
                      Reconnect Page
                    </button>
                  ) : page.isActive ? (
                    <button
                      type="button"
                      onClick={onContinueToProfile}
                      className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap min-h-[40px]"
                    >
                      Edit Profile
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelect(page.pageId)}
                      disabled={isBusy}
                      className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap min-h-[40px]"
                    >
                      {isBusy ? 'Selecting...' : 'Connect This Page'}
                    </button>
                  )}

                  {page.status !== 'disconnected' && (
                    <button
                      type="button"
                      onClick={() => handleDisconnect(page.pageId)}
                      disabled={isBusy}
                      title="Disconnect Page"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 whitespace-nowrap min-h-[40px]"
                    >
                      <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                      Disconnect
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Honest Graph API Rules Box */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 text-xs leading-relaxed text-slate-600">
        <div className="font-semibold text-slate-900">
          Important Facebook Graph API Limitation: Page Posting Only
        </div>
        <p>
          Facebook does not allow third-party apps to auto-publish to personal Facebook profiles.
          PostPilot schedules and publishes organic posts exclusively to the business Facebook Page
          selected above. When you want to share a post on your personal timeline, use the one-click
          &ldquo;Copy post to clipboard&rdquo; helper inside your Business Profile and Post Studio.
        </p>
      </section>
    </div>
  );
};
