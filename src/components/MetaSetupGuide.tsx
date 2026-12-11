import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MetaSetupGuideProps {
  appUrl: string;
  callbackUrl: string;
}

export const MetaSetupGuide: React.FC<MetaSetupGuideProps> = ({ appUrl, callbackUrl }) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const dataDeletionUrl = `${appUrl}/api/meta/data-deletion`;
  const privacyUrl = `${appUrl}/?view=privacy`;
  const termsUrl = `${appUrl}/?view=terms`;

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <div className="text-xs font-medium text-slate-500">
          Meta Developer Configuration · Graph API v21.0
        </div>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
          Meta App &amp; Facebook Login Setup Guide
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Follow these plain-English steps to connect AI Business Post Studio to Meta so any business owner can
          sign in with Facebook and schedule organic Page posts.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900">
          01. URLs to copy into your Meta App Dashboard
        </h2>

        <div className="space-y-3">
          {[
            { key: 'callback', label: 'Valid OAuth Redirect URI', value: callbackUrl },
            { key: 'deletion', label: 'Data Deletion Callback URL', value: dataDeletionUrl },
            { key: 'privacy', label: 'Privacy Policy URL', value: privacyUrl },
            { key: 'terms', label: 'Terms of Service URL', value: termsUrl },
          ].map((item) => (
            <div
              key={item.key}
              className="flex flex-col gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-700">{item.label}</div>
                <div className="truncate font-mono text-xs text-slate-900">{item.value}</div>
              </div>
              <button
                type="button"
                onClick={() => copyText(item.key, item.value)}
                className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 shrink-0 self-start sm:self-center"
              >
                {copiedKey === item.key ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 text-sm leading-relaxed text-slate-700">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            02. Create the Meta App (Free)
          </h2>
          <ol className="mt-2 list-decimal pl-5 space-y-1.5 text-sm">
            <li>
              Go to <span className="font-mono text-xs">developers.facebook.com</span> and click{' '}
              <strong>My Apps → Create App</strong>.
            </li>
            <li>
              Choose <strong>Other → Business</strong> so you can request Facebook Page publishing
              permissions.
            </li>
            <li>
              In <strong>App Settings → Basic</strong>, copy your <strong>App ID</strong> and{' '}
              <strong>App Secret</strong> into <code className="font-mono text-xs">FACEBOOK_APP_ID</code> and{' '}
              <code className="font-mono text-xs">FACEBOOK_APP_SECRET</code>.
            </li>
          </ol>
        </div>

        <div className="border-t border-slate-100 pt-5">
          <h2 className="font-display text-base font-semibold text-slate-900">
            03. Add Facebook Login &amp; Required Permissions
          </h2>
          <ol className="mt-2 list-decimal pl-5 space-y-1.5 text-sm">
            <li>Add the <strong>Facebook Login for Business</strong> (or Facebook Login) product.</li>
            <li>
              Under <strong>Facebook Login → Settings</strong>, paste the Valid OAuth Redirect URI
              copied above.
            </li>
            <li>
              Request these three permissions in <strong>App Review → Permissions and Features</strong>:
              <div className="mt-1.5 font-mono text-xs text-slate-900">
                pages_show_list · pages_manage_posts · pages_read_engagement
              </div>
            </li>
          </ol>
        </div>

        <div className="border-t border-slate-100 pt-5">
          <h2 className="font-display text-base font-semibold text-slate-900">
            04. Development Mode Testing vs. Live Launch
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            While your Meta App is in <strong>Development Mode</strong>, only accounts listed under{' '}
            <strong>App Roles → Administrators, Developers, or Testers</strong> can log in. Add
            test accounts there—or generate a Graph API Explorer token and use AI Business Post Studio&rsquo;s{' '}
            <strong>Meta App Testing Mode</strong> inside the Facebook Connection tab.
          </p>
          <p className="mt-2 text-sm text-slate-600">
            Before switching to <strong>Live Mode</strong> for paying customers, Meta requires{' '}
            <strong>App Review</strong> (a short screen recording showing how a user logs in, picks
            a Page, and publishes a post) and <strong>Business Verification</strong> (uploading
            business registration or tax/bank documents). Plan 1–3 weeks for Meta review.
          </p>
        </div>
      </section>
    </main>
  );
};
