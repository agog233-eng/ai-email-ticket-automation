import clsx from 'clsx';
import {
  Mail,
  SquareKanban,
  Sheet,
  Sparkles,
  Send,
  Workflow,
  RotateCw,
  Activity,
} from 'lucide-react';
import { Card, CardHeader, CardBody, Button, Skeleton, ErrorState } from './ui';
import { useHealth } from '../hooks/health-context';

const ICONS = {
  gmail: Mail,
  trello: SquareKanban,
  sheets: Sheet,
  ai: Sparkles,
  telegram: Send,
  n8n: Workflow,
};

const STATUS_UI = {
  ok: {
    label: 'Connected',
    dot: 'bg-success',
    text: 'text-success',
    ring: 'ring-success/25 bg-success/10',
  },
  error: {
    label: 'Error',
    dot: 'bg-danger',
    text: 'text-danger',
    ring: 'ring-danger/25 bg-danger/10',
  },
  not_configured: {
    label: 'Not configured',
    dot: 'bg-text-muted/60',
    text: 'text-text-muted',
    ring: 'ring-border bg-elevated',
  },
  unknown: {
    label: 'Unknown',
    dot: 'bg-text-muted/60',
    text: 'text-text-muted',
    ring: 'ring-border bg-elevated',
  },
};

function Tile({ item }) {
  const Icon = ICONS[item.id] || Activity;
  const ui = STATUS_UI[item.status] || STATUS_UI.unknown;
  const label = item.derived && item.status === 'ok' ? 'Working' : ui.label;
  return (
    <div className="flex flex-col items-center rounded-xl border border-border bg-background/40 p-4 text-center">
      <Icon className="size-7 text-primary-soft" aria-hidden="true" />
      <p className="mt-2 text-sm font-semibold text-text">{item.name}</p>
      <span
        className={clsx(
          'mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
          ui.ring,
          ui.text,
        )}
      >
        <span className={clsx('size-1.5 rounded-full', ui.dot)} aria-hidden="true" />
        {label}
      </span>
      <p className="mt-2 text-xs leading-snug break-words text-text-muted">{item.message}</p>
    </div>
  );
}

export function IntegrationHealth({ className, compact = false }) {
  const { data, error, loading, refresh } = useHealth();
  const checked = data?.checkedAt ? new Date(data.checkedAt).toLocaleTimeString() : null;

  return (
    <Card className={className}>
      <CardHeader
        icon={Activity}
        title="Integration Health"
        subtitle={
          checked ? `Real checks · last checked ${checked}` : 'Real checks against each service'
        }
        action={
          <Button
            size="sm"
            variant="ghost"
            icon={RotateCw}
            onClick={refresh}
            loading={loading && !!data}
            aria-label="Re-check integrations"
          >
            Re-check
          </Button>
        }
      />
      <CardBody>
        {!data && loading && (
          <div
            className={clsx('grid grid-cols-2 gap-3 sm:grid-cols-3', !compact && 'xl:grid-cols-6')}
          >
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-36 rounded-xl" />
            ))}
          </div>
        )}
        {!data && error && (
          <ErrorState title="Health check failed" message={error.message} onRetry={refresh} />
        )}
        {data && (
          <div
            className={clsx('grid grid-cols-2 gap-3 sm:grid-cols-3', !compact && 'xl:grid-cols-6')}
          >
            {data.integrations.map((item) => (
              <Tile key={item.id} item={item} />
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  );
}
