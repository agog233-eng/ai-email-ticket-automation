import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInboxItems,
  parseInboxQuery,
  queryInbox,
  inReviewQueue,
  PAGE_SIZE,
} from '../src/lib/inbox.js';
import { buildCardIndex } from '../src/lib/link.js';

const NOW = new Date(2026, 11, 1, 12, 0).getTime();
const LISTS = [
  { id: 'L1', name: 'New Tickets' },
  { id: 'L2', name: 'In Progress' },
  { id: 'L4', name: 'Human Review' },
  { id: 'L5', name: 'Resolved' },
];
const CARDS = [
  {
    id: 'c1',
    idList: 'L1',
    name: '[HIGH] CUSTOMER_SUPPORT - Narudžba (TCK-20261201-AAA111)',
    desc: '**Message ID:** m1\n**Summary:** Order missing',
  },
  {
    id: 'c2',
    idList: 'L4',
    name: '[LOW] OTHER - x (TCK-20261201-BBB222)',
    desc: '**Message ID:** m2',
  },
  {
    id: 'c3',
    idList: 'L5',
    name: '[MEDIUM] BILLING - y (TCK-20261130-CCC333)',
    desc: '**Message ID:** m3',
  },
];
const row = (id, hoursAgo, extra = {}) => ({
  message_id: id,
  thread_id: `t-${id}`,
  sender_email: `${id}@example.com`,
  subject: `Subject ${id}`,
  status: 'DONE',
  primary_category: 'CUSTOMER_SUPPORT',
  priority: 'MEDIUM',
  requires_human_review: false,
  receivedAt: NOW - hoursAgo * 3600_000,
  processedAt: NOW - hoursAgo * 3600_000 + 8000,
  ...extra,
});
const ROWS = [
  row('m1', 1, { priority: 'HIGH', subject: 'Narudžba nije stigla' }),
  row('m2', 2, { primary_category: 'OTHER', priority: 'LOW', requires_human_review: true }),
  row('m3', 30, { primary_category: 'BILLING', requires_human_review: true }),
  row('m4', 50, { primary_category: 'SALES' }),
  row('m5', 24 * 20, {
    primary_category: '',
    priority: '',
    status: 'INVALID_MANUAL_REVIEW',
    requires_human_review: true,
  }),
];
const items = buildInboxItems(ROWS, buildCardIndex(CARDS, LISTS));

test('buildInboxItems merges Trello status and review queue flag', () => {
  assert.deepEqual(
    items.map((i) => i.status),
    ['New Tickets', 'Human Review', 'Resolved', 'No ticket', 'No ticket'],
  );
  assert.equal(items[0].summary, 'Order missing');
  assert.equal(items[0].ticketRef, 'TCK-20261201-AAA111');
  assert.deepEqual(
    items.map((i) => i.inReviewQueue),
    [false, true, false, false, true],
  );
});

test('inReviewQueue: resolved items leave the queue, invalid emails stay', () => {
  assert.equal(inReviewQueue({ requires_human_review: true }, 'Resolved'), false);
  assert.equal(inReviewQueue({ requires_human_review: true }, 'No ticket'), true);
  assert.equal(inReviewQueue({ status: 'INVALID_MANUAL_REVIEW' }, 'No ticket'), true);
});

test('parseInboxQuery whitelists every parameter', () => {
  assert.deepEqual(
    parseInboxQuery({
      status: 'drop table',
      category: 'x',
      priority: 'super',
      range: '1y',
      page: '-5',
      q: '  ',
    }),
    {
      status: 'all',
      category: null,
      priority: null,
      range: 'all',
      search: '',
      page: 1,
    },
  );
  const q = parseInboxQuery({
    status: 'new',
    category: 'sales',
    priority: 'high',
    range: '7d',
    page: '2',
    q: 'A'.repeat(300),
  });
  assert.equal(q.category, 'SALES');
  assert.equal(q.priority, 'HIGH');
  assert.equal(q.search.length, 100);
});

test('queryInbox: tab counts reflect search and filters', () => {
  const r = queryInbox(items, parseInboxQuery({}), NOW);
  assert.equal(r.total, 5);
  assert.deepEqual(r.counts, {
    all: 5,
    new: 1,
    in_progress: 0,
    waiting: 0,
    human_review: 1,
    resolved: 1,
    no_ticket: 2,
  });

  const s = queryInbox(items, parseInboxQuery({ q: 'narudžba' }), NOW);
  assert.equal(s.total, 1);
  assert.equal(s.counts.no_ticket, 0);

  const t = queryInbox(items, parseInboxQuery({ q: 'bbb222' }), NOW);
  assert.equal(t.items[0].messageId, 'm2');
});

test('queryInbox: status tab, category (incl. unclassified), priority, range', () => {
  assert.equal(queryInbox(items, parseInboxQuery({ status: 'no_ticket' }), NOW).total, 2);
  assert.equal(
    queryInbox(items, parseInboxQuery({ category: 'UNCLASSIFIED' }), NOW).items[0].messageId,
    'm5',
  );
  assert.equal(queryInbox(items, parseInboxQuery({ priority: 'HIGH' }), NOW).total, 1);
  assert.equal(queryInbox(items, parseInboxQuery({ range: 'today' }), NOW).total, 2);
  assert.equal(queryInbox(items, parseInboxQuery({ range: '7d' }), NOW).total, 4);
});

test('queryInbox: pagination clamps to the last page', () => {
  const many = Array.from({ length: 23 }, (_, i) => ({ ...items[3], messageId: `x${i}` }));
  const p3 = queryInbox(many, parseInboxQuery({ page: '3' }), NOW);
  assert.equal(p3.items.length, 3);
  assert.equal(p3.pages, 3);
  const p9 = queryInbox(many, parseInboxQuery({ page: '9' }), NOW);
  assert.equal(p9.page, 3);
  assert.equal(queryInbox(many, parseInboxQuery({}), NOW).items.length, PAGE_SIZE);
});
