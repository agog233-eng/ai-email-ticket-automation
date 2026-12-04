import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCardDescription,
  shortLinkFromUrl,
  ticketRefFromName,
  buildCardIndex,
  findCardForRow,
  linkRow,
  NO_TICKET,
} from '../src/lib/link.js';
import { CARD_DESC } from './fixtures.js';

const LISTS = [
  { id: 'L1', name: 'New Tickets' },
  { id: 'L2', name: 'In Progress' },
  { id: 'L5', name: 'Resolved' },
];
const CARDS = [
  {
    id: 'card0000000000000000000a',
    shortLink: 'AbCd1234',
    idList: 'L2',
    name: '[HIGH] CUSTOMER_SUPPORT - x (TCK-20261129-MSG001)',
    desc: '**Summary:** From card',
  },
  {
    id: 'card0000000000000000000b',
    shortLink: 'Zz9Yy8Xx',
    idList: 'L1',
    name: 'old card',
    desc: '',
  },
  {
    id: 'card0000000000000000000c',
    shortLink: 'Qq1Ww2Ee',
    idList: 'L5',
    name: '[MEDIUM] REFUND_REQUEST - kettle (TCK-20261130-MSG003)',
    desc: CARD_DESC,
  },
];
const index = buildCardIndex(CARDS, LISTS);

test('parseCardDescription extracts fields and treats "-" as empty', () => {
  const d = parseCardDescription(CARD_DESC);
  assert.equal(d.ticketRef, 'TCK-20261130-MSG003');
  assert.equal(d.summary, 'Customer wants a refund for a broken kettle.');
  assert.equal(d.nextStep, 'Finance decides on the refund.');
  assert.equal(d.messageId, 'msg003');
  assert.equal(parseCardDescription('**Summary:** -').summary, null);
  assert.equal(parseCardDescription(undefined).summary, null);
});

test('shortLinkFromUrl and ticketRefFromName', () => {
  assert.equal(shortLinkFromUrl('https://trello.com/c/AbCd1234'), 'AbCd1234');
  assert.equal(shortLinkFromUrl('https://trello.com/c/AbCd1234/5-some-title'), 'AbCd1234');
  assert.equal(shortLinkFromUrl(''), null);
  assert.equal(ticketRefFromName('[HIGH] X - y (TCK-20261129-ABC123)'), 'TCK-20261129-ABC123');
});

test('findCardForRow: ticket_id first', () => {
  const card = findCardForRow(
    { ticket_id: 'card0000000000000000000a', ticket_url: 'https://trello.com/c/Zz9Yy8Xx' },
    index,
  );
  assert.equal(card.id, 'card0000000000000000000a');
});

test('findCardForRow: falls back to ticket_url shortLink', () => {
  const card = findCardForRow(
    { ticket_id: '', ticket_url: 'https://trello.com/c/Zz9Yy8Xx/12-old' },
    index,
  );
  assert.equal(card.id, 'card0000000000000000000b');
});

test('findCardForRow: falls back to Message ID in description', () => {
  const card = findCardForRow({ message_id: 'msg003' }, index);
  assert.equal(card.id, 'card0000000000000000000c');
});

test('linkRow: status from list, summary/next step fallbacks', () => {
  const a = linkRow(
    {
      message_id: 'msg001',
      ticket_id: 'card0000000000000000000a',
      summary: '',
      recommended_action: 'Sheet action',
    },
    index,
  );
  assert.equal(a.status, 'In Progress');
  assert.equal(a.summary, 'From card');
  assert.equal(a.nextStep, 'Sheet action');
  assert.equal(a.ticketRef, 'TCK-20261129-MSG001');

  const c = linkRow({ message_id: 'msg003' }, index);
  assert.equal(c.status, 'Resolved');
  assert.equal(c.summary, 'Customer wants a refund for a broken kettle.');
  assert.equal(c.nextStep, 'Finance decides on the refund.');
});

test('linkRow: no card -> "No ticket"; flags missing card when log expected one', () => {
  const sales = linkRow({ message_id: 'msgSales', summary: 'Price question' }, index);
  assert.equal(sales.status, NO_TICKET);
  assert.equal(sales.ticketMissing, false);
  assert.equal(sales.summary, 'Price question');

  const archived = linkRow({ message_id: 'msgX', ticket_id: 'gone', ticket_ref: 'TCK-1' }, index);
  assert.equal(archived.status, NO_TICKET);
  assert.equal(archived.ticketMissing, true);
  assert.equal(archived.summary, null);
});
