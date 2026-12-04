import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import {
  Search,
  CalendarDays,
  RotateCw,
  XCircle,
  AlertTriangle,
  Info,
  ExternalLink,
  Workflow,
  ShieldCheck,
  Layers,
  Hourglass,
  FileWarning,
  Ban,
} from 'lucide-react';
import { useApi } from '../hooks/useApi';
import {
  Card,
  CardHeader,
  CardBody,
  Select,
  Button,
  Skeleton,
  EmptyState,
  ErrorState,
  Badge,
  Table,
  THead,
  TBody,
  TR,
  TH,
  TD,
} from '../components/ui';
import { formatDateTime, relativeTime, formatTime } from '../lib/format';

const KINDS = [
  { key: '', label: 'All problems', icon: Layers },
  { key: 'workflow_error', label: 'Workflow errors', icon: XCircle },
  { key: 'stuck', label: 'Stuck runs', icon: Hourglass },
  { key: 'done_with_errors', label: 'Done with errors', icon: FileWarning },
  { key: 'invalid', label: 'Invalid emails', icon: Ban },
];
const RANGES = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'all', label: 'All time' },
];
const SEVERITY = {
  error: { icon: XCircle, cls: 'text-danger', label: 'Error' },
  warning: { icon: AlertTriangle, cls: 'text-warning', label: 'Warning' },
  info: { icon: Info, cls: 'text-info', label: 'Info' },
};
const EXEC_STATUS = {
  success: 'success',
  error: 'danger',
  crashed: 'danger',
  running: 'info',
  waiting: 'warning',
  canceled: 'neutral',
};

function duration(a, b) {
  if (!a || !b) return '—';
  const ms = Date.parse(b) - Date.parse(a);
  return Number.isFinite(ms) && ms >= 0 ? `${(ms / 1000).toFixed(1)} s` : '—';
}

