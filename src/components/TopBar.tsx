import React from 'react';
import { Facebook, LogOut } from 'lucide-react';
import type { FacebookPagePublic, UserPublic } from '../../shared/types';

export type PublicRoute = 'app' | 'setup' | 'privacy' | 'terms' | 'data-deletion';

interface TopBarProps {
  user: UserPublic | null;
  activePage: FacebookPagePublic | null;
  route: PublicRoute;
  onNavigate: (route: PublicRoute) => void;
  onConnectFacebook: () => void;
  onLogout: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  user,
  activePage,
  route,
  onNavigate,
  onConnectFacebook,
  onLogout,
}) => {
  const navItems: Array<{ id: PublicRoute; label: string }> = [
    { id: 'app', label: 'Studio' },
    { id: 'setup', label: 'Meta Setup' },
    { id: 'privacy', label: 'Privacy' },
    { id: 'terms', label: 'Terms' },
    { id: 'data-deletion', label: 'Data Deletion' },
  ];

  const hasFacebook = Boolean(user?.facebookUserId || activePage);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('app')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 rounded"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="24" height="24" rx="6" fill="#1D4ED8" />
            <path
              d="M6.5 16.5L10.2 7.5H12.4L16.1 16.5H13.8L13.1 14.5H9.5L8.8 16.5H6.5ZM10.1 12.6H12.5L11.3 9.4L10.1 12.6Z"
              fill="white"
            />
            <rect x="16.5" y="7.5" width="2" height="9" rx="1" fill="#93C5FD" />
          </svg>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 sm:text-lg">
            AI Business Post Studio
          </span>
        </button>

        {/* Zone 2: Concise single-line text navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
                route === item.id
                  ? 'text-slate-900 underline decoration-blue-700 decoration-2 underline-offset-8'
                  : ''
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          {hasFacebook ? (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={onConnectFacebook}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Facebook className="h-3.5 w-3.5" aria-hidden="true" />
              Connect Facebook
            </button>
          )}
        </div>
      </div>

      {/* Mobile secondary nav row */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center gap-5 overflow-x-auto border-t border-slate-100 px-4 py-2 text-xs font-medium text-slate-600"
      >
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            className={`whitespace-nowrap shrink-0 py-1 ${
              route === item.id ? 'text-blue-700 font-semibold' : ''
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </header>
  );
};
