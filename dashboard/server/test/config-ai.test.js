import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildConfig } from '../src/config.js';
import { deriveAiHealth, relativeTime } from '../src/lib/aiHealth.js';

test('buildConfig: empty env -> defaults, nothing configured, no crash', () => {
  const { config, problems } = buildConfig({});
  assert.equal(config.port, 3001);
  assert.equal(config.timeSavedMinutesPerEmail, 4);
  assert.deepEqual(Object.values(config.configured), [false, false, false, false, false]);
  assert.deepEqual(problems, []);
});

test('buildConfig: invalid values produce warnings and safe defaults', () => {
  const { config, problems } = buildConfig({
    TIME_SAVED_MINUTES_PER_EMAIL: 'abc',
    TRELLO_API_KEY: 'short',
    N8N_BASE_URL: 'ftp://x',
  });
  assert.equal(config.timeSavedMinutesPerEmail, 4);
  assert.equal(config.n8n.baseUrl, 'http://localhost:5678');
  assert.equal(problems.length, 3);
});

test('buildConfig: n8n configured only with key + workflow id', () => {
  const { config } = buildConfig({ N8N_API_KEY: 'k', N8N_WORKFLOW_ID: 'AbCdEf1234567890' });
  assert.equal(config.configured.n8n, true);
});

const NOW = Date.UTC(2026, 10, 30, 12, 0);
const row = (minAgo, provider, status) => ({
  processedAt: NOW - minAgo * 60_000,
  ai_provider: provider,
  ai_status: status,
});

test('deriveAiHealth: unknown without data', () => {
  assert.equal(deriveAiHealth([], NOW).status, 'unknown');
});

test('deriveAiHealth: ok with last provider and relative time', () => {
  const h = deriveAiHealth([row(3, 'gemini', 'OK'), row(10, 'groq', 'OK')], NOW);
  assert.equal(h.status, 'ok');
  assert.match(h.message, /3 min ago via Gemini \(from log\)/);
  assert.equal(h.details.last24h.groqFallback, 1);
});

test('deriveAiHealth: error when the 3 latest attempts failed', () => {
  const h = deriveAiHealth(
    [
      row(1, 'none', 'ERROR'),
      row(2, 'none', 'ERROR'),
      row(3, 'none', 'INVALID'),
      row(60, 'gemini', 'OK'),
    ],
    NOW,
  );
  assert.equal(h.status, 'error');
});

test('relativeTime formats', () => {
  assert.equal(relativeTime(NOW - 10_000, NOW), 'just now');
  assert.equal(relativeTime(NOW - 5 * 3600_000, NOW), '5 h ago');
});