function EventItem({ e }) {
  const s = SEVERITY[e.severity] || SEVERITY.info;
  const Icon = s.icon;
  return (
    <li className="flex gap-3 py-3.5">
      <Icon className={clsx('mt-0.5 size-5 shrink-0', s.cls)} aria-label={s.label} role="img" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-text">{e.title}</p>
          {e.errorType && (
            <Badge
              variant={
                e.errorType === 'TEMPORARY'
                  ? 'warning'
                  : e.errorType === 'PERMANENT'
                    ? 'danger'
                    : 'neutral'
              }
            >
              {e.errorType}
            </Badge>
          )}
          <time
            dateTime={e.at}
            className="ml-auto text-xs text-text-muted"
            title={formatDateTime(e.at)}
          >
            {relativeTime(e.at)}
          </time>
        </div>
        {e.message && <p className="text-sm break-words text-text-muted">{e.message}</p>}
        {e.recommendedAction && (
          <p className="text-sm text-text">
            <span className="text-text-muted">Recommended: </span>
            {e.recommendedAction}
          </p>
        )}
        <div className="flex flex-wrap gap-3 pt-0.5 text-xs">
          {e.messageId && (
            <Link to={`/inbox/${e.messageId}`} className="text-primary-soft hover:underline">
              Open email in Smart Inbox
            </Link>
          )}
          {e.executionUrl && (
            <a
              href={e.executionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-primary-soft hover:underline"
            >
              Open execution in n8n <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          )}
          {!e.executionUrl && e.executionId && (
            <span className="text-text-muted">Execution ID {e.executionId}</span>
          )}
        </div>
      </div>
    </li>
  );
}

function Executions({ n8n }) {
  return (
    <Card>
      <CardHeader
        icon={Workflow}
        title="Recent n8n executions"
        subtitle="Last 20 runs of the main workflow (n8n API, read-only)"
      />
      <CardBody className="px-2 sm:px-3">
        {!n8n.configured ? (
          <p className="px-2 pb-2 text-sm text-text-muted">
            n8n status not configured. Add N8N_API_KEY and N8N_WORKFLOW_ID to server/.env to see
            executions here.
          </p>
        ) : n8n.error ? (
          <ErrorState title="Could not load executions" message={n8n.error} className="py-8" />
        ) : !n8n.executions.length ? (
          <EmptyState
            icon={Workflow}
            title="No executions yet"
            description="Executions appear when the Gmail trigger finds new emails."
            className="py-8"
          />
        ) : (
          <Table>
            <THead>
              <TR>
                <TH>Status</TH>
                <TH>Execution</TH>
                <TH>Started</TH>
                <TH>Duration</TH>
                <TH>Mode</TH>
                <TH>
                  <span className="sr-only">Open in n8n</span>
                </TH>
              </TR>
            </THead>
            <TBody>
              {n8n.executions.map((x) => (
                <TR key={x.id}>
                  <TD>
                    <Badge variant={EXEC_STATUS[x.status] || 'neutral'}>{x.status}</Badge>
                  </TD>
                  <TD className="font-medium text-text">#{x.id}</TD>
                  <TD
                    className="whitespace-nowrap text-text-muted"
                    title={formatDateTime(x.startedAt)}
                  >
                    {relativeTime(x.startedAt)}
                  </TD>
                  <TD className="text-text-muted tabular-nums">
                    {duration(x.startedAt, x.stoppedAt)}
                  </TD>
                  <TD className="text-text-muted">{x.mode || '—'}</TD>
                  <TD className="text-right">
                    <a
                      href={x.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-grid size-8 place-items-center rounded-lg text-text-muted hover:bg-elevated hover:text-text"
                      aria-label={`Open execution ${x.id} in n8n`}
                    >
                      <ExternalLink className="size-4" aria-hidden="true" />
                    </a>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </CardBody>
    </Card>
  );
}

export default function LogsPage() {
  const [params, setParams] = useSearchParams();
  const kind = params.get('kind') || '';
  const range = RANGES.some((r) => r.value === params.get('range')) ? params.get('range') : '7d';
  const q = params.get('q') || '';
  const [search, setSearch] = useState(q);

  const set = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (!v || (k === 'range' && v === '7d')) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };
  useEffect(() => {
    const t = setTimeout(() => search.trim() !== q && set({ q: search.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const api = new URLSearchParams({ range });
  if (kind) api.set('kind', kind);
  if (q) api.set('q', q);
  const { data, error, loading, refresh } = useApi(`/logs?${api}`, { pollMs: 60_000 });

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center gap-2 p-3">
        <label className="flex h-9 min-w-56 flex-1 items-center gap-2 rounded-lg border border-border bg-background/50 px-3 text-sm focus-within:border-primary/60">
          <Search className="size-4 text-text-muted" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search node, message or subject…"
            aria-label="Search logs"
            maxLength={100}
            className="min-w-0 flex-1 bg-transparent text-text placeholder:text-text-muted focus:outline-none"
          />
        </label>
        <Select
          label="Date range"
          icon={CalendarDays}
          value={range}
          onChange={(v) => set({ range: v })}
          options={RANGES}
          className="w-44"
        />
        <Button
          size="sm"
          variant="ghost"
          icon={RotateCw}
          onClick={refresh}
          loading={loading && !!data}
          aria-label="Refresh logs"
        >
          {data ? formatTime(data.updatedAt) : 'Refresh'}
        </Button>
      </Card>

      <section aria-label="Problem types" className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {KINDS.map(({ key, label, icon: Icon }) => {
          const count = data ? data.counts[key || 'all'] : null;
          const active = kind === key;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={active}
              onClick={() => set({ kind: key })}
              className={clsx(
                'flex flex-col items-start rounded-card border p-3 text-left transition',
                active
                  ? 'border-primary/60 bg-primary/10'
                  : 'border-border bg-card hover:border-primary/40',
              )}
            >
              <span className="flex items-center gap-2 text-xs font-medium text-text-muted">
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </span>
              <span className="mt-1.5 text-2xl font-bold text-text tabular-nums">
                {count ?? '·'}
              </span>
            </button>
          );
        })}
      </section>

      {data?.warnings?.map((w) => (
        <p
          key={w.source}
          role="status"
          className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-text"
        >
          <Info className="size-4 shrink-0 text-warning" aria-hidden="true" />
          {w.message}
        </p>
      ))}

      <Card>
        <CardHeader
          icon={Layers}
          title="Problems & events"
          subtitle="From the errors tab and the log (stuck runs = PROCESSING for more than 10 minutes)"
        />
        <CardBody>
          {!data && loading && (
            <div className="space-y-3" role="status" aria-label="Loading logs">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          )}
          {!data && error && (
            <ErrorState title="Could not load logs" message={error.message} onRetry={refresh} />
          )}
          {data && !data.items.length && (
            <EmptyState
              icon={ShieldCheck}
              title={kind || q ? 'Nothing matches' : 'No problems in this period'}
              description={
                kind || q
                  ? 'Try another filter or a wider date range.'
                  : 'No workflow errors, stuck runs or invalid emails were recorded.'
              }
              className="py-10"
            />
          )}
          {data && data.items.length > 0 && (
            <ul className="divide-y divide-border/70">
              {data.items.map((e) => (
                <EventItem key={e.id} e={e} />
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      {data && <Executions n8n={data.n8n} />}
    </div>
  );
}
