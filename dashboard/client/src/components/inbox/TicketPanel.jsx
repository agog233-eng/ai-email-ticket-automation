import { useState } from 'react';
import { SquareKanban, ExternalLink, CircleCheck } from 'lucide-react';
import { Card, StatusBadge, Button, Select, useToast } from '../ui';
import { apiFetch } from '../../lib/api';
import { STATUS_LABELS } from '../../lib/constants';

/**
 * Related Trello ticket with status change.
 * Optimistic update: the UI changes immediately, and rolls back if Trello refuses.
 */
export function TicketPanel({ ticket, allowedLists, category, onChanged }) {
  const toast = useToast();
  const [override, setOverride] = useState(null); // optimistic list name
  const [saving, setSaving] = useState(false);
  const card = ticket.card;
  const current = override ?? ticket.status;

  async function move(list) {
    if (!card || list === current || saving) return;
    const previous = current;
    setOverride(list);
    setSaving(true);
    try {
      await apiFetch(`/tickets/${card.id}/status`, { method: 'PATCH', body: { list } });
      toast.success(`Ticket moved to "${list}" in Trello.`);
      onChanged?.(list);
    } catch (err) {
      setOverride(previous === ticket.status ? null : previous);
      toast.error(`Could not move the ticket: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  if (!card) {
    return (
      <Card className="flex items-start gap-3 p-4">
        <SquareKanban className="mt-0.5 size-6 shrink-0 text-text-muted" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-text">Related Trello ticket</h3>
            <StatusBadge status="No ticket" />
          </div>
          <p className="mt-1 text-sm text-text-muted">
            {ticket.missing
              ? `The log references ${ticket.ref || 'a ticket'}, but the card is no longer on the board (archived or deleted).`
              : ['SALES', 'PARTNERSHIP', 'SPAM'].includes(category)
                ? 'No ticket by design: this category is answered with a draft or ignored (routing table).'
                : 'No Trello ticket was created for this email.'}
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-3">
        <SquareKanban className="size-7 shrink-0 text-info" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-text">Related Trello ticket</h3>
          <p className="truncate text-xs text-text-muted" title={card.name}>
            {ticket.ref ? `${ticket.ref} · ` : ''}
            {card.name}
          </p>
        </div>
        <StatusBadge status={current} />
        <Button
          as="a"
          href={card.url}
          target="_blank"
          rel="noopener noreferrer"
          size="sm"
          icon={ExternalLink}
        >
          Open in Trello
        </Button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Select
          label="Change ticket status"
          value={current}
          onChange={move}
          disabled={saving}
          className="min-w-52 flex-1 sm:flex-none"
          options={allowedLists.map((l) => ({
            value: l,
            label: `Status: ${STATUS_LABELS[l] || l}`,
          }))}
        />
        <Button
          variant={current === 'Resolved' ? 'secondary' : 'primary'}
          icon={CircleCheck}
          size="md"
          loading={saving}
          disabled={current === 'Resolved'}
          onClick={() => move('Resolved')}
        >
          {current === 'Resolved' ? 'Resolved' : 'Mark as resolved'}
        </Button>
        <p className="w-full text-xs text-text-muted">
          Moves the card on your Trello board. This does not email the customer.
        </p>
      </div>
    </Card>
  );
}
