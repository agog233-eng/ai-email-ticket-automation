import { ChartColumn } from 'lucide-react';
import { Card, CardHeader, CardBody, EmptyState, ErrorState } from '../ui';
import { PRIORITY_LABELS } from '../../lib/constants';

// Priority uses the app's semantic priority colors (always shown with a text label).
const BAR = { URGENT: 'bg-danger', HIGH: 'bg-danger/70', MEDIUM: 'bg-warning', LOW: 'bg-success' };

export function PriorityBars({ priorities, className }) {
  return (
    <Card className={className}>
      <CardHeader
        icon={ChartColumn}
        title="Ticket Priority Distribution"
        subtitle={
          priorities ? `Open tickets by priority (${priorities.total})` : 'Open tickets by priority'
        }
      />
      <CardBody>
        {!priorities ? (
          <ErrorState
            title="Trello unavailable"
            message="Open-ticket priorities need the Trello board."
          />
        ) : priorities.total === 0 ? (
          <EmptyState
            icon={ChartColumn}
            title="No open tickets"
            description="All tickets are resolved."
          />
        ) : (
          <ul className="space-y-5 pt-2">
            {priorities.items.map((p) => (
              <li
                key={p.priority}
                className="grid grid-cols-[72px_1fr_72px] items-center gap-3 text-sm"
                title={`${PRIORITY_LABELS[p.priority]}: ${p.count} open tickets (${p.pct}%)`}
              >
                <span className="text-text">{PRIORITY_LABELS[p.priority]}</span>
                <div
                  className="h-3 overflow-hidden rounded-full bg-elevated"
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={priorities.total}
                  aria-valuenow={p.count}
                  aria-label={`${PRIORITY_LABELS[p.priority]} priority`}
                >
                  <div
                    className={`h-full rounded-full ${BAR[p.priority]} transition-[width] duration-200`}
                    style={{ width: `${p.pct}%` }}
                  />
                </div>
                <span className="text-right text-text-muted tabular-nums">
                  <span className="font-semibold text-text">{p.count}</span> ({p.pct}%)
                </span>
              </li>
            ))}
            {priorities.unknown > 0 && (
              <li className="text-xs text-text-muted">
                {priorities.unknown} card(s) without a priority tag
              </li>
            )}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
