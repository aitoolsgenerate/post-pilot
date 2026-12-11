import crypto from 'node:crypto';
import dotenv from 'dotenv';

dotenv.config();

const fallbackSessionSecret = crypto.randomBytes(32);
const fallbackEncryptionKey = crypto.randomBytes(32);

function resolveEncryptionKey(): Buffer {
  const raw = process.env.TOKEN_ENCRYPTION_KEY?.trim();
  if (!raw) {
    return fallbackEncryptionKey;
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

function resolveSessionSecret(): Buffer {
  const raw = process.env.SESSION_SECRET?.trim();
  if (!raw) {
    return fallbackSessionSecret;
  }
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

export const config = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  appUrl: (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
    ? process.env.APP_URL
    : 'http://localhost:3000').replace(/\/+$/, ''),
  facebookAppId: process.env.FACEBOOK_APP_ID?.trim() || '',
  facebookAppSecret: process.env.FACEBOOK_APP_SECRET?.trim() || '',
  facebookGraphVersion: process.env.FACEBOOK_GRAPH_VERSION?.trim() || 'v21.0',
  geminiApiKey:
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
      ? process.env.GEMINI_API_KEY.trim()
      : '',
  hfApiToken: process.env.HF_API_TOKEN?.trim() || '',
  supabaseUrl: process.env.SUPABASE_URL?.trim() || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '',
  adminEmails: (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  encryptionKey: resolveEncryptionKey(),
  hasExplicitEncryptionKey: Boolean(process.env.TOKEN_ENCRYPTION_KEY?.trim()),
  sessionSecret: resolveSessionSecret(),
  requiredFacebookScopes: [
    'pages_show_list',
    'pages_manage_posts',
    'pages_read_engagement',
    'public_profile',
  ],
};

export function isFacebookConfigured(): boolean {
  return Boolean(config.facebookAppId && config.facebookAppSecret);
}

export function isGeminiConfigured(): boolean {
  return Boolean(config.geminiApiKey);
}

export function isSupabaseConfigured(): boolean {
  return Boolean(config.supabaseUrl && config.supabaseServiceRoleKey);
}
