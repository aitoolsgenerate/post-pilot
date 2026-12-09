import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ImagePlus,
  MessageCircle,
  Phone,
  Save,
  Trash2,
} from 'lucide-react';
import type { BusinessProfile, FacebookPagePublic } from '../../shared/types';

interface BusinessProfileFormProps {
  activePage: FacebookPagePublic;
  initialProfile: BusinessProfile | null;
  onSave: (
    payload: Omit<BusinessProfile, 'id' | 'userId' | 'updatedAt'>
  ) => Promise<BusinessProfile>;
}

const LANGUAGES = [
  'English',
  'Roman Urdu',
  'English + Roman Urdu',
  'Urdu',
  'Arabic',
  'Spanish',
];

const TONES = [
  'Friendly & Warm',
  'Professional & Trustworthy',
  'Promotional & Deal-Focused',
  'Storytelling',
  'Playful & Bold',
];

export const BusinessProfileForm: React.FC<BusinessProfileFormProps> = ({
  activePage,
  initialProfile,
  onSave,
}) => {
  const [businessName, setBusinessName] = useState(
    initialProfile?.businessName || activePage.pageName
  );
  const [productsServices, setProductsServices] = useState(
    initialProfile?.productsServices || ''
  );
  const [targetAudience, setTargetAudience] = useState(
    initialProfile?.targetAudience || ''
  );
  const [cityCountry, setCityCountry] = useState(
    initialProfile?.cityCountry || ''
  );
  const [language, setLanguage] = useState(
    initialProfile?.language || 'English'
  );
  const [tone, setTone] = useState(
    initialProfile?.tone || 'Friendly & Warm'
  );
  const [offers, setOffers] = useState(initialProfile?.offers || '');
  const [defaultHashtags, setDefaultHashtags] = useState(
    initialProfile?.defaultHashtags || ''
  );
  const [primaryColor, setPrimaryColor] = useState(
    initialProfile?.primaryColor || '#1D4ED8'
  );
  const [accentColor, setAccentColor] = useState(
    initialProfile?.accentColor || '#0F172A'
  );
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(
    initialProfile?.logoDataUrl || null
  );
  const [whatsappNumber, setWhatsappNumber] = useState(
    initialProfile?.whatsappNumber || ''
  );
  const [whatsappPrefill, setWhatsappPrefill] = useState(
    initialProfile?.whatsappPrefill ||
      'Hi! I saw your Facebook post and would like to order.'
  );
  const [includeWhatsappCta, setIncludeWhatsappCta] = useState(
    initialProfile?.includeWhatsappCta ?? true
  );
  const [phoneNumber, setPhoneNumber] = useState(
    initialProfile?.phoneNumber || ''
  );
  const [includeCallCta, setIncludeCallCta] = useState(
    initialProfile?.includeCallCta ?? false
  );
  const [websiteUrl, setWebsiteUrl] = useState(
    initialProfile?.websiteUrl || ''
  );

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedPreview, setCopiedPreview] = useState(false);

  useEffect(() => {
    setBusinessName(initialProfile?.businessName || activePage.pageName);
    setProductsServices(initialProfile?.productsServices || '');
    setTargetAudience(initialProfile?.targetAudience || '');
    setCityCountry(initialProfile?.cityCountry || '');
    setLanguage(initialProfile?.language || 'English');
    setTone(initialProfile?.tone || 'Friendly & Warm');
    setOffers(initialProfile?.offers || '');
    setDefaultHashtags(initialProfile?.defaultHashtags || '');
    setPrimaryColor(initialProfile?.primaryColor || '#1D4ED8');
    setAccentColor(initialProfile?.accentColor || '#0F172A');
    setLogoDataUrl(initialProfile?.logoDataUrl || null);
    setWhatsappNumber(initialProfile?.whatsappNumber || '');
    setWhatsappPrefill(
      initialProfile?.whatsappPrefill ||
        'Hi! I saw your Facebook post and would like to order.'
    );
    setIncludeWhatsappCta(initialProfile?.includeWhatsappCta ?? true);
    setPhoneNumber(initialProfile?.phoneNumber || '');
    setIncludeCallCta(initialProfile?.includeCallCta ?? false);
    setWebsiteUrl(initialProfile?.websiteUrl || '');
    setSaveMessage(null);
    setErrorMessage(null);
  }, [activePage.pageId, activePage.pageName, initialProfile]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);

    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
    if (!allowed.includes(file.type)) {
      setErrorMessage('Please upload a PNG, JPG, WebP, or SVG logo file.');
      return;
    }
    if (file.size > 950_000) {
      setErrorMessage('Logo file must be smaller than 950 KB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const whatsappDigits = whatsappNumber.replace(/[^\d]/g, '');
  const waMeLink = useMemo(() => {
    if (!includeWhatsappCta || whatsappDigits.length < 8) return '';
    const base = `https://wa.me/${whatsappDigits}`;
    const trimmedMsg = whatsappPrefill.trim();
    return trimmedMsg ? `${base}?text=${encodeURIComponent(trimmedMsg)}` : base;
  }, [includeWhatsappCta, whatsappDigits, whatsappPrefill]);

  const sampleCaption = useMemo(() => {
    const biz = businessName.trim() || activePage.pageName;
    const place = cityCountry.trim() ? ` in ${cityCountry.trim()}` : '';
    const prod =
      productsServices.trim() ||
      'quality products & local services tailored for your everyday needs';
    const offerLine = offers.trim()
      ? `\n\nSpecial Offer: ${offers.trim()}`
      : '';
    const isRomanUrdu =
      language === 'Roman Urdu' || language === 'English + Roman Urdu';

    const body = isRomanUrdu
      ? `${biz}${place} par ab available hai: ${prod}. Aaj hi apna order book karein!`
      : `Discover ${prod} at ${biz}${place}. Crafted for ${
          targetAudience.trim() || 'customers who value quality'
        }.`;

    const ctaLines: string[] = [];
    if (waMeLink) {
      ctaLines.push(`Order on WhatsApp: ${waMeLink}`);
    }
    if (includeCallCta && phoneNumber.trim()) {
      ctaLines.push(`Call us: ${phoneNumber.trim()}`);
    }
    if (websiteUrl.trim()) {
      ctaLines.push(`Visit: ${websiteUrl.trim()}`);
    }

    const tags = defaultHashtags.trim()
      ? `\n\n${defaultHashtags.trim()}`
      : '';

    return `${body}${offerLine}${ctaLines.length ? `\n\n${ctaLines.join('\n')}` : ''}${tags}`;
  }, [
    activePage.pageName,
    businessName,
    cityCountry,
    defaultHashtags,
    includeCallCta,
    language,
    offers,
    phoneNumber,
    productsServices,
    targetAudience,
    waMeLink,
    websiteUrl,
  ]);

  const handleCopySample = async () => {
    try {
      await navigator.clipboard.writeText(sampleCaption);
      setCopiedPreview(true);
      setTimeout(() => setCopiedPreview(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSaveMessage(null);
    setSaving(true);

    try {
      await onSave({
        pageId: activePage.pageId,
        businessName: businessName.trim(),
        productsServices: productsServices.trim(),
        targetAudience: targetAudience.trim(),
        cityCountry: cityCountry.trim(),
        language,
        tone,
        offers: offers.trim(),
        defaultHashtags: defaultHashtags.trim(),
        primaryColor,
        accentColor,
        logoDataUrl,
        whatsappNumber: whatsappDigits,
        whatsappPrefill: whatsappPrefill.trim(),
        includeWhatsappCta,
        phoneNumber: phoneNumber.trim(),
        includeCallCta,
        websiteUrl: websiteUrl.trim(),
      });
      setSaveMessage(
        'Business profile saved. Ready for Stage 2 AI post & image generation.'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save business profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Business Profile &amp; Brand Kit
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Connected Page: {activePage.pageName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">ID {activePage.pageId}</span>
            {initialProfile?.updatedAt && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Last saved {new Date(initialProfile.updatedAt).toLocaleString()}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 space-y-6 rounded-xl border border-slate-200 bg-white p-6"
        >
          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              {errorMessage}
            </div>
          )}

          {saveMessage && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
              <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>{saveMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="biz-name" className="block text-xs font-semibold text-slate-700">
                Business Name *
              </label>
              <input
                id="biz-name"
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g., Lahore Artisan Bakery"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="biz-products" className="block text-xs font-semibold text-slate-700">
                Products or Services *
              </label>
              <textarea
                id="biz-products"
                rows={3}
                required
                value={productsServices}
                onChange={(e) => setProductsServices(e.target.value)}
                placeholder="What do you sell? Mention best-sellers, pricing style, or delivery options."
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="biz-audience" className="block text-xs font-semibold text-slate-700">
                Target Audience *
              </label>
              <input
                id="biz-audience"
                type="text"
                required
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="e.g., Families & office teams"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="biz-location" className="block text-xs font-semibold text-slate-700">
                City / Country *
              </label>
              <input
                id="biz-location"
                type="text"
                required
                value={cityCountry}
                onChange={(e) => setCityCountry(e.target.value)}
                placeholder="e.g., Lahore, Pakistan"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="biz-language" className="block text-xs font-semibold text-slate-700">
                Post Language
              </label>
              <select
                id="biz-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="biz-tone" className="block text-xs font-semibold text-slate-700">
                Writing Tone
              </label>
              <select
                id="biz-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {TONES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="biz-offers" className="block text-xs font-semibold text-slate-700">
                Current Offers or Promotions
              </label>
              <input
                id="biz-offers"
                type="text"
                value={offers}
                onChange={(e) => setOffers(e.target.value)}
                placeholder="e.g., Flat 15% off weekend family boxes · Free delivery over Rs. 2,500"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="biz-hashtags" className="block text-xs font-semibold text-slate-700">
                Default Hashtags
              </label>
              <input
                id="biz-hashtags"
                type="text"
                value={defaultHashtags}
                onChange={(e) => setDefaultHashtags(e.target.value)}
                placeholder="e.g., #LahoreFoodies #FreshlyBaked #LocalBusiness"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Brand Visuals */}
          <div className="border-t border-slate-200 pt-5 space-y-4">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Brand Colors &amp; Logo (for post image templates)
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="primary-color" className="block text-xs font-medium text-slate-700">
                  Primary Color
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-slate-300 px-2.5 py-1.5">
                  <input
                    id="primary-color"
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    aria-label="Primary hex color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-full font-mono text-xs text-slate-800 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="accent-color" className="block text-xs font-medium text-slate-700">
                  Accent Color
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-slate-300 px-2.5 py-1.5">
                  <input
                    id="accent-color"
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    aria-label="Accent hex color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-full font-mono text-xs text-slate-800 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700">Business Logo</span>
                <div className="mt-1.5 flex items-center gap-2">
                  <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 min-h-[40px]">
                    <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{logoDataUrl ? 'Replace' : 'Upload Logo'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleLogoUpload}
                      className="sr-only"
                    />
                  </label>
                  {logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setLogoDataUrl(null)}
                      title="Remove logo"
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-red-50 hover:text-red-700 min-h-[40px] min-w-[40px]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Call-to-Action Defaults */}
          <div className="border-t border-slate-200 pt-5 space-y-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Call-to-Action Links (Organic Posts)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Native &ldquo;Send WhatsApp Message&rdquo; buttons are restricted to paid Facebook
                Ads. PostPilot adds a clickable <code className="font-mono">wa.me</code> order link
                and optional Call Us line directly to your organic post text.
              </p>
            </div>

            <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <MessageCircle className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  Append &ldquo;Order on WhatsApp&rdquo; (wa.me link)
                </span>
                <input
                  type="checkbox"
                  checked={includeWhatsappCta}
                  onChange={(e) => setIncludeWhatsappCta(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
              </label>

              {includeWhatsappCta && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="wa-number"
                      className="block text-xs font-medium text-slate-700"
                    >
                      WhatsApp Number (with country code)
                    </label>
                    <input
                      id="wa-number"
                      type="text"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="e.g., 923001234567"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="wa-prefill"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Prefilled Customer Message
                    </label>
                    <input
                      id="wa-prefill"
                      type="text"
                      value={whatsappPrefill}
                      onChange={(e) => setWhatsappPrefill(e.target.value)}
                      placeholder="Hi! I want to order from your Facebook post."
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <Phone className="h-3.5 w-3.5 text-slate-700" aria-hidden="true" />
                    Include &ldquo;Call us&rdquo; line
                  </span>
                  <input
                    type="checkbox"
                    checked={includeCallCta}
                    onChange={(e) => setIncludeCallCta(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                </label>
                {includeCallCta && (
                  <input
                    type="text"
                    aria-label="Phone number"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="e.g., +92 300 1234567"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                )}
              </div>

              <div>
                <label htmlFor="biz-website" className="block text-xs font-semibold text-slate-700">
                  Optional Website or Menu Link
                </label>
                <input
                  id="biz-website"
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://yourbusiness.com"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end border-t border-slate-200 pt-5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 min-h-[44px]"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? 'Saving Profile...' : 'Save Business Profile'}
            </button>
          </div>
        </form>

        {/* Right: Live Branded Post Preview */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Live Brand &amp; Post Preview
            </h2>
            <span className="text-xs text-slate-500">{language}</span>
          </div>

          {/* Facebook Page Post Header */}
          <div className="flex items-center gap-3">
            {logoDataUrl ? (
              <img
                src={logoDataUrl}
                alt="Uploaded brand logo"
                className="h-10 w-10 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div
                className="flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: primaryColor }}
              >
                {(businessName || activePage.pageName).slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {activePage.pageName}
              </div>
              <div className="text-xs text-slate-500">
                Organic Page Post · {tone}
              </div>
            </div>
          </div>

          {/* Caption Preview */}
          <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-slate-800 bg-slate-50 rounded-lg border border-slate-200 p-3.5">
            {sampleCaption}
          </pre>

          {/* Brand Template Overlay Preview */}
          <div
            className="relative overflow-hidden rounded-lg border border-slate-200 aspect-[4/3] flex flex-col justify-between p-5 text-white"
            style={{
              background: `linear-gradient(135deg, ${primaryColor} 0%, ${accentColor} 100%)`,
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {logoDataUrl && (
                  <img
                    src={logoDataUrl}
                    alt="Brand mark"
                    className="h-9 w-9 rounded-md bg-white/95 p-1 object-contain shrink-0"
                  />
                )}
                <span className="font-display text-sm font-bold tracking-tight truncate">
                  {businessName || activePage.pageName}
                </span>
              </div>
              {cityCountry.trim() && (
                <span className="text-[11px] font-medium text-white/85 shrink-0">
                  {cityCountry.trim()}
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="font-display text-lg font-bold leading-snug">
                {offers.trim() ||
                  productsServices.trim().slice(0, 68) ||
                  'Your AI Post Headline & Offer'}
              </div>
              <div className="text-xs text-white/85">
                {waMeLink
                  ? 'Order on WhatsApp · Link in caption'
                  : 'Organic Branded Image Overlay Preview'}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={handleCopySample}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 min-h-[40px]"
            >
              {copiedPreview ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  Copied for Personal Profile Sharing
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy Post Text for Personal Profile
                </>
              )}
            </button>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Facebook restricts auto-posting to managed Pages only. Use this helper whenever you
              want to paste a post manually onto your personal profile.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
