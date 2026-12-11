import React from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Facebook,
  Image,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  BusinessProfile,
  FacebookPagePublic,
  GeneratedImageAsset,
  PostDraft,
  PublishHistoryRecord,
} from '../../shared/types';

export type StudioTab =
  | 'dashboard'
  | 'business'
  | 'generator'
  | 'images'
  | 'facebook'
  | 'publish';

interface DashboardViewProps {
  profile: BusinessProfile | null;
  activePage: FacebookPagePublic | null;
  drafts: PostDraft[];
  images: GeneratedImageAsset[];
  history: PublishHistoryRecord[];
  onNavigateTab: (tab: StudioTab) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  activePage,
  drafts,
  images,
  history,
  onNavigateTab,
}) => {
  const publishedCount = history.filter((h) => h.status === 'published').length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-medium text-slate-500">
            AI Business Post Studio · Generate Professional Business Posts with AI
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {profile ? profile.businessName : 'Welcome to AI Business Post Studio'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {profile
              ? `${profile.businessCategory} · ${profile.cityCountry} · Preferred language: ${profile.language}`
              : 'Complete your Business Setup Form to unlock tailored AI post copy and branded graphics.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('generator')}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap min-h-[40px]"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Generate Post
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('images')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap min-h-[40px]"
          >
            <Image className="h-3.5 w-3.5" aria-hidden="true" />
            Create Image
          </button>
        </div>
      </div>

      {/* KPI Strip (Tabular Numerals) */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Saved Post Drafts</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {drafts.length}
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('generator')}
            className="mt-3 text-xs font-medium text-blue-700 hover:underline"
          >
            Open Post Generator →
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Marketing Images</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {images.length}
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('images')}
            className="mt-3 text-xs font-medium text-blue-700 hover:underline"
          >
            Open Image Studio →
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Facebook Page</div>
          <div className="mt-2 truncate font-display text-lg font-semibold text-slate-900">
            {activePage ? activePage.pageName : 'Not Connected'}
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('facebook')}
            className="mt-3 text-xs font-medium text-blue-700 hover:underline"
          >
            {activePage ? 'Manage Page →' : 'Connect Page →'}
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Published to Facebook</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {publishedCount}
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('publish')}
            className="mt-3 text-xs font-medium text-blue-700 hover:underline"
          >
            Open Publisher →
          </button>
        </div>
      </div>

      {/* Quick Workflow & Profile Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Studio Workflow
            </h2>
            <Briefcase className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>

          <div className="space-y-3 text-sm">
            {[
              {
                step: '01',
                title: 'Business Setup',
                done: Boolean(profile),
                desc: profile ? `${profile.businessName} saved` : 'Add your business info & brand kit',
                tab: 'business' as StudioTab,
              },
              {
                step: '02',
                title: 'AI Post Content',
                done: drafts.length > 0,
                desc: drafts.length > 0 ? `${drafts.length} draft(s) saved` : 'Generate captions, hashtags & CTAs',
                tab: 'generator' as StudioTab,
              },
              {
                step: '03',
                title: 'Marketing Visuals',
                done: images.length > 0,
                desc: images.length > 0 ? `${images.length} visual(s) ready` : 'Design 1080×1080, 1080×1350, or 1200×630',
                tab: 'images' as StudioTab,
              },
              {
                step: '04',
                title: 'Facebook Publishing',
                done: Boolean(activePage && activePage.status === 'connected'),
                desc: activePage ? `Connected: ${activePage.pageName}` : 'Authorize your Facebook Business Page',
                tab: activePage ? ('publish' as StudioTab) : ('facebook' as StudioTab),
              },
            ].map((item) => (
              <button
                key={item.step}
                type="button"
                onClick={() => onNavigateTab(item.tab)}
                className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 p-3.5 text-left transition-colors hover:bg-slate-50"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="font-mono text-xs font-semibold text-blue-700 mt-0.5">
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900">{item.title}</div>
                    <div className="text-xs text-slate-500 truncate">{item.desc}</div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>

        {/* Recent Publishing History */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Facebook Publishing History
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('publish')}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Publish a Post
            </button>
          </div>

          {history.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500">
                <Send className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="text-sm font-semibold text-slate-900">No posts published yet</div>
              <p className="mx-auto max-w-sm text-xs text-slate-600">
                Generate a caption and image, connect your Facebook Page, and publish directly from
                the Publishing Dashboard.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {history.slice(0, 6).map((item) => (
                <div key={item.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900">{item.pageName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2">{item.caption}</p>
                    {item.errorMessage && (
                      <p className="text-xs text-red-700">{item.errorMessage}</p>
                    )}
                  </div>

                  <div className="shrink-0 text-xs font-medium">
                    {item.status === 'published' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Published
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-red-700">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Failed
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
