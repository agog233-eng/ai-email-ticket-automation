import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { SearchX, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Avatar,
  CategoryBadge,
  PriorityBadge,
  StatusBadge,
  Skeleton,
  EmptyState,
  ErrorState,
  Button,
} from '../ui';
import { relativeTime, formatTime } from '../../lib/format';

function when(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const today = new Date();
  return d.toDateString() === today.toDateString() ? formatTime(iso) : relativeTime(iso);
}

function Item({ item, selected, search }) {
  const isNew = item.status === 'New Tickets';
  return (
    <li>
      <Link
        to={{ pathname: `/inbox/${item.messageId}`, search }}
        aria-current={selected ? 'true' : undefined}
        className={clsx(
          'relative flex gap-3 rounded-xl border p-3 transition duration-150',
          selected
            ? 'border-primary/60 bg-primary/10 shadow-[var(--shadow-glow)]'
            : 'border-border bg-card hover:border-primary/40 hover:bg-elevated/60',
        )}
      >
        <span
          className={clsx(
            'mt-3.5 size-2 shrink-0 rounded-full',
            isNew ? 'bg-primary-soft' : 'bg-transparent',
          )}
          aria-hidden="true"
        />
        <Avatar name={item.senderName} email={item.senderEmail} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p
              className={clsx(
                'truncate text-sm',
                isNew ? 'font-semibold text-text' : 'font-medium text-text',
              )}
            >
              {item.senderName || item.senderEmail || 'Unknown sender'}
            </p>
            <time dateTime={item.receivedAt} className="shrink-0 text-xs text-text-muted">
              {when(item.receivedAt)}
            </time>
          </div>
          <p className="mt-0.5 truncate text-sm text-text">{item.subject || '(no subject)'}</p>
          <p className="mt-0.5 truncate text-xs text-text-muted">
            {item.snippet || item.summary || ''}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <CategoryBadge category={item.category} />
            {item.priority && <PriorityBadge priority={item.priority} />}
            <StatusBadge status={item.status} />
            {isNew && <span className="sr-only">New ticket</span>}
          </div>
        </div>
      </Link>
    </li>
  );
}

export function InboxList({ data, error, loading, selectedId, search, onPage, onRetry }) {
  if (!data && loading) {
    return (
      <ul className="space-y-2" role="status" aria-label="Loading emails">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </ul>
    );
  }
  if (!data && error) {
    return <ErrorState title="Could not load emails" message={error.message} onRetry={onRetry} />;
  }
  if (!data) return null;

  if (!data.items.length) {
    return (
      <EmptyState
        icon={SearchX}
        title="No emails match"
        description="Try another tab, clear the search or widen the date range."
      />
    );
  }

  const from = (data.page - 1) * data.pageSize + 1;
  const to = from + data.items.length - 1;

  return (
    <div>
      <ul className="space-y-2" aria-label="Emails">
        {data.items.map((item) => (
          <Item
            key={item.messageId}
            item={item}
            selected={item.messageId === selectedId}
            search={search}
          />
        ))}
      </ul>
      <nav className="mt-4 flex items-center justify-between" aria-label="Pagination">
        <p className="text-sm text-text-muted">
          {from}–{to} of {data.total}
        </p>
        <div className="flex gap-2">
          <Button
            size="icon"
            icon={ChevronLeft}
            aria-label="Previous page"
            disabled={data.page <= 1}
            onClick={() => onPage(data.page - 1)}
          />
          <Button
            size="icon"
            icon={ChevronRight}
            aria-label="Next page"
            disabled={data.page >= data.pages}
            onClick={() => onPage(data.page + 1)}
          />
        </div>
      </nav>
    </div>
  );
}
