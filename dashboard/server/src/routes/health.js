// GET /api/health - real per-integration checks. Nothing is reported green without a real call.
import { Router } from 'express';
import config from '../config.js';
import { getGoogleAuthState } from '../auth/google.js';
import { getLog, getErrors } from '../services/sheets.js';
import { getProfile } from '../services/gmail.js';
import { getMe, getLists } from '../services/trello.js';
import { getBotInfo } from '../services/telegram.js';
import { getWorkflow } from '../services/n8n.js';
import { deriveAiHealth } from '../lib/aiHealth.js';
import { cached, invalidate } from '../lib/cache.js';
import { deriveFreshness } from '../lib/freshness.js';
import { getSettings } from '../lib/settings.js';

const router = Router();

const withTimeout = (p, ms = 12_000) =>
  Promise.race([
    p,
    new Promise((_, rej) =>
      setTimeout(() => rej(Object.assign(new Error('timeout'), { name: 'TimeoutError' })), ms),
    ),
  ]);

const result = (id, name, status, message, extra = {}) => ({
  id,
  name,
  status, // 'ok' | 'error' | 'not_configured' | 'unknown'
  message,
  checkedAt: new Date().toISOString(),
  ...extra,
});

async function check(id, name, fn) {
  try {
    return await withTimeout(fn());
  } catch (err) {
    const code = err.code || 'ERROR';
    if (/NOT_CONFIGURED$/.test(code)) return result(id, name, 'not_configured', err.message);
    return result(id, name, 'error', err.message || 'Check failed', { code });
  }
}

function googleBlocked(authState, id, name) {
  if (authState === 'not_configured')
    return result(
      id,
      name,
      'not_configured',
      'Google OAuth client is not configured in server/.env.',
    );
  if (authState === 'not_authorized')
    return result(id, name, 'error', 'Google not authorized. Open /auth/google.', {
      code: 'GOOGLE_NOT_AUTHORIZED',
    });
  if (authState === 'reconnect_required')
    return result(id, name, 'error', 'Google authorization expired. Reconnect Google.', {
      code: 'GOOGLE_RECONNECT',
    });
  return null;
}

async function runChecks() {
  const authState = await getGoogleAuthState();

  const sheetsCheck = (async () => {
    const blocked = googleBlocked(authState, 'sheets', 'Google Sheets');
    if (blocked) return { res: blocked, log: null };
    if (!config.google.sheetId) {
      return {
        res: result('sheets', 'Google Sheets', 'not_configured', 'GOOGLE_SHEET_ID is not set.'),
        log: null,
      };
    }
    let log = null;
    const res = await check('sheets', 'Google Sheets', async () => {
      const [l, errors] = await Promise.all([getLog(), getErrors()]);
      log = l;
      const required = l.missingColumns.filter(
        (c) => !['ticket_id', 'draft_id', 'summary', 'recommended_action'].includes(c),
      );
      if (required.length) {
        return result(
          'sheets',
          'Google Sheets',
          'error',
          `Tab "log" is missing columns: ${required.join(', ')}`,
        );
      }
      const notes = [];
      if (l.missingColumns.length)
        notes.push(`optional columns missing: ${l.missingColumns.join(', ')}`);
      if (l.unparsedDates) notes.push(`${l.unparsedDates} unreadable timestamps`);
      return result(
        'sheets',
        'Google Sheets',
        'ok',
        `Reading log (${l.rows.length} emails) and errors (${errors.rows.length} rows)${notes.length ? ' · ' + notes.join(' · ') : ''}`,
        {
          details: {
            logRows: l.rows.length,
            errorRows: errors.rows.length,
            skippedEmptyRows: l.skippedEmpty,
            duplicatesRemoved: l.duplicatesRemoved,
            unparsedDates: l.unparsedDates,
          },
        },
      );
    });
    return { res, log };
  })();

  const gmailCheck = (async () => {
    const blocked = googleBlocked(authState, 'gmail', 'Gmail');
    if (blocked) return blocked;
    return check('gmail', 'Gmail', async () => {
      await getProfile();
      return result('gmail', 'Gmail', 'ok', 'Reading emails and drafts (read-only access)');
    });
  })();

  const trelloCheck = check('trello', 'Trello', async () => {
    await getMe();
    const { missing } = await getLists();
    if (missing.length)
      return result('trello', 'Trello', 'error', `Board is missing lists: ${missing.join(', ')}`);
    return result('trello', 'Trello', 'ok', 'Board reachable, all 5 ticket lists found');
  });

  const telegramCheck = check('telegram', 'Telegram', async () => {
    const bot = await getBotInfo();
    return result(
      'telegram',
      'Telegram',
      'ok',
      `Bot ${bot.username ? '@' + bot.username : ''} reachable (alerts are sent by n8n, never by the dashboard)`,
    );
  });

  const n8nCheck = check('n8n', 'n8n', async () => {
    const wf = await getWorkflow();
    return wf.active
      ? result('n8n', 'n8n', 'ok', `Workflow "${wf.name}" is active`, { active: true })
      : result('n8n', 'n8n', 'error', `Workflow "${wf.name}" is inactive (not published)`, {
          active: false,
        });
  });

  const [sheets, gmail, trello, telegram, n8n] = await Promise.all([
    sheetsCheck,
    gmailCheck,
    trelloCheck,
    telegramCheck,
    n8nCheck,
  ]);

  let ai;
  if (sheets.log) {
    const d = deriveAiHealth(sheets.log.rows);
    ai = result('ai', 'Gemini / Groq', d.status, d.message, { derived: true, details: d.details });
  } else {
    ai = result(
      'ai',
      'Gemini / Groq',
      'unknown',
      'Derived from the log; the log is not readable right now.',
      { derived: true },
    );
  }

  return {
    checkedAt: new Date().toISOString(),
    google: { authState, authorizeUrl: '/auth/google' },
    integrations: [gmail, trello, sheets.res, ai, telegram, n8n],
    // Silent-automation check: has the log grown recently? (null if the log is unreadable)
    freshness: sheets.log
      ? deriveFreshness(sheets.log.rows, (await getSettings()).staleAfterHours)
      : null,
  };
}

router.get('/', async (req, res, next) => {
  try {
    if (req.query.refresh === '1') invalidate('health');
    res.json(await cached('health', 10_000, runChecks));
  } catch (err) {
    next(err);
  }
});

export default router;
