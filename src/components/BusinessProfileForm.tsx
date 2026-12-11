import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, ImagePlus, Save, Trash2 } from 'lucide-react';
import type { BusinessProfile, FacebookPagePublic } from '../../shared/types';

interface BusinessProfileFormProps {
  activePage: FacebookPagePublic | null;
  initialProfile: BusinessProfile | null;
  isFirstTimeSetup: boolean;
  onSave: (
    payload: Omit<BusinessProfile, 'id' | 'userId' | 'updatedAt'>
  ) => Promise<BusinessProfile>;
  onGoToGenerator: () => void;
}

const LANGUAGES = [
  'English',
  'Urdu',
  'Roman Urdu',
  'English + Roman Urdu',
  'Arabic',
  'Spanish',
  'French',
];

const CATEGORIES = [
  'Retail & E-Commerce',
  'Restaurant, Cafe & Bakery',
  'Clothing & Fashion',
  'Beauty, Salon & Wellness',
  'Real Estate & Property',
  'Technology & Software',
  'Healthcare & Clinic',
  'Education & Coaching',
  'Home Services & Repair',
  'Professional & Agency Services',
];

const TONES = [
  'Professional',
  'Friendly',
  'Luxury',
  'Promotional',
  'Creative',
  'Informative',
];

export const BusinessProfileForm: React.FC<BusinessProfileFormProps> = ({
  activePage,
  initialProfile,
  isFirstTimeSetup,
  onSave,
  onGoToGenerator,
}) => {
  const [businessName, setBusinessName] = useState(
    initialProfile?.businessName || activePage?.pageName || ''
  );
  const [businessCategory, setBusinessCategory] = useState(
    initialProfile?.businessCategory || activePage?.category || 'Retail & E-Commerce'
  );
  const [businessDescription, setBusinessDescription] = useState(
    initialProfile?.businessDescription || ''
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
  const [businessContactNumber, setBusinessContactNumber] = useState(
    initialProfile?.businessContactNumber || ''
  );
  const [websiteUrl, setWebsiteUrl] = useState(
    initialProfile?.websiteUrl || ''
  );
  const [businessAddress, setBusinessAddress] = useState(
    initialProfile?.businessAddress || ''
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
  const [language, setLanguage] = useState(
    initialProfile?.language || 'English'
  );
  const [businessFacebookPage, setBusinessFacebookPage] = useState(
    initialProfile?.businessFacebookPage || activePage?.pageName || ''
  );
  const [tone, setTone] = useState(initialProfile?.tone || 'Professional');
  const [offers, setOffers] = useState(initialProfile?.offers || '');
  const [defaultHashtags, setDefaultHashtags] = useState(
    initialProfile?.defaultHashtags || ''
  );

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialProfile) {
      setBusinessName(initialProfile.businessName);
      setBusinessCategory(initialProfile.businessCategory || 'Retail & E-Commerce');
      setBusinessDescription(initialProfile.businessDescription || '');
      setProductsServices(initialProfile.productsServices || '');
      setTargetAudience(initialProfile.targetAudience || '');
      setCityCountry(initialProfile.cityCountry || '');
      setBusinessContactNumber(initialProfile.businessContactNumber || '');
      setWebsiteUrl(initialProfile.websiteUrl || '');
      setBusinessAddress(initialProfile.businessAddress || '');
      setPrimaryColor(initialProfile.primaryColor || '#1D4ED8');
      setAccentColor(initialProfile.accentColor || '#0F172A');
      setLogoDataUrl(initialProfile.logoDataUrl || null);
      setLanguage(initialProfile.language || 'English');
      setBusinessFacebookPage(
        initialProfile.businessFacebookPage || activePage?.pageName || ''
      );
      setTone(initialProfile.tone || 'Professional');
      setOffers(initialProfile.offers || '');
      setDefaultHashtags(initialProfile.defaultHashtags || '');
    } else if (activePage) {
      setBusinessFacebookPage((prev) => prev || activePage.pageName);
      setBusinessName((prev) => prev || activePage.pageName);
    }
  }, [initialProfile, activePage]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);

    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
    if (!allowed.includes(file.type)) {
      setErrorMessage('Please upload a PNG, JPG, WebP, or SVG logo file.');
      return;
    }
    if (file.size > 1_100_000) {
      setErrorMessage('Logo file must be smaller than 1.1 MB.');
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSaveMessage(null);
    setSaving(true);

    try {
      const cleanDigits = businessContactNumber.replace(/[^\d]/g, '');
      await onSave({
        pageId: activePage?.pageId ?? null,
        businessName: businessName.trim(),
        businessCategory: businessCategory.trim(),
        businessDescription: businessDescription.trim(),
        productsServices: productsServices.trim(),
        targetAudience: targetAudience.trim(),
        cityCountry: cityCountry.trim(),
        businessContactNumber: businessContactNumber.trim(),
        websiteUrl: websiteUrl.trim(),
        businessAddress: businessAddress.trim(),
        primaryColor,
        accentColor,
        logoDataUrl,
        language,
        businessFacebookPage: businessFacebookPage.trim(),
        tone,
        offers: offers.trim(),
        defaultHashtags: defaultHashtags.trim(),
        whatsappNumber: cleanDigits,
        whatsappPrefill: `Hi ${businessName.trim()}, I saw your Facebook post and would like more details.`,
        includeWhatsappCta: cleanDigits.length >= 8,
      });
      setSaveMessage('Business information saved to your workspace.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save business information.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-medium text-blue-700">
            {isFirstTimeSetup ? 'First-Time Business Setup' : 'Business Profile'}
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            Business Information &amp; Brand Identity
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Generate Professional Business Posts with AI tailored to your actual products,
            audience, language, and visual brand. You can update these details anytime.
          </p>
        </div>

        {initialProfile && (
          <button
            type="button"
            onClick={onGoToGenerator}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 min-h-[40px]"
          >
            Open AI Post Generator
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 space-y-6 rounded-xl border border-slate-200 bg-white p-6"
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
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
              <span className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                {saveMessage}
              </span>
              <button
                type="button"
                onClick={onGoToGenerator}
                className="font-semibold text-emerald-900 underline hover:no-underline"
              >
                Generate your first post →
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* 1. Business Name */}
            <div>
              <label htmlFor="biz-name" className="block text-xs font-semibold text-slate-700">
                1. Business Name *
              </label>
              <input
                id="biz-name"
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g., Zaytoon Kitchen & Roastery"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {/* 2. Business Category */}
            <div>
              <label htmlFor="biz-category" className="block text-xs font-semibold text-slate-700">
                2. Business Category *
              </label>
              <select
                id="biz-category"
                value={businessCategory}
                onChange={(e) => setBusinessCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Business Description */}
            <div className="sm:col-span-2">
              <label htmlFor="biz-desc" className="block text-xs font-semibold text-slate-700">
                3. Business Description *
              </label>
              <textarea
                id="biz-desc"
                rows={3}
                required
                value={businessDescription}
                onChange={(e) => setBusinessDescription(e.target.value)}
                placeholder="Briefly describe what your business does, what makes it unique, and why customers trust you."
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {/* 4. Products or Services */}
            <div className="sm:col-span-2">
              <label htmlFor="biz-products" className="block text-xs font-semibold text-slate-700">
                4. Products or Services *
              </label>
              <textarea
                id="biz-products"
                rows={2}
                required
                value={productsServices}
                onChange={(e) => setProductsServices(e.target.value)}
                placeholder="List your main products, packages, or services (e.g., Fresh sourdough loaves, weekend pastry boxes, corporate catering)."
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {/* 5. Target Audience */}
            <div>
              <label htmlFor="biz-audience" className="block text-xs font-semibold text-slate-700">
                5. Target Audience *
              </label>
              <input
                id="biz-audience"
                type="text"
                required
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="e.g., Families, young professionals, office teams"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {/* 6. Country and City */}
            <div>
              <label htmlFor="biz-location" className="block text-xs font-semibold text-slate-700">
                6. Country and City *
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

            {/* 7. Business Contact Number */}
            <div>
              <label htmlFor="biz-contact" className="block text-xs font-semibold text-slate-700">
                7. Business Contact Number *
              </label>
              <input
                id="biz-contact"
                type="text"
                required
                value={businessContactNumber}
                onChange={(e) => setBusinessContactNumber(e.target.value)}
                placeholder="e.g., +92 300 1234567"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {/* 8. Website URL (optional) */}
            <div>
              <label htmlFor="biz-website" className="block text-xs font-semibold text-slate-700">
                8. Website URL (optional)
              </label>
              <input
                id="biz-website"
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://yourbusiness.com"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {/* 9. Business Address (optional) */}
            <div>
              <label htmlFor="biz-address" className="block text-xs font-semibold text-slate-700">
                9. Business Address (optional)
              </label>
              <input
                id="biz-address"
                type="text"
                value={businessAddress}
                onChange={(e) => setBusinessAddress(e.target.value)}
                placeholder="e.g., 24-B MM Alam Road, Gulberg III"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {/* 12. Preferred Language */}
            <div>
              <label htmlFor="biz-language" className="block text-xs font-semibold text-slate-700">
                12. Preferred Language *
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

            {/* 13. Business Facebook Page (optional) */}
            <div>
              <label htmlFor="biz-fb-page" className="block text-xs font-semibold text-slate-700">
                13. Business Facebook Page (optional)
              </label>
              <input
                id="biz-fb-page"
                type="text"
                value={businessFacebookPage}
                onChange={(e) => setBusinessFacebookPage(e.target.value)}
                placeholder={activePage ? activePage.pageName : 'Page name or facebook.com/yourpage'}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {/* Default Tone */}
            <div>
              <label htmlFor="biz-tone" className="block text-xs font-semibold text-slate-700">
                Default Post Tone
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

            {/* Optional Offers & Hashtags */}
            <div>
              <label htmlFor="biz-offers" className="block text-xs font-semibold text-slate-700">
                Active Offers / Discounts (optional)
              </label>
              <input
                id="biz-offers"
                type="text"
                value={offers}
                onChange={(e) => setOffers(e.target.value)}
                placeholder="e.g., 15% off first order · Free city delivery"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="biz-hashtags" className="block text-xs font-semibold text-slate-700">
                Brand Hashtags (optional)
              </label>
              <input
                id="biz-hashtags"
                type="text"
                value={defaultHashtags}
                onChange={(e) => setDefaultHashtags(e.target.value)}
                placeholder="#YourBrand #CityBusiness"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* 10. Brand Colors & 11. Logo Upload */}
          <div className="border-t border-slate-200 pt-5 space-y-4">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              10. Brand Colors &amp; 11. Logo Upload (optional)
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="primary-color" className="block text-xs font-medium text-slate-700">
                  Primary Brand Color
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
                    <span>{logoDataUrl ? 'Replace Logo' : 'Upload Logo'}</span>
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

          <div className="flex items-center justify-end border-t border-slate-200 pt-5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 min-h-[44px]"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? 'Saving Business Info...' : 'Save Business Information'}
            </button>
          </div>
        </form>

        {/* Right: Brand Identity Preview */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Brand Identity Preview
            </h2>
            <span className="text-xs text-slate-500">{language}</span>
          </div>

          <div
            className="overflow-hidden rounded-lg border border-slate-200 aspect-square flex flex-col justify-between p-5 text-white"
            style={{
              background: `linear-gradient(145deg, ${primaryColor} 0%, ${accentColor} 100%)`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {logoDataUrl ? (
                  <img
                    src={logoDataUrl}
                    alt="Brand logo"
                    className="h-10 w-10 rounded-md bg-white/95 p-1 object-contain shrink-0"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white/20 font-display text-sm font-bold">
                    {(businessName || 'AI').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <span className="font-display text-sm font-bold truncate">
                  {businessName || 'Your Business Name'}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-white/80">
                {businessCategory || 'Business Category'}
              </div>
              <div className="font-display text-xl font-bold leading-snug">
                {offers.trim() ||
                  productsServices.trim().slice(0, 64) ||
                  'Your Commercial Marketing Headline'}
              </div>
              <div className="text-xs text-white/85">
                {[cityCountry.trim(), businessContactNumber.trim()].filter(Boolean).join(' · ') ||
                  'Location & Contact'}
              </div>
            </div>
          </div>

          <div className="space-y-1.5 text-xs text-slate-600">
            <div className="font-semibold text-slate-800">Used across AI Studio:</div>
            <p>
              Saved details automatically personalize every AI caption, hashtag set, contact line,
              and commercial graphic layout.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
};
