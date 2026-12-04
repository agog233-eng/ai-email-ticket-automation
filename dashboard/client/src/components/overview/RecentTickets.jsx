import { Link, useNavigate } from 'react-router-dom';
import { Ticket, ArrowRight } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardBody,
  Table,
  THead,
  TBody,
  TR,
  TH,
  TD,
  CategoryBadge,
  PriorityBadge,
  StatusBadge,
  Button,
  EmptyState,
} from '../ui';
import { relativeTime } from '../../lib/format';

export function RecentTickets({ tickets, className }) {
  const navigate = useNavigate();
  return (
    <Card className={className}>
      <CardHeader
        icon={Ticket}
        title="Recent Tickets"
        subtitle="Latest customer tickets processed by AI"
        action={
          <Button as={Link} to="/tickets" size="sm">
            View all tickets <ArrowRight className="size-3.5" aria-hidden="true" />
          </Button>
        }
      />
      <CardBody className="px-2 sm:px-3">
        {!tickets.length ? (
          <EmptyState
            icon={Ticket}
            title="No tickets yet"
            description="Tickets created by the automation will appear here."
          />
        ) : (
          <Table className="[&_td]:px-2 [&_th]:px-2">
            <THead>
              <TR>
                <TH>Ticket</TH>
                <TH className="hidden min-[1800px]:table-cell">Customer</TH>
                <TH>Subject (AI summary)</TH>
                <TH>Category</TH>
                <TH>Priority</TH>
                <TH>Status</TH>
                <TH className="text-right">Received</TH>
              </TR>
            </THead>
            <TBody>
              {tickets.map((t) => (
                <TR key={t.messageId} onClick={() => navigate(`/inbox/${t.messageId}`)}>
                  <TD className="whitespace-nowrap text-xs font-medium text-text">
                    <Link
                      to={`/inbox/${t.messageId}`}
                      className="hover:text-primary-soft"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {t.ticketRef || '—'}
                    </Link>
                  </TD>
                  <TD
                    className="hidden max-w-36 truncate text-text-muted min-[1800px]:table-cell"
                    title={t.senderEmail}
                  >
                    {t.senderName || t.senderEmail || '—'}
                  </TD>
                  <TD className="max-w-60">
                    <p className="truncate text-text" title={t.subject}>
                      {t.subject || '(no subject)'}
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
                  <TD>
                    <PriorityBadge priority={t.priority} />
                  </TD>
                  <TD>
                    <StatusBadge status={t.status} />
                    {t.ticketMissing && (
                      <span
                        className="ml-1 text-xs text-text-muted"
                        title="The log has a ticket, but the card was not found on the board (archived or deleted)."
                      >
                        (card missing)
                      </span>
                    )}
                  </TD>
                  <TD className="whitespace-nowrap text-right text-text-muted">
                    {relativeTime(t.receivedAt)}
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
