-- AI Business Post Studio — Supabase Postgres Schema (Free Tier Compatible)
-- Enables Row-Level Security (RLS) on every table.
-- Facebook Page Access Tokens are encrypted AES-256-GCM and accessible ONLY via server-side service_role.

create extension if not exists "pgcrypto";

-- 1. Users
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_uid uuid unique,
  facebook_user_id text unique,
  email text,
  name text not null,
  avatar_url text,
  auth_mode text not null default 'facebook_oauth' check (auth_mode in ('facebook_oauth', 'tester_token', 'sandbox')),
  role text not null default 'user' check (role in ('user', 'admin')),
  is_disabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users enable row level security;

create policy "Users view own profile"
  on public.users for select
  using (auth.uid() = auth_uid);

-- 2. Connected Facebook Pages (tokens encrypted server-side)
create table if not exists public.facebook_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  page_id text not null,
  page_name text not null,
  category text,
  picture_url text,
  encrypted_access_token text not null,
  token_iv text not null,
  token_auth_tag text not null,
  token_expires_at timestamptz,
  scopes text[] not null default array[]::text[],
  status text not null default 'connected' check (status in ('connected', 'expired', 'disconnected', 'sandbox')),
  is_active boolean not null default false,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, page_id)
);

alter table public.facebook_pages enable row level security;

create policy "Service role manages facebook_pages"
  on public.facebook_pages
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- 3. Business Setup Profiles (one primary profile per user, optionally linked to a Page)
create table if not exists public.business_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  page_id text,
  business_name text not null,
  business_category text not null default '',
  business_description text not null default '',
  products_services text not null,
  target_audience text not null,
  city_country text not null,
  business_contact_number text not null default '',
  website_url text not null default '',
  business_address text not null default '',
  primary_color text not null default '#1D4ED8',
  accent_color text not null default '#0F172A',
  logo_data_url text,
  language text not null default 'English',
  business_facebook_page text not null default '',
  tone text not null default 'Professional',
  offers text not null default '',
  default_hashtags text not null default '',
  whatsapp_number text not null default '',
  whatsapp_prefill text not null default 'Hi! I saw your Facebook post and would like to connect.',
  include_whatsapp_cta boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.business_profiles enable row level security;

create policy "Users manage own business profiles"
  on public.business_profiles
  using (exists (select 1 from public.users u where u.id = business_profiles.user_id and u.auth_uid = auth.uid()))
  with check (exists (select 1 from public.users u where u.id = business_profiles.user_id and u.auth_uid = auth.uid()));

-- 4. AI Post Drafts
create table if not exists public.post_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  page_id text,
  purpose text not null,
  language text not null,
  tone text not null,
  headline text not null,
  caption text not null,
  product_description text not null default '',
  marketing_message text not null default '',
  hashtags text[] not null default array[]::text[],
  contact_info text not null default '',
  call_to_action text not null default '',
  cta_option text not null default 'Learn More',
  visual_prompt text not null default '',
  full_text text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.post_drafts enable row level security;

create policy "Users manage own post drafts"
  on public.post_drafts
  using (exists (select 1 from public.users u where u.id = post_drafts.user_id and u.auth_uid = auth.uid()))
  with check (exists (select 1 from public.users u where u.id = post_drafts.user_id and u.auth_uid = auth.uid()));

-- 5. Generated & Saved Marketing Images
create table if not exists public.generated_images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  size text not null check (size in ('1080x1080', '1080x1350', '1200x630')),
  style text not null,
  source text not null,
  data_url text not null,
  headline text not null default '',
  marketing_message text not null default '',
  created_at timestamptz not null default now()
);

alter table public.generated_images enable row level security;

create policy "Users manage own generated images"
  on public.generated_images
  using (exists (select 1 from public.users u where u.id = generated_images.user_id and u.auth_uid = auth.uid()))
  with check (exists (select 1 from public.users u where u.id = generated_images.user_id and u.auth_uid = auth.uid()));

-- 6. Facebook Publishing History
create table if not exists public.publish_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  page_id text not null,
  page_name text not null,
  draft_id uuid references public.post_drafts(id) on delete set null,
  image_id uuid references public.generated_images(id) on delete set null,
  caption text not null,
  cta_option text not null default 'None',
  cta_url text not null default '',
  status text not null check (status in ('ready', 'publishing', 'published', 'failed')),
  facebook_post_id text,
  error_message text,
  created_at timestamptz not null default now(),
  published_at timestamptz
);

alter table public.publish_history enable row level security;

create policy "Users view own publish history"
  on public.publish_history for select
  using (exists (select 1 from public.users u where u.id = publish_history.user_id and u.auth_uid = auth.uid()));

-- 7. Ephemeral OAuth States (server-only)
create table if not exists public.oauth_states (
  state text primary key,
  redirect_uri text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.oauth_states enable row level security;

create policy "Service role only on oauth_states"
  on public.oauth_states
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');
