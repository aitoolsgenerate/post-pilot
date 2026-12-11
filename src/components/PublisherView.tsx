import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Facebook,
  ImagePlus,
  Loader2,
  Send,
  XCircle,
} from 'lucide-react';
import type {
  BusinessProfile,
  CtaOption,
  FacebookPagePublic,
  GeneratedImageAsset,
  PostDraft,
  PublishHistoryRecord,
  PublishStatus,
} from '../../shared/types';

interface PublisherViewProps {
  profile: BusinessProfile | null;
  pages: FacebookPagePublic[];
  activePage: FacebookPagePublic | null;
  drafts: PostDraft[];
  images: GeneratedImageAsset[];
  history: PublishHistoryRecord[];
  initialDraft?: {
    draftId?: string | null;
    caption: string;
    ctaOption: CtaOption;
  } | null;
  initialImage?: GeneratedImageAsset | null;
  onPublish: (payload: {
    pageId: string;
    draftId?: string | null;
    imageId?: string | null;
    imageDataUrl?: string | null;
    caption: string;
    ctaOption: CtaOption;
    ctaUrl: string;
  }) => Promise<PublishHistoryRecord>;
  onGoToFacebookConnection: () => void;
  onGoToGenerator: () => void;
  onGoToImageStudio: () => void;
}

const CTA_OPTIONS: CtaOption[] = [
  'None',
  'Shop Now',
  'Learn More',
  'Contact Us',
  'Book Now',
  'Send Message',
  'Call Now',
  'Sign Up',
];

