import { GoogleGenAI, Type } from '@google/genai';
import type {
  BusinessProfile,
  CtaOption,
  ImageSize,
  ImageStyle,
  PostPurpose,
  PostTone,
} from '../shared/types.ts';
import { config, isGeminiConfigured } from './config.ts';

export interface GeneratedPostResult {
  headline: string;
  caption: string;
  productDescription: string;
  marketingMessage: string;
  hashtags: string[];
  contactInfo: string;
  callToAction: string;
  visualPrompt: string;
}

function getGeminiClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add your free Google AI Studio key in Settings > Secrets to generate AI posts.'
    );
  }
  return new GoogleGenAI({
    apiKey: config.geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildContactLine(profile: BusinessProfile, includeContactInfo: boolean): string {
  if (!includeContactInfo) return '';
  const parts: string[] = [];
  if (profile.businessContactNumber.trim()) {
    parts.push(`Call/WhatsApp: ${profile.businessContactNumber.trim()}`);
  }
  if (profile.websiteUrl.trim()) {
    parts.push(`Visit: ${profile.websiteUrl.trim()}`);
  }
  if (profile.businessAddress.trim()) {
    parts.push(`Location: ${profile.businessAddress.trim()}`);
  }
  return parts.join(' · ');
}

function buildCtaLine(ctaOption: CtaOption, profile: BusinessProfile): string {
  if (ctaOption === 'None') return '';
  const cleanDigits = (profile.whatsappNumber || profile.businessContactNumber).replace(/[^\d]/g, '');
  const site = profile.websiteUrl.trim();

  switch (ctaOption) {
    case 'Send Message':
      return cleanDigits.length >= 8
        ? `Send Message on WhatsApp: https://wa.me/${cleanDigits}?text=${encodeURIComponent(
            profile.whatsappPrefill || `Hi ${profile.businessName}, I saw your Facebook post!`
          )}`
        : `Send us a message on our Facebook Page (${profile.businessName}) to get started.`;
    case 'Call Now':
      return profile.businessContactNumber.trim()
        ? `Call Now: ${profile.businessContactNumber.trim()}`
        : `Call Now to speak with ${profile.businessName}.`;
    case 'Shop Now':
      return site
        ? `Shop Now: ${site}`
        : cleanDigits.length >= 8
        ? `Shop Now on WhatsApp: https://wa.me/${cleanDigits}`
        : `Shop Now — message ${profile.businessName} to order.`;
    case 'Book Now':
      return site
        ? `Book Now: ${site}`
        : profile.businessContactNumber.trim()
        ? `Book Now — Call or WhatsApp ${profile.businessContactNumber.trim()}`
        : `Book Now with ${profile.businessName}.`;
    case 'Sign Up':
      return site ? `Sign Up today: ${site}` : `Sign Up with ${profile.businessName} today.`;
    case 'Contact Us':
      return profile.businessContactNumber.trim()
        ? `Contact Us: ${profile.businessContactNumber.trim()}${site ? ` · ${site}` : ''}`
        : site
        ? `Contact Us: ${site}`
        : `Contact ${profile.businessName} via Page inbox.`;
    case 'Learn More':
    default:
      return site
        ? `Learn More: ${site}`
        : profile.businessContactNumber.trim()
        ? `Learn More — reach us at ${profile.businessContactNumber.trim()}`
        : `Learn More by messaging ${profile.businessName}.`;
  }
}

export async function generateBusinessPost(input: {
  profile: BusinessProfile;
  purpose: PostPurpose;
  language: string;
  tone: PostTone;
  customFocus: string;
  ctaOption: CtaOption;
  includeContactInfo: boolean;
}): Promise<GeneratedPostResult> {
  const ai = getGeminiClient();
  const { profile, purpose, language, tone, customFocus, ctaOption, includeContactInfo } = input;

  const systemInstruction = [
    'You are a senior Facebook social media copywriter for small and mid-sized businesses.',
    'Write authentic, high-converting organic Facebook Page marketing posts tailored strictly to the provided business details.',
    'Do NOT invent fake discounts, addresses, phone numbers, or URLs that were not provided.',
    'If the requested language is Roman Urdu, write natural, conversational Pakistani Roman Urdu (e.g., "Aaj hi order karein", "Behtareen quality").',
    'If the requested language is Urdu, write clean natural Urdu script.',
    'Keep the copy crisp, scannable, and suited for an organic Facebook business Page post (no video references).',
  ].join(' ');

  const prompt = `Create a complete Facebook business post in JSON format.

Business Name: ${profile.businessName}
Category: ${profile.businessCategory}
Description: ${profile.businessDescription}
Products / Services: ${profile.productsServices}
Target Audience: ${profile.targetAudience}
Location: ${profile.cityCountry}
Contact Number: ${profile.businessContactNumber}
Website: ${profile.websiteUrl || 'Not provided'}
Address: ${profile.businessAddress || 'Not provided'}
Current Offers: ${profile.offers || 'None specified'}
Default Hashtags: ${profile.defaultHashtags || 'Generate relevant ones'}

Post Purpose: ${purpose}
Language: ${language}
Tone: ${tone}
Call-to-Action Choice: ${ctaOption}
${customFocus ? `Specific Focus / Angle: ${customFocus}` : ''}

Return:
- headline: Short, punchy marketing headline (max 10 words) suitable for both the post opening and an image banner.
- caption: Engaging 2-3 sentence hook + main Facebook body copy in ${language} with ${tone} tone.
- productDescription: 1-2 clear sentences highlighting the specific product/service value.
- marketingMessage: A crisp 1-line marketing takeaway or value proposition (max 14 words) suitable for a promotional graphic.
- hashtags: 4 to 7 relevant hashtags (each starting with #).
- visualPrompt: A concise English scene description (no text in image) for a clean commercial background photo representing this business and post purpose.`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            caption: { type: Type.STRING },
            productDescription: { type: Type.STRING },
            marketingMessage: { type: Type.STRING },
            hashtags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            visualPrompt: { type: Type.STRING },
          },
          required: [
            'headline',
            'caption',
            'productDescription',
            'marketingMessage',
            'hashtags',
            'visualPrompt',
          ],
        },
      },
    });

    const raw = (response.text || '').trim();
    if (!raw) {
      throw new Error('Gemini returned an empty response. Please try again.');
    }

    const parsed = JSON.parse(raw) as {
      headline: string;
      caption: string;
      productDescription: string;
      marketingMessage: string;
      hashtags: string[];
      visualPrompt: string;
    };

    const hashtags = (Array.isArray(parsed.hashtags) ? parsed.hashtags : [])
      .map((tag) => (tag.startsWith('#') ? tag : `#${tag.replace(/^#+/, '')}`))
      .slice(0, 8);

    return {
      headline: parsed.headline.trim(),
      caption: parsed.caption.trim(),
      productDescription: parsed.productDescription.trim(),
      marketingMessage: parsed.marketingMessage.trim(),
      hashtags,
      contactInfo: buildContactLine(profile, includeContactInfo),
      callToAction: buildCtaLine(ctaOption, profile),
      visualPrompt: parsed.visualPrompt.trim(),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gemini AI generation failed.';
    if (message.includes('API_KEY_INVALID') || message.includes('403') || message.includes('400')) {
      throw new Error(
        'Gemini API key was rejected. Check GEMINI_API_KEY in Settings > Secrets.'
      );
    }
    if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
      throw new Error(
        'Gemini free-tier rate limit reached. Please wait a few seconds and try regenerating.'
      );
    }
    throw new Error(message);
  }
}

