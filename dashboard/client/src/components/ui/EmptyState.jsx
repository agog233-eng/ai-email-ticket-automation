import clsx from 'clsx';
import { Inbox } from 'lucide-react';

// Friendly "nothing here" view: icon + title + hint + optional action.
export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div
      className={clsx(
        'flex flex-col items-center justify-center px-6 py-12 text-center',
        className,
      )}
    >
      <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-elevated text-text-muted ring-1 ring-border">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <h3 className="text-sm font-semibold text-text">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
