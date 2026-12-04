import { Card, CardHeader, CardBody, EmptyState } from '../ui';

/**
 * Horizontal bars for a labelled distribution (magnitude comparison).
 * One hue for all bars: identity is carried by the text label, never by color.
 * items: [{ key, count, pct }]
 */
export function HBarList({
  icon,
  title,
  subtitle,
  items,
  labelOf = (k) => k,
  className,
  emptyText = 'No data in this period.',
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <Card className={className}>
      <CardHeader icon={icon} title={title} subtitle={subtitle} />
      <CardBody>
        {!items.length ? (
          <EmptyState icon={icon} title="No data" description={emptyText} className="py-8" />
        ) : (
          <ul className="space-y-3">
            {items.map((i) => (
              <li
                key={i.key}
                className="grid grid-cols-[minmax(0,140px)_1fr_auto] items-center gap-3 text-sm"
                title={`${labelOf(i.key)}: ${i.count} (${i.pct ?? 0}%)`}
              >
                <span className="truncate text-text">{labelOf(i.key)}</span>
                <div
                  className="h-2.5 overflow-hidden rounded-full bg-elevated"
                  role="meter"
                  aria-label={labelOf(i.key)}
                  aria-valuemin={0}
                  aria-valuemax={max}
                  aria-valuenow={i.count}
                >
                  <div
                    className="h-full rounded-full bg-primary-soft"
                    style={{ width: `${(i.count / max) * 100}%` }}
                  />
                </div>
                <span className="w-20 text-right text-text-muted tabular-nums">
                  <span className="font-semibold text-text">{i.count}</span> · {i.pct ?? 0}%
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
