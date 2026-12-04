// Pure Smart Inbox logic: merge log rows with Trello status, filter, count, paginate.
import { linkRow, NO_TICKET } from './link.js';
import { getRangeBounds, rowTime, CATEGORY_ORDER } from './overview.js';

export const STATUS_TABS = {
  all: null,
  new: 'New Tickets',
  in_progress: 'In Progress',
  waiting: 'Waiting for Customer',
  human_review: 'Human Review',
  resolved: 'Resolved',
  no_ticket: NO_TICKET,
};
export const INBOX_RANGES = ['all', 'today', '7d', '30d'];
export const PRIORITIES = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'];
export const CATEGORIES = [...CATEGORY_ORDER, 'UNCLASSIFIED'];
export const PAGE_SIZE = 10;

/** Same rule as the Overview KPI "Human Review Queue". */
export function inReviewQueue(row, status) {
  return (
    row.status === 'INVALID_MANUAL_REVIEW' || (row.requires_human_review && status !== 'Resolved')
  );
}

/** One list item per log row (rows are already de-duplicated and sorted newest first). */
export function buildInboxItems(rows, cardIndex) {
  return rows.map((r) => {
    const l = linkRow(r, cardIndex);
    const t = rowTime(r);
    return {
      messageId: r.message_id,
      threadId: r.thread_id,
      senderEmail: r.sender_email,
      subject: r.subject,
      summary: l.summary,
      receivedAt: t ? new Date(t).toISOString() : null,
      receivedMs: t,
      category: r.primary_category || null,
      priority: r.priority || null,
      status: l.status,
      ticketRef: l.ticketRef,
      ticketMissing: l.ticketMissing,
      logStatus: r.status,
      requiresReview: r.requires_human_review,
      inReviewQueue: inReviewQueue(r, l.status),
    };
  });
}

/** Validates and normalizes query parameters. Unknown values fall back to safe defaults. */
export function parseInboxQuery(q = {}) {
  const status = Object.hasOwn(STATUS_TABS, q.status) ? q.status : 'all';
  const category = CATEGORIES.includes(String(q.category || '').toUpperCase())
    ? String(q.category).toUpperCase()
    : null;
  const priority = PRIORITIES.includes(String(q.priority || '').toUpperCase())
    ? String(q.priority).toUpperCase()
    : null;
  const range = INBOX_RANGES.includes(q.range) ? q.range : 'all';
  const search = String(q.q || '')
    .trim()
    .slice(0, 100)
    .toLowerCase();
  const page = Math.min(Math.max(parseInt(q.page, 10) || 1, 1), 1000);
  return { status, category, priority, range, search, page };
}

/**
 * Applies filters. Tab counts are computed AFTER search/category/priority/range,
 * so the numbers on the tabs always match what the user would see.
 */
export function queryInbox(items, query, now = Date.now()) {
  let base = items;
  if (query.range !== 'all') {
    const b = getRangeBounds(query.range, now);
    base = base.filter(
      (i) => i.receivedMs !== null && i.receivedMs >= b.start && i.receivedMs <= b.end,
    );
  }
  if (query.category) {
    base = base.filter((i) =>
      query.category === 'UNCLASSIFIED'
        ? !CATEGORY_ORDER.includes(i.category)
        : i.category === query.category,
    );
  }
  if (query.priority) base = base.filter((i) => i.priority === query.priority);
  if (query.search) {
    base = base.filter((i) =>
      [i.senderEmail, i.subject, i.ticketRef, i.summary].some(
        (v) => v && v.toLowerCase().includes(query.search),
      ),
    );
  }

  const counts = Object.fromEntries(
    Object.entries(STATUS_TABS).map(([key, list]) => [
      key,
      list === null ? base.length : base.filter((i) => i.status === list).length,
    ]),
  );

  const list = STATUS_TABS[query.status];
  const filtered = list === null ? base : base.filter((i) => i.status === list);
  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(query.page, pages);
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return { items: pageItems, counts, total, page, pages, pageSize: PAGE_SIZE };
}
