// GET  /api/settings              editable settings + app info (configured yes/no, links). Never secrets.
// PUT  /api/settings              update the editable settings (validated whitelist)
// POST /api/settings/cache/clear  drop all in-memory caches (next request reloads fresh data)
import { Router } from 'express';
import config from '../config.js';
import { getSettings, updateSettings, SETTINGS_SCHEMA } from '../lib/settings.js';
import { getGoogleAuthState } from '../auth/google.js';
import { invalidate } from '../lib/cache.js';

const router = Router();

const limits = () =>
  Object.fromEntries(
    Object.entries(SETTINGS_SCHEMA).map(([k, s]) => [
      k,
      { min: s.min, max: s.max, default: s.default() },
    ]),
  );

/** Only booleans and public URLs built from IDs. API keys, tokens and secrets are never included. */
async function appInfo() {
  const c = config.configured;
  const links = {
    gmail: `https://mail.google.com/mail/u/${config.gmailAccountIndex}/`,
    sheet: config.google.sheetId
      ? `https://docs.google.com/spreadsheets/d/${encodeURIComponent(config.google.sheetId)}/edit`
      : null,
    trelloBoard: config.trello.boardId
      ? `https://trello.com/b/${encodeURIComponent(config.trello.boardId)}`
      : null,
    n8n: config.n8n.baseUrl,
    n8nWorkflow: config.n8n.workflowId
      ? `${config.n8n.baseUrl}/workflow/${encodeURIComponent(config.n8n.workflowId)}`
      : null,
  };
  return {
    version: '1.0.0',
    mode: 'local',
    googleAuthState: await getGoogleAuthState(),
    configured: {
      googleOAuthClient: c.googleClient,
      googleSheet: Boolean(config.google.sheetId),
      trello: c.trello,
      telegram: c.telegram,
      n8nApi: c.n8n,
    },
    links,
  };
}

router.get('/', async (_req, res, next) => {
  try {
    res.json({ settings: await getSettings(), limits: limits(), info: await appInfo() });
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const settings = await updateSettings(req.body);
    invalidate('health'); // freshness threshold is part of /api/health
    res.json({ settings, limits: limits(), info: await appInfo() });
  } catch (err) {
    next(err);
  }
});

router.post('/cache/clear', (_req, res) => {
  invalidate(''); // every cache key
  res.json({ cleared: true, at: new Date().toISOString() });
});

export default router;
