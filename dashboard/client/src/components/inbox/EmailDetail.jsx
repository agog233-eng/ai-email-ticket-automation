import { Link } from 'react-router-dom';
import { Mail, Sparkles, ExternalLink, CalendarDays, ArrowLeft, Hash, Info } from 'lucide-react';
import { useApi } from '../../hooks/useApi';
import {
  Card,
  Badge,
  CategoryBadge,
  PriorityBadge,
  StatusBadge,
  Avatar,
  Button,
  Skeleton,
  SkeletonLines,
  ErrorState,
} from '../ui';
import { TicketPanel } from './TicketPanel';
import { DraftPanel } from './DraftPanel';
import { formatDateTime } from '../../lib/format';
import {
  humanizeReason,
  languageLabel,
  sentimentLabel,
  priorityRuleLabel,
  providerLabel,
} from '../../lib/labels';
import { PRIORITY_LABELS } from '../../lib/constants';

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-border/70 py-2.5 last:border-0 sm:grid-cols-[150px_1fr] sm:gap-3">
      <dt className="text-xs font-medium text-text-muted sm:text-sm">{label}</dt>
      <dd className="min-w-0 text-sm text-text">{children}</dd>
    </div>
  );
}

function AiPanel({ ai }) {
  return (
    <Card className="border-primary/40 p-4 shadow-[var(--shadow-glow)]">
      <div className="mb-1 flex items-center gap-2">
        <Sparkles className="size-[18px] text-primary-soft" aria-hidden="true" />
        <h3 className="flex-1 text-[15px] font-semibold text-text">AI Intelligence</h3>
        <Badge variant="primary">{providerLabel(ai.provider)}</Badge>
      </div>
      <dl>
        <Row label="AI summary">
          {ai.summary || <span className="text-text-muted">Not available</span>}
        </Row>
        <Row label="Category">
          <div className="flex flex-wrap gap-1.5">
            <CategoryBadge category={ai.category} />
            {ai.secondaryCategories.map((c) => (
              <CategoryBadge key={c} category={c} className="opacity-70" />
            ))}
          </div>
        </Row>
        <Row label="Priority">
          <div className="flex flex-wrap items-center gap-2">
            {ai.priority ? <PriorityBadge priority={ai.priority} /> : '—'}
            {ai.priorityRule && (
              <span className="text-xs text-text-muted">
                Rule: {priorityRuleLabel(ai.priorityRule)}
              </span>
            )}
            {ai.aiSuggestedPriority && ai.aiSuggestedPriority !== ai.priority && (
              <span className="text-xs text-text-muted">
                · AI suggested {PRIORITY_LABELS[ai.aiSuggestedPriority] || ai.aiSuggestedPriority}
              </span>
            )}
          </div>
        </Row>
        <Row label="Sentiment · Language">
          {sentimentLabel(ai.sentiment)} · {languageLabel(ai.language)}
        </Row>
        <Row label="Department">{ai.department || '—'}</Row>
        <Row label="Human review">
          {ai.requiresReview ? (
            <div className="space-y-1.5">
              <Badge variant="review">Yes</Badge>
              <ul className="list-disc space-y-0.5 pl-5 text-text-muted">
                {ai.reviewReasons.map((r) => (
                  <li key={r} className="break-words">
                    {humanizeReason(r)}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <Badge variant="success">No</Badge>
          )}
        </Row>
        <Row label="Recommended next action">
          {ai.nextStep || <span className="text-text-muted">Not available</span>}
        </Row>
        {(ai.aiStatus && ai.aiStatus !== 'OK') || ai.error ? (
          <Row label="Processing notes">
            <span className="text-warning">
              {[ai.aiStatus !== 'OK' && ai.aiStatus && `AI status: ${ai.aiStatus}`, ai.error]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </Row>
        ) : null}
      </dl>
    </Card>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading email">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-20 rounded-card" />
      <div className="grid gap-4 2xl:grid-cols-2">
        <Card className="p-4">
          <SkeletonLines lines={6} />
        </Card>
        <Card className="p-4">
          <SkeletonLines lines={8} />
        </Card>
      </div>
      <Skeleton className="h-24 rounded-card" />
      <Skeleton className="h-48 rounded-card" />
    </div>
  );
}

export function EmailDetail({ messageId, backTo, onChanged }) {
  const { data, error, loading, refresh } = useApi(`/inbox/${encodeURIComponent(messageId)}`);

  const back = (
    <Button
      as={Link}
      to={backTo}
      variant="ghost"
      size="sm"
      icon={ArrowLeft}
      className="mb-3 lg:hidden"
    >
      Back to inbox
    </Button>
  );

  if (!data || data.messageId !== messageId) {
    if (error) {
      return (
        <div>
          {back}
          <Card>
            <ErrorState
              title={error.status === 404 ? 'Email not found' : 'Could not load this email'}
              message={error.message}
              onRetry={error.status === 404 ? undefined : refresh}
            />
          </Card>
        </div>
      );
    }
    return (
      <div>
        {back}
        <DetailSkeleton />
      </div>
    );
  }

  const d = data;
  return (
    <article className="space-y-4" aria-labelledby="email-subject" aria-busy={loading}>
      {back}

      <header>
        <h2
          id="email-subject"
          className="text-xl font-bold tracking-tight break-words text-text sm:text-2xl"
        >
          {d.subject || '(no subject)'}
        </h2>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-text-muted">
          {d.ticket.ref && (
            <Badge variant="neutral" icon={Hash}>
              {d.ticket.ref}
            </Badge>
          )}
          <StatusBadge status={d.ticket.status} />
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-4" aria-hidden="true" />
            <time dateTime={d.receivedAt}>{formatDateTime(d.receivedAt)}</time>
          </span>
        </div>
      </header>

      {d.warnings.map((w) => (
        <p
          key={w.source}
          role="status"
          className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-text"
        >
          <Info className="size-4 shrink-0 text-warning" aria-hidden="true" />
          {w.message}
        </p>
      ))}

      <Card className="flex flex-wrap items-center gap-3 p-4">
        <Avatar size="lg" name={d.sender.name} email={d.sender.email} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-text">{d.sender.name || d.sender.email}</p>
          {d.sender.name && <p className="truncate text-sm text-text-muted">{d.sender.email}</p>}
        </div>
        <Button
          as="a"
          href={d.links.gmailThread}
          target="_blank"
          rel="noopener noreferrer"
          icon={ExternalLink}
          size="sm"
        >
          Open in Gmail
        </Button>
      </Card>

      <div className="grid gap-4 2xl:grid-cols-2">
        <Card className="p-4">
          <div className="mb-3 flex items-center gap-2 border-b border-border pb-3">
            <Mail className="size-[18px] text-primary-soft" aria-hidden="true" />
            <h3 className="text-[15px] font-semibold text-text">Original customer email</h3>
          </div>
          {d.email ? (
            <>
              {/* Rendered as plain text: React escapes everything, links are not clickable. */}
              <div className="max-h-[28rem] overflow-y-auto whitespace-pre-wrap break-words text-sm leading-relaxed text-text">
                {d.email.body || <span className="text-text-muted">(empty body)</span>}
              </div>
              {d.email.bodyTruncated && (
                <p className="mt-2 text-xs text-text-muted">
                  Long email shortened. Open it in Gmail to read everything.
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-text-muted">{d.emailError}</p>
          )}
        </Card>
        <AiPanel ai={d.ai} />
      </div>

      <TicketPanel
        key={`${d.messageId}-${d.ticket.status}`}
        ticket={d.ticket}
        allowedLists={d.allowedLists}
        category={d.ai.category}
        onChanged={() => {
          onChanged?.();
          refresh();
        }}
      />

      <DraftPanel
        draft={d.draft}
        requiresReview={d.ai.requiresReview}
        draftsUrl={d.links.gmailDrafts}
      />
    </article>
  );
}
