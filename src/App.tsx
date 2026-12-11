import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  Facebook,
  Image as ImageIcon,
  LayoutDashboard,
  Send,
  Sparkles,
} from 'lucide-react';
import type {
  BusinessProfile,
  CtaOption,
  FacebookPagePublic,
  GeneratedImageAsset,
  PostDraft,
  PublishHistoryRecord,
  SessionResponse,
} from '../shared/types';
import { api, setInMemorySessionToken } from './api';
import { BusinessProfileForm } from './components/BusinessProfileForm';
import { DashboardView, type StudioTab } from './components/DashboardView';
import { ImageStudioView } from './components/ImageStudioView';
import { LegalPages } from './components/LegalPages';
import { MetaSetupGuide } from './components/MetaSetupGuide';
import { PageSelectorView } from './components/PageSelectorView';
import { PostGeneratorView } from './components/PostGeneratorView';
import { PublisherView } from './components/PublisherView';
import { TopBar, type PublicRoute } from './components/TopBar';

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
  const [activeTab, setActiveTab] = useState<StudioTab>('business');
  const [tabInitialized, setTabInitialized] = useState(false);

  const [session, setSession] = useState<SessionResponse | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<BusinessProfile | null>(null);
  const [drafts, setDrafts] = useState<PostDraft[]>([]);
  const [images, setImages] = useState<GeneratedImageAsset[]>([]);
  const [history, setHistory] = useState<PublishHistoryRecord[]>([]);

  const [imagePromptHandoff, setImagePromptHandoff] = useState<{
    headline: string;
    marketingMessage: string;
    visualPrompt: string;
  } | null>(null);
  const [publisherDraftHandoff, setPublisherDraftHandoff] = useState<{
    draftId?: string | null;
    caption: string;
    ctaOption: CtaOption;
  } | null>(null);
  const [publisherImageHandoff, setPublisherImageHandoff] =
    useState<GeneratedImageAsset | null>(null);

  const loadWorkspaceData = useCallback(async () => {
    try {
      let data = await api.getSession();
      if (!data.authenticated) {
        const ws = await api.ensureWorkspaceSession();
        setInMemorySessionToken(ws.sessionToken);
        data = await api.getSession();
      }
      setSession(data);
      setProfile(data.businessProfile);

      if (data.authenticated) {
        const [draftRes, imgRes, histRes] = await Promise.all([
          api.listDrafts(),
          api.listImages(),
          api.listPublishHistory(),
        ]);
        setDrafts(draftRes.drafts);
        setImages(imgRes.images);
        setHistory(histRes.history);

        if (!tabInitialized) {
          setActiveTab(data.businessProfile ? 'dashboard' : 'business');
          setTabInitialized(true);
        }
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to connect to AI Business Post Studio.'
      );
    } finally {
      setLoadingSession(false);
    }
  }, [tabInitialized]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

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
        setActiveTab('facebook');
        void loadWorkspaceData();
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
  }, [loadWorkspaceData]);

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

  const handleConnectFacebook = async () => {
    setAuthError(null);
    setOauthLoading(true);
    try {
      const res = await api.getFacebookAuthUrl();
      if (!res.configured || !res.url) {
        setOauthLoading(false);
        setRoute('app');
        setActiveTab('facebook');
        setAuthError(
          res.message ||
            'FACEBOOK_APP_ID and FACEBOOK_APP_SECRET are not set yet. Use Meta App Testing Mode on the Facebook Connection page.'
        );
        return;
      }

      const popup = window.open(res.url, 'post_studio_fb_oauth', 'width=620,height=720');
      if (!popup) {
        setOauthLoading(false);
        setAuthError('Popup blocked by browser. Allow popups to sign in with Facebook.');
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
        err instanceof Error ? err.message : 'Unable to start Facebook Login.'
      );
    }
  };

  const handleTesterTokenSubmit = async (token: string) => {
    setAuthError(null);
    const res = await api.connectWithTesterToken(token);
    setInMemorySessionToken(res.sessionToken);
    await loadWorkspaceData();
  };

  const handleLogout = async () => {
    await api.logout();
    setInMemorySessionToken(null);
    setTabInitialized(false);
    await loadWorkspaceData();
  };

  const handleSelectPage = async (pageId: string) => {
    const res = await api.selectPage(pageId);
    setSession((prev) =>
      prev ? { ...prev, pages: res.pages, activePage: res.activePage } : prev
    );
  };

  const handleDisconnectPage = async (pageId: string) => {
    const res = await api.disconnectPage(pageId);
    const activePage =
      res.pages.find((p) => p.isActive && p.status !== 'disconnected') || null;
    setSession((prev) =>
      prev ? { ...prev, pages: res.pages, activePage } : prev
    );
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

  const handleSaveDraft = async (
    payload: Omit<PostDraft, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => {
    const res = await api.saveDraft(payload);
    setDrafts((prev) => {
      const idx = prev.findIndex((d) => d.id === res.draft.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = res.draft;
        return next;
      }
      return [res.draft, ...prev];
    });
    return res.draft;
  };

  const handleDeleteDraft = async (draftId: string) => {
    await api.deleteDraft(draftId);
    setDrafts((prev) => prev.filter((d) => d.id !== draftId));
  };

  const handleSaveImage = async (
    payload: Omit<GeneratedImageAsset, 'id' | 'userId' | 'createdAt'>
  ) => {
    const res = await api.saveImage(payload);
    setImages((prev) => [res.image, ...prev]);
    return res.image;
  };

  const handleDeleteImage = async (imageId: string) => {
    await api.deleteImage(imageId);
    setImages((prev) => prev.filter((i) => i.id !== imageId));
  };

  const handlePublish = async (payload: {
    pageId: string;
    draftId?: string | null;
    imageId?: string | null;
    imageDataUrl?: string | null;
    caption: string;
    ctaOption: CtaOption;
    ctaUrl: string;
  }) => {
    try {
      const res = await api.publishToFacebook(payload);
      setHistory((prev) => [res.record, ...prev]);
      return res.record;
    } catch (err) {
      const histRes = await api.listPublishHistory().catch(() => null);
      if (histRes) setHistory(histRes.history);
      throw err;
    }
  };

  const handleDeleteAccount = async (): Promise<string> => {
    const res = await api.deleteAccount();
    setInMemorySessionToken(null);
    setProfile(null);
    setDrafts([]);
    setImages([]);
    setHistory([]);
    setTabInitialized(false);
    await loadWorkspaceData();
    return res.message;
  };

  const activePage: FacebookPagePublic | null = session?.activePage || null;
  const appUrl = session?.appUrl || window.location.origin;
  const callbackUrl =
    session?.callbackUrl || `${window.location.origin}/auth/facebook/callback`;

  const navTabs: Array<{ id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'business', label: 'Business Setup', icon: Briefcase },
    { id: 'generator', label: 'AI Post Generator', icon: Sparkles },
    { id: 'images', label: 'AI Image Studio', icon: ImageIcon },
    { id: 'facebook', label: 'Facebook Connection', icon: Facebook },
    { id: 'publish', label: 'Publish to Facebook', icon: Send },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        user={session?.user || null}
        activePage={activePage}
        route={route}
        onNavigate={handleNavigate}
        onConnectFacebook={handleConnectFacebook}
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
          <div className="h-64 animate-pulse rounded-xl bg-slate-200" />
        </main>
      ) : (
        <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
          {/* Sidebar Navigation */}
          <aside className="w-full border-b border-slate-200 bg-white px-4 py-5 lg:min-h-[calc(100vh-61px)] lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
            <div className="mb-5 border-b border-slate-100 pb-4">
              <div className="text-xs font-medium text-slate-500">
                Generate Professional Business Posts with AI
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900 truncate">
                {profile?.businessName || 'New Business Workspace'}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 truncate">
                {activePage && activePage.status === 'connected'
                  ? `Page: ${activePage.pageName}`
                  : 'No Facebook Page connected'}
              </div>
            </div>

            <nav aria-label="Studio workspace" className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
              {navTabs.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-50 text-blue-800'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Main Studio Viewport */}
          <main className="flex-1 px-4 py-8 sm:px-8">
            {activeTab === 'dashboard' && (
              <DashboardView
                profile={profile}
                activePage={activePage}
                drafts={drafts}
                images={images}
                history={history}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === 'business' && (
              <BusinessProfileForm
                activePage={activePage}
                initialProfile={profile}
                isFirstTimeSetup={!profile}
                onSave={handleSaveProfile}
                onGoToGenerator={() => setActiveTab('generator')}
              />
            )}

            {activeTab === 'generator' && (
              <PostGeneratorView
                profile={profile}
                activePage={activePage}
                geminiConfigured={session?.geminiConfigured ?? false}
                drafts={drafts}
                onGeneratePost={async (payload) => {
                  const res = await api.generatePost(payload);
                  return res.generated;
                }}
                onSaveDraft={handleSaveDraft}
                onDeleteDraft={handleDeleteDraft}
                onGoToBusinessSetup={() => setActiveTab('business')}
                onCreateImageFromPost={(data) => {
                  setImagePromptHandoff(data);
                  setActiveTab('images');
                }}
                onSendToPublisher={(data) => {
                  setPublisherDraftHandoff(data);
                  setActiveTab('publish');
                }}
              />
            )}

            {activeTab === 'images' && (
              <ImageStudioView
                profile={profile}
                images={images}
                initialPrompt={imagePromptHandoff}
                onGenerateAiBg={api.generateImageBackground}
                onSaveImage={handleSaveImage}
                onDeleteImage={handleDeleteImage}
                onGoToBusinessSetup={() => setActiveTab('business')}
                onUseInPublisher={(img) => {
                  setPublisherImageHandoff(img);
                  setActiveTab('publish');
                }}
              />
            )}

            {activeTab === 'facebook' && (
              <PageSelectorView
                authMode={session?.user?.authMode || 'sandbox'}
                facebookConfigured={session?.facebookConfigured ?? false}
                callbackUrl={callbackUrl}
                oauthLoading={oauthLoading}
                pages={session?.pages || []}
                activePage={activePage}
                errorMessage={authError}
                onConnectFacebook={handleConnectFacebook}
                onTesterTokenSubmit={handleTesterTokenSubmit}
                onSelectPage={handleSelectPage}
                onDisconnectPage={handleDisconnectPage}
                onDisconnectAccount={handleLogout}
                onCheckHealth={handleCheckHealth}
                onGoToPublisher={() => setActiveTab('publish')}
                onNavigateLegal={handleNavigate}
              />
            )}

            {activeTab === 'publish' && (
              <PublisherView
                profile={profile}
                pages={session?.pages || []}
                activePage={activePage}
                drafts={drafts}
                images={images}
                history={history}
                initialDraft={publisherDraftHandoff}
                initialImage={publisherImageHandoff}
                onPublish={handlePublish}
                onGoToFacebookConnection={() => setActiveTab('facebook')}
                onGoToGenerator={() => setActiveTab('generator')}
                onGoToImageStudio={() => setActiveTab('images')}
              />
            )}
          </main>
        </div>
      )}
    </div>
  );
}
