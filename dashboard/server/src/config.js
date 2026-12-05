// Loads and validates server/.env. Never logs secret values.
// Missing integrations do not crash the server: they are reported as "not_configured".
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, '..');
export const TOKENS_DIR = path.join(SERVER_ROOT, '.tokens');
export const DATA_DIR = path.join(SERVER_ROOT, 'data');

/** Pure validation, exported for tests. `env` is a plain object of strings. */
export function buildConfig(env) {
  const problems = [];
  const s = (key) => (env[key] ?? '').toString().trim();

  const int = (key, def, min, max) => {
    const raw = s(key);
    if (!raw) return def;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < min || n > max) {
      problems.push(
        `${key} must be an integer between ${min} and ${max} (got "${raw}"). Using ${def}.`,
      );
      return def;
    }
    return n;
  };

  const idLike = (key, re, hint) => {
    const v = s(key);
    if (v && !re.test(v)) problems.push(`${key} looks invalid: ${hint}`);
    return v;
  };

  const url = (key, def) => {
    const v = s(key) || def;
    try {
      const u = new URL(v);
      if (!['http:', 'https:'].includes(u.protocol)) throw new Error();
      return v.replace(/\/+$/, '');
    } catch {
      problems.push(`${key} must be an http(s) URL (got "${v}").`);
      return def;
    }
  };

  const config = {
    port: int('PORT', 3001, 1024, 65535),
    clientOrigin: 'http://localhost:3000',
    google: {
      clientId: s('GOOGLE_CLIENT_ID'),
      clientSecret: s('GOOGLE_CLIENT_SECRET'),
      redirectUri: url('GOOGLE_REDIRECT_URI', 'http://localhost:3001/auth/google/callback'),
      sheetId: idLike(
        'GOOGLE_SHEET_ID',
        /^[A-Za-z0-9_-]{20,}$/,
        'expected the long ID from the Sheet URL',
      ),
    },
    trello: {
      apiKey: idLike('TRELLO_API_KEY', /^[a-f0-9]{32}$/i, 'expected a 32-character hex key'),
      token: s('TRELLO_TOKEN'),
      boardId: idLike(
        'TRELLO_BOARD_ID',
        /^[A-Za-z0-9]{8,24}$/,
        'expected the board ID or shortLink',
      ),
    },
    telegram: {
      botToken: idLike(
        'TELEGRAM_BOT_TOKEN',
        /^\d+:[A-Za-z0-9_-]{30,}$/,
        'expected "123456:ABC..."',
      ),
    },
    n8n: {
      baseUrl: url('N8N_BASE_URL', 'http://localhost:5678'),
      apiKey: s('N8N_API_KEY'),
      workflowId: idLike(
        'N8N_WORKFLOW_ID',
        /^[A-Za-z0-9]{8,32}$/,
        'expected an ID like "AbCdEf1234567890"',
      ),
    },
    timeSavedMinutesPerEmail: int('TIME_SAVED_MINUTES_PER_EMAIL', 4, 0, 120),
    gmailAccountIndex: int('GMAIL_ACCOUNT_INDEX', 0, 0, 20),
  };

  config.configured = {
    googleClient: Boolean(config.google.clientId && config.google.clientSecret),
    sheets: Boolean(config.google.clientId && config.google.clientSecret && config.google.sheetId),
    trello: Boolean(config.trello.apiKey && config.trello.token && config.trello.boardId),
    telegram: Boolean(config.telegram.botToken),
    n8n: Boolean(config.n8n.apiKey && config.n8n.workflowId),
  };

  return { config, problems };
}

// The .env file is the source of truth: override:true so inherited shell variables
// (e.g. a global PORT=3000) cannot silently change the backend's behaviour.
const fileEnv =
  dotenv.config({ path: path.join(SERVER_ROOT, '.env'), override: true, quiet: true }).parsed || {};

// PORT is taken from server/.env only (default 3001): the Vite proxy expects 3001.
const { config, problems } = buildConfig({ ...process.env, PORT: fileEnv.PORT ?? '' });

export default config;

export function logConfigSummary() {
  const c = config.configured;
  const mark = (ok) => (ok ? 'configured' : 'NOT configured');
  console.log('[config] Google OAuth client:', mark(c.googleClient));
  console.log('[config] Google Sheet ID:    ', mark(Boolean(config.google.sheetId)));
  console.log('[config] Trello:             ', mark(c.trello));
  console.log('[config] Telegram:           ', mark(c.telegram));
  console.log('[config] n8n API:            ', mark(c.n8n), '(optional)');
  for (const p of problems) console.warn('[config] WARNING:', p);
}
