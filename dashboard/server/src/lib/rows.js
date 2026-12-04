// Pure parsing of Google Sheet rows (tab "log" and tab "errors"). No I/O, fully unit-tested.

export const LOG_COLUMNS = [
  'message_id',
  'thread_id',
  'received_at',
  'processed_at',
  'sender_email',
  'subject',
  'status',
  'primary_category',
  'secondary_categories',
  'priority',
  'ai_suggested_priority',
  'priority_rule',
  'sentiment',
  'language',
  'department',
  'requires_human_review',
  'review_reason',
  'ticket_ref',
  'ticket_url',
  'draft_status',
  'notify_status',
  'ai_provider',
  'ai_status',
  'input_tokens',
  'output_tokens',
  'duration_ms',
  'attempt',
  'error',
  'ticket_id',
  'draft_id',
  'summary',
  'recommended_action',
];

// Older sheets may lack the 4 columns added later; that is fine (fallbacks in link.js).
export const OPTIONAL_LOG_COLUMNS = ['ticket_id', 'draft_id', 'summary', 'recommended_action'];

export const ERROR_COLUMNS = [
  'timestamp',
  'workflow_name',
  'execution_id',
  'execution_url',
  'failed_node',
  'error_type',
  'error_message',
  'recommended_action',
];

const str = (v) => (v === null || v === undefined ? '' : String(v).trim());

export function parseBool(v) {
  return str(v).toLowerCase() === 'true';
}

export function parseNumber(v) {
  const s = str(v);
  if (!s) return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/**
 * Parses timestamps robustly. Accepts:
 *  - ISO 8601 with Z or offset ("2026-11-29T10:24:00.000Z", "2026-11-29T11:24:00.000+01:00")
 *  - "YYYY-MM-DD HH:mm[:ss]" (Sheets formatted date, local time)
 *  - "M/D/YYYY HH:mm[:ss]" (US locale) and "D.M.YYYY HH:mm[:ss]" (European locale)
 * Returns epoch milliseconds or null.
 */
export function parseDate(v) {
  const s = str(v);
  if (!s) return null;

  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const t = Date.parse(s);
    return Number.isNaN(t) ? null : t;
  }

  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m) return local(+m[1], +m[2], +m[3], m[4], m[5], m[6]);

  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m) return local(+m[3], +m[1], +m[2], m[4], m[5], m[6]);

  m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})\.?(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m) return local(+m[3], +m[2], +m[1], m[4], m[5], m[6]);

  return null;
}

function local(y, mo, d, h = 0, mi = 0, se = 0) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const t = new Date(y, mo - 1, d, +h || 0, +mi || 0, +se || 0).getTime();
  return Number.isNaN(t) ? null : t;
}

/** Maps header names to column indexes (case-insensitive, trimmed). */
function headerIndex(headerRow = []) {
  const map = new Map();
  headerRow.forEach((h, i) => {
    const key = str(h).toLowerCase();
    if (key && !map.has(key)) map.set(key, i);
  });
  return map;
}

function rowToObject(row, columns, index) {
  const o = {};
  for (const c of columns) {
    const i = index.get(c);
    o[c] = i === undefined ? '' : str(row[i]);
  }
  return o;
}

/**
 * Parses the "log" tab. `values` = 2D array including the header row.
 * - skips rows without message_id (empty rows left after manual deletions)
 * - de-duplicates by message_id, keeping the latest processed_at
 * - sorts by received_at, newest first
 */
export function parseLogRows(values) {
  const [header, ...data] = Array.isArray(values) ? values : [];
  const index = headerIndex(header);
  const missingColumns = LOG_COLUMNS.filter((c) => !index.has(c));

  const byId = new Map();
  let skippedEmpty = 0;
  let unparsedDates = 0;

  data.forEach((raw, i) => {
    const r = rowToObject(raw || [], LOG_COLUMNS, index);
    if (!r.message_id) {
      skippedEmpty++;
      return;
    }
    const row = {
      ...r,
      sheetRow: i + 2, // 1-based, after header
      status: r.status.toUpperCase(),
      primary_category: r.primary_category.toUpperCase(),
      priority: r.priority.toUpperCase(),
      ai_provider: r.ai_provider.toLowerCase(),
      sender_email: r.sender_email.toLowerCase(),
      secondary_categories: r.secondary_categories
        .split(',')
        .map((x) => x.trim().toUpperCase())
        .filter(Boolean),
      requires_human_review: parseBool(r.requires_human_review),
      receivedAt: parseDate(r.received_at),
      processedAt: parseDate(r.processed_at),
      input_tokens: parseNumber(r.input_tokens),
      output_tokens: parseNumber(r.output_tokens),
      duration_ms: parseNumber(r.duration_ms),
      attempt: parseNumber(r.attempt),
    };
    if (r.received_at && row.receivedAt === null) unparsedDates++;
    if (r.processed_at && row.processedAt === null) unparsedDates++;

    const prev = byId.get(row.message_id);
    if (!prev || (row.processedAt ?? 0) >= (prev.processedAt ?? 0)) byId.set(row.message_id, row);
  });

  const rows = [...byId.values()].sort(
    (a, b) => (b.receivedAt ?? b.processedAt ?? 0) - (a.receivedAt ?? a.processedAt ?? 0),
  );
  return {
    rows,
    missingColumns,
    skippedEmpty,
    duplicatesRemoved: data.length - skippedEmpty - rows.length,
    unparsedDates,
  };
}

/** Parses the "errors" tab, newest first. Skips fully empty rows. */
export function parseErrorRows(values) {
  const [header, ...data] = Array.isArray(values) ? values : [];
  const index = headerIndex(header);
  const missingColumns = ERROR_COLUMNS.filter((c) => !index.has(c));
  const rows = data
    .map((raw, i) => ({ ...rowToObject(raw || [], ERROR_COLUMNS, index), sheetRow: i + 2 }))
    .filter((r) => r.timestamp || r.error_message || r.execution_id)
    .map((r) => ({
      ...r,
      error_type: ['TEMPORARY', 'PERMANENT', 'UNKNOWN'].includes(r.error_type.toUpperCase())
        ? r.error_type.toUpperCase()
        : 'UNKNOWN',
      at: parseDate(r.timestamp),
    }))
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  return { rows, missingColumns };
}
