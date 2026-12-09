import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import type { PublicRoute } from './TopBar';

interface LoginViewProps {
  facebookConfigured: boolean;
  callbackUrl: string;
  oauthLoading: boolean;
  errorMessage: string | null;
  onFacebookLogin: () => void;
  onTesterTokenSubmit: (token: string) => Promise<void>;
  onSandboxLogin: () => Promise<void>;
  onNavigate: (route: PublicRoute) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  facebookConfigured,
  callbackUrl,
  oauthLoading,
  errorMessage,
  onFacebookLogin,
  onTesterTokenSubmit,
  onSandboxLogin,
  onNavigate,
}) => {
  const [showTestingMode, setShowTestingMode] = useState(!facebookConfigured);
  const [testerToken, setTesterToken] = useState('');
  const [testerBusy, setTesterBusy] = useState(false);
  const [sandboxBusy, setSandboxBusy] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleTesterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testerToken.trim()) return;
    setTesterBusy(true);
    try {
      await onTesterTokenSubmit(testerToken.trim());
    } finally {
      setTesterBusy(false);
    }
  };

  const handleSandboxClick = async () => {
    setSandboxBusy(true);
    try {
      await onSandboxLogin();
    } finally {
      setSandboxBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
        {/* Left column: Hero & Authentication */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span>Organic Facebook Page Assistant</span>
              <span aria-hidden="true">·</span>
              <span>Free-Tier Architecture</span>
              <span aria-hidden="true">·</span>
              <span>Stage 1: Connect &amp; Profile</span>
            </div>

            <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.65rem] lg:leading-[1.12] [text-wrap:balance]">
              Create, brand, and schedule organic Facebook Page posts in minutes.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-slate-600">
              Connect your business Facebook Page, describe what you sell in English or Roman Urdu,
              and let PostPilot turn your offers into branded posts with clickable WhatsApp order
              links.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Primary OAuth Card */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Step 1. Connect your Facebook account
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Page tokens stay encrypted on the server and are never sent to the browser.
                </p>
              </div>
              <button
                type="button"
                onClick={onFacebookLogin}
                disabled={oauthLoading}
                className="inline-flex items-center justify-center gap-2.5 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
                </svg>
                {oauthLoading ? 'Opening Facebook...' : 'Continue with Facebook'}
              </button>
            </div>

            {!facebookConfigured && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 space-y-2">
                <div className="font-semibold">
                  Meta App credentials are not set in environment variables yet
                </div>
                <p>
                  To enable the live Facebook OAuth popup, add <code className="font-mono">FACEBOOK_APP_ID</code> and{' '}
                  <code className="font-mono">FACEBOOK_APP_SECRET</code> in your server environment, and add this
                  Redirect URI in Meta Developer Dashboard:
                </p>
                <div className="flex items-center justify-between gap-2 rounded border border-amber-300 bg-white px-3 py-2 font-mono text-[11px] text-slate-800">
                  <span className="truncate">{callbackUrl}</span>
                  <button
                    type="button"
                    onClick={handleCopyCallback}
                    className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-sans font-semibold shrink-0"
                  >
                    {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedUrl ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            )}

            <div className="border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setShowTestingMode((prev) => !prev)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 hover:text-blue-700"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                {showTestingMode
                  ? 'Hide Meta App Testing Mode & Sandbox options'
                  : 'Meta App Testing Mode & Sandbox Preview'}
              </button>

              {showTestingMode && (
                <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
                  <p className="text-xs leading-relaxed text-slate-600">
                    Before Meta approves App Review, Facebook Login only works for your Meta App
                    admins, developers, and testers. You can test right now using a Graph API
                    Explorer token or launch local Sandbox Preview.
                  </p>

                  <form onSubmit={handleTesterSubmit} className="space-y-2.5">
                    <label
                      htmlFor="tester-token-input"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Option A: Meta Tester Access Token (Graph API Explorer)
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        id="tester-token-input"
                        type="password"
                        value={testerToken}
                        onChange={(e) => setTesterToken(e.target.value)}
                        placeholder="Paste User or Page Access Token from developers.facebook.com/tools/explorer"
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none min-h-[40px]"
                      />
                      <button
                        type="submit"
                        disabled={testerBusy || !testerToken.trim()}
                        className="rounded-lg border border-slate-300 bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[40px]"
                      >
                        {testerBusy ? 'Verifying...' : 'Verify & Connect'}
                      </button>
                    </div>
                  </form>

                  <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="text-xs font-semibold text-slate-900">
                        Option B: Sandbox Preview (Local Workspace)
                      </div>
                      <div className="text-xs text-slate-600">
                        Explore the Page picker and Business Profile studio without Meta keys. Does
                        not publish to real Facebook.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleSandboxClick}
                      disabled={sandboxBusy}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0 min-h-[40px]"
                    >
                      {sandboxBusy ? 'Starting...' : 'Open Sandbox'}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Workflow Chain */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-slate-200 pt-6">
            <div>
              <div className="font-mono text-xs font-medium text-blue-700">01</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">Pick your Page</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Select any Facebook Page you manage. Tokens are encrypted with AES-256-GCM.
              </p>
            </div>
            <div>
              <div className="font-mono text-xs font-medium text-blue-700">02</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">Set brand &amp; CTA</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Save products, language, tone, logo, colors, and WhatsApp order link.
              </p>
            </div>
            <div>
              <div className="font-mono text-xs font-medium text-blue-700">03</div>
              <div className="mt-1 text-sm font-semibold text-slate-900">Generate &amp; schedule</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Approve weekly or monthly organic posts and publish on your timezone schedule.
              </p>
            </div>
          </div>
        </div>

        {/* Right column: Honest Platform Rules & Sample Post Preview */}
        <aside className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="text-xs font-semibold text-slate-900">
                Meta Platform Rules &amp; Scope
              </span>
              <span className="font-mono text-[11px] text-slate-500">Graph API v21.0</span>
            </div>

            <div className="space-y-3 text-xs leading-relaxed text-slate-600">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <div>
                  <span className="font-semibold text-slate-900">Facebook Pages only: </span>
                  Facebook does not permit auto-posting to personal profiles. PostPilot posts
                  exclusively to Pages you manage and provides a copy-to-clipboard helper for
                  personal sharing.
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
                <div>
                  <span className="font-semibold text-slate-900">Required permissions: </span>
                  <span className="font-mono text-[11px] text-slate-800">
                    pages_show_list, pages_manage_posts, pages_read_engagement
                  </span>
                  . No Ads API, no post boosting, no video generation.
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                <div>
                  <span className="font-semibold text-slate-900">Organic WhatsApp links: </span>
                  Click-to-WhatsApp buttons only exist in paid ads. PostPilot appends a clickable{' '}
                  <span className="font-mono text-[11px] text-slate-800">wa.me</span> order link
                  with a prefilled message directly in your post caption.
                </div>
              </div>
            </div>
          </div>

          {/* Sample Output Preview */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-800">Sample Organic Page Post</span>
              <span>English / Roman Urdu</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-700">
              Fresh sourdough &amp; weekend pastry boxes ready in Gulberg, Lahore. Order before 5 PM
              for same-day delivery across the city.
            </p>
            <p className="text-xs font-medium text-slate-800">
              Order on WhatsApp: https://wa.me/923001234567?text=Hi%2C%20I%20want%20to%20order
            </p>
            <div className="font-mono text-[11px] text-blue-700">
              #LahoreBakery #FreshlyBaked #ArtisanBread
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
            <button
              type="button"
              onClick={() => onNavigate('setup')}
              className="font-medium text-blue-700 hover:underline"
            >
              Read Meta App Review guide
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('privacy')}
                className="hover:text-slate-900"
              >
                Privacy
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onNavigate('terms')}
                className="hover:text-slate-900"
              >
                Terms
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onNavigate('data-deletion')}
                className="hover:text-slate-900"
              >
                Data Deletion
              </button>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
};
