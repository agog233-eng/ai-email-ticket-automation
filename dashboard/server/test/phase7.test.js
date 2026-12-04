import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDrafts, parseDraftQuery, queryDrafts } from '../src/lib/drafts.js';
import { computeAnalytics, distribution, analyticsBounds } from '../src/lib/analytics.js';
import { buildLogEvents, parseLogsQuery, queryLogEvents } from '../src/lib/logs.js';

const NOW = new Date(2026, 11, 4, 12, 0).getTime();
const hAgo = (h) => NOW - h * 3600_000;
const row = (id, h, extra = {}) => ({
  message_id: id,
  subject: `Subject ${id}`,
  sender_email: `${id}@example.com`,
  status: 'DONE',
  primary_category: 'CUSTOMER_SUPPORT',
  priority: 'MEDIUM',
  language: 'bs',
  sentiment: 'neutral',
  requires_human_review: false,
  draft_status: 'CREATED',
  draft_id: `r-${id}`,
  ai_provider: 'gemini',
  ai_status: 'OK',
  input_tokens: 600,
  output_tokens: 300,
  duration_ms: 8000,
  ticket_ref: '',
  receivedAt: hAgo(h),
  processedAt: hAgo(h) + 8000,
  ...extra,
});

const ROWS = [
  row('a', 1, { ticket_ref: 'TCK-1', requires_human_review: true }),
  row('b', 2, {
    draft_status: 'FAILED',
    draft_id: '',
    error: 'Gemini 429 quota',
    status: 'DONE_WITH_ERRORS',
    ai_provider: 'groq',
  }),
  row('c', 3, {
    draft_status: 'NOT_NEEDED',
    primary_category: 'SPAM',
    priority: 'LOW',
    language: 'en',
  }),
  row('d', 4, {
    status: 'INVALID_MANUAL_REVIEW',
    primary_category: '',
    priority: '',
    ai_status: '',
    ai_provider: '',
    draft_status: '',
    duration_ms: null,
    input_tokens: null,
    output_tokens: null,
    review_reason: 'empty_body',
  }),
  row('e', 5, { status: 'PROCESSING', duration_ms: null, draft_status: '' }),
  row('f', 0.05, { status: 'PROCESSING', duration_ms: null, draft_status: '' }), // 3 min: still running, not stuck
  row('old', 24 * 40, { duration_ms: 3 * 24 * 3600_000 }), // absurd duration ignored
];

// ---------------------------------------------------------------- drafts
test('drafts: only CREATED/FAILED, failure reason, counts and search', () => {
  const items = buildDrafts(ROWS);
  assert.deepEqual(items.map((d) => d.messageId).sort(), ['a', 'b', 'old']);
  assert.equal(items.find((d) => d.messageId === 'b').failureReason, 'Gemini 429 quota');
  const r = queryDrafts(items, parseDraftQuery({ status: 'failed' }));
  assert.equal(r.total, 1);
  assert.deepEqual(r.counts, { all: 3, created: 2, failed: 1 });
  assert.equal(queryDrafts(items, parseDraftQuery({ q: 'a@example' })).total, 1);
  assert.equal(parseDraftQuery({ status: 'evil' }).status, 'all');
});

// ---------------------------------------------------------------- analytics
test('distribution: sorted by count, empty values labelled', () => {
  const d = distribution([{ x: 'a' }, { x: 'b' }, { x: 'b' }, { x: '' }], (r) => r.x, 'none');
  assert.deepEqual(
    d.map((x) => [x.key, x.count]),
    [
      ['b', 2],
      ['a', 1],
      ['none', 1],
    ],
  );
  assert.equal(d[0].pct, 50);
});

test('analytics: rates, processing time and tokens from the log (7d)', () => {
  const a = computeAnalytics(ROWS, '7d', NOW);
  assert.equal(a.totals.emails, 6);
  assert.equal(a.totals.classified, 5, 'invalid email has no category');
  assert.equal(a.rates.humanReview.pct, 20); // 1 of 5 classified
  assert.deepEqual(
    [a.rates.draftSuccess.created, a.rates.draftSuccess.failed, a.rates.draftSuccess.pct],
    [1, 1, 50],
  );
  assert.equal(a.rates.ticketCreated.pct, 16.7);
  assert.equal(a.processing.avgMs, 8000);
  assert.equal(a.processing.maxMs, 8000);
  assert.equal(a.tokens.avgIn, 600);
  assert.deepEqual(
    a.providers.map((p) => [p.key, p.count]),
    [
      ['gemini', 4],
      ['groq', 1],
    ],
  );
  assert.deepEqual(
    a.languages.map((l) => l.key),
    ['bs', 'en'],
  );
});

test('analytics: "all" starts at the earliest row and ignores absurd durations', () => {
  const a = computeAnalytics(ROWS, 'all', NOW);
  assert.equal(a.totals.emails, 7);
  assert.equal(a.processing.maxMs, 8000, '3-day duration ignored');
  assert.equal(a.volume.length, 41);
  assert.equal(analyticsBounds('all', [], NOW).end, NOW);
});

test('analytics: empty period returns nulls, not fake zeros', () => {
  const a = computeAnalytics([], '7d', NOW);
  assert.equal(a.rates.humanReview.pct, null);
  assert.equal(a.processing.avgMs, null);
});

// ---------------------------------------------------------------- logs
const ERRORS = [
  {
    sheetRow: 2,
    at: hAgo(6),
    failed_node: 'Create Trello Card',
    error_type: 'PERMANENT',
    error_message: 'Bad request',
    recommended_action: 'Fix IDs',
    execution_url: 'javascript:alert(1)',
  },
  {
    sheetRow: 3,
    at: hAgo(30),
    failed_node: 'Gemini Classify',
    error_type: 'TEMPORARY',
    error_message: '429',
    execution_url: 'http://localhost:5678/x',
  },
];

test('logs: stuck only after 10 minutes, kinds and severities', () => {
  const ev = buildLogEvents(ROWS, ERRORS, NOW);
  const kinds = ev.map((e) => `${e.kind}:${e.messageId || e.failedNode}`);
  assert.ok(kinds.includes('stuck:e'));
  assert.ok(!kinds.some((k) => k.endsWith(':f')), 'a 3-minute PROCESSING row is not stuck');
  assert.ok(kinds.includes('done_with_errors:b'));
  assert.ok(kinds.includes('invalid:d'));
  assert.equal(
    ev.find((e) => e.kind === 'done_with_errors').recommendedAction,
    'Drafts have no AI fallback: write the reply manually in Gmail.',
  );
  assert.equal(
    ev.find((e) => e.failedNode === 'Create Trello Card').executionUrl,
    null,
    'unsafe URL dropped',
  );
  assert.equal(ev.find((e) => e.failedNode === 'Gemini Classify').severity, 'warning');
});

test('logs: range, kind filter and counts', () => {
  const ev = buildLogEvents(ROWS, ERRORS, NOW);
  const today = queryLogEvents(ev, ROWS, parseLogsQuery({ range: 'today' }), NOW);
  assert.equal(today.counts.workflow_error, 1, 'yesterday error excluded');
  const only = queryLogEvents(ev, ROWS, parseLogsQuery({ range: '7d', kind: 'stuck' }), NOW);
  assert.equal(only.total, 1);
  assert.equal(only.counts.all, 5);
  assert.equal(parseLogsQuery({ kind: 'drop' }).kind, null);
});
