// File-backed OAuth "state" store (CSRF protection for the Google callback).
// Survives backend restarts during the consent screen. Only SHA-256 hashes of the
// random state values are stored, in server/.tokens/ (git-ignored), valid for 10 minutes.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

export const STATE_TTL_MS = 10 * 60 * 1000;
const KEEP_EXPIRED_MS = 60 * 60 * 1000; // remember expired states 1 h, to give a clear "expired" message

const hash = (state) => crypto.createHash('sha256').update(state).digest('hex');

async function load(file) {
  try {
    const data = JSON.parse(await fs.readFile(file, 'utf8'));
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

async function save(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data), { mode: 0o600 });
  await fs.rename(tmp, file); // atomic replace
}

function prune(data, now) {
  for (const [k, exp] of Object.entries(data)) if (exp + KEEP_EXPIRED_MS < now) delete data[k];
  return data;
}

// Serialize file access so two quick clicks cannot overwrite each other.
let queue = Promise.resolve();
const serial = (fn) => (queue = queue.then(fn, fn));

/** Creates a new random state, stores its hash with an expiry, returns the raw state. */
export function createState(file, now = Date.now()) {
  return serial(async () => {
    const state = crypto.randomBytes(24).toString('hex');
    const data = prune(await load(file), now);
    data[hash(state)] = now + STATE_TTL_MS;
    await save(file, data);
    return state;
  });
}

/** One-time check. Returns 'valid' | 'expired' | 'unknown'. The state is removed after use. */
export function consumeState(file, state, now = Date.now()) {
  return serial(async () => {
    if (typeof state !== 'string' || !/^[a-f0-9]{48}$/.test(state)) return 'unknown';
    const data = prune(await load(file), now);
    const key = hash(state);
    const exp = data[key];
    if (exp === undefined) return 'unknown';
    delete data[key];
    await save(file, data);
    return exp > now ? 'valid' : 'expired';
  });
}
