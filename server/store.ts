import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AuthMode,
  BusinessProfile,
  FacebookPagePublic,
  GeneratedImageAsset,
  PageStatus,
  PlanId,
  PostDraft,
  PublishHistoryRecord,
  SubscriptionPublic,
  SubscriptionStatus,
  UserPublic,
} from '../shared/types.ts';
import { config, isSupabaseConfigured } from './config.ts';
import type { EncryptedPayload } from './crypto.ts';

export interface StoredUser extends UserPublic {}

export interface StoredFacebookPage extends FacebookPagePublic {
  userId: string;
  encryptedAccessToken: string;
  tokenIv: string;
  tokenAuthTag: string;
}

export interface StoredSubscription extends SubscriptionPublic {
  id: string;
  userId: string;
  provider: string;
  providerCustomerId: string | null;
  providerSubscriptionId: string | null;
  cancelUrl: string | null;
}

export interface OAuthStateRecord {
  state: string;
  redirectUri: string;
  expiresAt: number;
}

interface LocalDbSchema {
  users: StoredUser[];
  pages: StoredFacebookPage[];
  profiles: BusinessProfile[];
  drafts: PostDraft[];
  images: GeneratedImageAsset[];
  publishHistory: PublishHistoryRecord[];
  subscriptions: StoredSubscription[];
  oauthStates: OAuthStateRecord[];
}

const PLAN_LIMITS: Record<PlanId, { postsLimitPerMonth: number; pagesLimit: number }> = {
  trial: { postsLimitPerMonth: 25, pagesLimit: 1 },
  basic: { postsLimitPerMonth: 60, pagesLimit: 2 },
  pro: { postsLimitPerMonth: 200, pagesLimit: 5 },
};

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'postpilot-store.json');

function loadLocalDb(): LocalDbSchema {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalDbSchema>;
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        pages: Array.isArray(parsed.pages) ? parsed.pages : [],
        profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
        drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
        images: Array.isArray(parsed.images) ? parsed.images : [],
        publishHistory: Array.isArray(parsed.publishHistory) ? parsed.publishHistory : [],
        subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
        oauthStates: Array.isArray(parsed.oauthStates) ? parsed.oauthStates : [],
      };
    }
  } catch {
    // Reset cleanly if corrupted
  }
  return {
    users: [],
    pages: [],
    profiles: [],
    drafts: [],
    images: [],
    publishHistory: [],
    subscriptions: [],
    oauthStates: [],
  };
}

