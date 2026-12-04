// AI provider health is DERIVED from the log (the dashboard never calls Gemini/Groq,
// to protect the free quota). Pure function, unit-tested.

const DAY = 24 * 60 * 60 * 1000;

export function relativeTime(ms, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  // Under 6 h show minutes too, so "1 h 40 min" is never rounded down to "1 h" (or up to "2 h").
  if (m < 360) return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min ago` : `${m / 60} h ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

/**
 * @param rows parsed log rows
 * @returns { status: 'ok'|'error'|'unknown', message, details }
 */
export function deriveAiHealth(rows, now = Date.now()) {
  const attempts = rows
    .filter((r) => r.ai_status && r.processedAt)
    .sort((a, b) => b.processedAt - a.processedAt);

  if (!attempts.length) {
    return { status: 'unknown', message: 'No AI classifications in the log yet.', details: {} };
  }

  const isOk = (r) =>
    r.ai_status.toUpperCase() === 'OK' && ['gemini', 'groq'].includes(r.ai_provider);
  const lastOk = attempts.find(isOk);
  const last24 = attempts.filter((r) => now - r.processedAt <= DAY);
  const details = {
    lastProvider: lastOk?.ai_provider ?? null,
    lastUsedAt: lastOk ? new Date(lastOk.processedAt).toISOString() : null,
    last24h: {
      total: last24.length,
      gemini: last24.filter((r) => isOk(r) && r.ai_provider === 'gemini').length,
      groqFallback: last24.filter((r) => isOk(r) && r.ai_provider === 'groq').length,
      failed: last24.filter((r) => !isOk(r)).length,
    },
  };

  // Error if the 3 most recent attempts all failed (both providers unusable).
  const recent = attempts.slice(0, 3);
  if (recent.length === 3 && recent.every((r) => !isOk(r))) {
    return {
      status: 'error',
      message: `Last 3 classifications failed (latest: ${recent[0].ai_status}). Check quotas in n8n.`,
      details,
    };
  }
  if (!lastOk) {
    return { status: 'error', message: 'No successful AI classification in the log.', details };
  }
  const name = lastOk.ai_provider === 'gemini' ? 'Gemini' : 'Groq (fallback)';
  return {
    status: 'ok',
    message: `Last used ${relativeTime(lastOk.processedAt, now)} via ${name} (from log)`,
    details,
  };
}
