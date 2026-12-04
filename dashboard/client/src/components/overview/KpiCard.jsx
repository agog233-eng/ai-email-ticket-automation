import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { Card } from '../ui';
import { formatNumber } from '../../lib/format';

/**
 * delta: { previous, deltaPct } | null (null = no comparable previous data -> hidden)
 * upIsGood: whether an increase is good news (colors the delta)
 */
function Delta({ delta, upIsGood, periodLabel }) {
  if (!delta) return null;
  if (delta.deltaPct === null) {
    return <p className="mt-2 text-xs text-text-muted">vs. 0 in previous {periodLabel}</p>;
  }
  const up = delta.deltaPct > 0;
  const flat = delta.deltaPct === 0;
  const good = flat ? null : up === upIsGood;
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <p className="mt-2 flex items-center gap-1 text-xs text-text-muted">
      <span
        className={clsx(
          'inline-flex items-center gap-0.5 font-medium',
          good === null ? 'text-text-muted' : good ? 'text-success' : 'text-danger',
        )}
      >
        <Icon className="size-3.5" aria-hidden="true" />
        {up ? '+' : ''}
        {delta.deltaPct}%
      </span>
      vs. previous {periodLabel}
    </p>
  );
}

export function KpiCard({
  icon: Icon,
  label,
  value,
  delta,
  upIsGood = true,
  periodLabel,
  hint,
  to,
  tone = 'primary',
}) {
  const toneCls = {
    primary: 'bg-primary/12 text-primary-soft ring-primary/20',
    danger: 'bg-danger/12 text-danger ring-danger/20',
    success: 'bg-success/12 text-success ring-success/20',
    warning: 'bg-warning/12 text-warning ring-warning/20',
  }[tone];

  const body = (
    <>
      <div className="flex items-center gap-2.5">
        <span
          className={clsx('grid size-8 shrink-0 place-items-center rounded-lg ring-1', toneCls)}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <p className="line-clamp-2 min-h-[2lh] content-center text-[13px] leading-tight font-medium text-text">
          {label}
        </p>
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight text-text tabular-nums">
        {formatNumber(value)}
      </p>
      {delta ? (
        <Delta delta={delta} upIsGood={upIsGood} periodLabel={periodLabel} />
      ) : (
        <p className="mt-2 truncate text-xs text-text-muted" title={hint}>
          {hint}
        </p>
      )}
    </>
  );

  return (
    <Card interactive={Boolean(to)} className="p-4">
      {to ? (
        <Link
          to={to}
          className="block rounded-lg focus-visible:outline-offset-4"
          aria-label={`${label}: ${formatNumber(value)}`}
        >
          {body}
        </Link>
      ) : (
        body
      )}
    </Card>
  );
}
