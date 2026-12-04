import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deriveFreshness } from '../src/lib/freshness.js';

const NOW = Date.UTC(2026, 11, 4, 12, 0);
const h = (hours) => NOW - hours * 3600_000;

test('fresh when the newest row is inside the threshold', () => {
  const f = deriveFreshness([{ processedAt: h(30) }, { processedAt: h(2) }], 24, NOW);
  assert.equal(f.stale, false);
  assert.equal(f.lastProcessedAt, new Date(h(2)).toISOString());
  assert.match(f.message, /2 h ago/);
});

test('stale when the newest row is older than the threshold', () => {
  const f = deriveFreshness([{ processedAt: h(80) }], 24, NOW);
  assert.equal(f.stale, true);
  assert.match(f.message, /No emails processed in the last 24 h/);
  assert.match(f.message, /n8n Gmail credential/);
});

test('threshold is configurable', () => {
  assert.equal(deriveFreshness([{ processedAt: h(30) }], 48, NOW).stale, false);
  assert.equal(deriveFreshness([{ processedAt: h(30) }], 12, NOW).stale, true);
});

test('falls back to receivedAt and handles an empty log', () => {
  assert.equal(deriveFreshness([{ processedAt: null, receivedAt: h(1) }], 24, NOW).stale, false);
  const empty = deriveFreshness([], 24, NOW);
  assert.equal(empty.stale, true);
  assert.equal(empty.lastProcessedAt, null);
});

test('message never rounds the age below the threshold', () => {
  const f = deriveFreshness([{ processedAt: h(1) - 20 * 60_000 }], 1, NOW);
  assert.equal(f.stale, true);
  assert.match(f.message, /1 h 20 min ago/);
});