export const PublisherView: React.FC<PublisherViewProps> = ({
  profile,
  pages,
  activePage,
  drafts,
  images,
  history,
  initialDraft,
  initialImage,
  onPublish,
  onGoToFacebookConnection,
  onGoToGenerator,
  onGoToImageStudio,
}) => {
  const connectedPages = useMemo(
    () => pages.filter((p) => p.status === 'connected'),
    [pages]
  );

  const [selectedPageId, setSelectedPageId] = useState<string>(
    activePage?.status === 'connected'
      ? activePage.pageId
      : connectedPages[0]?.pageId || ''
  );
  const [selectedDraftId, setSelectedDraftId] = useState<string>(initialDraft?.draftId || '');
  const [selectedImageId, setSelectedImageId] = useState<string>(
    initialImage?.id || images[0]?.id || ''
  );
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState<string>(
    initialDraft?.caption || drafts[0]?.fullText || ''
  );
  const [ctaOption, setCtaOption] = useState<CtaOption>(
    initialDraft?.ctaOption || 'Learn More'
  );
  const [ctaUrl, setCtaUrl] = useState<string>(profile?.websiteUrl || '');

  const [publishStatus, setPublishStatus] = useState<PublishStatus>('ready');
  const [statusDetail, setStatusDetail] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);

  useEffect(() => {
    if (activePage?.status === 'connected') {
      setSelectedPageId((prev) => prev || activePage.pageId);
    } else if (connectedPages.length > 0) {
      setSelectedPageId((prev) => prev || connectedPages[0].pageId);
    }
  }, [activePage, connectedPages]);

  useEffect(() => {
    if (initialDraft) {
      setSelectedDraftId(initialDraft.draftId || '');
      setCaption(initialDraft.caption);
      setCtaOption(initialDraft.ctaOption);
    }
  }, [initialDraft]);

  useEffect(() => {
    if (initialImage) {
      setSelectedImageId(initialImage.id);
      setUploadedPreviewUrl(null);
    }
  }, [initialImage]);

  const selectedPage = connectedPages.find((p) => p.pageId === selectedPageId) || null;
  const selectedSavedImage = images.find((img) => img.id === selectedImageId) || null;
  const activeImageDataUrl = uploadedPreviewUrl || selectedSavedImage?.dataUrl || null;

  const ctaLinePreview = useMemo(() => {
    if (ctaOption === 'None') return '';
    const digits = (profile?.whatsappNumber || profile?.businessContactNumber || '').replace(
      /[^\d]/g,
      ''
    );
    const link = ctaUrl.trim() || profile?.websiteUrl?.trim() || '';

    if (ctaOption === 'Send Message') {
      return digits.length >= 8
        ? `Send Message on WhatsApp: https://wa.me/${digits}`
        : `Send Message via our Facebook Page inbox`;
    }
    if (ctaOption === 'Call Now') {
      return profile?.businessContactNumber
        ? `Call Now: ${profile.businessContactNumber}`
        : '';
    }
    if (link) {
      return `${ctaOption}: ${link}`;
    }
    if (digits.length >= 8) {
      return `${ctaOption} on WhatsApp: https://wa.me/${digits}`;
    }
    return '';
  }, [ctaOption, ctaUrl, profile]);

  const finalCaption = useMemo(() => {
    const base = caption.trim();
    if (!base) return '';
    if (!ctaLinePreview) return base;
    if (base.includes(ctaLinePreview)) return base;
    return `${base}\n\n${ctaLinePreview}`;
  }, [caption, ctaLinePreview]);

  const handleDraftSelect = (draftId: string) => {
    setSelectedDraftId(draftId);
    const found = drafts.find((d) => d.id === draftId);
    if (found) {
      setCaption(found.fullText);
      setCtaOption(found.ctaOption);
    }
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setPublishStatus('failed');
      setStatusDetail('Upload a PNG, JPG, or WebP image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedPreviewUrl(reader.result);
        setSelectedImageId('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopyCaption = async () => {
    if (!finalCaption) return;
    try {
      await navigator.clipboard.writeText(finalCaption);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      // Ignore clipboard error
    }
  };

  const handlePublish = async () => {
    if (!selectedPage) {
      setPublishStatus('failed');
      setStatusDetail('Connect and select a real Facebook Business Page first.');
      return;
    }
    if (!finalCaption) {
      setPublishStatus('failed');
      setStatusDetail('Enter or select a post caption before publishing.');
      return;
    }

    setPublishStatus('publishing');
    setStatusDetail('Uploading post to Meta Graph API...');

    try {
      const record = await onPublish({
        pageId: selectedPage.pageId,
        draftId: selectedDraftId || null,
        imageId: uploadedPreviewUrl ? null : selectedSavedImage?.id || null,
        imageDataUrl: activeImageDataUrl,
        caption: finalCaption,
        ctaOption,
        ctaUrl: ctaUrl.trim(),
      });
      setPublishStatus('published');
      setStatusDetail(
        `Published successfully to ${record.pageName} (Meta Post ID: ${record.facebookPostId}).`
      );
    } catch (err) {
      setPublishStatus('failed');
      setStatusDetail(
        err instanceof Error ? err.message : 'Publishing failed. Check your Page connection.'
      );
    }
  };

  const statusBadge = () => {
    switch (publishStatus) {
      case 'publishing':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Publishing
          </span>
        );
      case 'published':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Published Successfully
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Publishing Failed
          </span>
        );
      case 'ready':
      default:
        return (
          <span className="text-xs font-semibold text-slate-600">Ready to Publish</span>
        );
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Facebook Publishing Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Combine your generated marketing image, caption, and Call-to-Action, preview the
            complete post, and publish directly to your Facebook Page.
          </p>
        </div>
        <div className="shrink-0">{statusBadge()}</div>
      </div>

      {connectedPages.length === 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 text-xs text-amber-950">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <span className="font-semibold">Facebook Page not connected: </span>
              Connect your Facebook account and select an authorized Page before publishing live.
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToFacebookConnection}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Facebook className="h-3.5 w-3.5" aria-hidden="true" />
            Connect Facebook Page
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Composer Controls */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          {/* 1. Select Facebook Page */}
          <div>
            <label htmlFor="pub-page" className="block text-xs font-semibold text-slate-700">
              1. Target Facebook Business Page
            </label>
            <select
              id="pub-page"
              value={selectedPageId}
              onChange={(e) => setSelectedPageId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {connectedPages.length === 0 ? (
                <option value="">No connected Facebook Page available</option>
              ) : (
                connectedPages.map((page) => (
                  <option key={page.pageId} value={page.pageId}>
                    {page.pageName} (ID {page.pageId})
                  </option>
                ))
              )}
            </select>
          </div>

          {/* 2. Select Image */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="pub-image" className="block text-xs font-semibold text-slate-700">
                2. Post Image (from Studio Library or Upload)
              </label>
              <button
                type="button"
                onClick={onGoToImageStudio}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Create new image
              </button>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                id="pub-image"
                value={selectedImageId}
                onChange={(e) => {
                  setSelectedImageId(e.target.value);
                  setUploadedPreviewUrl(null);
                }}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="">Text-only post (no image)</option>
                {images.map((img) => (
                  <option key={img.id} value={img.id}>
                    {img.title} ({img.size})
                  </option>
                ))}
              </select>

              <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap">
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                Upload Image
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadImage}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {/* 3 & 4. Select Draft & Edit Caption */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="pub-draft" className="block text-xs font-semibold text-slate-700">
                3. Load Saved Caption Draft (optional)
              </label>
              <button
                type="button"
                onClick={onGoToGenerator}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Generate new caption
              </button>
            </div>
            <select
              id="pub-draft"
              value={selectedDraftId}
              onChange={(e) => handleDraftSelect(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="">Write or paste custom caption below</option>
              {drafts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.headline} ({d.purpose} · {d.language})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pub-caption" className="block text-xs font-semibold text-slate-700">
              4. Edit Post Caption *
            </label>
            <textarea
              id="pub-caption"
              rows={7}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write or load your generated marketing caption..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* 5. Call-to-Action Button */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="pub-cta" className="block text-xs font-semibold text-slate-700">
                  5. Call-to-Action Option
                </label>
                <select
                  id="pub-cta"
                  value={ctaOption}
                  onChange={(e) => setCtaOption(e.target.value as CtaOption)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                >
                  {CTA_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pub-cta-url" className="block text-xs font-semibold text-slate-700">
                  Destination Link (optional)
                </label>
                <input
                  id="pub-cta-url"
                  type="url"
                  value={ctaUrl}
                  onChange={(e) => setCtaUrl(e.target.value)}
                  placeholder="https://yourbusiness.com/offer"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-600">
              Meta only renders native interactive CTA buttons inside paid ads or eligible Page link
              cards—not on organic photo uploads. Post Studio automatically formats your chosen CTA
              with a clickable website or <code className="font-mono">wa.me</code> / phone line in
              the caption so followers can act immediately.
            </p>
          </div>

          {statusDetail && (
            <div
              role="status"
              className={`rounded-lg border p-3.5 text-xs ${
                publishStatus === 'published'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : publishStatus === 'failed'
                  ? 'border-red-200 bg-red-50 text-red-800'
                  : 'border-blue-200 bg-blue-50 text-blue-900'
              }`}
            >
              {statusDetail}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleCopyCaption}
              disabled={!finalCaption}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 min-h-[44px]"
            >
              {copiedText ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  Copied Post Text
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Complete Caption
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePublish}
              disabled={publishStatus === 'publishing' || !selectedPage || !finalCaption}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 min-h-[44px]"
            >
              {publishStatus === 'publishing' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              {publishStatus === 'publishing' ? 'Publishing...' : 'Publish to Facebook'}
            </button>
          </div>
        </section>

        {/* Right: Complete Facebook Post Preview */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              6. Complete Facebook Post Preview
            </h2>
            <span className="text-xs text-slate-500">
              {activeImageDataUrl ? 'Photo Post' : 'Feed Post'}
            </span>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center gap-3 p-4">
              {selectedPage?.pictureUrl ? (
                <img
                  src={selectedPage.pictureUrl}
                  alt={selectedPage.pageName}
                  referrerPolicy="no-referrer"
                  className="h-10 w-10 rounded-full border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-700 text-xs font-bold text-white">
                  {(selectedPage?.pageName || profile?.businessName || 'FB')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
              )}
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  {selectedPage?.pageName || profile?.businessName || 'Facebook Business Page'}
                </div>
                <div className="text-xs text-slate-500">Just now · Public Page Post</div>
              </div>
            </div>

            <div className="px-4 pb-3">
              {finalCaption ? (
                <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-slate-800">
                  {finalCaption}
                </pre>
              ) : (
                <p className="text-xs italic text-slate-400">
                  Your caption and CTA will appear here...
                </p>
              )}
            </div>

            {activeImageDataUrl && (
              <img
                src={activeImageDataUrl}
                alt="Selected post graphic"
                className="w-full max-h-[380px] border-t border-slate-100 bg-slate-100 object-contain"
              />
            )}
          </div>
        </aside>
      </div>

      {/* Publishing History */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Facebook Publishing History ({history.length})
          </h2>
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-slate-500">
            No publishing attempts recorded yet. Real Meta Graph API responses will appear here.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-medium">Page</th>
                  <th className="py-2.5 pr-4 font-medium">Caption Excerpt</th>
                  <th className="py-2.5 pr-4 font-medium">CTA</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 font-medium">Meta Post ID / Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((row) => (
                  <tr key={row.id} className="align-top">
                    <td className="py-3 pr-4 font-medium text-slate-900 whitespace-nowrap">
                      {row.pageName}
                      <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {new Date(row.createdAt).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-slate-700 max-w-xs">
                      <div className="line-clamp-2">{row.caption}</div>
                    </td>
                    <td className="py-3 pr-4 text-slate-600 whitespace-nowrap">{row.ctaOption}</td>
                    <td className="py-3 pr-4 whitespace-nowrap font-medium">
                      {row.status === 'published' ? (
                        <span className="text-emerald-700">Published Successfully</span>
                      ) : (
                        <span className="text-red-700">Publishing Failed</span>
                      )}
                    </td>
                    <td className="py-3 font-mono text-[11px] text-slate-600">
                      {row.facebookPostId || row.errorMessage || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
