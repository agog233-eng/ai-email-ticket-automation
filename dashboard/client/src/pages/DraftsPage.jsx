import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { Search, WandSparkles, Mail, CircleCheck, CircleX, Info } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import {
  Card,
  Button,
  Skeleton,
  EmptyState,
  ErrorState,
  CategoryBadge,
  PriorityBadge,
  Badge,
} from '../components/ui';
import { DraftPanel } from '../components/inbox/DraftPanel';
import { relativeTime } from '../lib/format';

const TABS = [
  ['all', 'All'],
  ['created', 'Created'],
  ['failed', 'Failed'],
];
const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches;

function DraftPreview({ item, draftsUrl, backTo }) {
  const { data, error, loading, refresh } = useApi(`/drafts/${encodeURIComponent(item.messageId)}`);
  const ready = data && data.messageId === item.messageId;
  return (
    <div className="space-y-4">
      <Button as={Link} to={backTo} variant="ghost" size="sm" className="lg:hidden">
        ← Back to drafts
      </Button>
      <Card className="p-4">
        <h2 className="text-lg font-bold break-words text-text">
          {item.subject || '(no subject)'}
        </h2>
        <p className="mt-1 text-sm text-text-muted">
          To {item.senderEmail} · received {relativeTime(item.receivedAt)}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <CategoryBadge category={item.category} />
          {item.priority && <PriorityBadge priority={item.priority} />}
          {item.language && <Badge>{item.language}</Badge>}
          <Button
            as={Link}
            to={`/inbox/${item.messageId}`}
            size="sm"
            icon={Mail}
            className="ml-auto"
          >
            Open in Smart Inbox
          </Button>
        </div>
        {item.summary && (
          <p className="mt-3 border-t border-border pt-3 text-sm text-text-muted">
            AI summary: {item.summary}
          </p>
        )}
      </Card>

      {item.draftStatus === 'FAILED' ? (
        <DraftPanel
          draft={{ state: 'failed', reason: item.failureReason }}
          requiresReview={item.requiresReview}
          draftsUrl={draftsUrl}
        />
      ) : !ready && loading ? (
        <Card className="space-y-3 p-4" role="status" aria-label="Loading draft">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-40" />
        </Card>
      ) : !ready && error ? (
        <Card>
          <ErrorState title="Could not load the draft" message={error.message} onRetry={refresh} />
        </Card>
      ) : ready ? (
        <DraftPanel
          draft={data.draft}
          requiresReview={data.requiresReview}
          draftsUrl={data.draftsUrl}
        />
      ) : null}
    </div>
  );
}

export default function DraftsPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const q = params.get('q') || '';
  const selectedId = params.get('id');
  const [search, setSearch] = useState(q);

  const set = (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (!v || (k === 'status' && v === 'all')) next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  useEffect(() => {
    const t = setTimeout(() => search.trim() !== q && set({ q: search.trim() }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const api = new URLSearchParams();
  if (status !== 'all') api.set('status', status);
  if (q) api.set('q', q);
  const { data, error, loading, refresh } = useApi(`/drafts${api.toString() ? `?${api}` : ''}`, {
    pollMs: 60_000,
  });

  const items = data?.items || [];
  const selected = items.find((d) => d.messageId === selectedId) || null;

  // Desktop: preview the first draft automatically.
  useEffect(() => {
    if (!selectedId && items[0] && isDesktop()) set({ id: items[0].messageId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, items[0]?.messageId]);

  // Mobile: list and preview swap places, so start the newly shown view at the top.
  useEffect(() => {
    if (!isDesktop()) window.scrollTo({ top: 0 });
  }, [selectedId]);

  const backParams = new URLSearchParams(params);
  backParams.delete('id');

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm text-text-muted">
        <Info className="mt-0.5 size-4 shrink-0 text-primary-soft" aria-hidden="true" />
        AI drafts are saved in Gmail Drafts and are never sent automatically. A person reviews,
        edits and sends each reply in Gmail.
      </p>

      <div className="grid gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
        <section
          aria-label="Draft list"
          className={clsx('min-w-0 space-y-3', selected && 'hidden lg:block')}
        >
          <div
            role="group"
            aria-label="Draft status"
            className="flex gap-1 rounded-xl border border-border bg-card p-1"
          >
            {TABS.map(([key, label]) => (
              <button
                key={key}
                aria-pressed={status === key}
                onClick={() => set({ status: key, id: '' })}
                className={clsx(
                  'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition',
                  status === key
                    ? 'bg-primary/20 text-text'
                    : 'text-text-muted hover:bg-elevated hover:text-text',
                )}
              >
                {label}
                <span className="rounded-md bg-elevated px-1.5 text-[11px] tabular-nums">
                  {data ? data.counts[key] : '·'}
                </span>
              </button>
            ))}
          </div>
          <label className="flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm focus-within:border-primary/60">
            <Search className="size-4 text-text-muted" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject, customer or summary…"
              aria-label="Search drafts"
              maxLength={100}
              className="min-w-0 flex-1 bg-transparent text-text placeholder:text-text-muted focus:outline-none"
            />
          </label>

          {!data && loading && (
            <div className="space-y-2" role="status" aria-label="Loading drafts">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-20 rounded-xl" />
              ))}
            </div>
          )}
          {!data && error && (
            <ErrorState title="Could not load drafts" message={error.message} onRetry={refresh} />
          )}
          {data && !items.length && (
            <EmptyState
              icon={WandSparkles}
              title="No drafts here"
              description={
                q ? 'Try another search.' : 'Drafts appear when the automation writes a reply.'
              }
            />
          )}
          {data && items.length > 0 && (
            <ul className="space-y-2" aria-label="Drafts">
              {items.map((d) => {
                const active = d.messageId === selectedId;
                const failed = d.draftStatus === 'FAILED';
                return (
                  <li key={d.messageId}>
                    <button
                      type="button"
                      onClick={() => set({ id: d.messageId })}
                      aria-current={active ? 'true' : undefined}
                      className={clsx(
                        'flex w-full items-start gap-3 rounded-xl border p-3 text-left transition',
                        active
                          ? 'border-primary/60 bg-primary/10'
                          : 'border-border bg-card hover:border-primary/40 hover:bg-elevated/60',
                      )}
                    >
                      {failed ? (
                        <CircleX
                          className="mt-0.5 size-4 shrink-0 text-danger"
                          aria-label="Draft failed"
                          role="img"
                        />
                      ) : (
                        <CircleCheck
                          className="mt-0.5 size-4 shrink-0 text-success"
                          aria-label="Draft created"
                          role="img"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-sm font-medium text-text">
                            {d.subject || '(no subject)'}
                          </p>
                          <time
                            dateTime={d.receivedAt}
                            className="shrink-0 text-xs text-text-muted"
                          >
                            {relativeTime(d.receivedAt)}
                          </time>
                        </div>
                        <p className="truncate text-xs text-text-muted">
                          {failed ? `Failed: ${d.failureReason}` : d.senderEmail}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <CategoryBadge category={d.category} />
                          {d.requiresReview && <Badge variant="review">Review</Badge>}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section
          aria-label="Draft preview"
          className={clsx('min-w-0', !selected && 'hidden lg:block')}
        >
          {selected ? (
            <DraftPreview
              key={selected.messageId}
              item={selected}
              draftsUrl={data.draftsUrl}
              backTo={`/drafts${backParams.toString() ? `?${backParams}` : ''}`}
            />
          ) : (
            <Card>
              <EmptyState
                icon={WandSparkles}
                title="Select a draft"
                description="Pick a draft on the left to read, copy or open it in Gmail."
                className="py-24"
              />
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
