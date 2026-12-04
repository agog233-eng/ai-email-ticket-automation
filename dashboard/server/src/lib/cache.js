// Tiny in-memory TTL cache. Also de-duplicates concurrent requests for the same key,
// so 10 parallel calls for one Gmail message become a single API request.
const store = new Map(); // key -> { value, expires }
const inflight = new Map(); // key -> Promise

export async function cached(key, ttlMs, loader) {
  const hit = store.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  if (inflight.has(key)) return inflight.get(key);

  const p = (async () => {
    try {
      const value = await loader();
      store.set(key, { value, expires: Date.now() + ttlMs });
      return value;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, p);
  return p;
}

/** When was this key last loaded (ms timestamp) - used for "last updated" indicators. */
export function cachedAt(key, ttlMs) {
  const hit = store.get(key);
  return hit ? hit.expires - ttlMs : null;
}

export function invalidate(prefix = '') {
  for (const key of store.keys()) if (key.startsWith(prefix)) store.delete(key);
}