function saveLocalDb(db: LocalDbSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function toPublicPage(page: StoredFacebookPage): FacebookPagePublic {
  return {
    id: page.id,
    pageId: page.pageId,
    pageName: page.pageName,
    category: page.category,
    pictureUrl: page.pictureUrl,
    scopes: page.scopes,
    status: page.status,
    isActive: page.isActive,
    lastError: page.lastError,
    tokenExpiresAt: page.tokenExpiresAt,
    updatedAt: page.updatedAt,
  };
}

async function supabaseRest<T>(
  tablePath: string,
  options: { method?: string; body?: unknown; prefer?: string } = {}
): Promise<T> {
  const res = await fetch(`${config.supabaseUrl}/rest/v1/${tablePath}`, {
    method: options.method || 'GET',
    headers: {
      apikey: config.supabaseServiceRoleKey,
      Authorization: `Bearer ${config.supabaseServiceRoleKey}`,
      'Content-Type': 'application/json',
      ...(options.prefer ? { Prefer: options.prefer } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase REST error (${res.status}): ${errText}`);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

class LocalStore {
  private db: LocalDbSchema = loadLocalDb();

  private persist(): void {
    saveLocalDb(this.db);
  }

  async createOAuthState(state: string, redirectUri: string, ttlMs = 10 * 60 * 1000): Promise<void> {
    const now = Date.now();
    this.db.oauthStates = this.db.oauthStates.filter((item) => item.expiresAt > now);
    this.db.oauthStates.push({ state, redirectUri, expiresAt: now + ttlMs });
    this.persist();
  }

  async consumeOAuthState(state: string): Promise<OAuthStateRecord | null> {
    const now = Date.now();
    const index = this.db.oauthStates.findIndex((item) => item.state === state);
    if (index === -1) return null;
    const [record] = this.db.oauthStates.splice(index, 1);
    this.persist();
    if (record.expiresAt < now) return null;
    return record;
  }

  async upsertUser(input: {
    facebookUserId: string | null;
    email: string | null;
    name: string;
    avatarUrl: string | null;
    authMode: AuthMode;
  }): Promise<StoredUser> {
    const now = new Date().toISOString();
    let existing = input.facebookUserId
      ? this.db.users.find((u) => u.facebookUserId === input.facebookUserId)
      : undefined;

    if (!existing && input.authMode === 'sandbox') {
      existing = this.db.users.find((u) => u.authMode === 'sandbox');
    }

    const isAdmin =
      (input.email && config.adminEmails.includes(input.email.toLowerCase())) ||
      (input.facebookUserId && config.adminEmails.includes(input.facebookUserId.toLowerCase()));

    if (existing) {
      existing.name = input.name;
      existing.email = input.email ?? existing.email;
      existing.avatarUrl = input.avatarUrl ?? existing.avatarUrl;
      existing.authMode = input.authMode;
      if (isAdmin) existing.role = 'admin';
      this.persist();
      return existing;
    }

    const user: StoredUser = {
      id: crypto.randomUUID(),
      facebookUserId: input.facebookUserId,
      email: input.email,
      name: input.name,
      avatarUrl: input.avatarUrl,
      authMode: input.authMode,
      role: isAdmin ? 'admin' : 'user',
      isDisabled: false,
      createdAt: now,
    };
    this.db.users.push(user);

    const sub: StoredSubscription = {
      id: crypto.randomUUID(),
      userId: user.id,
      planId: 'trial',
      status: 'active',
      provider: 'lemonsqueezy',
      providerCustomerId: null,
      providerSubscriptionId: null,
      cancelUrl: null,
      postsUsedThisMonth: 0,
      postsLimitPerMonth: PLAN_LIMITS.trial.postsLimitPerMonth,
      pagesLimit: PLAN_LIMITS.trial.pagesLimit,
      currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    };
    this.db.subscriptions.push(sub);
    this.persist();
    return user;
  }

  async getUserById(userId: string): Promise<StoredUser | null> {
    return this.db.users.find((u) => u.id === userId) || null;
  }

  async deleteUserAndData(userId: string): Promise<boolean> {
    const before = this.db.users.length;
    this.db.users = this.db.users.filter((u) => u.id !== userId);
    this.db.pages = this.db.pages.filter((p) => p.userId !== userId);
    this.db.profiles = this.db.profiles.filter((pr) => pr.userId !== userId);
    this.db.drafts = this.db.drafts.filter((d) => d.userId !== userId);
    this.db.images = this.db.images.filter((img) => img.userId !== userId);
    this.db.publishHistory = this.db.publishHistory.filter((h) => h.userId !== userId);
    this.db.subscriptions = this.db.subscriptions.filter((s) => s.userId !== userId);
    this.persist();
    return this.db.users.length < before;
  }

  async deleteUserByFacebookId(facebookUserId: string): Promise<boolean> {
    const user = this.db.users.find((u) => u.facebookUserId === facebookUserId);
    if (!user) return false;
    return this.deleteUserAndData(user.id);
  }

  async upsertPagesForUser(
    userId: string,
    pages: Array<{
      pageId: string;
      pageName: string;
      category: string | null;
      pictureUrl: string | null;
      encrypted: EncryptedPayload;
      scopes: string[];
      status: PageStatus;
      tokenExpiresAt: string | null;
    }>
  ): Promise<FacebookPagePublic[]> {
    const now = new Date().toISOString();
    const existingForUser = this.db.pages.filter((p) => p.userId === userId);
    const hasActiveAlready = existingForUser.some((p) => p.isActive && p.status !== 'disconnected');

    for (let i = 0; i < pages.length; i++) {
      const item = pages[i];
      const existing = this.db.pages.find(
        (p) => p.userId === userId && p.pageId === item.pageId
      );
      if (existing) {
        existing.pageName = item.pageName;
        existing.category = item.category;
        existing.pictureUrl = item.pictureUrl;
        existing.encryptedAccessToken = item.encrypted.ciphertext;
        existing.tokenIv = item.encrypted.iv;
        existing.tokenAuthTag = item.encrypted.authTag;
        existing.scopes = item.scopes;
        existing.status = item.status;
        existing.lastError = null;
        existing.tokenExpiresAt = item.tokenExpiresAt;
        existing.updatedAt = now;
      } else {
        this.db.pages.push({
          id: crypto.randomUUID(),
          userId,
          pageId: item.pageId,
          pageName: item.pageName,
          category: item.category,
          pictureUrl: item.pictureUrl,
          encryptedAccessToken: item.encrypted.ciphertext,
          tokenIv: item.encrypted.iv,
          tokenAuthTag: item.encrypted.authTag,
          tokenExpiresAt: item.tokenExpiresAt,
          scopes: item.scopes,
          status: item.status,
          isActive: !hasActiveAlready && i === 0,
          lastError: null,
          updatedAt: now,
        });
      }
    }
    this.persist();
    return this.getPagesForUser(userId);
  }

  async getPagesForUser(userId: string): Promise<FacebookPagePublic[]> {
    return this.db.pages.filter((p) => p.userId === userId).map(toPublicPage);
  }

  async getStoredPage(userId: string, pageId: string): Promise<StoredFacebookPage | null> {
    return this.db.pages.find((p) => p.userId === userId && p.pageId === pageId) || null;
  }

  async selectActivePage(userId: string, pageId: string): Promise<FacebookPagePublic[]> {
    const target = this.db.pages.find((p) => p.userId === userId && p.pageId === pageId);
    if (!target) {
      throw new Error('Connected Page not found for your account.');
    }
    if (target.status === 'disconnected') {
      throw new Error('This Page is disconnected. Reconnect it before selecting.');
    }
    for (const page of this.db.pages) {
      if (page.userId === userId) {
        page.isActive = page.pageId === pageId;
        page.updatedAt = new Date().toISOString();
      }
    }
    this.persist();
    return this.getPagesForUser(userId);
  }

  async updatePageStatus(
    userId: string,
    pageId: string,
    status: PageStatus,
    lastError: string | null = null
  ): Promise<FacebookPagePublic[]> {
    const target = this.db.pages.find((p) => p.userId === userId && p.pageId === pageId);
    if (target) {
      target.status = status;
      target.lastError = lastError;
      if (status === 'disconnected') {
        target.isActive = false;
      }
      target.updatedAt = new Date().toISOString();
      this.persist();
    }
    return this.getPagesForUser(userId);
  }

  async getSubscriptionForUser(userId: string): Promise<SubscriptionPublic | null> {
    const sub = this.db.subscriptions.find((s) => s.userId === userId);
    if (!sub) return null;
    return {
      planId: sub.planId,
      status: sub.status,
      postsUsedThisMonth: sub.postsUsedThisMonth,
      postsLimitPerMonth: sub.postsLimitPerMonth,
      pagesLimit: sub.pagesLimit,
      currentPeriodEnd: sub.currentPeriodEnd,
    };
  }

  async getBusinessProfile(userId: string): Promise<BusinessProfile | null> {
    return this.db.profiles.find((p) => p.userId === userId) || null;
  }

  async upsertBusinessProfile(
    userId: string,
    input: Omit<BusinessProfile, 'id' | 'userId' | 'updatedAt'>
  ): Promise<BusinessProfile> {
    const now = new Date().toISOString();
    const existing = this.db.profiles.find((p) => p.userId === userId);
    if (existing) {
      Object.assign(existing, input, { updatedAt: now });
      this.persist();
      return existing;
    }
    const created: BusinessProfile = {
      id: crypto.randomUUID(),
      userId,
      ...input,
      updatedAt: now,
    };
    this.db.profiles.push(created);
    this.persist();
    return created;
  }

  async listDrafts(userId: string): Promise<PostDraft[]> {
    return this.db.drafts
      .filter((d) => d.userId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async saveDraft(
    userId: string,
    input: Omit<PostDraft, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }
  ): Promise<PostDraft> {
    const now = new Date().toISOString();
    if (input.id) {
      const existing = this.db.drafts.find((d) => d.id === input.id && d.userId === userId);
      if (existing) {
        Object.assign(existing, input, { updatedAt: now });
        this.persist();
        return existing;
      }
    }
    const created: PostDraft = {
      ...input,
      id: crypto.randomUUID(),
      userId,
      createdAt: now,
      updatedAt: now,
    };
    this.db.drafts.unshift(created);
    this.persist();
    return created;
  }

  async deleteDraft(userId: string, draftId: string): Promise<boolean> {
    const before = this.db.drafts.length;
    this.db.drafts = this.db.drafts.filter((d) => !(d.id === draftId && d.userId === userId));
    this.persist();
    return this.db.drafts.length < before;
  }

  async listImages(userId: string): Promise<GeneratedImageAsset[]> {
    return this.db.images
      .filter((img) => img.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async saveImage(
    userId: string,
    input: Omit<GeneratedImageAsset, 'id' | 'userId' | 'createdAt'>
  ): Promise<GeneratedImageAsset> {
    const created: GeneratedImageAsset = {
      ...input,
      id: crypto.randomUUID(),
      userId,
      createdAt: new Date().toISOString(),
    };
    this.db.images.unshift(created);
    this.persist();
    return created;
  }

  async getImageById(userId: string, imageId: string): Promise<GeneratedImageAsset | null> {
    return this.db.images.find((i) => i.id === imageId && i.userId === userId) || null;
  }

  async deleteImage(userId: string, imageId: string): Promise<boolean> {
    const before = this.db.images.length;
    this.db.images = this.db.images.filter((i) => !(i.id === imageId && i.userId === userId));
    this.persist();
    return this.db.images.length < before;
  }

  async listPublishHistory(userId: string): Promise<PublishHistoryRecord[]> {
    return this.db.publishHistory
      .filter((h) => h.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createPublishRecord(
    userId: string,
    input: Omit<PublishHistoryRecord, 'id' | 'userId' | 'createdAt'>
  ): Promise<PublishHistoryRecord> {
    const record: PublishHistoryRecord = {
      ...input,
      id: crypto.randomUUID(),
      userId,
      createdAt: new Date().toISOString(),
    };
    this.db.publishHistory.unshift(record);
    if (record.status === 'published') {
      const sub = this.db.subscriptions.find((s) => s.userId === userId);
      if (sub) {
        sub.postsUsedThisMonth += 1;
      }
    }
    this.persist();
    return record;
  }
}

class SupabaseStore extends LocalStore {
  override async createOAuthState(state: string, redirectUri: string, ttlMs = 10 * 60 * 1000): Promise<void> {
    const expiresAt = new Date(Date.now() + ttlMs).toISOString();
    await supabaseRest('oauth_states', {
      method: 'POST',
      body: { state, redirect_uri: redirectUri, expires_at: expiresAt },
    });
  }

  override async consumeOAuthState(state: string): Promise<OAuthStateRecord | null> {
    const rows = await supabaseRest<Array<{ state: string; redirect_uri: string; expires_at: string }>>(
      `oauth_states?state=eq.${encodeURIComponent(state)}&select=state,redirect_uri,expires_at`
    );
    if (!rows.length) return null;
    await supabaseRest(`oauth_states?state=eq.${encodeURIComponent(state)}`, { method: 'DELETE' });
    const row = rows[0];
    const expiresAt = new Date(row.expires_at).getTime();
    if (expiresAt < Date.now()) return null;
    return { state: row.state, redirectUri: row.redirect_uri, expiresAt };
  }

  override async upsertUser(input: {
    facebookUserId: string | null;
    email: string | null;
    name: string;
    avatarUrl: string | null;
    authMode: AuthMode;
  }): Promise<StoredUser> {
    const isAdmin =
      (input.email && config.adminEmails.includes(input.email.toLowerCase())) ||
      (input.facebookUserId && config.adminEmails.includes(input.facebookUserId.toLowerCase()));

    if (input.facebookUserId) {
      const existing = await supabaseRest<Array<{
        id: string;
        facebook_user_id: string | null;
        email: string | null;
        name: string;
        avatar_url: string | null;
        auth_mode: AuthMode;
        role: 'user' | 'admin';
        is_disabled: boolean;
        created_at: string;
      }>>(`users?facebook_user_id=eq.${encodeURIComponent(input.facebookUserId)}&select=*`);

      if (existing.length > 0) {
        const u = existing[0];
        const updated = await supabaseRest<typeof existing>(`users?id=eq.${u.id}`, {
          method: 'PATCH',
          prefer: 'return=representation',
          body: {
            name: input.name,
            email: input.email ?? u.email,
            avatar_url: input.avatarUrl ?? u.avatar_url,
            auth_mode: input.authMode,
            role: isAdmin ? 'admin' : u.role,
            updated_at: new Date().toISOString(),
          },
        });
        const row = updated[0];
        return {
          id: row.id,
          facebookUserId: row.facebook_user_id,
          email: row.email,
          name: row.name,
          avatarUrl: row.avatar_url,
          authMode: row.auth_mode,
          role: row.role,
          isDisabled: row.is_disabled,
          createdAt: row.created_at,
        };
      }
    }

    const created = await supabaseRest<Array<{
      id: string;
      facebook_user_id: string | null;
      email: string | null;
      name: string;
      avatar_url: string | null;
      auth_mode: AuthMode;
      role: 'user' | 'admin';
      is_disabled: boolean;
      created_at: string;
    }>>('users', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        facebook_user_id: input.facebookUserId,
        email: input.email,
        name: input.name,
        avatar_url: input.avatarUrl,
        auth_mode: input.authMode,
        role: isAdmin ? 'admin' : 'user',
      },
    });
    const row = created[0];
    return {
      id: row.id,
      facebookUserId: row.facebook_user_id,
      email: row.email,
      name: row.name,
      avatarUrl: row.avatar_url,
      authMode: row.auth_mode,
      role: row.role,
      isDisabled: row.is_disabled,
      createdAt: row.created_at,
    };
  }

  override async getUserById(userId: string): Promise<StoredUser | null> {
    const rows = await supabaseRest<Array<{
      id: string;
      facebook_user_id: string | null;
      email: string | null;
      name: string;
      avatar_url: string | null;
      auth_mode: AuthMode;
      role: 'user' | 'admin';
      is_disabled: boolean;
      created_at: string;
    }>>(`users?id=eq.${encodeURIComponent(userId)}&select=*`);
    if (!rows.length) return null;
    const row = rows[0];
    return {
      id: row.id,
      facebookUserId: row.facebook_user_id,
      email: row.email,
      name: row.name,
      avatarUrl: row.avatar_url,
      authMode: row.auth_mode,
      role: row.role,
      isDisabled: row.is_disabled,
      createdAt: row.created_at,
    };
  }

  override async deleteUserAndData(userId: string): Promise<boolean> {
    await supabaseRest(`users?id=eq.${encodeURIComponent(userId)}`, { method: 'DELETE' });
    return true;
  }

  override async deleteUserByFacebookId(facebookUserId: string): Promise<boolean> {
    await supabaseRest(`users?facebook_user_id=eq.${encodeURIComponent(facebookUserId)}`, {
      method: 'DELETE',
    });
    return true;
  }

  override async upsertPagesForUser(
    userId: string,
    pages: Array<{
      pageId: string;
      pageName: string;
      category: string | null;
      pictureUrl: string | null;
      encrypted: EncryptedPayload;
      scopes: string[];
      status: PageStatus;
      tokenExpiresAt: string | null;
    }>
  ): Promise<FacebookPagePublic[]> {
    const existing = await this.getPagesForUser(userId);
    const hasActive = existing.some((p) => p.isActive && p.status !== 'disconnected');
    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      await supabaseRest('facebook_pages?on_conflict=user_id,page_id', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          user_id: userId,
          page_id: p.pageId,
          page_name: p.pageName,
          category: p.category,
          picture_url: p.pictureUrl,
          encrypted_access_token: p.encrypted.ciphertext,
          token_iv: p.encrypted.iv,
          token_auth_tag: p.encrypted.authTag,
          token_expires_at: p.tokenExpiresAt,
          scopes: p.scopes,
          status: p.status,
          is_active: existing.find((e) => e.pageId === p.pageId)?.isActive ?? (!hasActive && i === 0),
          last_error: null,
          updated_at: new Date().toISOString(),
        },
      });
    }
    return this.getPagesForUser(userId);
  }

  override async getPagesForUser(userId: string): Promise<FacebookPagePublic[]> {
    const rows = await supabaseRest<Array<{
      id: string;
      page_id: string;
      page_name: string;
      category: string | null;
      picture_url: string | null;
      scopes: string[];
      status: PageStatus;
      is_active: boolean;
      last_error: string | null;
      token_expires_at: string | null;
      updated_at: string;
    }>>(
      `facebook_pages?user_id=eq.${encodeURIComponent(userId)}&select=id,page_id,page_name,category,picture_url,scopes,status,is_active,last_error,token_expires_at,updated_at`
    );
    return rows.map((r) => ({
      id: r.id,
      pageId: r.page_id,
      pageName: r.page_name,
      category: r.category,
      pictureUrl: r.picture_url,
      scopes: r.scopes || [],
      status: r.status,
      isActive: r.is_active,
      lastError: r.last_error,
      tokenExpiresAt: r.token_expires_at,
      updatedAt: r.updated_at,
    }));
  }

  override async getStoredPage(userId: string, pageId: string): Promise<StoredFacebookPage | null> {
    const rows = await supabaseRest<Array<{
      id: string;
      user_id: string;
      page_id: string;
      page_name: string;
      category: string | null;
      picture_url: string | null;
      encrypted_access_token: string;
      token_iv: string;
      token_auth_tag: string;
      scopes: string[];
      status: PageStatus;
      is_active: boolean;
      last_error: string | null;
      token_expires_at: string | null;
      updated_at: string;
    }>>(
      `facebook_pages?user_id=eq.${encodeURIComponent(userId)}&page_id=eq.${encodeURIComponent(pageId)}&select=*`
    );
    if (!rows.length) return null;
    const r = rows[0];
    return {
      id: r.id,
      userId: r.user_id,
      pageId: r.page_id,
      pageName: r.page_name,
      category: r.category,
      pictureUrl: r.picture_url,
      encryptedAccessToken: r.encrypted_access_token,
      tokenIv: r.token_iv,
      tokenAuthTag: r.token_auth_tag,
      scopes: r.scopes || [],
      status: r.status,
      isActive: r.is_active,
      lastError: r.last_error,
      tokenExpiresAt: r.token_expires_at,
      updatedAt: r.updated_at,
    };
  }

  override async selectActivePage(userId: string, pageId: string): Promise<FacebookPagePublic[]> {
    const target = await this.getStoredPage(userId, pageId);
    if (!target) throw new Error('Connected Page not found.');
    if (target.status === 'disconnected') throw new Error('Reconnect this Page first.');
    await supabaseRest(`facebook_pages?user_id=eq.${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: { is_active: false },
    });
    await supabaseRest(
      `facebook_pages?user_id=eq.${encodeURIComponent(userId)}&page_id=eq.${encodeURIComponent(pageId)}`,
      { method: 'PATCH', body: { is_active: true, updated_at: new Date().toISOString() } }
    );
    return this.getPagesForUser(userId);
  }

  override async updatePageStatus(
    userId: string,
    pageId: string,
    status: PageStatus,
    lastError: string | null = null
  ): Promise<FacebookPagePublic[]> {
    await supabaseRest(
      `facebook_pages?user_id=eq.${encodeURIComponent(userId)}&page_id=eq.${encodeURIComponent(pageId)}`,
      {
        method: 'PATCH',
        body: {
          status,
          last_error: lastError,
          ...(status === 'disconnected' ? { is_active: false } : {}),
          updated_at: new Date().toISOString(),
        },
      }
    );
    return this.getPagesForUser(userId);
  }

  override async getBusinessProfile(userId: string): Promise<BusinessProfile | null> {
    const rows = await supabaseRest<Array<Record<string, unknown>>>(
      `business_profiles?user_id=eq.${encodeURIComponent(userId)}&select=*`
    );
    if (!rows.length) return null;
    const r = rows[0];
    return {
      id: String(r.id),
      userId: String(r.user_id),
      pageId: (r.page_id as string | null) ?? null,
      businessName: String(r.business_name),
      businessCategory: String(r.business_category || ''),
      businessDescription: String(r.business_description || ''),
      productsServices: String(r.products_services || ''),
      targetAudience: String(r.target_audience || ''),
      cityCountry: String(r.city_country || ''),
      businessContactNumber: String(r.business_contact_number || ''),
      websiteUrl: String(r.website_url || ''),
      businessAddress: String(r.business_address || ''),
      primaryColor: String(r.primary_color || '#1D4ED8'),
      accentColor: String(r.accent_color || '#0F172A'),
      logoDataUrl: (r.logo_data_url as string | null) ?? null,
      language: String(r.language || 'English'),
      businessFacebookPage: String(r.business_facebook_page || ''),
      tone: String(r.tone || 'Professional'),
      offers: String(r.offers || ''),
      defaultHashtags: String(r.default_hashtags || ''),
      whatsappNumber: String(r.whatsapp_number || ''),
      whatsappPrefill: String(r.whatsapp_prefill || ''),
      includeWhatsappCta: Boolean(r.include_whatsapp_cta),
      updatedAt: String(r.updated_at),
    };
  }

  override async upsertBusinessProfile(
    userId: string,
    input: Omit<BusinessProfile, 'id' | 'userId' | 'updatedAt'>
  ): Promise<BusinessProfile> {
    const rows = await supabaseRest<Array<Record<string, unknown>>>(
      'business_profiles?on_conflict=user_id',
      {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: {
          user_id: userId,
          page_id: input.pageId,
          business_name: input.businessName,
          business_category: input.businessCategory,
          business_description: input.businessDescription,
          products_services: input.productsServices,
          target_audience: input.targetAudience,
          city_country: input.cityCountry,
          business_contact_number: input.businessContactNumber,
          website_url: input.websiteUrl,
          business_address: input.businessAddress,
          primary_color: input.primaryColor,
          accent_color: input.accentColor,
          logo_data_url: input.logoDataUrl,
          language: input.language,
          business_facebook_page: input.businessFacebookPage,
          tone: input.tone,
          offers: input.offers,
          default_hashtags: input.defaultHashtags,
          whatsapp_number: input.whatsappNumber,
          whatsapp_prefill: input.whatsappPrefill,
          include_whatsapp_cta: input.includeWhatsappCta,
          updated_at: new Date().toISOString(),
        },
      }
    );
    const r = rows[0];
    return {
      id: String(r.id),
      userId: String(r.user_id),
      pageId: (r.page_id as string | null) ?? null,
      businessName: String(r.business_name),
      businessCategory: String(r.business_category || ''),
      businessDescription: String(r.business_description || ''),
      productsServices: String(r.products_services || ''),
      targetAudience: String(r.target_audience || ''),
      cityCountry: String(r.city_country || ''),
      businessContactNumber: String(r.business_contact_number || ''),
      websiteUrl: String(r.website_url || ''),
      businessAddress: String(r.business_address || ''),
      primaryColor: String(r.primary_color || '#1D4ED8'),
      accentColor: String(r.accent_color || '#0F172A'),
      logoDataUrl: (r.logo_data_url as string | null) ?? null,
      language: String(r.language || 'English'),
      businessFacebookPage: String(r.business_facebook_page || ''),
      tone: String(r.tone || 'Professional'),
      offers: String(r.offers || ''),
      defaultHashtags: String(r.default_hashtags || ''),
      whatsappNumber: String(r.whatsapp_number || ''),
      whatsappPrefill: String(r.whatsapp_prefill || ''),
      includeWhatsappCta: Boolean(r.include_whatsapp_cta),
      updatedAt: String(r.updated_at),
    };
  }
}

export const store = isSupabaseConfigured() ? new SupabaseStore() : new LocalStore();
