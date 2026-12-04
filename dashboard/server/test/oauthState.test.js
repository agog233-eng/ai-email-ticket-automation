import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createState, consumeState, STATE_TTL_MS } from '../src/lib/oauthState.js';

async function tmpFile() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mailflow-state-'));
  return path.join(dir, 'oauth-state.json');
}

test('state survives a "restart" (new read from disk) and is single-use', async () => {
  const file = await tmpFile();
  const state = await createState(file);
  // Simulates the backend restarting: nothing is kept in memory, only the file.
  assert.equal(await consumeState(file, state), 'valid');
  assert.equal(await consumeState(file, state), 'unknown', 'cannot be reused');
});

test('only hashes are stored, never the raw state', async () => {
  const file = await tmpFile();
  const state = await createState(file);
  const raw = await fs.readFile(file, 'utf8');
  assert.equal(raw.includes(state), false);
});

test('expired state is reported as expired', async () => {
  const file = await tmpFile();
  const t0 = Date.now();
  const state = await createState(file, t0);
  assert.equal(await consumeState(file, state, t0 + STATE_TTL_MS + 1000), 'expired');
});

test('forged or malformed state is unknown', async () => {
  const file = await tmpFile();
  await createState(file);
  assert.equal(await consumeState(file, 'a'.repeat(48)), 'unknown');
  assert.equal(await consumeState(file, 'forged'), 'unknown');
  assert.equal(await consumeState(file, undefined), 'unknown');
});

test('several pending states can coexist (two quick clicks)', async () => {
  const file = await tmpFile();
  const [a, b] = await Promise.all([createState(file), createState(file)]);
  assert.equal(await consumeState(file, b), 'valid');
  assert.equal(await consumeState(file, a), 'valid');
});
