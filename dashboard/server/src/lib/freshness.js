// Detects a "silent" automation: when n8n's Gmail trigger stops (e.g. expired Google
// credential), no execution starts, so the error workflow never fires. The only visible
// symptom is that the log stops growing. Pure function, unit-tested.
import { relativeTime } from './aiHealth.js';

/**
 * @returns {{ lastProcessedAt: string|null, thresholdHours: number, stale: boolean, message: string }}
 */
export function deriveFreshness(rows, thresholdHours, now = Date.now()) {
  const last = rows.reduce((max, r) => {
    const t = r.processedAt ?? r.receivedAt ?? null;
    return t !== null && t > max ? t : max;
  }, -Infinity);

  if (last === -Infinity) {
    return {
      lastProcessedAt: null,
      thresholdHours,
      stale: true,
      message:
        'No processed emails in the log yet. If emails were sent, check the n8n Gmail credential.',
    };
  }

  const stale = now - last > thresholdHours * 3600_000;
  return {
    lastProcessedAt: new Date(last).toISOString(),
    thresholdHours,
    stale,
    message: stale
      ? `No emails processed in the last ${thresholdHours} h (last: ${relativeTime(last, now)}). If customers wrote in, check the n8n Gmail credential (Google tokens in Testing mode expire about every 7 days).`
      : `Last email processed ${relativeTime(last, now)}.`,
  };
}
