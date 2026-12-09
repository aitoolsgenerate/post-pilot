import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  CalendarClock,
  CreditCard,
  Facebook,
  Shield,
  Sparkles,
} from 'lucide-react';
import type {
  BusinessProfile,
  FacebookPagePublic,
  SessionResponse,
} from '../shared/types';
import { api, setInMemorySessionToken } from './api';
import { BusinessProfileForm } from './components/BusinessProfileForm';
import { LegalPages } from './components/LegalPages';
import { LoginView } from './components/LoginView';
import { MetaSetupGuide } from './components/MetaSetupGuide';
import { PageSelectorView } from './components/PageSelectorView';
import { TopBar, type PublicRoute } from './components/TopBar';

type WorkspaceTab = 'pages' | 'profile' | 'stage2' | 'stage3' | 'stage4' | 'stage5';

function getInitialRoute(): PublicRoute {
  const view = new URLSearchParams(window.location.search).get('view');
  if (
    view === 'privacy' ||
    view === 'terms' ||
    view === 'data-deletion' ||
    view === 'setup'
  ) {
    return view;
  }
  return 'app';
}

export default function App() {
  const [route, setRoute] = useState<PublicRoute>(getInitialRoute);
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('pages');
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const loadSession = useCallback(async () => {
    try {
      const data = await api.getSession();
      setSession(data);
      if (data.authenticated) {
        if (data.activePage) {
          setLoadingProfile(true);
          try {
            const profRes = await api.getBusinessProfile(data.activePage.pageId);
            setProfile(profRes.profile);
            setWorkspaceTab((prev) =>
              prev === 'pages' && profRes.profile ? 'profile' : prev
            );
          } finally {
            setLoadingProfile(false);
          }
        } else {
          setProfile(null);
          setWorkspaceTab('pages');
        }
      } else {
        setProfile(null);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to connect to PostPilot server.'
      );
    } finally {
      setLoadingSession(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  // Listen for OAuth popup completion
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      const isAllowedOrigin =
        origin === window.location.origin ||
        origin.endsWith('.run.app') ||
        origin.includes('localhost');
      if (!isAllowedOrigin) return;

      if (event.data?.type === 'POSTPILOT_OAUTH_SUCCESS') {
        if (typeof event.data.sessionToken === 'string') {
          setInMemorySessionToken(event.data.sessionToken);
        }
        setAuthError(null);
        setOauthLoading(false);
        setRoute('app');
        void loadSession();
      } else if (event.data?.type === 'POSTPILOT_OAUTH_ERROR') {
        setOauthLoading(false);
        setAuthError(
          typeof event.data.error === 'string'
            ? event.data.error
            : 'Facebook authentication failed.'
        );
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [loadSession]);

  const handleNavigate = (nextRoute: PublicRoute) => {
    setRoute(nextRoute);
    const url = new URL(window.location.href);
    if (nextRoute === 'app') {
      url.searchParams.delete('view');
    } else {
      url.searchParams.set('view', nextRoute);
    }
    window.history.replaceState({}, '', url.toString());
  };

  const handleFacebookLogin = async () => {
    setAuthError(null);
    setOauthLoading(true);
    try {
      const res = await api.getFacebookAuthUrl();
      if (!res.configured || !res.url) {
        setOauthLoading(false);
        setRoute('app');
        setAuthError(
          res.message ||
            'Set FACEBOOK_APP_ID and FACEBOOK_APP_SECRET to enable live Facebook OAuth, or use Meta App Testing Mode below.'
        );
        return;
      }

      const popup = window.open(res.url, 'postpilot_fb_oauth', 'width=620,height=720');
      if (!popup) {
        setOauthLoading(false);
        setAuthError(
          'Your browser blocked the Facebook login popup. Please allow popups and try again.'
        );
        return;
      }

      const pollTimer = window.setInterval(() => {
        if (popup.closed) {
          window.clearInterval(pollTimer);
          setOauthLoading(false);
        }
      }, 600);
    } catch (err) {
      setOauthLoading(false);
      setAuthError(
        err instanceof Error ? err.message : 'Unable to initiate Facebook Login.'
      );
    }
  };

  const handleTesterTokenSubmit = async (token: string) => {
    setAuthError(null);
    try {
      const res = await api.connectWithTesterToken(token);
      setInMemorySessionToken(res.sessionToken);
      setRoute('app');
      await loadSession();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Could not verify Meta tester token.'
      );
    }
  };

  const handleSandboxLogin = async () => {
    setAuthError(null);
    try {
      const res = await api.startSandboxSession();
      setInMemorySessionToken(res.sessionToken);
      setRoute('app');
      await loadSession();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to start Sandbox Preview.'
      );
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      setInMemorySessionToken(null);
      setProfile(null);
      setWorkspaceTab('pages');
      await loadSession();
    }
  };

  const handleSelectPage = async (pageId: string) => {
    const res = await api.selectPage(pageId);
    setSession((prev) =>
      prev ? { ...prev, pages: res.pages, activePage: res.activePage } : prev
    );
    if (res.activePage) {
      setLoadingProfile(true);
      try {
        const profRes = await api.getBusinessProfile(res.activePage.pageId);
        setProfile(profRes.profile);
      } finally {
        setLoadingProfile(false);
      }
    }
  };

  const handleDisconnectPage = async (pageId: string) => {
    const res = await api.disconnectPage(pageId);
    const activePage =
      res.pages.find((p) => p.isActive && p.status !== 'disconnected') || null;
    setSession((prev) =>
      prev ? { ...prev, pages: res.pages, activePage } : prev
    );
    if (!activePage) {
      setProfile(null);
    }
  };

  const handleCheckHealth = async (pageId: string) => {
    const res = await api.checkPageHealth(pageId);
    if (res.pages) {
      setSession((prev) => {
        if (!prev) return prev;
        const activePage =
          res.pages!.find((p) => p.isActive && p.status !== 'disconnected') || null;
        return { ...prev, pages: res.pages!, activePage };
      });
    }
    return res;
  };

  const handleSaveProfile = async (
    payload: Omit<BusinessProfile, 'id' | 'userId' | 'updatedAt'>
  ) => {
    const res = await api.saveBusinessProfile(payload);
    setProfile(res.profile);
    return res.profile;
  };

  const handleDeleteAccount = async (): Promise<string> => {
    const res = await api.deleteAccount();
    setInMemorySessionToken(null);
    setProfile(null);
    await loadSession();
    return res.message;
  };

  const activePage: FacebookPagePublic | null = session?.activePage || null;
  const appUrl = session?.appUrl || window.location.origin;
  const callbackUrl =
    session?.callbackUrl || `${window.location.origin}/auth/facebook/callback`;

  const upcomingStageInfo: Record<
    'stage2' | 'stage3' | 'stage4' | 'stage5',
    { title: string; stage: string; summary: string; items: string[] }
  > = {
    stage2: {
      title: 'AI Content & Image Studio',
      stage: 'Stage 2 (Ready Next)',
      summary:
        'Uses your saved Business Profile and Brand Kit to generate weekly or monthly batches of organic Facebook posts with Gemini AI captions, free image generation or uploads, and Canvas/Sharp branded overlays.',
      items: [
        'Generate 7-day or 30-day organic post batches in English or Roman Urdu',
        'Auto-append clickable wa.me WhatsApp order links and Call Us lines',
        'Apply your uploaded logo and brand colors onto post visuals',
        'Edit, approve, regenerate, or delete each post before scheduling',
      ],
    },
    stage3: {
      title: 'Scheduling, Calendar & Publishing History',
      stage: 'Stage 3',
      summary:
        'Configure preferred weekdays, posting times, and your local timezone. A cron-secured idempotent publisher pushes approved posts to your connected Facebook Page automatically.',
      items: [
        'Visual monthly & weekly calendar view of approved posts',
        'Idempotent publishing queue with retry on transient Meta rate limits',
        'Success/failure audit log and manual retry action',
      ],
    },
    stage4: {
      title: 'Subscriptions & Billing (Pakistan-Ready)',
      stage: 'Stage 4',
      summary:
        'Hosted debit/credit card checkout via a Merchant of Record supporting sellers in Pakistan, with verified webhook activation, usage quotas, and self-serve cancellation.',
      items: [
        'Free Trial, Basic, and Pro tiers with monthly post & Page limits',
        'Signature-verified billing webhooks and automatic feature gating',
        'Customer billing portal with direct cancel subscription link',
      ],
    },
    stage5: {
      title: 'Admin Console, PWA & Mobile Packaging',
      stage: 'Stage 5',
      summary:
        'Owner admin dashboard to monitor users, subscriptions, and failed posts, plus PWA installability (Android & iOS Home Screen), Capacitor Android config, GitHub Actions workflows, and tests.',
      items: [
        'Admin dashboard with account disable control & publish metrics',
        'Installable PWA manifest, service worker, and iOS/Android icons',
        'Capacitor Android config, GitHub Actions deploy & cron workflows, and unit tests',
      ],
    },
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        user={session?.user || null}
        route={route}
        onNavigate={handleNavigate}
        onFacebookLogin={handleFacebookLogin}
        onLogout={handleLogout}
      />

      {route === 'setup' ? (
        <MetaSetupGuide appUrl={appUrl} callbackUrl={callbackUrl} />
      ) : route === 'privacy' || route === 'terms' || route === 'data-deletion' ? (
        <LegalPages
          section={route}
          appUrl={appUrl}
          user={session?.user || null}
          onDeleteAccount={handleDeleteAccount}
          onNavigate={handleNavigate}
        />
      ) : loadingSession ? (
        <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-6">
          <div className="h-8 w-64 animate-pulse rounded-lg bg-slate-200" />
          <div className="h-48 animate-pulse rounded-xl bg-slate-200" />
        </main>
      ) : !session?.authenticated || !session.user ? (
        <LoginView
          facebookConfigured={session?.facebookConfigured ?? false}
          callbackUrl={callbackUrl}
          oauthLoading={oauthLoading}
          errorMessage={authError}
          onFacebookLogin={handleFacebookLogin}
          onTesterTokenSubmit={handleTesterTokenSubmit}
          onSandboxLogin={handleSandboxLogin}
          onNavigate={handleNavigate}
        />
      ) : (
        <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
          {/* Left Workspace Sidebar */}
          <aside className="w-full border-b border-slate-200 bg-white px-4 py-5 lg:min-h-[calc(100vh-61px)] lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
            <div className="mb-5 border-b border-slate-100 pb-4">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {session.user.name}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                {session.user.authMode === 'sandbox'
                  ? 'Sandbox Mode'
                  : session.user.authMode === 'tester_token'
                  ? 'Meta Tester Mode'
                  : 'Facebook Connected'}
                {session.subscription && (
                  <>
                    {' · '}
                    <span className="capitalize">{session.subscription.planId} plan</span>
                  </>
                )}
              </div>
            </div>

            <nav aria-label="Workspace sections" className="space-y-1">
              <button
                type="button"
                onClick={() => setWorkspaceTab('pages')}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                  workspaceTab === 'pages'
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Facebook className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">01. Facebook Pages</span>
              </button>

              <button
                type="button"
                onClick={() => setWorkspaceTab('profile')}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                  workspaceTab === 'profile'
                    ? 'bg-blue-50 text-blue-800'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Briefcase className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">02. Business Profile</span>
              </button>

              <div className="pt-4 pb-1 px-3 text-[11px] font-medium text-slate-400">
                Upcoming Stages
              </div>

              {(
                [
                  { id: 'stage2', label: '03. AI Studio', icon: Sparkles },
                  { id: 'stage3', label: '04. Schedule', icon: CalendarClock },
                  { id: 'stage4', label: '05. Billing', icon: CreditCard },
                  { id: 'stage5', label: '06. Admin & PWA', icon: Shield },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setWorkspaceTab(item.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors ${
                      workspaceTab === item.id
                        ? 'bg-slate-100 text-slate-900'
                        : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Main Workspace Viewport */}
          <main className="flex-1 px-4 py-8 sm:px-8">
            {workspaceTab === 'pages' && (
              <PageSelectorView
                authMode={session.user.authMode}
                pages={session.pages}
                activePage={activePage}
                onSelectPage={handleSelectPage}
                onDisconnectPage={handleDisconnectPage}
                onCheckHealth={handleCheckHealth}
                onReconnectFacebook={handleFacebookLogin}
                onContinueToProfile={() => setWorkspaceTab('profile')}
              />
            )}

            {workspaceTab === 'profile' && (
              <>
                {!activePage ? (
                  <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-4">
                    <h2 className="font-display text-lg font-semibold text-slate-900">
                      Select a Facebook Page first
                    </h2>
                    <p className="mx-auto max-w-md text-sm text-slate-600">
                      Connect an active Facebook Page before configuring your Business Profile and
                      brand kit.
                    </p>
                    <button
                      type="button"
                      onClick={() => setWorkspaceTab('pages')}
                      className="rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 min-h-[40px]"
                    >
                      Go to Facebook Pages
                    </button>
                  </div>
                ) : loadingProfile ? (
                  <div className="space-y-4">
                    <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
                    <div className="h-96 animate-pulse rounded-xl bg-slate-200" />
                  </div>
                ) : (
                  <BusinessProfileForm
                    activePage={activePage}
                    initialProfile={profile}
                    onSave={handleSaveProfile}
                  />
                )}
              </>
            )}

            {(workspaceTab === 'stage2' ||
              workspaceTab === 'stage3' ||
              workspaceTab === 'stage4' ||
              workspaceTab === 'stage5') && (
              <section className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
                <div className="text-xs font-mono font-medium text-blue-700">
                  {upcomingStageInfo[workspaceTab].stage}
                </div>
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  {upcomingStageInfo[workspaceTab].title}
                </h1>
                <p className="text-sm leading-relaxed text-slate-600">
                  {upcomingStageInfo[workspaceTab].summary}
                </p>
                <ul className="space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-700">
                  {upcomingStageInfo[workspaceTab].items.map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-blue-700 shrink-0" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-slate-100 pt-4 text-xs text-slate-500">
                  Stage 1 (Login, Page Picker, Encrypted Tokens, Business Profile, and Legal Pages)
                  is live. Reply <strong className="text-slate-900">continue</strong> in chat when
                  you are ready to build Stage 2.
                </div>
              </section>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
