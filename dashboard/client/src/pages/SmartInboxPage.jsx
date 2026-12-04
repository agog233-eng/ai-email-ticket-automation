import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { Search, X, CalendarDays, Inbox, Info } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { useCounts } from '../hooks/counts-context';
import { Card, Select, Button, EmptyState } from '../components/ui';
import { InboxList } from '../components/inbox/InboxList';
import { EmailDetail } from '../components/inbox/EmailDetail';
import { CATEGORIES, PRIORITY_LABELS, PRIORITIES } from '../lib/constants';

const TABS = [
  ['all', 'All'],
  ['new', 'New'],
  ['in_progress', 'In Progress'],
  ['waiting', 'Waiting'],
  ['human_review', 'Human Review'],
  ['resolved', 'Resolved'],
  ['no_ticket', 'No ticket'],
];
const FILTER_KEYS = ['status', 'category', 'priority', 'range', 'q', 'page'];

const CATEGORY_OPTIONS = [
  { value: '', label: 'All categories' },
  ...Object.entries(CATEGORIES).map(([value, label]) => ({ value, label })),
  { value: 'UNCLASSIFIED', label: 'Unclassified' },
];
const PRIORITY_OPTIONS = [
  { value: '', label: 'All priorities' },
  ...PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] })),
];
const RANGE_OPTIONS = [
  { value: 'all', label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
];

const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches;

export default function SmartInboxPage() {
  const { messageId } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { refresh: refreshCounts } = useCounts();

  const status = params.get('status') || 'all';
  const category = params.get('category') || '';
  const priority = params.get('priority') || '';
  const range = params.get('range') || 'all';
  const q = params.get('q') || '';

  // Search box: local state, pushed to the URL after a short pause (debounce).
  const [search, setSearch] = useState(q);
  const [lastQ, setLastQ] = useState(q);
  if (q !== lastQ) {
    // URL changed from outside (e.g. the global top-bar search): sync the input.
    setLastQ(q);
    setSearch(q);
  }

  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (
        v === '' ||
        v === null ||
        v === undefined ||
        (k === 'status' && v === 'all') ||
        (k === 'range' && v === 'all') ||
        (k === 'page' && v === 1)
      )
        next.delete(k);
      else next.set(k, String(v));
    }
    if (!('page' in changes)) next.delete('page'); // new filter -> back to page 1
    setParams(next, { replace: true });
  };

  useEffect(() => {
    const t = setTimeout(() => {
      if (search.trim() !== q) update({ q: search.trim() });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const apiQuery = new URLSearchParams();
  for (const k of FILTER_KEYS) if (params.get(k)) apiQuery.set(k, params.get(k));
  const qs = apiQuery.toString();
  const list = useApi(`/inbox${qs ? `?${qs}` : ''}`, { pollMs: 60_000 });
  const search_ = qs ? `?${qs}` : '';

  // Desktop: open the first email automatically so the detail pane is never empty.
  const firstId = list.data?.items?.[0]?.messageId;
  useEffect(() => {
    if (!messageId && firstId && isDesktop())
      navigate(`/inbox/${firstId}${search_}`, { replace: true });
  }, [messageId, firstId, search_, navigate]);

  // Mobile: list and detail swap places, so start the newly shown view at the top.
  useEffect(() => {
    if (!isDesktop()) window.scrollTo({ top: 0 });
  }, [messageId]);

  const hasFilters = Boolean(category || priority || range !== 'all' || q);
  const counts = list.data?.counts;

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)] xl:grid-cols-[440px_minmax(0,1fr)]">
      {/* ---------------- List column (hidden on mobile while an email is open) */}
      <section
        aria-label="Email list"
        className={clsx('min-w-0 space-y-3', messageId && 'hidden lg:block')}
      >
        <div
          role="group"
          aria-label="Ticket status"
          className="-mx-1 flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1"
        >
          {TABS.map(([key, label]) => {
            const active = status === key;
            return (
              <button
                key={key}
                aria-pressed={active}
                onClick={() => update({ status: key })}
                className={clsx(
                  'flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition',
                  active
                    ? 'bg-primary/20 text-text'
                    : 'text-text-muted hover:bg-elevated hover:text-text',
                )}
              >
                {label}
                <span
                  className={clsx(
                    'rounded-md px-1.5 text-[11px] tabular-nums',
                    active ? 'bg-primary text-white' : 'bg-elevated',
                  )}
                >
                  {counts ? counts[key] : '·'}
                </span>
              </button>
            );
          })}
        </div>

        <label className="flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm transition focus-within:border-primary/60">
          <Search className="size-4 text-text-muted" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer, subject or ticket ref…"
            aria-label="Search emails"
            maxLength={100}
            className="min-w-0 flex-1 bg-transparent text-text placeholder:text-text-muted focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Select
            label="Category"
            value={category}
            onChange={(v) => update({ category: v })}
            options={CATEGORY_OPTIONS}
          />
          <Select
            label="Priority"
            value={priority}
            onChange={(v) => update({ priority: v })}
            options={PRIORITY_OPTIONS}
          />
          <Select
            label="Date range"
            icon={CalendarDays}
            value={range}
            onChange={(v) => update({ range: v })}
            options={RANGE_OPTIONS}
            className="col-span-2 sm:col-span-1"
          />
        </div>

        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            icon={X}
            onClick={() => {
              setSearch('');
              setParams(status === 'all' ? {} : { status }, { replace: true });
            }}
          >
            Clear filters
          </Button>
        )}

        {list.data?.warnings?.length > 0 && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-text"
          >
            <Info className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
            {list.data.warnings.map((w) => w.message).join(' ')}
          </p>
        )}

        <InboxList
          data={list.data}
          error={list.error}
          loading={list.loading}
          selectedId={messageId}
          search={search_}
          onPage={(p) => update({ page: p })}
          onRetry={list.refresh}
        />
      </section>

      {/* ---------------- Detail column */}
      <section
        aria-label="Email detail"
        className={clsx('min-w-0', !messageId && 'hidden lg:block')}
      >
        <div>
          {messageId ? (
            <EmailDetail
              key={messageId}
              messageId={messageId}
              backTo={`/inbox${search_}`}
              onChanged={() => {
                list.refresh();
                refreshCounts();
              }}
            />
          ) : (
            <Card>
              <EmptyState
                icon={Inbox}
                title="Select an email"
                description="Choose an email on the left to see the original message, AI analysis, ticket and draft."
                className="py-24"
              />
            </Card>
          )}
        </div>
      </section>
    </div>
  );
}
