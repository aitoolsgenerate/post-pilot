import React, { useState } from 'react';
import { CheckCircle2, Trash2 } from 'lucide-react';
import type { UserPublic } from '../../shared/types';
import type { PublicRoute } from './TopBar';

interface LegalPagesProps {
  section: Extract<PublicRoute, 'privacy' | 'terms' | 'data-deletion'>;
  appUrl: string;
  user: UserPublic | null;
  onDeleteAccount: () => Promise<string>;
  onNavigate: (route: PublicRoute) => void;
}

export const LegalPages: React.FC<LegalPagesProps> = ({
  section,
  appUrl,
  user,
  onDeleteAccount,
  onNavigate,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletedMsg, setDeletedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const queryParams = new URLSearchParams(window.location.search);
  const deletionCode = queryParams.get('code');

  const handleConfirmDelete = async () => {
    setErrorMsg(null);
    setDeleting(true);
    try {
      const msg = await onDeleteAccount();
      setDeletedMsg(msg);
      setConfirmDelete(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete account.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4 text-xs font-medium">
        {(['privacy', 'terms', 'data-deletion'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => onNavigate(tab)}
            className={`rounded-lg px-3.5 py-2 transition-colors ${
              section === tab
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab === 'privacy'
              ? 'Privacy Policy'
              : tab === 'terms'
              ? 'Terms of Service'
              : 'Data Deletion'}
          </button>
        ))}
      </div>

      {section === 'privacy' && (
        <article className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5 text-sm leading-relaxed text-slate-700">
          <div>
            <div className="text-xs text-slate-500">Effective Date: December 2026</div>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
              AI Business Post Studio Privacy Policy
            </h1>
          </div>

          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900">
              1. Information We Collect
            </h2>
            <p>
              When you sign in with Facebook, AI Business Post Studio receives only the basic profile information
              you approve (name, optional email, profile photo, and Facebook User ID) along with the
              list of Facebook Pages you manage (<code className="font-mono text-xs">pages_show_list</code>,{' '}
              <code className="font-mono text-xs">pages_manage_posts</code>, and{' '}
              <code className="font-mono text-xs">pages_read_engagement</code>). We also store the
              Business Profile details, brand assets, and post drafts you create inside AI Business Post Studio.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900">
              2. How We Protect Facebook Tokens
            </h2>
            <p>
              Facebook Page Access Tokens are encrypted on the server using AES-256-GCM before
              storage. Tokens are never exposed to client-side JavaScript or third parties and are
              used strictly to verify Page connection health and publish organic posts you explicitly
              approve and schedule.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900">
              3. What We Never Do
            </h2>
            <p>
              AI Business Post Studio does not sell user data, does not run paid advertisements or boost posts,
              and does not post to your personal Facebook profile. AI prompts sent to content
              generation providers contain only the business context you enter in your Business
              Profile.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900">
              4. Data Retention &amp; Deletion
            </h2>
            <p>
              You may disconnect any Facebook Page or permanently delete your entire AI Business Post Studio
              account, tokens, and scheduled posts at any time from the{' '}
              <button
                type="button"
                onClick={() => onNavigate('data-deletion')}
                className="font-semibold text-blue-700 hover:underline"
              >
                Data Deletion
              </button>{' '}
              page or via Facebook&rsquo;s Apps and Websites settings.
            </p>
          </section>
        </article>
      )}

      {section === 'terms' && (
        <article className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5 text-sm leading-relaxed text-slate-700">
          <div>
            <div className="text-xs text-slate-500">Effective Date: December 2026</div>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
              AI Business Post Studio Terms of Service
            </h1>
          </div>

          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900">
              1. Organic Page Publishing Only
            </h2>
            <p>
              AI Business Post Studio is an AI-assisted content drafting and scheduling tool for Facebook Pages.
              You are responsible for reviewing and approving every post before it is scheduled or
              published, and for ensuring all captions, offers, and images comply with Meta&rsquo;s
              Community Standards and local laws.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900">
              2. Platform Dependencies
            </h2>
            <p>
              Publishing relies on Meta&rsquo;s Graph API and your active Page permissions. AI Business Post Studio
              is not responsible for temporary Meta API rate limits, expired Page tokens, or Meta
              policy updates outside our control.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900">
              3. Subscriptions &amp; Fair Use
            </h2>
            <p>
              Paid plans include monthly post generation and Page limits displayed at checkout. You
              may cancel your subscription anytime via your billing link, and abusive or spam usage
              may result in account suspension.
            </p>
          </section>
        </article>
      )}

      {section === 'data-deletion' && (
        <article className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-slate-700">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              User Data Deletion Instructions
            </h1>
            <p className="mt-2 text-slate-600">
              AI Business Post Studio supports both automated Facebook Data Deletion callbacks and one-click
              in-app account deletion.
            </p>
          </div>

          {deletionCode && (
            <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <div>
                <div className="font-semibold">Meta Data Deletion Confirmed</div>
                <div className="mt-0.5 font-mono">Confirmation Code: {deletionCode}</div>
              </div>
            </div>
          )}

          {deletedMsg && (
            <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>{deletedMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-800">
              {errorMsg}
            </div>
          )}

          <section className="space-y-2">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Option 1: Delete Directly Inside AI Business Post Studio
            </h2>
            {user ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                <p className="text-xs text-slate-600">
                  Signed in as <strong>{user.name}</strong>. Deleting your account immediately
                  removes your user record, encrypted Facebook Page tokens, and saved Business
                  Profiles.
                </p>
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 min-h-[40px]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete My Account &amp; Data
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmDelete}
                      disabled={deleting}
                      className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60 min-h-[40px]"
                    >
                      {deleting ? 'Deleting...' : 'Confirm Permanent Deletion'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 min-h-[40px]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                Sign in to PostPilot to delete your account directly, or remove PostPilot via
                Facebook below.
              </p>
            )}
          </section>

          <section className="space-y-2 border-t border-slate-100 pt-5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Option 2: Remove via Facebook Settings
            </h2>
            <ol className="list-decimal pl-5 space-y-1 text-xs text-slate-600">
              <li>Open Facebook → <strong>Settings &amp; Privacy → Settings</strong>.</li>
              <li>Go to <strong>Security and Login → Apps and Websites</strong>.</li>
              <li>Select <strong>PostPilot</strong> and click <strong>Remove</strong>.</li>
              <li>
                Click <strong>Send Data Deletion Request</strong> to trigger our signed callback at{' '}
                <code className="font-mono text-slate-800">{appUrl}/api/meta/data-deletion</code>.
              </li>
            </ol>
          </section>
        </article>
      )}
    </main>
  );
};
