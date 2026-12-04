// Pure Automation Logs logic: one timeline of problems from the errors tab and the log.
import { rowTime } from './overview.js';
import { analyticsBounds } from './analytics.js';

export const STUCK_AFTER_MS = 10 * 60 * 1000;
export const LOG_KINDS = ['workflow_error', 'stuck', 'done_with_errors', 'invalid'];

export function parseLogsQuery(q = {}) {
  return {
    range: ['today', '7d', '30d', 'all'].includes(q.range) ? q.range : '7d',
    kind: LOG_KINDS.includes(q.kind) ? q.kind : null,
    search: String(q.q || '')
      .trim()
      .slice(0, 100)
      .toLowerCase(),
  };
}

const iso = (t) => (t ? new Date(t).toISOString() : null);
const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : null);

/** Builds problem events. Rows still PROCESSING for < 10 min are normal (in progress), not problems. */
export function buildLogEvents(rows, errors, now = Date.now()) {
  const events = [];

  for (const e of errors || []) {
    events.push({
      id: `err-${e.sheetRow}`,
      kind: 'workflow_error',
      severity: e.error_type === 'TEMPORARY' ? 'warning' : 'error',
      at: e.at,
      title: `Workflow error in "${e.failed_node || 'unknown node'}"`,
      message: e.error_message || '',
      errorType: e.error_type,
      failedNode: e.failed_node || null,
      recommendedAction: e.recommended_action || null,
      executionId: e.execution_id || null,
      executionUrl: safeUrl(e.execution_url),
      workflow: e.workflow_name || null,
      messageId: null,
    });
  }

  for (const r of rows) {
    const t = r.processedAt ?? rowTime(r);
    const base = {
      at: t,
      messageId: r.message_id,
      subject: r.subject || '(no subject)',
      executionUrl: null,
    };
    if (r.status === 'PROCESSING' && t !== null && now - t > STUCK_AFTER_MS) {
      events.push({
        ...base,
        id: `stuck-${r.message_id}`,
        kind: 'stuck',
        severity: 'error',
        title: 'Run stuck in PROCESSING',
        message: `"${base.subject}" started processing but never finished.`,
        recommendedAction:
          'Find the failed execution in n8n, fix the cause, delete the PROCESSING row and let the email be processed again.',
      });
    } else if (r.status === 'DONE_WITH_ERRORS') {
      events.push({
        ...base,
        id: `dwe-${r.message_id}`,
        kind: 'done_with_errors',
        severity: 'warning',
        title: 'Finished with errors',
        message: r.error || 'Partial failure (see the log row).',
        // Decide from the structured field, not from the free-text error message.
        recommendedAction:
          r.draft_status === 'FAILED'
            ? 'Drafts have no AI fallback: write the reply manually in Gmail.'
            : 'Check the failed step (ticket / draft / Telegram) and complete it manually.',
      });
    } else if (r.status === 'INVALID_MANUAL_REVIEW') {
      events.push({
        ...base,
        id: `inv-${r.message_id}`,
        kind: 'invalid',
        severity: 'info',
        title: 'Invalid email — manual review',
        message: `"${base.subject}" failed input validation${r.review_reason ? ` (${r.review_reason})` : ''}. No AI call, no ticket.`,
        recommendedAction: 'Open the email in Gmail and handle it manually.',
      });
    }
  }
  return events.filter((e) => e.at !== null).sort((a, b) => b.at - a.at);
}

export function queryLogEvents(events, rows, query, now = Date.now()) {
  const b = analyticsBounds(query.range, rows, now);
  let base = events.filter((e) => e.at >= b.start && e.at <= b.end);
  if (query.search) {
    base = base.filter((e) =>
      [e.title, e.message, e.failedNode, e.subject, e.recommendedAction].some(
        (v) => v && v.toLowerCase().includes(query.search),
      ),
    );
  }
  const counts = Object.fromEntries(
    LOG_KINDS.map((k) => [k, base.filter((e) => e.kind === k).length]),
  );
  counts.all = base.length;
  const filtered = query.kind ? base.filter((e) => e.kind === query.kind) : base;
  return { items: filtered.map((e) => ({ ...e, at: iso(e.at) })), counts, total: filtered.length };
}
