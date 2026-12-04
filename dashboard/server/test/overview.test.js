import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getRangeBounds,
  buildTrend,
  categoryDistribution,
  cardPriority,
  computeOverview,
  delta,
} from '../src/lib/overview.js';
import { buildCardIndex } from '../src/lib/link.js';

// Fixed "now": 30 Nov 2026, 15:30 local time
const NOW = new Date(2026, 10, 30, 15, 30).getTime();
const at = (day, hour = 10) => new Date(2026, 10, day, hour).getTime();

const row = (id, day, extra = {}) => ({
  message_id: id,
  subject: `Subject ${id}`,
  status: 'DONE',
  primary_category: 'CUSTOMER_SUPPORT',
  priority: 'MEDIUM',
  requires_human_review: false,
  receivedAt: at(day),
  processedAt: at(day) + 8000,
  ...extra,
});

test('getRangeBounds: 7d starts at local midnight 6 days ago; previous period has equal length', () => {
  const b = getRangeBounds('7d', NOW);
  assert.equal(b.start, new Date(2026, 10, 24).getTime());
  assert.equal(b.prevStart, new Date(2026, 10, 17).getTime());
  assert.equal(b.prevEnd, new Date(2026, 10, 23, 15, 30).getTime());
});

test('getRangeBounds: today and 30d', () => {
  assert.equal(getRangeBounds('today', NOW).start, new Date(2026, 10, 30).getTime());
  assert.equal(getRangeBounds('today', NOW).prevStart, new Date(2026, 10, 29).getTime());
  // 30 days including today (30 Nov) start on 1 Nov
  assert.equal(getRangeBounds('30d', NOW).start, new Date(2026, 10, 1).getTime());
  assert.throws(() => getRangeBounds('1y', NOW));
});

test('buildTrend: 7 daily buckets, counts only rows in range', () => {
  const rows = [row('a', 30), row('b', 30), row('c', 24), row('old', 20)];
  const t = buildTrend(rows, getRangeBounds('7d', NOW));
  assert.equal(t.length, 7);
  assert.equal(t[0].count, 1); // Nov 24
  assert.equal(t[6].count, 2); // Nov 30
  assert.equal(
    t.reduce((s, x) => s + x.count, 0),
    3,
  );
});

test('buildTrend: today is hourly up to the current hour', () => {
  const t = buildTrend([row('a', 30)], getRangeBounds('today', NOW));
  assert.equal(t.length, 16); // 00:00 .. 15:00
  assert.equal(t[10].count, 1);
});

test('categoryDistribution: fixed order, invalid rows as UNCLASSIFIED, percentages', () => {
  const d = categoryDistribution([
    row('a', 30, { primary_category: 'SPAM' }),
    row('b', 30, { primary_category: 'SALES' }),
    row('c', 30, { primary_category: 'SALES' }),
    row('d', 30, { primary_category: '' }),
  ]);
  assert.deepEqual(
    d.map((x) => x.category),
    ['SALES', 'SPAM', 'UNCLASSIFIED'],
  );
  assert.equal(d[0].pct, 50);
});

test('cardPriority: from card name, else linked row', () => {
  const byMsg = new Map([['m1', { priority: 'LOW' }]]);
  assert.equal(cardPriority({ name: '[URGENT] BILLING - x' }, byMsg), 'URGENT');
  assert.equal(cardPriority({ name: 'manual card', parsed: { messageId: 'm1' } }, byMsg), 'LOW');
  assert.equal(cardPriority({ name: 'manual card', parsed: {} }, byMsg), null);
});

test('delta: hidden without previous data, null pct when previous is 0', () => {
  assert.equal(delta(5, 2, false), null);
  assert.deepEqual(delta(5, 0, true), { previous: 0, deltaPct: null });
  assert.deepEqual(delta(6, 4, true), { previous: 4, deltaPct: 50 });
});

const LISTS = [
  { id: 'L1', name: 'New Tickets' },
  { id: 'L4', name: 'Human Review' },
  { id: 'L5', name: 'Resolved' },
];
const CARDS = [
  {
    id: 'c1',
    idList: 'L1',
    name: '[HIGH] CUSTOMER_SUPPORT - a (TCK-1)',
    desc: '**Message ID:** a',
  },
  { id: 'c2', idList: 'L4', name: '[LOW] OTHER - b (TCK-2)', desc: '**Message ID:** b' },
  { id: 'c3', idList: 'L5', name: '[MEDIUM] BILLING - c (TCK-3)', desc: '**Message ID:** c' },
];

test('computeOverview: KPIs from rows, cards and errors', () => {
  const rows = [
    row('a', 30, { priority: 'HIGH', ticket_ref: 'TCK-1' }),
    row('b', 29, {
      primary_category: 'OTHER',
      priority: 'LOW',
      requires_human_review: true,
      status: 'NEEDS_REVIEW',
      ticket_ref: 'TCK-2',
    }),
    row('c', 28, { primary_category: 'BILLING', requires_human_review: true, ticket_ref: 'TCK-3' }), // resolved -> not in queue
    row('d', 27, {
      primary_category: '',
      priority: '',
      status: 'INVALID_MANUAL_REVIEW',
      requires_human_review: true,
    }),
    row('e', 26, { primary_category: 'SALES', priority: 'URGENT', status: 'PROCESSING' }),
    row('old', 1),
  ];
  const errors = [
    {
      at: at(29),
      failed_node: 'Create Trello Card',
      error_type: 'PERMANENT',
      error_message: 'x',
      execution_url: '',
    },
  ];
  const o = computeOverview({
    rows,
    errors,
    cardIndex: buildCardIndex(CARDS, LISTS),
    range: '7d',
    now: NOW,
    minutesPerEmail: 4,
  });

  assert.equal(o.kpis.processed.value, 5);
  assert.equal(o.kpis.highPriority.value, 2);
  assert.equal(o.kpis.openTickets.value, 2);
  assert.equal(o.kpis.resolvedTickets.value, 1);
  assert.equal(o.kpis.humanReview.value, 2, 'b (open) + d (invalid); c is resolved');
  assert.equal(o.kpis.failedExecutions.value, 1);
  assert.equal(o.hasPrevious, true, 'log has a row before the previous period start');
  assert.deepEqual(o.kpis.processed.delta, { previous: 0, deltaPct: null });

  assert.deepEqual(
    o.priorities.items.map((p) => [p.priority, p.count]),
    [
      ['URGENT', 0],
      ['HIGH', 1],
      ['MEDIUM', 0],
      ['LOW', 1],
    ],
  );
  assert.equal(o.recentTickets.length, 3);
  assert.equal(o.recentTickets[0].status, 'New Tickets');
  assert.equal(
    o.timeSaved.automatedEmails,
    3,
    'DONE + NEEDS_REVIEW only; PROCESSING/INVALID excluded',
  );
  assert.equal(o.timeSaved.minutes, 12);
  assert.ok(o.activity.length > 0);
});

test('computeOverview: Trello unavailable -> snapshot KPIs are null, rest still works', () => {
  const o = computeOverview({
    rows: [row('a', 30)],
    errors: null,
    cardIndex: null,
    range: '7d',
    now: NOW,
    minutesPerEmail: 4,
  });
  assert.equal(o.kpis.openTickets.value, null);
  assert.equal(o.kpis.humanReview.value, null);
  assert.equal(o.kpis.failedExecutions.value, null);
  assert.equal(o.priorities, null);
  assert.equal(o.kpis.processed.value, 1);
  assert.equal(o.hasPrevious, false, 'log is too young to compare');
  assert.equal(o.kpis.processed.delta, null);
});
