import { Link } from 'react-router-dom';
import { MailWarning } from 'lucide-react';
import { useHealth } from '../hooks/health-context';

// Warns when the log has not grown for N hours (threshold editable in Settings).
// This catches a silent n8n trigger, e.g. an expired Google credential: no execution
// starts, so the n8n error workflow cannot send an alert.
export function StaleBanner() {
  const { data } = useHealth();
  const f = data?.freshness;
  if (!f?.stale) return null;
  return (
    <div
      role="alert"
      className="flex flex-wrap items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm"
    >
      <MailWarning className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-text">
          No emails processed in the last {f.thresholdHours} h — check the n8n Gmail credential
        </p>
        <p className="mt-0.5 text-text-muted">{f.message}</p>
        <p className="mt-1 text-xs text-text-muted">
          A quiet inbox also triggers this warning. Threshold:{' '}
          <Link to="/settings" className="text-primary-soft hover:underline">
            change in Settings
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
