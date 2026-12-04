import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Zap, CheckCircle2, Info, AlertTriangle, XCircle } from 'lucide-react';
import { Card, CardHeader, CardBody, EmptyState } from '../ui';
import { relativeTime } from '../../lib/format';

const TYPE = {
  success: { icon: CheckCircle2, cls: 'text-success', label: 'Success' },
  info: { icon: Info, cls: 'text-info', label: 'Info' },
  warning: { icon: AlertTriangle, cls: 'text-warning', label: 'Warning' },
  error: { icon: XCircle, cls: 'text-danger', label: 'Error' },
};

export function ActivityFeed({ activity, className }) {
  return (
    <Card className={className}>
      <CardHeader
        icon={Zap}
        title="Recent Automation Activity"
        subtitle="Derived from the log and the errors tab"
      />
      <CardBody>
        {!activity.length ? (
          <EmptyState
            icon={Zap}
            title="No activity yet"
            description="Workflow events will appear here."
          />
        ) : (
          <ul className="divide-y divide-border/70">
            {activity.map((e) => {
              const t = TYPE[e.type] || TYPE.info;
              const Icon = t.icon;
              const text = <span className="line-clamp-2 text-text">{e.text}</span>;
              return (
                <li key={e.id} className="flex items-start gap-3 py-2.5 text-sm">
                  <Icon
                    className={clsx('mt-0.5 size-4 shrink-0', t.cls)}
                    aria-label={t.label}
                    role="img"
                  />
                  <div className="min-w-0 flex-1">
                    {e.messageId ? (
                      <Link to={`/inbox/${e.messageId}`} className="hover:text-primary-soft">
                        {text}
                      </Link>
                    ) : (
                      text
                    )}
                  </div>
                  <time dateTime={e.at} className="shrink-0 text-xs text-text-muted">
                    {relativeTime(e.at)}
                  </time>
                </li>
              );
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
