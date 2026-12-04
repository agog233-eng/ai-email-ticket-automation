import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Mail, ArrowUpRight, ArrowDownRight, TrendingUp } from 'lucide-react';
import { Card, CardHeader, CardBody, EmptyState } from '../ui';
import { ChartTooltip } from './ChartTooltip';
import { CHART } from '../../lib/chartColors';

export function TrendChart({ trend, total, delta, rangeLabel, bucket, className }) {
  const empty = !trend?.length || trend.every((t) => t.count === 0);
  const showDots = trend.length <= 8;

  const badge =
    delta && delta.deltaPct !== null ? (
      <span
        className={
          'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-xs font-medium ' +
          (delta.deltaPct >= 0 ? 'bg-success/12 text-success' : 'bg-danger/12 text-danger')
        }
      >
        {delta.deltaPct >= 0 ? (
          <ArrowUpRight className="size-3" aria-hidden="true" />
        ) : (
          <ArrowDownRight className="size-3" aria-hidden="true" />
        )}
        {delta.deltaPct >= 0 ? '+' : ''}
        {delta.deltaPct}%
      </span>
    ) : null;

  return (
    <Card className={className}>
      <CardHeader
        icon={Mail}
        title="Email Processing Trend"
        subtitle={`Emails processed by the automation per ${bucket === 'hour' ? 'hour' : 'day'} · ${rangeLabel}`}
        action={
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold text-text tabular-nums">{total}</span>
            {badge}
          </div>
        }
      />
      <CardBody>
        {empty ? (
          <EmptyState
            icon={TrendingUp}
            title="No emails in this period"
            description="Processed emails will appear here as soon as n8n handles new messages."
          />
        ) : (
          <div
            className="h-56"
            role="img"
            aria-label={`Line chart of processed emails, ${total} in total`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART.line} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={CHART.line} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: CHART.axis, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={16}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: CHART.axis, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={40}
                />
                <Tooltip
                  cursor={{ stroke: CHART.axis, strokeDasharray: '3 3' }}
                  content={
                    <ChartTooltip
                      render={(p, label) => (
                        <>
                          <p className="text-text-muted">{label}</p>
                          <p className="mt-0.5 font-semibold text-text">
                            {p[0].value} email{p[0].value === 1 ? '' : 's'}
                          </p>
                        </>
                      )}
                    />
                  }
                />
                <Area
                  type="linear"
                  dataKey="count"
                  stroke={CHART.line}
                  strokeWidth={2}
                  fill="url(#trendFill)"
                  dot={
                    showDots
                      ? { r: 4, fill: CHART.line, stroke: CHART.surface, strokeWidth: 2 }
                      : false
                  }
                  activeDot={{ r: 5, fill: CHART.line, stroke: CHART.surface, strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
