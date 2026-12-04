import { useState } from 'react';
import { SlidersHorizontal, Save } from 'lucide-react';
import { Card, CardHeader, CardBody, Button, Skeleton, ErrorState, Badge, useToast } from './ui';
import { useApi } from '../hooks/useApi';
import { useHealth } from '../hooks/health-context';
import { apiFetch } from '../lib/api';

const FIELDS = [
  {
    key: 'staleAfterHours',
    label: 'Warn when no email was processed for',
    unit: 'hours',
    help: 'Shows a warning on Overview and in the sidebar. Catches a silent n8n trigger (e.g. expired Gmail credential).',
  },
  {
    key: 'timeSavedMinutesPerEmail',
    label: 'Manual work per email (time-saved estimate)',
    unit: 'minutes',
    help: 'Assumption used for the “Time saved” estimate. It is not a measurement.',
    badge: 'Estimate',
  },
];

function Form({ initial, limits, onSaved }) {
  const toast = useToast();
  const [values, setValues] = useState(() =>
    Object.fromEntries(FIELDS.map((f) => [f.key, String(initial[f.key])])),
  );
  const [saving, setSaving] = useState(false);

  const errors = Object.fromEntries(
    FIELDS.map((f) => {
      const n = Number(values[f.key]);
      const { min, max } = limits[f.key];
      return [
        f.key,
        values[f.key] === '' || !Number.isInteger(n) || n < min || n > max
          ? `Whole number from ${min} to ${max}`
          : null,
      ];
    }),
  );
  const changed = FIELDS.some((f) => Number(values[f.key]) !== initial[f.key]);
  const invalid = Object.values(errors).some(Boolean);

  async function submit(e) {
    e.preventDefault();
    if (invalid || !changed) return;
    setSaving(true);
    try {
      const body = Object.fromEntries(FIELDS.map((f) => [f.key, Number(values[f.key])]));
      await apiFetch('/settings', { method: 'PUT', body });
      toast.success('Settings saved.');
      onSaved();
    } catch (err) {
      toast.error(`Could not save: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      {FIELDS.map((f) => (
        <div key={f.key}>
          <label htmlFor={f.key} className="flex items-center gap-2 text-sm font-medium text-text">
            {f.label}
            {f.badge && <Badge variant="warning">{f.badge}</Badge>}
          </label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              id={f.key}
              type="number"
              inputMode="numeric"
              min={limits[f.key].min}
              max={limits[f.key].max}
              step={1}
              value={values[f.key]}
              onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
              aria-invalid={Boolean(errors[f.key])}
              aria-describedby={`${f.key}-help`}
              className="h-9 w-28 rounded-lg border border-border bg-background px-3 text-sm text-text tabular-nums focus:border-primary/60 focus:outline-none aria-invalid:border-danger/60"
            />
            <span className="text-sm text-text-muted">{f.unit}</span>
            <span className="text-xs text-text-muted">(default {limits[f.key].default})</span>
          </div>
          <p
            id={`${f.key}-help`}
            className={`mt-1 text-xs ${errors[f.key] ? 'text-danger' : 'text-text-muted'}`}
          >
            {errors[f.key] || f.help}
          </p>
        </div>
      ))}
      <Button
        type="submit"
        variant="primary"
        icon={Save}
        loading={saving}
        disabled={invalid || !changed}
      >
        Save settings
      </Button>
    </form>
  );
}

export function SettingsForm({ className }) {
  const { data, error, loading, refresh } = useApi('/settings');
  const health = useHealth();
  return (
    <Card className={className}>
      <CardHeader
        icon={SlidersHorizontal}
        title="Assumptions & alerts"
        subtitle="Stored locally in server/data/settings.json"
      />
      <CardBody>
        {!data && loading && <Skeleton className="h-40 rounded-xl" />}
        {!data && error && (
          <ErrorState title="Could not load settings" message={error.message} onRetry={refresh} />
        )}
        {data && (
          <Form
            key={JSON.stringify(data.settings)}
            initial={data.settings}
            limits={data.limits}
            onSaved={() => {
              refresh();
              health.refresh();
            }}
          />
        )}
      </CardBody>
    </Card>
  );
}
