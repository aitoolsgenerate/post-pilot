import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  Check,
  Download,
  ImagePlus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  BusinessProfile,
  GeneratedImageAsset,
  ImageSize,
  ImageStyle,
} from '../../shared/types';

interface ImageStudioViewProps {
  profile: BusinessProfile | null;
  images: GeneratedImageAsset[];
  initialPrompt?: {
    headline: string;
    marketingMessage: string;
    visualPrompt: string;
  } | null;
  onGenerateAiBg: (payload: {
    prompt: string;
    size: ImageSize;
    style: ImageStyle;
  }) => Promise<
    | { available: true; provider: string; dataUrl: string }
    | { available: false; reason: string }
  >;
  onSaveImage: (
    payload: Omit<GeneratedImageAsset, 'id' | 'userId' | 'createdAt'>
  ) => Promise<GeneratedImageAsset>;
  onDeleteImage: (imageId: string) => Promise<void>;
  onGoToBusinessSetup: () => void;
  onUseInPublisher: (image: GeneratedImageAsset) => void;
}

const SIZE_SPECS: Record<ImageSize, { label: string; width: number; height: number }> = {
  '1080x1080': { label: 'Square Facebook Post (1080 × 1080)', width: 1080, height: 1080 },
  '1080x1350': { label: 'Portrait Facebook Post (1080 × 1350)', width: 1080, height: 1350 },
  '1200x630': { label: 'Landscape Facebook Post (1200 × 630)', width: 1200, height: 630 },
};

const STYLES: ImageStyle[] = [
  'Clean Commercial',
  'Luxury Editorial',
  'Bold Promo',
  'Minimal Studio',
];

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

