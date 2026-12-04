import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { Search, X, Rows3, Columns3, RotateCw, Ticket, Info, ArrowUpDown } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { useCounts } from '../hooks/counts-context';
import { useTicketMove } from '../hooks/useTicketMove';
import { Card, Select, Button, Skeleton, EmptyState, ErrorState } from '../components/ui';
import { TicketsTable } from '../components/tickets/TicketsTable';
import { TicketsBoard } from '../components/tickets/TicketsBoard';
import {
  CATEGORIES,
  PRIORITIES,
  PRIORITY_LABELS,
  TICKET_LISTS,
  STATUS_LABELS,
} from '../lib/constants';
import { formatTime } from '../lib/format';

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'priority', label: 'Priority (urgent first)' },
  { value: 'activity', label: 'Last Trello activity' },
];
const CATEGORY_OPTIONS = [
  { value: '', label: 'All categories' },
  ...Object.entries(CATEGORIES).map(([value, label]) => ({ value, label })),
];
const PRIORITY_OPTIONS = [
  { value: '', label: 'All priorities' },
  ...PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] })),
];

export default function TicketsPage() {
  const [params, setParams] = useSearchParams();
  const { refresh: refreshCounts } = useCounts();

  const view = params.get('view') === 'board' ? 'board' : 'table';
  const list = TICKET_LISTS.includes(params.get('list')) ? params.get('list') : '';
  const priority = params.get('priority') || '';
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'newest';
  const q = params.get('q') || '';

  const [search, setSearch] = useState(q);
  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (!v || (k === 'sort' && v === 'newest') || (k === 'view' && v === 'table')) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  useEffect(() => {
    const t = setTimeout(() => search.trim() !== q && update({ q: search.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // The board always shows all 5 lists, so the list filter only applies to the table.
  const api = new URLSearchParams();
  if (view === 'table' && list) api.set('list', list);
  if (priority) api.set('priority', priority);
  if (category) api.set('category', category);
  if (sort !== 'newest') api.set('sort', sort);
  if (q) api.set('q', q);
  const qs = api.toString();
  const { data, error, loading, refresh } = useApi(`/tickets${qs ? `?${qs}` : ''}`, {
    pollMs: 60_000,
  });

  const { move, listOf, pending } = useTicketMove(async () => {
    await refresh();
    refreshCounts();
  });

  const hasFilters = Boolean(list || priority || category || q);
  const counts = data?.counts;

  return (
    <div className="space-y-4">
      {/* Toolbar: filters in one row above the data */}
      <Card className="space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-9 min-w-56 flex-1 items-center gap-2 rounded-lg border border-border bg-background/50 px-3 text-sm focus-within:border-primary/60">
            <Search className="size-4 text-text-muted" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket ref, subject, summary or customer…"
              aria-label="Search tickets"
              maxLength={100}
              className="min-w-0 flex-1 bg-transparent text-text placeholder:text-text-muted focus:outline-none"
            />
          </label>
          <div
            className="flex rounded-lg border border-border p-0.5"
            role="group"
            aria-label="View"
          >
            {[
              ['table', 'Table', Rows3],
              ['board', 'Board', Columns3],
            ].map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => update({ view: key })}
                className={clsx(
                  'flex h-8 items-center gap-1.5 rounded-md px-3 text-sm transition',
                  view === key ? 'bg-primary/20 text-text' : 'text-text-muted hover:text-text',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          <Button
            size="sm"
            variant="ghost"
            icon={RotateCw}
            onClick={refresh}
            loading={loading && !!data}
            aria-label="Refresh tickets"
          >
            {data ? formatTime(data.updatedAt) : 'Refresh'}
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Select
            label="Trello list"
            value={view === 'board' ? '' : list}
            disabled={view === 'board'}
            onChange={(v) => update({ list: v })}
            options={[
              { value: '', label: `All lists${counts ? ` (${counts.all})` : ''}` },
              ...TICKET_LISTS.map((l) => ({
                value: l,
                label: `${STATUS_LABELS[l]}${counts ? ` (${counts[l]})` : ''}`,
              })),
            ]}
          />
          <Select
            label="Priority"
            value={priority}
            onChange={(v) => update({ priority: v })}
            options={PRIORITY_OPTIONS}
          />
          <Select
            label="Category"
            value={category}
            onChange={(v) => update({ category: v })}
            options={CATEGORY_OPTIONS}
          />
          <Select
            label="Sort"
            icon={ArrowUpDown}
            value={sort}
            onChange={(v) => update({ sort: v })}
            options={SORTS}
          />
        </div>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            icon={X}
            onClick={() => {
              setSearch('');
              setParams(view === 'board' ? { view } : {}, { replace: true });
            }}
          >
            Clear filters
          </Button>
        )}
      </Card>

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

      {!data && loading && (
        <Card className="space-y-2 p-4" role="status" aria-label="Loading tickets">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </Card>
      )}
      {!data && error && (
        <Card>
          <ErrorState
            title="Could not load tickets"
            message={error.message}
            onRetry={refresh}
            retrying={loading}
          />
        </Card>
      )}

      {data &&
        (data.items.length === 0 ? (
          <Card>
            <EmptyState
              icon={Ticket}
              title={hasFilters ? 'No tickets match your filters' : 'No tickets on the board'}
              description={
                hasFilters
                  ? 'Clear the filters or try another search.'
                  : 'Tickets created by the automation will appear here.'
              }
              className="py-16"
            />
          </Card>
        ) : view === 'board' ? (
          <TicketsBoard items={data.items} listOf={listOf} pending={pending} onMove={move} />
        ) : (
          <Card className="p-2">
            <TicketsTable items={data.items} listOf={listOf} pending={pending} onMove={move} />
            <p className="px-2.5 pt-2 pb-1 text-xs text-text-muted">
              {data.total} ticket{data.total === 1 ? '' : 's'} · status changes move the card in
              Trello and never email the customer.
            </p>
          </Card>
        ))}
    </div>
  );
}
