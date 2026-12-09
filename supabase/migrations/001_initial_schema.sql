-- PostPilot Supabase Postgres Schema (Free Tier Compatible)
-- Enables Row-Level Security (RLS) on every table.
-- Facebook Page Access Tokens are stored AES-256-GCM encrypted and readable ONLY via server-side service_role.

create extension if not exists "pgcrypto";

-- 1. Users table
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  auth_uid uuid unique, -- Optional link to Supabase auth.users.id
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

create policy "Users can view own profile"
  on public.users for select
  using (auth.uid() = auth_uid);

create policy "Users can update own profile name"
  on public.users for update
  using (auth.uid() = auth_uid)
  with check (auth.uid() = auth_uid);

-- 2. Connected Facebook Pages (tokens encrypted server-side)
-- NOTE: No public/authenticated SELECT policy is granted on encrypted_access_token columns;
-- server routes / Edge Functions use service_role and return only safe metadata to clients.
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

-- Deny direct client reads of token table; all reads go through server API / Edge Functions.
create policy "Service role manages facebook_pages"
  on public.facebook_pages
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');

-- 3. Business Profiles
create table if not exists public.business_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  page_id text not null,
  business_name text not null,
  products_services text not null,
  target_audience text not null,
  city_country text not null,
  language text not null default 'English',
  tone text not null default 'Friendly & Warm',
  offers text not null default '',
  default_hashtags text not null default '',
  primary_color text not null default '#1D4ED8',
  accent_color text not null default '#0F172A',
  logo_data_url text,
  whatsapp_number text not null default '',
  whatsapp_prefill text not null default 'Hi! I saw your Facebook post and would like to order.',
  include_whatsapp_cta boolean not null default true,
  phone_number text not null default '',
  include_call_cta boolean not null default false,
  website_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, page_id)
);

alter table public.business_profiles enable row level security;

create policy "Users manage own business profiles"
  on public.business_profiles
  using (exists (select 1 from public.users u where u.id = business_profiles.user_id and u.auth_uid = auth.uid()))
  with check (exists (select 1 from public.users u where u.id = business_profiles.user_id and u.auth_uid = auth.uid()));

-- 4. Subscriptions & Usage Quotas
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  plan_id text not null default 'trial' check (plan_id in ('trial', 'basic', 'pro')),
  status text not null default 'active' check (status in ('active', 'past_due', 'cancelled', 'expired')),
  provider text not null default 'lemonsqueezy',
  provider_customer_id text,
  provider_subscription_id text,
  cancel_url text,
  current_period_end timestamptz,
  posts_used_this_month integer not null default 0,
  usage_reset_at timestamptz not null default (date_trunc('month', now()) + interval '1 month'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

create policy "Users can view own subscription"
  on public.subscriptions for select
  using (exists (select 1 from public.users u where u.id = subscriptions.user_id and u.auth_uid = auth.uid()));

-- 5. Scheduled & Generated Posts
create table if not exists public.scheduled_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  page_id text not null,
  caption text not null,
  hashtags text not null default '',
  cta_type text not null default 'whatsapp' check (cta_type in ('none', 'whatsapp', 'call', 'link', 'whatsapp_and_call')),
  cta_value text not null default '',
  image_url text,
  image_prompt text,
  status text not null default 'draft' check (status in ('draft', 'approved', 'scheduled', 'publishing', 'published', 'failed')),
  scheduled_for timestamptz,
  timezone text not null default 'Asia/Karachi',
  published_at timestamptz,
  facebook_post_id text,
  error_message text,
  retry_count integer not null default 0,
  idempotency_key text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_scheduled_posts_due
  on public.scheduled_posts (status, scheduled_for)
  where status in ('approved', 'scheduled');

alter table public.scheduled_posts enable row level security;

create policy "Users manage own scheduled posts"
  on public.scheduled_posts
  using (exists (select 1 from public.users u where u.id = scheduled_posts.user_id and u.auth_uid = auth.uid()))
  with check (exists (select 1 from public.users u where u.id = scheduled_posts.user_id and u.auth_uid = auth.uid()));

-- 6. Post Publish Audit Logs
create table if not exists public.post_publish_logs (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.scheduled_posts(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  status text not null check (status in ('published', 'failed')),
  facebook_post_id text,
  error_code text,
  error_message text,
  attempted_at timestamptz not null default now()
);

alter table public.post_publish_logs enable row level security;

create policy "Users view own publish logs"
  on public.post_publish_logs for select
  using (exists (select 1 from public.users u where u.id = post_publish_logs.user_id and u.auth_uid = auth.uid()));

-- 7. Ephemeral CSRF OAuth States (server-only)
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

-- 8. Payment Webhook Idempotency Log (server-only)
create table if not exists public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  event_type text not null,
  processed_at timestamptz not null default now(),
  unique (provider, event_id)
);

alter table public.webhook_events enable row level security;

create policy "Service role only on webhook_events"
  on public.webhook_events
  using (auth.role() = 'service_role')
  with check (auth.role() = 'service_role');
