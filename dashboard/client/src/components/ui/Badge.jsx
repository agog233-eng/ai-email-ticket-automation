import clsx from 'clsx';
import { ChevronsUp, ChevronUp, Equal, ChevronDown } from 'lucide-react';
import { CATEGORIES, PRIORITY_LABELS, STATUS_LABELS, NO_TICKET } from '../../lib/constants';

const VARIANTS = {
  neutral: 'bg-elevated text-text-muted ring-border',
  primary: 'bg-primary/15 text-primary-soft ring-primary/25',
  success: 'bg-success/12 text-success ring-success/25',
  warning: 'bg-warning/12 text-warning ring-warning/25',
  danger: 'bg-danger/12 text-danger ring-danger/25',
  dangerSolid: 'bg-danger text-background ring-danger',
  info: 'bg-info/12 text-info ring-info/25',
  review: 'bg-review/12 text-review ring-review/25',
};

export function Badge({ variant = 'neutral', icon: Icon, className, children, ...rest }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        VARIANTS[variant] || VARIANTS.neutral,
        className,
      )}
      {...rest}
    >
      {Icon && <Icon className="size-3" aria-hidden="true" />}
      {children}
    </span>
  );
}

const PRIORITY_STYLE = {
  URGENT: { variant: 'dangerSolid', icon: ChevronsUp },
  HIGH: { variant: 'danger', icon: ChevronUp },
  MEDIUM: { variant: 'warning', icon: Equal },
  LOW: { variant: 'success', icon: ChevronDown },
};

export function PriorityBadge({ priority, className }) {
  const style = PRIORITY_STYLE[priority];
  if (!style) return <Badge className={className}>—</Badge>;
  return (
    <Badge variant={style.variant} icon={style.icon} className={className}>
      {PRIORITY_LABELS[priority]}
    </Badge>
  );
}

const STATUS_VARIANT = {
  'New Tickets': 'primary',
  'In Progress': 'info',
  'Waiting for Customer': 'warning',
  'Human Review': 'review',
  Resolved: 'success',
  [NO_TICKET]: 'neutral',
};

export function StatusBadge({ status, className }) {
  const key = status || NO_TICKET;
  return (
    <Badge variant={STATUS_VARIANT[key] || 'neutral'} className={className}>
      {STATUS_LABELS[key] || key}
    </Badge>
  );
}

export function CategoryBadge({ category, className }) {
  if (!category) return <Badge className={className}>Unclassified</Badge>;
  return (
    <Badge variant="primary" className={className}>
      {CATEGORIES[category] || category}
    </Badge>
  );
}
