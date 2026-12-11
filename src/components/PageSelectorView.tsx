import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Facebook,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  Unplug,
} from 'lucide-react';
import type { AuthMode, FacebookPagePublic } from '../../shared/types';
import type { PublicRoute } from './TopBar';

interface PageSelectorViewProps {
  authMode: AuthMode;
  facebookConfigured: boolean;
  callbackUrl: string;
  oauthLoading: boolean;
  pages: FacebookPagePublic[];
  activePage: FacebookPagePublic | null;
  errorMessage: string | null;
  onConnectFacebook: () => void;
  onTesterTokenSubmit: (token: string) => Promise<void>;
  onSelectPage: (pageId: string) => Promise<void>;
  onDisconnectPage: (pageId: string) => Promise<void>;
  onDisconnectAccount: () => Promise<void>;
  onCheckHealth: (pageId: string) => Promise<{ ok: boolean; message?: string; error?: string }>;
  onGoToPublisher: () => void;
  onNavigateLegal: (route: PublicRoute) => void;
}

export const PageSelectorView: React.FC<PageSelectorViewProps> = ({
  authMode,
  facebookConfigured,
  callbackUrl,
  oauthLoading,
  pages,
  activePage,
  errorMessage,
  onConnectFacebook,
  onTesterTokenSubmit,
  onSelectPage,
  onDisconnectPage,
  onDisconnectAccount,
  onCheckHealth,
  onGoToPublisher,
  onNavigateLegal,
}) => {
  const [busyPageId, setBusyPageId] = useState<string | null>(null);
  const [testerToken, setTesterToken] = useState('');
  const [testerBusy, setTesterBusy] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);
  const [healthBanner, setHealthBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const realPages = pages.filter((p) => p.status !== 'sandbox');

  const handleCopyUri = async () => {
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleTesterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testerToken.trim()) return;
    setLocalError(null);
    setTesterBusy(true);
    try {
      await onTesterTokenSubmit(testerToken.trim());
      setTesterToken('');
      setHealthBanner({
        ok: true,
        text: 'Facebook Pages retrieved and encrypted on the server.',
      });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to verify Meta token.');
    } finally {
      setTesterBusy(false);
    }
  };

  const handleSelect = async (pageId: string) => {
    setLocalError(null);
    setBusyPageId(pageId);
    try {
      await onSelectPage(pageId);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to select Page.');
    } finally {
      setBusyPageId(null);
    }
  };

  const handleDisconnect = async (pageId: string) => {
    setLocalError(null);
    setBusyPageId(pageId);
    try {
      await onDisconnectPage(pageId);
      setHealthBanner({ ok: true, text: 'Facebook Page disconnected.' });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to disconnect Page.');
    } finally {
      setBusyPageId(null);
    }
  };

  const handleCheck = async (pageId: string) => {
    setLocalError(null);
    setHealthBanner(null);
    setBusyPageId(pageId);
    try {
      const res = await onCheckHealth(pageId);
      setHealthBanner({
        ok: res.ok,
        text:
          res.message ||
          (res.ok
            ? 'Facebook Page token verified and ready for publishing.'
            : res.error || 'Token expired or permission revoked. Reconnect your Facebook account.'),
      });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Health check failed.');
    } finally {
      setBusyPageId(null);
    }
  };

  const statusLabel = (status: FacebookPagePublic['status']) => {
    switch (status) {
      case 'connected':
        return { text: 'Connected', cls: 'text-emerald-700' };
      case 'expired':
        return { text: 'Token Expired', cls: 'text-red-700' };
      case 'disconnected':
        return { text: 'Disconnected', cls: 'text-slate-500' };
      default:
        return { text: 'Not Authorized', cls: 'text-amber-700' };
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Facebook Connection
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Connect your Facebook account via official Meta Login, authorize your business Pages,
            and select the Page you want to publish to.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onConnectFacebook}
            disabled={oauthLoading}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap min-h-[40px]"
          >
            <Facebook className="h-3.5 w-3.5" aria-hidden="true" />
            {oauthLoading
              ? 'Opening Facebook...'
              : realPages.length > 0
              ? 'Reconnect Facebook Account'
              : 'Connect Facebook Account'}
          </button>

          {activePage && activePage.status === 'connected' && (
            <button
              type="button"
              onClick={onGoToPublisher}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap min-h-[40px]"
            >
              Open Publisher
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {(errorMessage || localError) && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{localError || errorMessage}</span>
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

      {!facebookConfigured && (
        <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 space-y-3 text-xs leading-relaxed text-amber-950">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            Meta App Credentials Required for One-Click Facebook Login
          </div>
          <p>
            Configure <code className="font-mono">FACEBOOK_APP_ID</code> and{' '}
            <code className="font-mono">FACEBOOK_APP_SECRET</code> in server environment
            variables, and register this Redirect URI in your Meta App Dashboard:
          </p>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 font-mono text-[11px] text-slate-900">
            <span className="truncate">{callbackUrl}</span>
            <button
              type="button"
              onClick={handleCopyUri}
              className="inline-flex items-center gap-1 font-sans font-semibold text-blue-700 hover:text-blue-900 shrink-0"
            >
              {copiedUri ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedUri ? 'Copied' : 'Copy'}
            </button>
          </div>
        </section>
      )}

      {/* Available Facebook Pages */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Authorized Facebook Pages ({realPages.length})
          </h2>
          {realPages.length > 0 && (
            <button
              type="button"
              onClick={onDisconnectAccount}
              className="text-xs font-semibold text-red-700 hover:underline"
            >
              Disconnect Facebook Account
            </button>
          )}
        </div>

        {realPages.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              No Facebook Business Pages Connected Yet
            </h3>
            <p className="mx-auto max-w-md text-xs leading-relaxed text-slate-600">
              Click <strong>Connect Facebook Account</strong> above to authorize your managed
              Facebook Pages via Meta Login, or verify a Meta Graph API Explorer token below while
              your Meta app is in Development Mode.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {realPages.map((page) => {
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
                        <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                          {page.pageName}
                        </h3>
                        {page.isActive && page.status === 'connected' && (
                          <span className="text-xs font-semibold text-blue-700">
                            · Selected for Publishing
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{page.category || 'Facebook Page'}</span>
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
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 min-h-[40px]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Verify Token
                      </button>
                    )}

                    {page.status === 'disconnected' || page.status === 'expired' ? (
                      <button
                        type="button"
                        onClick={onConnectFacebook}
                        className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 min-h-[40px]"
                      >
                        Reconnect
                      </button>
                    ) : page.isActive ? (
                      <button
                        type="button"
                        onClick={onGoToPublisher}
                        className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 min-h-[40px]"
                      >
                        Publish to Page
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSelect(page.pageId)}
                        disabled={isBusy}
                        className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 min-h-[40px]"
                      >
                        {isBusy ? 'Selecting...' : 'Select Page'}
                      </button>
                    )}

                    {page.status !== 'disconnected' && (
                      <button
                        type="button"
                        onClick={() => handleDisconnect(page.pageId)}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 min-h-[40px]"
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
      </section>

      {/* Meta Developer / Tester Token Mode */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Meta App Testing Mode (Graph API Explorer Token)
          </h2>
        </div>
        <p className="text-xs leading-relaxed text-slate-600">
          While your Meta App is in Development Mode (before Meta App Review &amp; Business
          Verification), only app Admins, Developers, and Testers can authorize Pages. You can
          generate a User or Page Access Token in Meta Graph API Explorer with{' '}
          <code className="font-mono text-slate-800">
            pages_show_list, pages_manage_posts, pages_read_engagement
          </code>{' '}
          and connect it securely here (encrypted AES-256-GCM on the server).
        </p>

        <form onSubmit={handleTesterSubmit} className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="password"
            value={testerToken}
            onChange={(e) => setTesterToken(e.target.value)}
            placeholder="Paste User or Page Access Token from Graph API Explorer"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none min-h-[40px]"
          />
          <button
            type="submit"
            disabled={testerBusy || !testerToken.trim()}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap min-h-[40px]"
          >
            {testerBusy ? 'Verifying...' : 'Verify & Connect Page'}
          </button>
        </form>
      </section>

      {/* Meta Requirements & Permissions Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 text-xs leading-relaxed text-slate-600">
        <div className="font-display text-sm font-semibold text-slate-900">
          Official Meta Permissions, App Review &amp; Compliance
        </div>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Business Pages Only:</strong> Meta Graph API allows publishing to Facebook
            Pages you manage—never automated posting to personal profiles.
          </li>
          <li>
            <strong>Required Permissions:</strong> <code className="font-mono">pages_show_list</code>,{' '}
            <code className="font-mono">pages_manage_posts</code>, and{' '}
            <code className="font-mono">pages_read_engagement</code>.
          </li>
          <li>
            <strong>App Review &amp; Business Verification:</strong> Before third-party customers can
            log in, Meta requires App Review (screencast demonstrating login, Page selection, and
            publishing) plus Business Verification and valid Privacy Policy / Data Deletion URLs.
          </li>
        </ul>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => onNavigateLegal('setup')}
            className="font-semibold text-blue-700 hover:underline"
          >
            View full step-by-step Meta Setup Guide →
          </button>
        </div>
        {authMode === 'facebook_oauth' && (
          <div className="text-[11px] text-slate-500">
            Session authenticated via official Facebook OAuth.
          </div>
        )}
      </section>
    </div>
  );
};
