// Pure Tickets logic: Trello cards (source of truth for status) enriched with log rows.
import { TICKET_LISTS } from './link.js';
import { cardPriority, CATEGORY_ORDER, rowTime } from './overview.js';

const PRIORITY_RANK = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
export const TICKET_SORTS = ['newest', 'oldest', 'priority', 'activity'];
const NAME_RE =
  /^\s*\[(?:URGENT|HIGH|MEDIUM|LOW)\]\s*([A-Z_]+)\s*-\s*(.*?)\s*(?:\(TCK-[^)]+\))?\s*$/i;

/** "[HIGH] COMPLAINT - Broken kettle (TCK-...)" -> { category: 'COMPLAINT', subject: 'Broken kettle' } */
export function parseCardName(name) {
  const m = String(name || '').match(NAME_RE);
  if (!m) return { category: null, subject: String(name || '') };
  const cat = m[1].toUpperCase();
  return { category: CATEGORY_ORDER.includes(cat) ? cat : null, subject: m[2] };
}

/** One item per card on the 5 managed lists. Cards without a log row are kept (marked). */
export function buildTickets(cardIndex, rows) {
  const byMsg = new Map(rows.map((r) => [r.message_id, r]));
  const byTicketId = new Map(rows.filter((r) => r.ticket_id).map((r) => [r.ticket_id, r]));

  return cardIndex.cards
    .filter((c) => TICKET_LISTS.includes(c.listName))
    .map((c) => {
      const row =
        byTicketId.get(c.id) ||
        (c.parsed?.messageId ? byMsg.get(c.parsed.messageId) : null) ||
        null;
      const fromName = parseCardName(c.name);
      const t = row ? rowTime(row) : null;
      const activity = Date.parse(c.dateLastActivity || '') || null;
      return {
        cardId: c.id,
        url: c.shortUrl || c.url || null,
        name: c.name,
        list: c.listName,
        ticketRef: row?.ticket_ref || c.ticketRef || null,
        priority: cardPriority(c, byMsg),
        category: row?.primary_category || fromName.category,
        subject: row?.subject || fromName.subject,
        summary: row?.summary || c.parsed?.summary || null,
        messageId: row?.message_id || c.parsed?.messageId || null,
        inLog: Boolean(row),
        senderEmail: row?.sender_email || null,
        requiresReview: Boolean(row?.requires_human_review),
        receivedAt: t ? new Date(t).toISOString() : null,
        lastActivity: activity ? new Date(activity).toISOString() : null,
        _created: t ?? activity ?? 0,
        _activity: activity ?? 0,
      };
    });
}

export function parseTicketQuery(q = {}) {
  const list = TICKET_LISTS.includes(q.list) ? q.list : null;
  const priority = Object.hasOwn(PRIORITY_RANK, String(q.priority || '').toUpperCase())
    ? String(q.priority).toUpperCase()
    : null;
  const category = CATEGORY_ORDER.includes(String(q.category || '').toUpperCase())
    ? String(q.category).toUpperCase()
    : null;
  const sort = TICKET_SORTS.includes(q.sort) ? q.sort : 'newest';
  const search = String(q.q || '')
    .trim()
    .slice(0, 100)
    .toLowerCase();
  return { list, priority, category, sort, search };
}

/** Filters + sorts. Counts per list are computed after search/priority/category (not list). */
export function queryTickets(items, query) {
  let base = items;
  if (query.priority) base = base.filter((t) => t.priority === query.priority);
  if (query.category) base = base.filter((t) => t.category === query.category);
  if (query.search) {
    base = base.filter((t) =>
      [t.ticketRef, t.subject, t.summary, t.senderEmail, t.name].some(
        (v) => v && v.toLowerCase().includes(query.search),
      ),
    );
  }
  const counts = Object.fromEntries(
    TICKET_LISTS.map((l) => [l, base.filter((t) => t.list === l).length]),
  );
  counts.all = base.length;

  const filtered = query.list ? base.filter((t) => t.list === query.list) : base;
  const cmp = {
    newest: (a, b) => b._created - a._created,
    oldest: (a, b) => a._created - b._created,
    activity: (a, b) => b._activity - a._activity,
    priority: (a, b) =>
      (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9) ||
      b._created - a._created,
  }[query.sort];

  const sorted = [...filtered].sort(cmp).map((t) => {
    const out = { ...t };
    delete out._created;
    delete out._activity;
    return out;
  });
  return { items: sorted, counts, total: sorted.length };
}