function sizeToDimensions(size: ImageSize): { width: number; height: number } {
  switch (size) {
    case '1080x1350':
      return { width: 1080, height: 1350 };
    case '1200x630':
      return { width: 1200, height: 630 };
    case '1080x1080':
    default:
      return { width: 1080, height: 1080 };
  }
}

// Free, open-source background image generation (Hugging Face free inference if token provided,
// otherwise Pollinations free endpoint). Returns honest availability if rate-limited or unreachable.
export async function generateFreeBackgroundImage(input: {
  prompt: string;
  size: ImageSize;
  style: ImageStyle;
}): Promise<
  | { available: true; provider: string; dataUrl: string }
  | { available: false; reason: string }
> {
  const { width, height } = sizeToDimensions(input.size);
  const fullPrompt = `${input.prompt}, ${input.style} commercial photography aesthetic, clean composition, studio lighting, high resolution, no text, no watermark`;

  // 1. Try Hugging Face free inference if user configured HF_API_TOKEN
  if (config.hfApiToken) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18_000);
    try {
      const hfRes = await fetch(
        'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.hfApiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            inputs: fullPrompt,
            parameters: { width: Math.min(width, 1024), height: Math.min(height, 1024) },
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timer);

      if (hfRes.ok) {
        const contentType = hfRes.headers.get('content-type') || 'image/jpeg';
        if (contentType.startsWith('image/')) {
          const arrBuf = await hfRes.arrayBuffer();
          const b64 = Buffer.from(arrBuf).toString('base64');
          return {
            available: true,
            provider: 'Hugging Face Free Inference (FLUX.1-schnell)',
            dataUrl: `data:${contentType};base64,${b64}`,
          };
        }
      }
    } catch {
      clearTimeout(timer);
    }
  }

  // 2. Try Pollinations free open-access endpoint
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 16_000);
  try {
    const seed = Math.floor(Math.random() * 1_000_000);
    const pollUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
      fullPrompt
    )}?width=${width}&height=${height}&nologo=true&seed=${seed}`;
    const res = await fetch(pollUrl, {
      headers: { Accept: 'image/*' },
      signal: controller.signal,
    });
    clearTimeout(timer);

    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.startsWith('image/')) {
      const arrBuf = await res.arrayBuffer();
      if (arrBuf.byteLength > 2048) {
        const b64 = Buffer.from(arrBuf).toString('base64');
        return {
          available: true,
          provider: 'Pollinations Free AI Image',
          dataUrl: `data:${contentType.split(';')[0]};base64,${b64}`,
        };
      }
    }

    return {
      available: false,
      reason: `Free external AI image service returned HTTP ${res.status}. You can use the Studio Vector Canvas or upload your own product photo instead.`,
    };
  } catch (err) {
    clearTimeout(timer);
    return {
      available: false,
      reason:
        err instanceof Error && err.name === 'AbortError'
          ? 'Free external AI image service timed out. Use Studio Vector Canvas or upload your product photo.'
          : 'Free external AI image service is currently unreachable. Use Studio Vector Canvas or upload your product photo.',
    };
  }
}
