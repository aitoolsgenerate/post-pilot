import React, { useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  Check,
  Copy,
  Edit3,
  Image as ImageIcon,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  BusinessProfile,
  CtaOption,
  FacebookPagePublic,
  PostDraft,
  PostPurpose,
  PostTone,
} from '../../shared/types';

interface PostGeneratorViewProps {
  profile: BusinessProfile | null;
  activePage: FacebookPagePublic | null;
  geminiConfigured: boolean;
  drafts: PostDraft[];
  onGeneratePost: (payload: {
    purpose: PostPurpose;
    language: string;
    tone: PostTone;
    customFocus: string;
    ctaOption: CtaOption;
    includeContactInfo: boolean;
  }) => Promise<{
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
  }>;
  onSaveDraft: (
    payload: Omit<PostDraft, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<PostDraft>;
  onDeleteDraft: (draftId: string) => Promise<void>;
  onGoToBusinessSetup: () => void;
  onCreateImageFromPost: (data: {
    headline: string;
    marketingMessage: string;
    visualPrompt: string;
  }) => void;
  onSendToPublisher: (data: {
    draftId?: string | null;
    caption: string;
    ctaOption: CtaOption;
  }) => void;
}

const PURPOSES: PostPurpose[] = [
  'Product Promotion',
  'Service Promotion',
  'New Product Launch',
  'Special Offers',
  'Discounts',
  'Brand Awareness',
  'Customer Engagement',
  'Educational Posts',
  'Seasonal Marketing',
  'Business Announcements',
];

const LANGUAGES = [
  'English',
  'Urdu',
  'Roman Urdu',
  'English + Roman Urdu',
  'Arabic',
  'Spanish',
  'French',
];

const TONES: PostTone[] = [
  'Professional',
  'Friendly',
  'Luxury',
  'Promotional',
  'Creative',
  'Informative',
];

const CTA_OPTIONS: CtaOption[] = [
  'Shop Now',
  'Learn More',
  'Contact Us',
  'Book Now',
  'Send Message',
  'Call Now',
  'Sign Up',
  'None',
];

export const PostGeneratorView: React.FC<PostGeneratorViewProps> = ({
  profile,
  activePage,
  geminiConfigured,
  drafts,
  onGeneratePost,
  onSaveDraft,
  onDeleteDraft,
  onGoToBusinessSetup,
  onCreateImageFromPost,
  onSendToPublisher,
}) => {
  const [purpose, setPurpose] = useState<PostPurpose>('Product Promotion');
  const [language, setLanguage] = useState<string>(profile?.language || 'English');
  const [tone, setTone] = useState<PostTone>(
    (TONES.includes(profile?.tone as PostTone) ? profile?.tone : 'Professional') as PostTone
  );
  const [ctaOption, setCtaOption] = useState<CtaOption>('Shop Now');
  const [customFocus, setCustomFocus] = useState('');
  const [includeContactInfo, setIncludeContactInfo] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [editMode, setEditMode] = useState(false);

  const [activeDraftId, setActiveDraftId] = useState<string | undefined>(undefined);
  const [headline, setHeadline] = useState('');
  const [caption, setCaption] = useState('');
  const [productDescription, setProductDescription] = useState('');
  const [marketingMessage, setMarketingMessage] = useState('');
  const [hashtagsText, setHashtagsText] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [callToAction, setCallToAction] = useState('');
  const [visualPrompt, setVisualPrompt] = useState('');
  const [fullText, setFullText] = useState('');

  if (!profile) {
    return (
      <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-8 space-y-4">
        <h1 className="font-display text-xl font-bold text-slate-900">
          Complete Business Setup First
        </h1>
        <p className="text-sm text-slate-600">
          AI Business Post Studio uses your business name, products, target audience, city, and
          brand voice to write relevant posts. Fill out your Business Setup Form first.
        </p>
        <button
          type="button"
          onClick={onGoToBusinessSetup}
          className="rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 min-h-[40px]"
        >
          Open Business Setup Form
        </button>
      </div>
    );
  }

  const assembleFullText = (parts: {
    headline: string;
    caption: string;
    productDescription: string;
    marketingMessage: string;
    callToAction: string;
    contactInfo: string;
    hashtagsText: string;
  }) => {
    return [
      parts.headline.trim(),
      '',
      parts.caption.trim(),
      parts.productDescription.trim() ? `\n${parts.productDescription.trim()}` : '',
      parts.marketingMessage.trim() ? `\n${parts.marketingMessage.trim()}` : '',
      parts.callToAction.trim() ? `\n${parts.callToAction.trim()}` : '',
      parts.contactInfo.trim() ? `\n${parts.contactInfo.trim()}` : '',
      parts.hashtagsText.trim() ? `\n${parts.hashtagsText.trim()}` : '',
    ]
      .filter((p, idx, arr) => !(p === '' && arr[idx - 1] === ''))
      .join('\n')
      .trim();
  };

  const handleGenerate = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setGenerating(true);
    try {
      const res = await onGeneratePost({
        purpose,
        language,
        tone,
        customFocus,
        ctaOption,
        includeContactInfo,
      });
      setActiveDraftId(undefined);
      setHeadline(res.headline);
      setCaption(res.caption);
      setProductDescription(res.productDescription);
      setMarketingMessage(res.marketingMessage);
      setHashtagsText(res.hashtags.join(' '));
      setContactInfo(res.contactInfo);
      setCallToAction(res.callToAction);
      setVisualPrompt(res.visualPrompt);
      setFullText(res.fullText);
      setEditMode(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate post right now.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!fullText.trim()) return;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSaveDraft = async () => {
    if (!fullText.trim() || !headline.trim()) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setSaving(true);
    try {
      const hashtags = hashtagsText
        .split(/\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const saved = await onSaveDraft({
        id: activeDraftId,
        pageId: activePage?.pageId ?? null,
        purpose,
        language,
        tone,
        headline: headline.trim(),
        caption: caption.trim() || fullText.trim(),
        productDescription: productDescription.trim(),
        marketingMessage: marketingMessage.trim(),
        hashtags,
        contactInfo: contactInfo.trim(),
        callToAction: callToAction.trim(),
        ctaOption,
        visualPrompt: visualPrompt.trim(),
        fullText: fullText.trim(),
      });
      setActiveDraftId(saved.id);
      setStatusMsg('Draft saved to your studio library.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setSaving(false);
    }
  };

  const loadDraft = (draft: PostDraft) => {
    setActiveDraftId(draft.id);
    setPurpose(draft.purpose);
    setLanguage(draft.language);
    setTone(draft.tone);
    setCtaOption(draft.ctaOption);
    setHeadline(draft.headline);
    setCaption(draft.caption);
    setProductDescription(draft.productDescription);
    setMarketingMessage(draft.marketingMessage);
    setHashtagsText(draft.hashtags.join(' '));
    setContactInfo(draft.contactInfo);
    setCallToAction(draft.callToAction);
    setVisualPrompt(draft.visualPrompt);
    setFullText(draft.fullText);
    setEditMode(false);
    setStatusMsg(null);
    setErrorMsg(null);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            AI Post Content Generator
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Generating tailored Facebook posts for <strong>{profile.businessName}</strong> (
            {profile.cityCountry})
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToBusinessSetup}
          className="text-xs font-semibold text-blue-700 hover:underline self-start sm:self-end"
        >
          Edit Business Info
        </button>
      </div>

      {!geminiConfigured && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <span className="font-semibold">Gemini API key required: </span>
            Add your free Google AI Studio key as <code className="font-mono">GEMINI_API_KEY</code>{' '}
            in Settings → Secrets to generate AI captions.
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Controls */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Post Settings
          </h2>

          <div>
            <label htmlFor="post-purpose" className="block text-xs font-semibold text-slate-700">
              Post Purpose
            </label>
            <select
              id="post-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value as PostPurpose)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {PURPOSES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="post-lang" className="block text-xs font-semibold text-slate-700">
                Post Language
              </label>
              <select
                id="post-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="post-tone" className="block text-xs font-semibold text-slate-700">
                Post Tone
              </label>
              <select
                id="post-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value as PostTone)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="post-cta" className="block text-xs font-semibold text-slate-700">
              Call-to-Action Button Style
            </label>
            <select
              id="post-cta"
              value={ctaOption}
              onChange={(e) => setCtaOption(e.target.value as CtaOption)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {CTA_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="post-focus" className="block text-xs font-semibold text-slate-700">
              Specific Product, Offer, or Topic (optional)
            </label>
            <textarea
              id="post-focus"
              rows={3}
              value={customFocus}
              onChange={(e) => setCustomFocus(e.target.value)}
              placeholder="e.g., Weekend 20% discount on bridal makeup packages, valid till Sunday."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeContactInfo}
              onChange={(e) => setIncludeContactInfo(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            Include business contact number, website &amp; address when available
          </label>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 min-h-[44px]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {generating ? 'Generating...' : 'Generate Post'}
            </button>

            {fullText && (
              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 min-h-[44px]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Regenerate
              </button>
            )}
          </div>
        </section>

        {/* Right: Generated Post Output */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Generated Post Content
            </h2>
            {fullText && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditMode((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  {editMode ? 'Preview Mode' : 'Edit Content'}
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy Caption
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  {saving ? 'Saving...' : 'Save Draft'}
                </button>
              </div>
            )}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
            >
              {errorMsg}
            </div>
          )}

          {statusMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-900">
              <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>{statusMsg}</span>
            </div>
          )}

          {!fullText ? (
            <div className="py-12 text-center space-y-2">
              <div className="text-sm font-semibold text-slate-900">
                Choose your purpose, language &amp; tone, then click Generate Post
              </div>
              <p className="mx-auto max-w-md text-xs text-slate-500">
                Post Studio will generate an attractive headline, caption, product description,
                marketing message, hashtags, contact block, and call-to-action tailored to{' '}
                {profile.businessName}.
              </p>
            </div>
          ) : editMode ? (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Headline</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => {
                    const val = e.target.value;
                    setHeadline(val);
                    setFullText(
                      assembleFullText({
                        headline: val,
                        caption,
                        productDescription,
                        marketingMessage,
                        callToAction,
                        contactInfo,
                        hashtagsText,
                      })
                    );
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Full Editable Facebook Post Text
                </label>
                <textarea
                  rows={10}
                  value={fullText}
                  onChange={(e) => setFullText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm leading-relaxed"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  One-Line Image Marketing Message
                </label>
                <input
                  type="text"
                  value={marketingMessage}
                  onChange={(e) => setMarketingMessage(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div>
                  <div className="text-[11px] font-medium text-slate-500">Headline</div>
                  <div className="mt-0.5 font-display text-base font-bold text-slate-900">
                    {headline}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-500">Caption</div>
                  <p className="mt-0.5 text-sm leading-relaxed text-slate-800">{caption}</p>
                </div>
                {productDescription && (
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">
                      Product / Service Highlight
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-700">
                      {productDescription}
                    </p>
                  </div>
                )}
                {marketingMessage && (
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">
                      Marketing Message
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-slate-900">
                      {marketingMessage}
                    </p>
                  </div>
                )}
                {callToAction && (
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">Call-to-Action</div>
                    <p className="mt-0.5 text-xs font-medium text-blue-800">{callToAction}</p>
                  </div>
                )}
                {contactInfo && (
                  <div>
                    <div className="text-[11px] font-medium text-slate-500">Contact Info</div>
                    <p className="mt-0.5 font-mono text-xs text-slate-700">{contactInfo}</p>
                  </div>
                )}
                {hashtagsText && (
                  <div className="font-mono text-xs text-blue-700">{hashtagsText}</div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onCreateImageFromPost({ headline, marketingMessage, visualPrompt })
                  }
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 min-h-[40px]"
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Create Image from This Post
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSendToPublisher({
                      draftId: activeDraftId ?? null,
                      caption: fullText,
                      ctaOption,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 min-h-[40px]"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Send to Facebook Publisher
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Saved Drafts Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Saved Post Drafts ({drafts.length})
          </h2>
        </div>

        {drafts.length === 0 ? (
          <p className="text-xs text-slate-500">
            No saved drafts yet. Click &ldquo;Save Draft&rdquo; after generating a post to store it
            here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {drafts.map((draft) => (
              <div
                key={draft.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {draft.headline}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{draft.purpose}</span>
                    <span aria-hidden="true">·</span>
                    <span>{draft.language}</span>
                    <span aria-hidden="true">·</span>
                    <span>{draft.tone}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(draft.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => loadDraft(draft)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Load &amp; Edit
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSendToPublisher({
                        draftId: draft.id,
                        caption: draft.fullText,
                        ctaOption: draft.ctaOption,
                      })
                    }
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Publish
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDraft(draft.id)}
                    title="Delete draft"
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
