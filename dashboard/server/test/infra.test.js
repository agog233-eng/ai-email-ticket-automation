import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localOnly } from '../src/lib/security.js';
import { toAppError, AppError } from '../src/lib/errors.js';
import { cached, invalidate } from '../src/lib/cache.js';

// ---------------------------------------------------------------- security middleware
function run(req) {
  let status = 200;
  let body = null;
  let passed = false;
  const res = {
    status(s) {
      status = s;
      return this;
    },
    json(b) {
      body = b;
      return this;
    },
  };
  localOnly({ method: 'GET', headers: {}, ...req }, res, () => (passed = true));
  return { status, body, passed };
}

test('localOnly accepts localhost hosts (frontend proxy and backend)', () => {
  for (const host of ['localhost:3000', '127.0.0.1:3000', 'localhost:3001', '127.0.0.1:3001']) {
    assert.equal(run({ headers: { host } }).passed, true, host);
  }
});

test('localOnly blocks foreign Host headers (DNS rebinding)', () => {
  const r = run({ headers: { host: 'evil.example:3001' } });
  assert.equal(r.passed, false);
  assert.equal(r.status, 403);
  assert.equal(r.body.error.code, 'FORBIDDEN_HOST');
});

test('localOnly blocks cross-site state-changing requests, allows same-origin', () => {
  const evil = run({
    method: 'PATCH',
    headers: { host: 'localhost:3000', origin: 'https://evil.example' },
  });
  assert.equal(evil.status, 403);
  assert.equal(evil.body.error.code, 'FORBIDDEN_ORIGIN');
  const ok = run({
    method: 'PATCH',
    headers: { host: 'localhost:3000', origin: 'http://localhost:3000' },
  });
  assert.equal(ok.passed, true);
  // GET from another origin cannot change anything (and CORS blocks reading the response)
  assert.equal(
    run({ headers: { host: 'localhost:3000', origin: 'https://evil.example' } }).passed,
    true,
  );
});

// ---------------------------------------------------------------- error mapping
test('toAppError maps upstream failures to clear messages', () => {
  assert.equal(toAppError({ status: 401 }, 'Trello').code, 'UPSTREAM_UNAUTHORIZED');
  assert.equal(toAppError({ status: 403 }, 'Trello').code, 'UPSTREAM_FORBIDDEN');
  assert.equal(toAppError({ status: 404 }, 'Trello').status, 404);
  const rl = toAppError({ status: 429 }, 'Google Sheets');
  assert.equal(rl.code, 'UPSTREAM_RATE_LIMIT');
  assert.match(rl.message, /^Google Sheets: rate limit/);
  assert.equal(toAppError({ name: 'TimeoutError' }, 'n8n').code, 'UPSTREAM_TIMEOUT');
  assert.equal(toAppError(new Error('fetch failed'), 'n8n').code, 'UPSTREAM_UNREACHABLE');
  assert.equal(
    toAppError({ response: { data: { error: 'invalid_grant' } } }, 'Gmail').code,
    'GOOGLE_RECONNECT',
  );
  const own = new AppError('X', 'y', 400);
  assert.equal(toAppError(own, 'Any'), own);
});

test('error messages never contain request URLs (tokens live in query strings)', () => {
  const e = toAppError(
    new Error('request to https://api.trello.com/1/x?token=SECRET failed'),
    'Trello',
  );
  assert.equal(e.message.includes('SECRET'), false);
});

// ---------------------------------------------------------------- cache
test('cached: TTL hit, de-duplicates concurrent loads, invalidate by prefix', async () => {
  invalidate('test:');
  let calls = 0;
  const loader = async () => {
    calls++;
    await new Promise((r) => setTimeout(r, 10));
    return calls;
  };
  const [a, b] = await Promise.all([
    cached('test:a', 1000, loader),
    cached('test:a', 1000, loader),
  ]);
  assert.equal(calls, 1, 'parallel callers share one request');
  assert.equal(a, b);
  assert.equal(await cached('test:a', 1000, loader), 1, 'served from cache');
  invalidate('test:');
  assert.equal(await cached('test:a', 1000, loader), 2, 'reloaded after invalidate');
});

test('cached: a failed load is not cached', async () => {
  invalidate('test:');
  let n = 0;
  await assert.rejects(
    cached('test:f', 1000, async () => {
      n++;
      throw new Error('boom');
    }),
  );
  assert.equal(await cached('test:f', 1000, async () => ++n), 2);
});
