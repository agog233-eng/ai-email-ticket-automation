// Pure Analytics calculations. Everything is MEASURED from the live log rows.
// (Synthetic test accuracy lives in docs/TEST_RESULTS.md and is not mixed in here.)
import { RANGES, getRangeBounds, buildTrend, categoryDistribution, rowTime } from './overview.js';

export const ANALYTICS_RANGES = ['today', '7d', '30d', 'all'];
const MAX_ALL_DAYS = 120;

const pct = (n, d) => (d ? Math.round((n / d) * 1000) / 10 : null); // one decimal, null if no data
const avg = (xs) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);

function median(xs) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

/** Counts values of one field, most frequent first. Empty values become `emptyLabel`. */
export function distribution(rows, pick, emptyLabel = 'unknown') {
  const counts = new Map();
  for (const r of rows) {
    const k = pick(r) || emptyLabel;
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count, pct: pct(count, rows.length) }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

/** Bounds for "all": from the earliest row (max 120 days back) until now. */
export function analyticsBounds(range, rows, now = Date.now()) {
  if (range !== 'all') return getRangeBounds(range, now);
  const times = rows.map(rowTime).filter((t) => t !== null);
  const earliest = times.length ? Math.min(...times) : now;
  const days = Math.min(MAX_ALL_DAYS, Math.max(1, Math.ceil((now - earliest) / 86_400_000) + 1));
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return {
    range: 'all',
    label: 'All time',
    bucket: 'day',
    start: start.getTime(),
    end: now,
    truncated: days === MAX_ALL_DAYS,
  };
}

export function computeAnalytics(rows, range, now = Date.now()) {
  const b = analyticsBounds(range, rows, now);
  const cur = rows.filter((r) => {
    const t = rowTime(r);
    return t !== null && t >= b.start && t <= b.end;
  });

  // Rows that went through AI classification (invalid emails skip the AI on purpose).
  const classified = cur.filter((r) => r.primary_category);
  const aiAttempts = cur.filter((r) => r.ai_status);
  const durations = cur.map((r) => r.duration_ms).filter(isPlausibleDuration);
  const tokensIn = cur.map((r) => r.input_tokens).filter(Number.isFinite);
  const tokensOut = cur.map((r) => r.output_tokens).filter(Number.isFinite);
  const drafts = cur.filter((r) => r.draft_status === 'CREATED' || r.draft_status === 'FAILED');
  const created = drafts.filter((r) => r.draft_status === 'CREATED').length;

  return {
    range: {
      key: range,
      label: b.label || RANGES[range]?.label,
      start: new Date(b.start).toISOString(),
      end: new Date(b.end).toISOString(),
      truncated: Boolean(b.truncated),
    },
    totals: {
      emails: cur.length,
      classified: classified.length,
      tickets: cur.filter((r) => r.ticket_ref).length,
    },
    rates: {
      humanReview: {
        pct: pct(classified.filter((r) => r.requires_human_review).length, classified.length),
        n: classified.length,
      },
      draftSuccess: {
        pct: pct(created, drafts.length),
        n: drafts.length,
        created,
        failed: drafts.length - created,
      },
      ticketCreated: {
        pct: pct(cur.filter((r) => r.ticket_ref).length, cur.length),
        n: cur.length,
      },
      aiOk: {
        pct: pct(
          aiAttempts.filter((r) => r.ai_status.toUpperCase() === 'OK').length,
          aiAttempts.length,
        ),
        n: aiAttempts.length,
      },
    },
    processing: {
      avgMs: avg(durations),
      medianMs: median(durations),
      maxMs: durations.length ? Math.max(...durations) : null,
      n: durations.length,
    },
    tokens: {
      avgIn: avg(tokensIn),
      avgOut: avg(tokensOut),
      totalIn: tokensIn.reduce((s, x) => s + x, 0),
      totalOut: tokensOut.reduce((s, x) => s + x, 0),
      n: tokensIn.length,
    },
    volume: buildTrend(rows, b),
    categories: categoryDistribution(cur),
    priorities: distribution(classified, (r) => r.priority),
    providers: distribution(aiAttempts, (r) => r.ai_provider, 'none'),
    languages: distribution(classified, (r) => r.language),
    sentiments: distribution(classified, (r) => r.sentiment),
    statuses: distribution(cur, (r) => r.status),
  };
}

// Ignore missing or absurd values (e.g. a run measured over days) so they cannot skew the average.
function isPlausibleDuration(ms) {
  return Number.isFinite(ms) && ms > 0 && ms < 10 * 60 * 1000;
}
