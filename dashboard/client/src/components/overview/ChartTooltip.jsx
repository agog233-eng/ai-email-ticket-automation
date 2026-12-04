// Dark tooltip shared by all Recharts charts. Text uses text tokens, never the series color.
export function ChartTooltip({ active, payload, label, render }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-elevated px-3 py-2 text-xs shadow-[var(--shadow-card)]">
      {render ? render(payload, label) : null}
    </div>
  );
}
