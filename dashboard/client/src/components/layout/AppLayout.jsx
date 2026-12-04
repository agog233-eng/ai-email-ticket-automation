import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { getPageMeta } from '../../lib/routes';
import { GoogleBanner } from '../GoogleBanner';
import { ErrorBoundary } from '../ErrorBoundary';
import { Skeleton } from '../ui';

function PageFallback() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading page">
      <Skeleton className="h-10 w-64" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-card" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-card" />
    </div>
  );
}

// App shell: fixed sidebar (drawer below lg) + sticky top bar + page content.
export function AppLayout() {
  const [navOpen, setNavOpen] = useState(false);
  const { pathname } = useLocation();
  const meta = getPageMeta(pathname);
  const section = pathname.split('/')[1] || 'overview';

  useEffect(() => {
    document.title = meta.title === 'Overview' ? 'MailFlow AI' : `${meta.title} · MailFlow AI`;
  }, [meta.title]);

  // Escape closes the mobile navigation drawer
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e) => e.key === 'Escape' && setNavOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navOpen]);

  return (
    <div className="min-h-dvh">
      {/* Keyboard users can jump straight past the navigation */}
      <a
        href="#main"
        className="sr-only z-[60] rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Sidebar open={navOpen} onClose={() => setNavOpen(false)} />
      <div className="flex min-h-dvh flex-col lg:pl-64">
        <TopBar title={meta.title} subtitle={meta.subtitle} onMenuClick={() => setNavOpen(true)} />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1800px] flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8"
        >
          <GoogleBanner />
          {/* key: a crash on one page is cleared when you navigate to another section */}
          <ErrorBoundary key={section}>
            <Suspense fallback={<PageFallback />}>
              <div className="animate-page-in">
                <Outlet />
              </div>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