export const ImageStudioView: React.FC<ImageStudioViewProps> = ({
  profile,
  images,
  initialPrompt,
  onGenerateAiBg,
  onSaveImage,
  onDeleteImage,
  onGoToBusinessSetup,
  onUseInPublisher,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [size, setSize] = useState<ImageSize>('1080x1080');
  const [style, setStyle] = useState<ImageStyle>('Clean Commercial');
  const [headline, setHeadline] = useState(
    initialPrompt?.headline || profile?.offers || profile?.businessName || 'Featured Offer'
  );
  const [marketingMessage, setMarketingMessage] = useState(
    initialPrompt?.marketingMessage ||
      profile?.productsServices.slice(0, 90) ||
      'Quality service tailored for your everyday needs.'
  );
  const [badgeText, setBadgeText] = useState(profile?.businessCategory || 'Featured');
  const [scenePrompt, setScenePrompt] = useState(
    initialPrompt?.visualPrompt ||
      (profile
        ? `${profile.businessCategory}, ${profile.productsServices.slice(0, 120)}`
        : 'Modern clean commercial product studio backdrop')
  );
  const [includeLogo, setIncludeLogo] = useState(true);
  const [includeTextOverlay, setIncludeTextOverlay] = useState(true);

  const [bgDataUrl, setBgDataUrl] = useState<string | null>(null);
  const [bgSource, setBgSource] = useState<
    'ai_background_composed' | 'uploaded_composed' | 'studio_canvas' | 'uploaded_raw'
  >('studio_canvas');
  const [bgProviderNote, setBgProviderNote] = useState<string | null>(null);
  const [bgErrorNote, setBgErrorNote] = useState<string | null>(null);

  const [generatingBg, setGeneratingBg] = useState(false);
  const [savingImage, setSavingImage] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (initialPrompt) {
      if (initialPrompt.headline) setHeadline(initialPrompt.headline);
      if (initialPrompt.marketingMessage) setMarketingMessage(initialPrompt.marketingMessage);
      if (initialPrompt.visualPrompt) setScenePrompt(initialPrompt.visualPrompt);
    }
  }, [initialPrompt]);

  const renderComposite = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = SIZE_SPECS[size];
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const primary = profile?.primaryColor || '#1D4ED8';
    const accent = profile?.accentColor || '#0F172A';
    const bizName = profile?.businessName || 'Your Business';
    const contactLine = [
      profile?.businessContactNumber,
      profile?.websiteUrl,
      profile?.cityCountry,
    ]
      .filter(Boolean)
      .join('  ·  ');

    // 1. Background layer
    if (bgDataUrl) {
      try {
        const bgImg = await loadImg(bgDataUrl);
        const scale = Math.max(width / bgImg.width, height / bgImg.height);
        const drawW = bgImg.width * scale;
        const drawH = bgImg.height * scale;
        const dx = (width - drawW) / 2;
        const dy = (height - drawH) / 2;
        ctx.drawImage(bgImg, dx, dy, drawW, drawH);

        if (includeTextOverlay) {
          const scrim = ctx.createLinearGradient(0, 0, 0, height);
          scrim.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
          scrim.addColorStop(0.45, 'rgba(15, 23, 42, 0.35)');
          scrim.addColorStop(1, 'rgba(15, 23, 42, 0.88)');
          ctx.fillStyle = scrim;
          ctx.fillRect(0, 0, width, height);
        }
      } catch {
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, width, height);
      }
    } else {
      // Pure Studio Commercial Vector Background
      const grad = ctx.createLinearGradient(0, 0, width, height);
      if (style === 'Minimal Studio') {
        grad.addColorStop(0, '#F8FAFC');
        grad.addColorStop(1, '#E2E8F0');
      } else if (style === 'Luxury Editorial') {
        grad.addColorStop(0, '#0F172A');
        grad.addColorStop(1, accent);
      } else {
        grad.addColorStop(0, primary);
        grad.addColorStop(1, accent);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Clean geometric architectural bands
      ctx.save();
      ctx.globalAlpha = style === 'Minimal Studio' ? 0.1 : 0.14;
      ctx.fillStyle = style === 'Minimal Studio' ? primary : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(width * 0.86, height * 0.2, Math.min(width, height) * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(width * 0.14, height * 0.84, Math.min(width, height) * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (!includeTextOverlay && bgDataUrl) {
      return;
    }

    const isLightBg = !bgDataUrl && style === 'Minimal Studio';
    const textColor = isLightBg ? '#0F172A' : '#FFFFFF';
    const mutedColor = isLightBg ? '#475569' : 'rgba(255,255,255,0.85)';
    const pad = Math.round(width * 0.065);

    // 2. Top Brand Header + Optional Logo
    let topCursorX = pad;
    const topY = pad;
    if (includeLogo && profile?.logoDataUrl) {
      try {
        const logoImg = await loadImg(profile.logoDataUrl);
        const logoBox = Math.round(Math.min(width, height) * 0.11);
        ctx.fillStyle = 'rgba(255,255,255,0.96)';
        ctx.beginPath();
        ctx.roundRect(topCursorX, topY, logoBox, logoBox, 16);
        ctx.fill();
        const innerPad = 10;
        const ratio = Math.min(
          (logoBox - innerPad * 2) / logoImg.width,
          (logoBox - innerPad * 2) / logoImg.height
        );
        const lw = logoImg.width * ratio;
        const lh = logoImg.height * ratio;
        ctx.drawImage(
          logoImg,
          topCursorX + (logoBox - lw) / 2,
          topY + (logoBox - lh) / 2,
          lw,
          lh
        );
        topCursorX += logoBox + 22;
      } catch {
        // Ignore broken logo gracefully
      }
    }

    ctx.fillStyle = textColor;
    ctx.font = `700 ${Math.round(width * 0.032)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    const headerY = topY + Math.round(Math.min(width, height) * 0.055);
    ctx.fillText(bizName, topCursorX, headerY, width - topCursorX - pad);

    // 3. Category / Offer Bar
    const isLandscape = size === '1200x630';
    const contentTop = isLandscape ? Math.round(height * 0.34) : Math.round(height * 0.42);
    if (badgeText.trim()) {
      ctx.font = `600 ${Math.round(width * 0.022)}px "Public Sans", system-ui, sans-serif`;
      const pillW = Math.min(ctx.measureText(badgeText.trim()).width + 44, width - pad * 2);
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.roundRect(pad, contentTop - 62, pillW, 44, 10);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText.trim(), pad + 22, contentTop - 40, pillW - 44);
    }

    // 4. Main Commercial Headline
    const headlineSize = isLandscape ? Math.round(width * 0.052) : Math.round(width * 0.062);
    ctx.fillStyle = textColor;
    ctx.font = `700 ${headlineSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    const headlineLines = wrapLines(ctx, headline, width - pad * 2, isLandscape ? 2 : 3);
    let cursorY = contentTop;
    for (const line of headlineLines) {
      ctx.fillText(line, pad, cursorY);
      cursorY += headlineSize * 1.18;
    }

    // 5. Marketing Message
    cursorY += 16;
    const msgSize = isLandscape ? Math.round(width * 0.025) : Math.round(width * 0.03);
    ctx.fillStyle = mutedColor;
    ctx.font = `500 ${msgSize}px "Public Sans", system-ui, sans-serif`;
    const msgLines = wrapLines(ctx, marketingMessage, width - pad * 2, 3);
    for (const line of msgLines) {
      ctx.fillText(line, pad, cursorY);
      cursorY += msgSize * 1.38;
    }

    // 6. Bottom Brand Footer Bar
    const footerH = Math.round(height * 0.11);
    ctx.fillStyle = isLightBg ? '#0F172A' : 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(0, height - footerH, width, footerH);

    ctx.fillStyle = primary;
    ctx.fillRect(0, height - footerH, width, 6);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${Math.round(width * 0.023)}px "Public Sans", system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(
      contactLine || `${bizName} · Official Business Page`,
      pad,
      height - footerH / 2,
      width - pad * 2
    );
  }, [
    badgeText,
    bgDataUrl,
    headline,
    includeLogo,
    includeTextOverlay,
    marketingMessage,
    profile,
    size,
    style,
  ]);

  useEffect(() => {
    void renderComposite();
  }, [renderComposite]);

  const handleGenerateBackground = async () => {
    setBgErrorNote(null);
    setBgProviderNote(null);
    setGeneratingBg(true);
    try {
      const res = await onGenerateAiBg({
        prompt: scenePrompt.trim() || `${profile?.businessCategory || 'Business'} commercial photo`,
        size,
        style,
      });
      if (res.available) {
        setBgDataUrl(res.dataUrl);
        setBgSource('ai_background_composed');
        setBgProviderNote(`Background generated via ${res.provider} and composed with your brand layout.`);
      } else {
        setBgErrorNote(res.reason);
      }
    } catch (err) {
      setBgErrorNote(
        err instanceof Error ? err.message : 'Unable to reach free AI image service.'
      );
    } finally {
      setGeneratingBg(false);
    }
  };

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBgErrorNote(null);
    setBgProviderNote(null);

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setBgErrorNote('Upload a PNG, JPG, or WebP product photo.');
      return;
    }
    if (file.size > 3_500_000) {
      setBgErrorNote('Uploaded photo must be smaller than 3.5 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBgDataUrl(reader.result);
        setBgSource('uploaded_composed');
        setBgProviderNote('Using your uploaded product photo with studio typography & logo.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `post-studio-${size}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleSaveToLibrary = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSavingImage(true);
    setSavedBanner(null);
    setBgErrorNote(null);
    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      const saved = await onSaveImage({
        title: headline.trim().slice(0, 60) || `Marketing Graphic (${size})`,
        size,
        style,
        source: !bgDataUrl
          ? 'studio_canvas'
          : !includeTextOverlay && bgSource === 'uploaded_composed'
          ? 'uploaded_raw'
          : bgSource,
        dataUrl,
        headline: headline.trim(),
        marketingMessage: marketingMessage.trim(),
      });
      setSavedBanner(`Saved "${saved.title}" (${saved.size}) to your studio image library.`);
    } catch (err) {
      setBgErrorNote(err instanceof Error ? err.message : 'Failed to save image.');
    } finally {
      setSavingImage(false);
    }
  };

  if (!profile) {
    return (
      <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-8 space-y-4">
        <h1 className="font-display text-xl font-bold text-slate-900">
          Complete Business Setup First
        </h1>
        <p className="text-sm text-slate-600">
          Set up your business name, brand colors, and optional logo so the Image Studio can
          design branded Facebook graphics automatically.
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

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            AI Business Post Image Studio
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Compose commercial Facebook visuals at exact platform dimensions with your brand
            colors, logo, and free AI or uploaded product photos.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Controls */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="img-size" className="block text-xs font-semibold text-slate-700">
                Facebook Image Size
              </label>
              <select
                id="img-size"
                value={size}
                onChange={(e) => setSize(e.target.value as ImageSize)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {(Object.keys(SIZE_SPECS) as ImageSize[]).map((key) => (
                  <option key={key} value={key}>
                    {SIZE_SPECS[key].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="img-style" className="block text-xs font-semibold text-slate-700">
                Design Style
              </label>
              <select
                id="img-style"
                value={style}
                onChange={(e) => setStyle(e.target.value as ImageStyle)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="img-badge" className="block text-xs font-semibold text-slate-700">
              Top Offer / Category Tag
            </label>
            <input
              id="img-badge"
              type="text"
              value={badgeText}
              onChange={(e) => setBadgeText(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="img-headline" className="block text-xs font-semibold text-slate-700">
              Graphic Headline
            </label>
            <input
              id="img-headline"
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="img-message" className="block text-xs font-semibold text-slate-700">
              Marketing Message
            </label>
            <textarea
              id="img-message"
              rows={2}
              value={marketingMessage}
              onChange={(e) => setMarketingMessage(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeLogo}
                onChange={(e) => setIncludeLogo(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              Place Business Logo
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeTextOverlay}
                onChange={(e) => setIncludeTextOverlay(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              Include Brand Typography Overlay
            </label>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <label htmlFor="scene-prompt" className="block text-xs font-semibold text-slate-700">
              Free AI Background Prompt (optional)
            </label>
            <textarea
              id="scene-prompt"
              rows={2}
              value={scenePrompt}
              onChange={(e) => setScenePrompt(e.target.value)}
              placeholder="Describe the background scene or product photography style..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleGenerateBackground}
                disabled={generatingBg}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 min-h-[40px]"
              >
                {bgDataUrl ? (
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {generatingBg
                  ? 'Generating Background...'
                  : bgDataUrl
                  ? 'Regenerate AI Image'
                  : 'Generate AI Image'}
              </button>

              <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 min-h-[40px]">
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                Upload Photo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadPhoto}
                  className="sr-only"
                />
              </label>
            </div>

            {bgDataUrl && (
              <button
                type="button"
                onClick={() => {
                  setBgDataUrl(null);
                  setBgSource('studio_canvas');
                  setBgProviderNote('Switched back to clean Studio Brand Canvas.');
                }}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
              >
                Use Studio Brand Gradient Instead
              </button>
            )}
          </div>

          {bgProviderNote && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              {bgProviderNote}
            </div>
          )}

          {bgErrorNote && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{bgErrorNote}</span>
            </div>
          )}
        </section>

        {/* Right: Live High-Res Canvas Preview */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Commercial Graphic Preview
              </h2>
              <div className="text-xs font-mono tabular-nums text-slate-500">
                {SIZE_SPECS[size].width} × {SIZE_SPECS[size].height} px · {style}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download PNG
              </button>
              <button
                type="button"
                onClick={handleSaveToLibrary}
                disabled={savingImage}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {savingImage ? 'Saving...' : 'Save Image'}
              </button>
            </div>
          </div>

          {savedBanner && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
              <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              <span>{savedBanner}</span>
            </div>
          )}

          <div className="flex justify-center rounded-lg border border-slate-200 bg-slate-100 p-4">
            <canvas
              ref={canvasRef}
              className="max-h-[520px] w-auto max-w-full rounded border border-slate-200 shadow-sm"
            />
          </div>
        </section>
      </div>

      {/* Saved Images Gallery */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Saved Marketing Images ({images.length})
          </h2>
        </div>

        {images.length === 0 ? (
          <p className="text-xs text-slate-500">
            No saved images yet. Click &ldquo;Save Image&rdquo; above to keep visuals ready for
            Facebook publishing.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((img) => (
              <div
                key={img.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white overflow-hidden"
              >
                <img
                  src={img.dataUrl}
                  alt={img.title}
                  className="aspect-square w-full bg-slate-100 object-contain"
                />
                <div className="p-3.5 space-y-2 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-900 truncate">{img.title}</div>
                  <div className="font-mono text-[11px] tabular-nums text-slate-500">
                    {img.size} · {img.style}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onUseInPublisher(img)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                    >
                      <Send className="h-3 w-3" aria-hidden="true" />
                      Use in Publisher
                    </button>
                    <a
                      href={img.dataUrl}
                      download={`${img.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      title="Download image"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onDeleteImage(img.id)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                      title="Delete image"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
