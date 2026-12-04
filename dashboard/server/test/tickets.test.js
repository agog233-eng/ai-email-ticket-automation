import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCardName, buildTickets, parseTicketQuery, queryTickets } from '../src/lib/tickets.js';
import { buildCardIndex } from '../src/lib/link.js';

const LISTS = [
  { id: 'L1', name: 'New Tickets' },
  { id: 'L2', name: 'In Progress' },
  { id: 'L5', name: 'Resolved' },
  { id: 'LX', name: 'Ideas (not managed)' },
];
const CARDS = [
  {
    id: 'c1',
    idList: 'L1',
    name: '[HIGH] COMPLAINT - Broken kettle (TCK-20261201-AAA111)',
    desc: '**Message ID:** m1',
    dateLastActivity: '2026-12-01T10:00:00Z',
  },
  {
    id: 'c2',
    idList: 'L2',
    name: '[URGENT] BILLING - Unknown charge (TCK-20261202-BBB222)',
    desc: '**Message ID:** m2\n**Summary:** Card summary',
    dateLastActivity: '2026-12-03T10:00:00Z',
  },
  {
    id: 'c3',
    idList: 'L5',
    name: '[LOW] OTHER - Thanks (TCK-20261130-CCC333)',
    desc: '',
    dateLastActivity: '2026-11-30T10:00:00Z',
  },
  { id: 'c4', idList: 'LX', name: 'Manual idea card', desc: '' },
];
const ROWS = [
  {
    message_id: 'm1',
    ticket_id: 'c1',
    subject: 'Broken kettle',
    primary_category: 'COMPLAINT',
    summary: 'Kettle arrived broken',
    sender_email: 'ana@example.com',
    receivedAt: Date.UTC(2026, 11, 1, 9),
    requires_human_review: true,
  },
  {
    message_id: 'm2',
    ticket_id: '',
    subject: 'Unknown charge',
    primary_category: 'BILLING',
    summary: '',
    sender_email: 'ivo@example.com',
    receivedAt: Date.UTC(2026, 11, 2, 9),
  },
];
const items = buildTickets(buildCardIndex(CARDS, LISTS), ROWS);

test('parseCardName extracts category and subject', () => {
  assert.deepEqual(parseCardName('[HIGH] COMPLAINT - Broken kettle (TCK-20261201-AAA111)'), {
    category: 'COMPLAINT',
    subject: 'Broken kettle',
  });
  assert.deepEqual(parseCardName('Manual card'), { category: null, subject: 'Manual card' });
});

test('buildTickets: only the 5 managed lists, enriched with the log', () => {
  assert.equal(items.length, 3);
  const c1 = items.find((t) => t.cardId === 'c1');
  assert.equal(c1.summary, 'Kettle arrived broken');
  assert.equal(c1.inLog, true);
  assert.equal(c1.requiresReview, true);
  const c2 = items.find((t) => t.cardId === 'c2');
  assert.equal(c2.summary, 'Card summary', 'falls back to the card description');
  assert.equal(c2.priority, 'URGENT');
  const c3 = items.find((t) => t.cardId === 'c3');
  assert.equal(c3.inLog, false, 'card without log row is kept');
  assert.equal(c3.category, 'OTHER');
  assert.equal(c3.subject, 'Thanks');
});

test('parseTicketQuery whitelists parameters', () => {
  assert.deepEqual(parseTicketQuery({ list: 'Hacked', priority: 'x', category: 'y', sort: 'z' }), {
    list: null,
    priority: null,
    category: null,
    sort: 'newest',
    search: '',
  });
  assert.equal(parseTicketQuery({ list: 'Resolved' }).list, 'Resolved');
});

test('queryTickets: sorting', () => {
  const ids = (sort) => queryTickets(items, parseTicketQuery({ sort })).items.map((t) => t.cardId);
  assert.deepEqual(ids('newest'), ['c2', 'c1', 'c3']);
  assert.deepEqual(ids('oldest'), ['c3', 'c1', 'c2']);
  assert.deepEqual(ids('priority'), ['c2', 'c1', 'c3']);
  assert.deepEqual(ids('activity'), ['c2', 'c1', 'c3']);
});

test('queryTickets: filters and per-list counts', () => {
  const r = queryTickets(items, parseTicketQuery({ q: 'kettle' }));
  assert.equal(r.total, 1);
  assert.equal(r.counts['New Tickets'], 1);
  assert.equal(r.counts['In Progress'], 0);
  const l = queryTickets(items, parseTicketQuery({ list: 'Resolved' }));
  assert.equal(l.total, 1);
  assert.equal(l.counts.all, 3, 'list filter does not change counts');
  assert.equal(queryTickets(items, parseTicketQuery({ priority: 'urgent' })).total, 1);
  assert.equal(queryTickets(items, parseTicketQuery({ category: 'complaint' })).total, 1);
});
