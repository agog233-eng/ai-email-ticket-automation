import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Shapes } from 'lucide-react';
import { Card, CardHeader, CardBody, EmptyState } from '../ui';
import { ChartTooltip } from './ChartTooltip';
import { CATEGORY_COLORS, CHART } from '../../lib/chartColors';
import { CATEGORIES } from '../../lib/constants';

const label = (c) => CATEGORIES[c] || (c === 'UNCLASSIFIED' ? 'Unclassified' : c);

export function CategoryDonut({ categories, rangeLabel, className }) {
  const total = categories.reduce((s, c) => s + c.count, 0);

  return (
    <Card className={className}>
      <CardHeader
        icon={Shapes}
        title="Category Distribution"
        subtitle={`Emails by AI-detected category · ${rangeLabel}`}
      />
      <CardBody>
        {total === 0 ? (
          <EmptyState
            icon={Shapes}
            title="No categories yet"
            description="Categories appear once emails are processed in this period."
          />
        ) : (
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <div
              className="relative size-44 shrink-0"
              role="img"
              aria-label={`Donut chart of ${total} emails by category`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categories}
                    dataKey="count"
                    nameKey="category"
                    innerRadius="64%"
                    outerRadius="100%"
                    startAngle={90}
                    endAngle={-270}
                    stroke={CHART.surface}
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {categories.map((c) => (
                      <Cell key={c.category} fill={CATEGORY_COLORS[c.category]} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={
                      <ChartTooltip
                        render={(p) => (
                          <>
                            <p className="text-text-muted">{label(p[0].payload.category)}</p>
                            <p className="mt-0.5 font-semibold text-text">
                              {p[0].payload.count} · {p[0].payload.pct}%
                            </p>
                          </>
                        )}
                      />
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="text-2xl font-bold text-text tabular-nums">{total}</p>
                  <p className="text-xs text-text-muted">Total</p>
                </div>
              </div>
            </div>

            <ul className="w-full space-y-2.5 text-sm" aria-label="Category legend">
              {categories.map((c) => (
                <li key={c.category} className="flex items-center gap-2.5">
                  <span
                    className="size-3 shrink-0 rounded-[4px]"
                    style={{ background: CATEGORY_COLORS[c.category] }}
                    aria-hidden="true"
                  />
                  <span className="flex-1 truncate text-text">{label(c.category)}</span>
                  <span className="w-8 text-right font-semibold text-text tabular-nums">
                    {c.count}
                  </span>
                  <span className="w-10 text-right text-text-muted tabular-nums">{c.pct}%</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
