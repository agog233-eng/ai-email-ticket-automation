import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ExternalLink, UserRound } from 'lucide-react';
import { CategoryBadge, PriorityBadge } from '../ui';
import { TicketStatusSelect } from './TicketStatusSelect';
import { TICKET_LISTS } from '../../lib/constants';
import { relativeTime } from '../../lib/format';

const DOT = {
  'New Tickets': 'bg-primary-soft',
  'In Progress': 'bg-info',
  'Waiting for Customer': 'bg-warning',
  'Human Review': 'bg-review',
  Resolved: 'bg-success',
};

function BoardCard({ t, list, pending, onMove }) {
  const title = t.subject || t.name;
  return (
    <li
      className={clsx(
        'rounded-xl border border-border bg-card p-3 transition hover:border-primary/40',
        pending && 'opacity-70',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-medium text-text-muted">{t.ticketRef || 'No ref'}</p>
        {t.url && (
          <a
            href={t.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-text-muted hover:text-text"
            aria-label={`Open ${t.ticketRef || 'ticket'} in Trello`}
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        )}
      </div>
      {t.messageId ? (
        <Link
          to={`/inbox/${t.messageId}`}
          className="mt-1 line-clamp-2 block text-sm font-medium text-text hover:text-primary-soft"
        >
          {title}
        </Link>
      ) : (
        <p className="mt-1 line-clamp-2 text-sm font-medium text-text">{title}</p>
      )}
      {t.summary && <p className="mt-1 line-clamp-2 text-xs text-text-muted">{t.summary}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <CategoryBadge category={t.category} />
        {t.priority && <PriorityBadge priority={t.priority} />}
        {t.requiresReview && (
          <UserRound
            className="size-3.5 text-review"
            aria-label="Human review required"
            role="img"
          />
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2.5">
        <TicketStatusSelect
          value={list}
          pending={pending}
          onChange={(l) => onMove(t.cardId, l, list)}
          label={`Move ${t.ticketRef || title}`}
        />
        <time dateTime={t.receivedAt || t.lastActivity} className="text-[11px] text-text-muted">
          {relativeTime(t.receivedAt || t.lastActivity)}
        </time>
      </div>
    </li>
  );
}

/** Board grouped by the 5 Trello lists. Moving uses the status select (keyboard friendly). */
export function TicketsBoard({ items, listOf, pending, onMove }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      <div className="grid min-w-[1100px] grid-cols-5 gap-4">
        {TICKET_LISTS.map((list) => {
          const cards = items.filter((t) => listOf(t) === list);
          return (
            <section
              key={list}
              aria-label={`${list} (${cards.length})`}
              className="flex min-w-0 flex-col rounded-card border border-border bg-background/40"
            >
              <header className="flex items-center gap-2 border-b border-border px-3 py-2.5">
                <span className={clsx('size-2 rounded-full', DOT[list])} aria-hidden="true" />
                <h2 className="flex-1 truncate text-sm font-semibold text-text">{list}</h2>
                <span className="rounded-md bg-elevated px-1.5 text-xs text-text-muted tabular-nums">
                  {cards.length}
                </span>
              </header>
              {cards.length ? (
                <ul className="max-h-[70vh] space-y-2 overflow-y-auto p-2">
                  {cards.map((t) => (
                    <BoardCard
                      key={t.cardId}
                      t={t}
                      list={list}
                      pending={pending[t.cardId]}
                      onMove={onMove}
                    />
                  ))}
                </ul>
              ) : (
                <p className="p-4 text-center text-xs text-text-muted">No tickets</p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
