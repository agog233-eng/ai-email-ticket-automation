// Pure AI Drafts list logic. Draft TEXT is never loaded here (fetched on demand per draft).
import { rowTime } from './overview.js';

export const DRAFT_TABS = { all: null, created: 'CREATED', failed: 'FAILED' };

export function parseDraftQuery(q = {}) {
  return {
    status: Object.hasOwn(DRAFT_TABS, q.status) ? q.status : 'all',
    search: String(q.q || '')
      .trim()
      .slice(0, 100)
      .toLowerCase(),
  };
}

/** Rows where a draft was attempted (CREATED or FAILED), newest first. */
export function buildDrafts(rows) {
  return rows
    .filter((r) => r.draft_status === 'CREATED' || r.draft_status === 'FAILED')
    .map((r) => {
      const t = rowTime(r);
      return {
        messageId: r.message_id,
        subject: r.subject,
        senderEmail: r.sender_email,
        receivedAt: t ? new Date(t).toISOString() : null,
        draftStatus: r.draft_status,
        hasDraftId: Boolean(r.draft_id),
        category: r.primary_category || null,
        priority: r.priority || null,
        language: r.language || null,
        requiresReview: r.requires_human_review,
        summary: r.summary || null,
        // FAILED: the workflow's error text explains why (drafts have no AI fallback)
        failureReason:
          r.draft_status === 'FAILED' ? r.error || 'No error details in the log.' : null,
      };
    });
}

export function queryDrafts(items, query) {
  const base = query.search
    ? items.filter((d) =>
        [d.subject, d.senderEmail, d.summary].some(
          (v) => v && v.toLowerCase().includes(query.search),
        ),
      )
    : items;
  const counts = {
    all: base.length,
    created: base.filter((d) => d.draftStatus === 'CREATED').length,
    failed: base.filter((d) => d.draftStatus === 'FAILED').length,
  };
  const status = DRAFT_TABS[query.status];
  const filtered = status ? base.filter((d) => d.draftStatus === status) : base;
  return { items: filtered, counts, total: filtered.length };
}
