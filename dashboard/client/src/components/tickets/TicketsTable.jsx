import { Link, useNavigate } from 'react-router-dom';
import { ExternalLink, UserRound } from 'lucide-react';
import { Table, THead, TBody, TR, TH, TD, CategoryBadge, PriorityBadge } from '../ui';
import { TicketStatusSelect } from './TicketStatusSelect';
import { relativeTime } from '../../lib/format';

export function TicketsTable({ items, listOf, pending, onMove }) {
  const navigate = useNavigate();
  return (
    <Table className="[&_td]:px-2.5 [&_th]:px-2.5">
      <THead>
        <TR>
          <TH>Ticket</TH>
          <TH>Subject (AI summary)</TH>
          <TH>Category</TH>
          <TH>Priority</TH>
          <TH>Status</TH>
          <TH className="hidden xl:table-cell">Received</TH>
          <TH className="hidden 2xl:table-cell">Last activity</TH>
          <TH>
            <span className="sr-only">Open in Trello</span>
          </TH>
        </TR>
      </THead>
      <TBody>
        {items.map((t) => (
          <TR
            key={t.cardId}
            onClick={t.messageId ? () => navigate(`/inbox/${t.messageId}`) : undefined}
          >
            <TD className="whitespace-nowrap text-xs font-medium text-text">
              {t.messageId ? (
                <Link
                  to={`/inbox/${t.messageId}`}
                  onClick={(e) => e.stopPropagation()}
                  className="hover:text-primary-soft"
                >
                  {t.ticketRef || 'Open'}
                </Link>
              ) : (
                t.ticketRef || '—'
              )}
              {!t.inLog && <p className="text-[11px] font-normal text-text-muted">not in log</p>}
            </TD>
            <TD className="max-w-md">
              <p className="flex items-center gap-1.5 truncate text-text" title={t.subject}>
                {t.requiresReview && (
                  <UserRound
                    className="size-3.5 shrink-0 text-review"
                    aria-label="Human review required"
                    role="img"
                  />
                )}
                <span className="truncate">{t.subject || t.name}</span>
              </p>
              {t.summary && (
                <p className="truncate text-xs text-text-muted" title={t.summary}>
                  {t.summary}
                </p>
              )}
            </TD>
            <TD>
              <CategoryBadge category={t.category} />
            </TD>
            <TD>{t.priority ? <PriorityBadge priority={t.priority} /> : '—'}</TD>
            <TD>
              <TicketStatusSelect
                value={listOf(t)}
                pending={pending[t.cardId]}
                onChange={(l) => onMove(t.cardId, l, listOf(t))}
                label={`Status of ${t.ticketRef || t.subject}`}
              />
            </TD>
            <TD className="hidden whitespace-nowrap text-text-muted xl:table-cell">
              {relativeTime(t.receivedAt)}
            </TD>
            <TD className="hidden whitespace-nowrap text-text-muted 2xl:table-cell">
              {relativeTime(t.lastActivity)}
            </TD>
            <TD className="text-right">
              {t.url && (
                <a
                  href={t.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-grid size-8 place-items-center rounded-lg text-text-muted transition hover:bg-elevated hover:text-text"
                  aria-label={`Open ${t.ticketRef || 'ticket'} in Trello`}
                  title="Open in Trello"
                >
                  <ExternalLink className="size-4" aria-hidden="true" />
                </a>
              )}
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
