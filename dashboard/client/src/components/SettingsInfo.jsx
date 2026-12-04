import { useState } from 'react';
import {
  KeyRound,
  Link2,
  Wrench,
  Info,
  ExternalLink,
  Trash2,
  CircleCheck,
  CircleDashed,
} from 'lucide-react';
import { Card, CardHeader, CardBody, Button, Badge, Skeleton, ErrorState, useToast } from './ui';
import { useApi } from '../hooks/useApi';
import { useHealth } from '../hooks/health-context';
import { useCounts } from '../hooks/counts-context';
import { apiFetch } from '../lib/api';
import { APP_VERSION } from '../lib/constants';

const GOOGLE_STATE = {
  authorized: {
    variant: 'success',
    label: 'Connected',
    text: 'Gmail and Sheets are readable (read-only scopes).',
  },
  not_authorized: {
    variant: 'warning',
    label: 'Not connected',
    text: 'Connect once so the dashboard can read Gmail and the log Sheet.',
  },
  reconnect_required: {
    variant: 'danger',
    label: 'Expired',
    text: 'The Google token expired or was revoked (Testing mode lasts about 7 days).',
  },
  not_configured: {
    variant: 'neutral',
    label: 'Not configured',
    text: 'Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to server/.env.',
  },
};

const CONFIG_LABELS = {
  googleOAuthClient: 'Google OAuth client',
  googleSheet: 'Google Sheet ID',
  trello: 'Trello key, token & board',
  telegram: 'Telegram bot token',
  n8nApi: 'n8n API key & workflow ID (optional)',
};

function ExtLink({ href, children }) {
  if (!href) return <span className="text-sm text-text-muted">{children} (not configured)</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-sm text-primary-soft hover:underline"
    >
      {children} <ExternalLink className="size-3.5" aria-hidden="true" />
    </a>
  );
}

export function SettingsInfo() {
  const { data, error, refresh } = useApi('/settings');
  const health = useHealth();
  const { refresh: refreshCounts } = useCounts();
  const toast = useToast();
  const [clearing, setClearing] = useState(false);

  if (!data) {
    return error ? (
      <Card>
        <ErrorState
          title="Could not load app information"
          message={error.message}
          onRetry={refresh}
        />
      </Card>
    ) : (
      <Skeleton className="h-48 rounded-card" />
    );
  }

  const info = data.info;
  const g = GOOGLE_STATE[info.googleAuthState] || GOOGLE_STATE.not_configured;

  async function clearCache() {
    setClearing(true);
    try {
      await apiFetch('/settings/cache/clear', { method: 'POST' });
      await Promise.all([health.refresh(), refreshCounts()]);
      toast.success('Cache cleared. Fresh data is loaded from Google, Trello and n8n.');
    } catch (err) {
      toast.error(`Could not clear the cache: ${err.message}`);
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader
          icon={KeyRound}
          title="Google connection"
          subtitle="One-time OAuth consent, token stored only on this computer"
          action={<Badge variant={g.variant}>{g.label}</Badge>}
        />
        <CardBody className="space-y-4">
          <p className="text-sm text-text-muted">{g.text}</p>
          {info.googleAuthState !== 'not_configured' && (
            <Button
              as="a"
              href="/auth/google"
              variant={info.googleAuthState === 'authorized' ? 'secondary' : 'primary'}
              icon={KeyRound}
            >
              {info.googleAuthState === 'authorized' ? 'Reconnect Google' : 'Connect Google'}
            </Button>
          )}
          <p className="text-xs text-text-muted">
            The dashboard has a separate Google login from n8n. If n8n stops processing, reconnect
            the Gmail and Sheets credentials inside n8n as well.
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          icon={Info}
          title="Configuration"
          subtitle="From server/.env — values are never shown"
        />
        <CardBody>
          <ul className="space-y-2.5">
            {Object.entries(info.configured).map(([k, ok]) => (
              <li key={k} className="flex items-center gap-2.5 text-sm">
                {ok ? (
                  <CircleCheck className="size-4 text-success" aria-label="Configured" role="img" />
                ) : (
                  <CircleDashed
                    className="size-4 text-text-muted"
                    aria-label="Not configured"
                    role="img"
                  />
                )}
                <span className="flex-1 text-text">{CONFIG_LABELS[k] || k}</span>
                <span className="text-xs text-text-muted">
                  {ok ? 'configured' : 'not configured'}
                </span>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>

      <Card>
        <CardHeader icon={Link2} title="Quick links" subtitle="Open the connected tools" />
        <CardBody>
          <ul className="space-y-2.5">
            <li>
              <ExtLink href={info.links.n8nWorkflow || info.links.n8n}>
                n8n workflow (local)
              </ExtLink>
            </li>
            <li>
              <ExtLink href={info.links.trelloBoard}>Trello board “AI Support Tickets”</ExtLink>
            </li>
            <li>
              <ExtLink href={info.links.sheet}>Google Sheet “AI Email Log”</ExtLink>
            </li>
            <li>
              <ExtLink href={info.links.gmail}>Gmail test inbox</ExtLink>
            </li>
          </ul>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          icon={Wrench}
          title="Maintenance & about"
          subtitle={`${APP_VERSION} · runs only on this computer`}
        />
        <CardBody className="space-y-4">
          <div>
            <Button icon={Trash2} onClick={clearCache} loading={clearing}>
              Clear cache & reload data
            </Button>
            <p className="mt-1.5 text-xs text-text-muted">
              Data is cached briefly to respect free API quotas (Sheets 30 s, Trello 20 s, Gmail 60
              s). Use this after editing the Sheet or board by hand.
            </p>
          </div>
          <ul className="space-y-1 border-t border-border pt-3 text-xs text-text-muted">
            <li>
              Frontend http://localhost:3000 · backend http://127.0.0.1:3001 (not reachable from the
              network)
            </li>
            <li>
              The dashboard never sends emails or Telegram messages and never calls Gemini/Groq.
            </li>
            <li>Zero budget: free and open-source tools only.</li>
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
