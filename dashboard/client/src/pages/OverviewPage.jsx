import { useSearchParams } from 'react-router-dom';
import {
  Mail,
  Ticket,
  TriangleAlert,
  CircleCheck,
  UserRound,
  CircleX,
  CalendarDays,
  RotateCw,
  Info,
} from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { Card, Skeleton, ErrorState, Button } from '../components/ui';
import { KpiCard } from '../components/overview/KpiCard';
import { TrendChart } from '../components/overview/TrendChart';
import { CategoryDonut } from '../components/overview/CategoryDonut';
import { PriorityBars } from '../components/overview/PriorityBars';
import { RecentTickets } from '../components/overview/RecentTickets';
import { ActivityFeed } from '../components/overview/ActivityFeed';
import { TimeSavedCard } from '../components/overview/TimeSavedCard';
import { IntegrationHealth } from '../components/IntegrationHealth';
import { StaleBanner } from '../components/StaleBanner';
import { formatTime } from '../lib/format';

const RANGES = [
  { key: 'today', label: 'Today', period: 'day' },
  { key: '7d', label: 'Last 7 days', period: '7 days' },
  { key: '30d', label: 'Last 30 days', period: '30 days' },
];

function Toolbar({ range, onRange, updatedAt, loading, onRefresh }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <p className="mr-auto text-xs text-text-muted sm:mr-0" aria-live="polite">
        {updatedAt ? `Data from ${formatTime(updatedAt)}` : ''}
      </p>
      <Button
        size="sm"
        variant="ghost"
        icon={RotateCw}
        onClick={onRefresh}
        loading={loading}
        aria-label="Refresh data"
      >
        Refresh
      </Button>
      <label className="relative flex h-9 items-center gap-2 rounded-lg border border-border bg-card pl-3 text-sm transition focus-within:border-primary/60 hover:border-primary/40">
        <CalendarDays className="size-4 text-text-muted" aria-hidden="true" />
        <select
          aria-label="Date range"
          value={range}
          onChange={(e) => onRange(e.target.value)}
          className="h-full cursor-pointer appearance-none bg-transparent pr-8 text-text focus:outline-none"
        >
          {RANGES.map((r) => (
            <option key={r.key} value={r.key} className="bg-card">
              {r.label}
            </option>
          ))}
        </select>
        <svg
          className="pointer-events-none absolute right-2.5 size-4 text-text-muted"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </label>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading overview">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-card" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-12">
        <Skeleton className="h-80 rounded-card xl:col-span-7" />
        <Skeleton className="h-80 rounded-card xl:col-span-5" />
      </div>
      <div className="grid gap-6 xl:grid-cols-12">
        <Skeleton className="h-72 rounded-card xl:col-span-4" />
        <Skeleton className="h-72 rounded-card xl:col-span-8" />
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const [params, setParams] = useSearchParams();
  const range = RANGES.some((r) => r.key === params.get('range')) ? params.get('range') : '7d';
  const meta = RANGES.find((r) => r.key === range);
  const { data, error, loading, refresh } = useApi(`/overview?range=${range}`, { pollMs: 60_000 });

  const setRange = (key) => setParams(key === '7d' ? {} : { range: key }, { replace: true });

  const toolbar = (
    <Toolbar
      range={range}
      onRange={setRange}
      updatedAt={data?.updatedAt}
      loading={loading && !!data}
      onRefresh={refresh}
    />
  );

  if (!data) {
    return (
      <div className="space-y-6">
        {toolbar}
        <StaleBanner />
        {error ? (
          <Card>
            <ErrorState
              title="Could not load the overview"
              message={error.message}
              onRetry={refresh}
              retrying={loading}
            />
          </Card>
        ) : (
          <OverviewSkeleton />
        )}
      </div>
    );
  }

  const { kpis, warnings } = data;
  const trelloDown = warnings.some((w) => w.source === 'trello');
  const errorsDown = warnings.some((w) => w.source === 'errors');

  return (
    <div className="space-y-6">
      {toolbar}
      <StaleBanner />

      {(warnings.length > 0 || error) && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-text"
        >
          <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <div className="space-y-0.5">
            {error && <p>Refresh failed ({error.message}). Showing the last loaded data.</p>}
            {warnings.map((w) => (
              <p key={w.source}>Partial data: {w.message}</p>
            ))}
          </div>
        </div>
      )}

      <section
        aria-label="Key metrics"
        className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6"
      >
        <KpiCard
          icon={Mail}
          label="Processed Emails"
          value={kpis.processed.value}
          delta={kpis.processed.delta}
          periodLabel={meta.period}
          hint={meta.label}
          to="/inbox"
        />
        <KpiCard
          icon={Ticket}
          label="Open Tickets"
          value={kpis.openTickets.value}
          hint={trelloDown ? 'Trello unavailable' : 'Current Trello board'}
          to="/tickets"
        />
        <KpiCard
          icon={TriangleAlert}
          tone="danger"
          label="High Priority"
          value={kpis.highPriority.value}
          delta={kpis.highPriority.delta}
          upIsGood={false}
          periodLabel={meta.period}
          hint={`Urgent + High · ${meta.label}`}
        />
        <KpiCard
          icon={CircleCheck}
          tone="success"
          label="Resolved Tickets"
          value={kpis.resolvedTickets.value}
          hint={trelloDown ? 'Trello unavailable' : 'Currently in “Resolved”'}
          to="/tickets"
        />
        <KpiCard
          icon={UserRound}
          tone="warning"
          label="Human Review Queue"
          value={kpis.humanReview.value}
          hint={trelloDown ? 'Trello unavailable' : 'Flagged & not resolved, all time'}
          to="/inbox?status=human_review"
        />
        <KpiCard
          icon={CircleX}
          tone="danger"
          label="Failed Executions"
          value={kpis.failedExecutions.value}
          delta={kpis.failedExecutions.delta}
          upIsGood={false}
          periodLabel={meta.period}
          hint={errorsDown ? 'Errors tab unavailable' : `Errors tab · ${meta.label}`}
          to="/logs"
        />
      </section>

      {!data.hasPrevious && (
        <p className="-mt-3 text-xs text-text-muted">
          Comparisons with the previous period are hidden until the log covers that whole period.
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        <TrendChart
          className="xl:col-span-7"
          trend={data.trend}
          total={kpis.processed.value}
          delta={kpis.processed.delta}
          rangeLabel={meta.label}
          bucket={data.range.bucket}
        />
        <CategoryDonut
          className="xl:col-span-5"
          categories={data.categories}
          rangeLabel={meta.label}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <PriorityBars className="xl:col-span-4" priorities={data.priorities} />
        <RecentTickets className="min-w-0 xl:col-span-8" tickets={data.recentTickets} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-12">
        <ActivityFeed className="xl:col-span-4" activity={data.activity} />
        <IntegrationHealth className="xl:col-span-5" compact />
        <TimeSavedCard
          className="lg:col-span-2 xl:col-span-3"
          timeSaved={data.timeSaved}
          rangeLabel={meta.label}
        />
      </div>
    </div>
  );
}
