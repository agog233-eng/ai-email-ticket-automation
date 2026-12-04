import { KeyRound, ServerCrash } from 'lucide-react';
import { useHealth } from '../hooks/health-context';

// Shown at the top of every page when Google needs (re)authorization or the backend is down.
export function GoogleBanner() {
  const { data, backend } = useHealth();

  if (backend === 'offline') {
    return (
      <div
        role="alert"
        className="mb-6 flex items-center gap-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm"
      >
        <ServerCrash className="size-5 shrink-0 text-danger" aria-hidden="true" />
        <p className="flex-1 text-text">
          The local backend is not reachable. Start it with{' '}
          <code className="rounded bg-elevated px-1">npm run dev</code> in the dashboard folder.
        </p>
      </div>
    );
  }

  const state = data?.google?.authState;
  if (state !== 'not_authorized' && state !== 'reconnect_required') return null;
  const reconnect = state === 'reconnect_required';

  return (
    <div
      role="alert"
      className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm"
    >
      <KeyRound className="size-5 shrink-0 text-warning" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-text">
        {reconnect
          ? 'Google authorization expired (Testing mode tokens last about 7 days). Reconnect to read Gmail and Sheets again.'
          : 'Google is not authorized yet. Connect once to let the dashboard read Gmail and the log Sheet (read-only).'}
      </p>
      <a
        href={data.google.authorizeUrl}
        className="inline-flex h-8 items-center rounded-lg bg-primary px-3 text-xs font-medium text-white transition hover:bg-primary-soft"
      >
        {reconnect ? 'Reconnect Google' : 'Connect Google'}
      </a>
    </div>
  );
}
