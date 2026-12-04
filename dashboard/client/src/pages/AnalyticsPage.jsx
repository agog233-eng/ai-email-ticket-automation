import { useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  RotateCw,
  Mail,
  UserRound,
  PenLine,
  Ticket,
  Timer,
  Coins,
  Cpu,
  Languages,
  Gauge,
  Smile,
  ListChecks,
  FlaskConical,
} from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { Card, Select, Button, Skeleton, ErrorState } from '../components/ui';
import { TrendChart } from '../components/overview/TrendChart';
import { CategoryDonut } from '../components/overview/CategoryDonut';
import { HBarList } from '../components/analytics/HBarList';
import { formatNumber, formatTime } from '../lib/format';
import { PRIORITY_LABELS } from '../lib/constants';
import { languageLabel, providerLabel, sentimentLabel } from '../lib/labels';

const RANGES = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'all', label: 'All time' },
];

const STATUS_LABELS = {
  DONE: 'Done',
  NEEDS_REVIEW: 'Needs review',
  DONE_WITH_ERRORS: 'Done with errors',
  INVALID_MANUAL_REVIEW: 'Invalid (manual review)',
  PROCESSING: 'Processing / stuck',
};

const seconds = (ms) => (ms === null ? '—' : `${(ms / 1000).toFixed(1)} s`);
const rate = (r) => (r.pct === null ? '—' : `${r.pct}%`);

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-sm font-medium text-text">
        <span className="grid size-8 place-items-center rounded-lg bg-primary/12 text-primary-soft ring-1 ring-primary/20">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        {label}
      </div>
      <p className="mt-3 text-2xl font-bold tracking-tight text-text tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-text-muted">{sub}</p>
    </Card>
  );
}

export default function AnalyticsPage() {
  const [params, setParams] = useSearchParams();
  const range = RANGES.some((r) => r.value === params.get('range')) ? params.get('range') : '7d';
  const label = RANGES.find((r) => r.value === range).label;
  const { data, error, loading, refresh } = useApi(`/analytics?range=${range}`, { pollMs: 60_000 });

  const toolbar = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <p className="mr-auto flex items-center gap-1.5 text-xs text-text-muted">
        <FlaskConical className="size-3.5" aria-hidden="true" />
        Measured from the live log. Synthetic test accuracy is documented separately in
        docs/TEST_RESULTS.md.
      </p>
      <Button
        size="sm"
        variant="ghost"
        icon={RotateCw}
        onClick={refresh}
        loading={loading && !!data}
        aria-label="Refresh analytics"
      >
        {data ? formatTime(data.updatedAt) : 'Refresh'}
      </Button>
      <Select
        label="Date range"
        icon={CalendarDays}
        value={range}
        onChange={(v) => setParams(v === '7d' ? {} : { range: v }, { replace: true })}
        options={RANGES}
        className="w-44"
      />
    </div>
  );

  if (!data) {
    return (
      <div className="space-y-6">
        {toolbar}
        {error ? (
          <Card>
            <ErrorState
              title="Could not load analytics"
              message={error.message}
              onRetry={refresh}
            />
          </Card>
        ) : (
          <div
            className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6"
            role="status"
            aria-label="Loading analytics"
          >
            {Array.from({ length: 12 }, (_, i) => (
              <Skeleton
                key={i}
                className={
                  i < 6 ? 'h-28 rounded-card' : 'col-span-2 h-64 rounded-card md:col-span-3'
                }
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  const { totals, rates, processing, tokens } = data;

  return (
    <div className="space-y-6">
      {toolbar}
      {data.range.truncated && (
        <p className="text-xs text-text-muted">“All time” shows the last 120 days.</p>
      )}

      <section
        aria-label="Key rates"
        className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6"
      >
        <Stat
          icon={Mail}
          label="Emails"
          value={formatNumber(totals.emails)}
          sub={`${totals.classified} classified by AI`}
        />
        <Stat
          icon={UserRound}
          label="Human review rate"
          value={rate(rates.humanReview)}
          sub={`of ${rates.humanReview.n} classified emails`}
        />
        <Stat
          icon={PenLine}
          label="Draft success"
          value={rate(rates.draftSuccess)}
          sub={`${rates.draftSuccess.created} created · ${rates.draftSuccess.failed} failed`}
        />
        <Stat
          icon={Ticket}
          label="Ticket rate"
          value={rate(rates.ticketCreated)}
          sub={`${totals.tickets} tickets from ${rates.ticketCreated.n} emails`}
        />
        <Stat
          icon={Timer}
          label="Processing time"
          value={seconds(processing.avgMs)}
          sub={`avg · median ${seconds(processing.medianMs)} · max ${seconds(processing.maxMs)}`}
        />
        <Stat
          icon={Coins}
          label="Tokens per email"
          value={tokens.avgIn === null ? '—' : `${tokens.avgIn} / ${tokens.avgOut}`}
          sub={`avg in / out · ${formatNumber(tokens.totalIn + tokens.totalOut)} total`}
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-12">
        <TrendChart
          className="xl:col-span-7"
          trend={data.volume}
          total={totals.emails}
          delta={null}
          rangeLabel={label}
          bucket={range === 'today' ? 'hour' : 'day'}
        />
        <CategoryDonut className="xl:col-span-5" categories={data.categories} rangeLabel={label} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <HBarList
          icon={Cpu}
          title="AI provider usage"
          subtitle={`Gemini vs Groq fallback · AI OK rate ${rate(rates.aiOk)}`}
          items={data.providers}
          labelOf={providerLabel}
        />
        <HBarList
          icon={Gauge}
          title="Priority (final)"
          subtitle="After deterministic routing rules"
          items={data.priorities}
          labelOf={(k) => PRIORITY_LABELS[k] || k}
        />
        <HBarList
          icon={Languages}
          title="Languages"
          subtitle="Detected by AI"
          items={data.languages}
          labelOf={languageLabel}
        />
        <HBarList
          icon={Smile}
          title="Sentiment"
          subtitle="Detected by AI"
          items={data.sentiments}
          labelOf={sentimentLabel}
        />
        <HBarList
          icon={ListChecks}
          title="Processing status"
          subtitle="Final status in the log"
          items={data.statuses}
          labelOf={(k) => STATUS_LABELS[k] || k}
          className="lg:col-span-2 xl:col-span-2"
        />
      </div>
    </div>
  );
}
