import { Link } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { Card, CardHeader, CardBody, Badge } from '../ui';
import { formatMinutes } from '../../lib/format';

// Honest metric: clearly labelled estimate, with the assumption visible.
export function TimeSavedCard({ timeSaved, rangeLabel, className }) {
  const { minutes, automatedEmails, minutesPerEmail } = timeSaved;
  return (
    <Card className={className}>
      <CardHeader
        icon={Clock}
        title="Time saved"
        subtitle={rangeLabel}
        action={<Badge variant="warning">Estimate</Badge>}
      />
      <CardBody>
        <p className="text-3xl font-bold tracking-tight text-text tabular-nums">
          ≈ {formatMinutes(minutes)}
        </p>
        <p className="mt-3 text-sm text-text-muted">
          {automatedEmails} automatically handled email{automatedEmails === 1 ? '' : 's'} ×{' '}
          {minutesPerEmail} min of manual work per email.
        </p>
        <p className="mt-3 border-t border-border pt-3 text-xs text-text-muted">
          Assumption, not a measurement. Change it in{' '}
          <Link to="/settings" className="text-primary-soft hover:underline">
            Settings
          </Link>
          .
        </p>
      </CardBody>
    </Card>
  );
}
