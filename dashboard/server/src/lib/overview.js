// Pure Overview calculations (KPIs, trend, distributions, activity). No I/O, unit-tested.
// All numbers come from the real log rows, errors rows and Trello cards passed in.
import { TICKET_LISTS, linkRow } from './link.js';

export const RANGES = {
  today: { days: 1, label: 'Today', bucket: 'hour' },
  '7d': { days: 7, label: 'Last 7 days', bucket: 'day' },
  '30d': { days: 30, label: 'Last 30 days', bucket: 'day' },
};

const STUCK_MS = 10 * 60 * 1000;
const AUTOMATED = new Set(['DONE', 'NEEDS_REVIEW', 'DONE_WITH_ERRORS']);
export const CATEGORY_ORDER = [
  'SALES',
  'CUSTOMER_SUPPORT',
  'COMPLAINT',
  'BILLING',
  'REFUND_REQUEST',
  'PARTNERSHIP',
  'SPAM',
  'OTHER',
];
const PRIORITY_ORDER = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'];

/** Moves a timestamp by whole local calendar days (DST-safe). */
function shiftDays(ms, days) {
  const d = new Date(ms);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

function startOfDay(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Current period = from local midnight (N-1 days ago) until now.
 * Previous period = the same span shifted back by N days (equal length).
 */
export function getRangeBounds(range, now = Date.now()) {
  const r = RANGES[range];
  if (!r) throw new Error(`Unknown range: ${range}`);
  const start = shiftDays(startOfDay(now), -(r.days - 1));
  return {
    range,
    label: r.label,
    bucket: r.bucket,
    start,
    end: now,
    prevStart: shiftDays(start, -r.days),
    prevEnd: shiftDays(now, -r.days),
  };
}

export const rowTime = (r) => r.receivedAt ?? r.processedAt ?? null;
const inSpan = (t, a, b) => t !== null && t >= a && t <= b;

/** Buckets for the trend chart: hourly for "today", daily otherwise. */
export function buildTrend(rows, bounds) {
  const buckets = [];
  if (bounds.bucket === 'hour') {
    const hours = new Date(bounds.end).getHours();
    for (let h = 0; h <= hours; h++) {
      const from = bounds.start + h * 3600_000;
      buckets.push({
        key: `h${h}`,
        label: `${String(h).padStart(2, '0')}:00`,
        from,
        to: from + 3600_000,
      });
    }
  } else {
    for (let t = bounds.start; t <= bounds.end; t = shiftDays(t, 1)) {
      const d = new Date(t);
      buckets.push({
        key: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        from: t,
        to: shiftDays(t, 1),
      });
    }
  }
  const out = buckets.map((b) => ({
    key: b.key,
    label: b.label,
    count: 0,
    _from: b.from,
    _to: b.to,
  }));
  for (const r of rows) {
    const t = rowTime(r);
    if (!inSpan(t, bounds.start, bounds.end)) continue;
    const b = out.find((x) => t >= x._from && t < x._to);
    if (b) b.count++;
  }
  return out.map((b) => ({ key: b.key, label: b.label, count: b.count }));
}

/** Counts per category (fixed order). Rows without a category (invalid emails) -> UNCLASSIFIED. */
export function categoryDistribution(rows) {
  const counts = new Map();
  for (const r of rows) {
    const c = CATEGORY_ORDER.includes(r.primary_category) ? r.primary_category : 'UNCLASSIFIED';
    counts.set(c, (counts.get(c) || 0) + 1);
  }
  const total = rows.length;
  return [...CATEGORY_ORDER, 'UNCLASSIFIED']
    .filter((c) => counts.has(c))
    .map((c) => ({
      category: c,
      count: counts.get(c),
      pct: total ? Math.round((counts.get(c) / total) * 100) : 0,
    }));
}

const PRIORITY_IN_NAME = /^\s*\[(URGENT|HIGH|MEDIUM|LOW)\]/i;

/** Priority of a card: from its name "[HIGH] ...", else from the linked log row. */
export function cardPriority(card, rowsByMessageId) {
  const m = String(card.name || '').match(PRIORITY_IN_NAME);
  if (m) return m[1].toUpperCase();
  const row = card.parsed?.messageId ? rowsByMessageId.get(card.parsed.messageId) : null;
  return PRIORITY_ORDER.includes(row?.priority) ? row.priority : null;
}

export function delta(current, previous, hasPrevious) {
  if (!hasPrevious) return null;
  return {
    previous,
    deltaPct: previous > 0 ? Math.round(((current - previous) / previous) * 100) : null,
  };
}

function rowEvents(r, link, now) {
  const subject = r.subject || '(no subject)';
  const base = { at: r.processedAt, messageId: r.message_id };
  if (r.status === 'PROCESSING') {
    return now - r.processedAt > STUCK_MS
      ? [{ ...base, type: 'warning', text: `Run stuck in PROCESSING: "${subject}"` }]
      : [{ ...base, type: 'info', text: `Processing: "${subject}"` }];
  }
  if (r.status === 'INVALID_MANUAL_REVIEW') {
    return [
      { ...base, type: 'warning', text: `Invalid email logged for manual review: "${subject}"` },
    ];
  }
  const ev = [{ ...base, type: 'success', text: `Email processed: "${subject}"` }];
  if (r.ticket_ref || link.card) {
    ev.push({
      ...base,
      type: 'success',
      text: `Trello ticket created: ${link.ticketRef || 'card'}${link.card ? ` (${link.status})` : ''}`,
    });
  }
  if (r.draft_status === 'CREATED')
    ev.push({ ...base, type: 'success', text: 'AI reply draft saved in Gmail Drafts' });
  if (r.draft_status === 'FAILED')
    ev.push({ ...base, type: 'error', text: `AI draft failed for "${subject}"` });
  if (r.status === 'DONE_WITH_ERRORS') {
    ev.push({
      ...base,
      type: 'error',
      text: `Finished with errors: ${(r.error || 'see log').slice(0, 80)}`,
    });
  }
  return ev;
}

/**
 * @param rows      parsed log rows (all time)
 * @param errors    parsed errors rows, or null if the errors tab is unavailable
 * @param cardIndex Trello card index (lib/link.js), or null if Trello is unavailable
 */
export function computeOverview({
  rows,
  errors,
  cardIndex,
  range,
  now = Date.now(),
  minutesPerEmail,
}) {
  const b = getRangeBounds(range, now);
  const cur = rows.filter((r) => inSpan(rowTime(r), b.start, b.end));
  const prev = rows.filter((r) => inSpan(rowTime(r), b.prevStart, b.prevEnd));

  // Deltas are shown only when the log fully covers the previous period.
  const times = rows.map(rowTime).filter((t) => t !== null);
  const earliest = times.length ? Math.min(...times) : null;
  const hasPrevious = earliest !== null && earliest <= b.prevStart;

  const isHigh = (r) => r.priority === 'URGENT' || r.priority === 'HIGH';
  const linked = new Map(rows.map((r) => [r.message_id, linkRow(r, cardIndex)]));

  // ---- Trello-based snapshot values (null if Trello is unavailable)
  let openTickets = null;
  let resolvedTickets = null;
  let priorityDistribution = null;
  let humanReview = null;
  if (cardIndex) {
    const managed = cardIndex.cards.filter((c) => TICKET_LISTS.includes(c.listName));
    const open = managed.filter((c) => c.listName !== 'Resolved');
    openTickets = open.length;
    resolvedTickets = managed.length - open.length;

    const byMsg = new Map(rows.map((r) => [r.message_id, r]));
    const counts = Object.fromEntries(PRIORITY_ORDER.map((p) => [p, 0]));
    let unknown = 0;
    for (const c of open) {
      const p = cardPriority(c, byMsg);
      if (p) counts[p]++;
      else unknown++;
    }
    priorityDistribution = {
      total: open.length,
      unknown,
      items: PRIORITY_ORDER.map((p) => ({
        priority: p,
        count: counts[p],
        pct: open.length ? Math.round((counts[p] / open.length) * 100) : 0,
      })),
    };

    humanReview = rows.filter(
      (r) =>
        r.status === 'INVALID_MANUAL_REVIEW' ||
        (r.requires_human_review && linked.get(r.message_id).status !== 'Resolved'),
    ).length;
  }

  // ---- Errors tab
  let failed = null;
  let failedList = [];
  if (errors) {
    const curErr = errors.filter((e) => inSpan(e.at, b.start, b.end));
    const prevErr = errors.filter((e) => inSpan(e.at, b.prevStart, b.prevEnd));
    failed = { value: curErr.length, delta: delta(curErr.length, prevErr.length, hasPrevious) };
    failedList = curErr.slice(0, 5).map((e) => ({
      at: e.at ? new Date(e.at).toISOString() : null,
      failedNode: e.failed_node,
      errorType: e.error_type,
      message: e.error_message,
      executionUrl: /^https?:\/\//.test(e.execution_url) ? e.execution_url : null,
    }));
  }

  // ---- Recent tickets (rows that have a ticket), newest first
  const recentTickets = rows
    .filter((r) => r.ticket_ref || linked.get(r.message_id).card)
    .slice(0, 6)
    .map((r) => {
      const l = linked.get(r.message_id);
      return {
        messageId: r.message_id,
        ticketRef: l.ticketRef,
        senderEmail: r.sender_email,
        subject: r.subject,
        summary: l.summary,
        category: r.primary_category || null,
        priority: r.priority || null,
        status: l.status,
        ticketMissing: l.ticketMissing,
        cardUrl: l.card?.shortUrl || l.card?.url || null,
        receivedAt: rowTime(r) ? new Date(rowTime(r)).toISOString() : null,
      };
    });

  // ---- Recent automation activity (derived from real log + errors events)
  const events = rows
    .filter((r) => r.processedAt)
    .sort((x, y) => y.processedAt - x.processedAt)
    .slice(0, 8)
    .flatMap((r) => rowEvents(r, linked.get(r.message_id), now));
  for (const e of (errors || []).slice(0, 5)) {
    if (e.at)
      events.push({
        at: e.at,
        type: 'error',
        text: `Workflow error in "${e.failed_node || 'unknown node'}": ${(e.error_message || '').slice(0, 80)}`,
      });
  }
  const activity = events
    .sort((x, y) => y.at - x.at)
    .slice(0, 7)
    .map((e, i) => ({ ...e, id: `${e.at}-${i}`, at: new Date(e.at).toISOString() }));

  const automated = cur.filter((r) => AUTOMATED.has(r.status)).length;

  return {
    range: {
      key: range,
      label: b.label,
      start: new Date(b.start).toISOString(),
      end: new Date(b.end).toISOString(),
      bucket: b.bucket,
    },
    hasPrevious,
    kpis: {
      processed: { value: cur.length, delta: delta(cur.length, prev.length, hasPrevious) },
      openTickets: { value: openTickets },
      highPriority: {
        value: cur.filter(isHigh).length,
        delta: delta(cur.filter(isHigh).length, prev.filter(isHigh).length, hasPrevious),
      },
      resolvedTickets: { value: resolvedTickets },
      humanReview: { value: humanReview },
      failedExecutions: failed ?? { value: null },
    },
    trend: buildTrend(rows, b),
    categories: categoryDistribution(cur),
    priorities: priorityDistribution,
    recentTickets,
    activity,
    failedExecutions: failedList,
    timeSaved: {
      estimate: true,
      minutesPerEmail,
      automatedEmails: automated,
      minutes: automated * minutesPerEmail,
    },
  };
}
