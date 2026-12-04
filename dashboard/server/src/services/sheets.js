// Reads the "AI Email Log" Google Sheet (read-only scope). Cached 30 s.
import { google } from 'googleapis';
import config from '../config.js';
import { withGoogle } from '../auth/google.js';
import { cached, cachedAt } from '../lib/cache.js';
import { AppError, toAppError } from '../lib/errors.js';
import { parseLogRows, parseErrorRows } from '../lib/rows.js';

const sheets = google.sheets('v4');
const TTL = 30_000;

function ensureConfigured() {
  if (!config.configured.sheets) {
    throw new AppError(
      'SHEETS_NOT_CONFIGURED',
      'Google Sheet is not configured (GOOGLE_SHEET_ID / OAuth client).',
      503,
    );
  }
}

async function readTab(tab) {
  ensureConfigured();
  try {
    const res = await withGoogle((auth) =>
      sheets.spreadsheets.values.get(
        {
          auth,
          spreadsheetId: config.google.sheetId,
          range: tab,
          // Text cells (ISO timestamps) stay as written; real date cells come back as strings.
          valueRenderOption: 'UNFORMATTED_VALUE',
          dateTimeRenderOption: 'FORMATTED_STRING',
        },
        { timeout: 10_000 },
      ),
    );
    return res.data.values || [];
  } catch (err) {
    if (Number(err?.status ?? err?.code) === 400) {
      throw new AppError('SHEETS_TAB_MISSING', `Google Sheets: tab "${tab}" was not found.`, 502);
    }
    throw toAppError(err, 'Google Sheets');
  }
}

/** Parsed "log" tab: { rows, missingColumns, skippedEmpty, duplicatesRemoved, unparsedDates, loadedAt } */
export function getLog() {
  return cached('sheets:log', TTL, async () => ({
    ...parseLogRows(await readTab('log')),
    loadedAt: Date.now(),
  }));
}

/** Parsed "errors" tab: { rows, missingColumns, loadedAt } */
export function getErrors() {
  return cached('sheets:errors', TTL, async () => ({
    ...parseErrorRows(await readTab('errors')),
    loadedAt: Date.now(),
  }));
}

export function logLoadedAt() {
  return cachedAt('sheets:log', TTL);
}
