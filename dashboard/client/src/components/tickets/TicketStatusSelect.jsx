import clsx from 'clsx';
import { ChevronDown, Loader2 } from 'lucide-react';
import { TICKET_LISTS, STATUS_LABELS } from '../../lib/constants';

const TONE = {
  'New Tickets': 'text-primary-soft border-primary/30 bg-primary/10',
  'In Progress': 'text-info border-info/30 bg-info/10',
  'Waiting for Customer': 'text-warning border-warning/30 bg-warning/10',
  'Human Review': 'text-review border-review/30 bg-review/10',
  Resolved: 'text-success border-success/30 bg-success/10',
};

/** Compact status pill that is also a native select (inline status change). */
export function TicketStatusSelect({
  value,
  onChange,
  pending,
  label = 'Change ticket status',
  className,
}) {
  return (
    <label
      className={clsx(
        'relative inline-flex h-7 items-center rounded-full border pl-2.5 text-xs font-medium',
        TONE[value],
        pending && 'opacity-70',
        className,
      )}
      onClick={(e) => e.stopPropagation()}
    >
      <select
        aria-label={label}
        value={value}
        disabled={pending}
        onChange={(e) => onChange(e.target.value)}
        className="h-full cursor-pointer appearance-none bg-transparent pr-6 focus:outline-none"
      >
        {TICKET_LISTS.map((l) => (
          <option key={l} value={l} className="bg-card text-text">
            {STATUS_LABELS[l]}
          </option>
        ))}
      </select>
      {pending ? (
        <Loader2
          className="pointer-events-none absolute right-1.5 size-3.5 animate-spin"
          aria-hidden="true"
        />
      ) : (
        <ChevronDown
          className="pointer-events-none absolute right-1.5 size-3.5"
          aria-hidden="true"
        />
      )}
    </label>
  );
}
