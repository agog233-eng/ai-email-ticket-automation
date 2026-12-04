// One-time Google OAuth consent. The refresh token is stored locally in server/.tokens/google.json
// (git-ignored) and never sent to the browser. Scopes are read-only (least privilege).
import fs from 'node:fs/promises';
import path from 'node:path';
import { google } from 'googleapis';
import { createState, consumeState } from '../lib/oauthState.js';
import config, { TOKENS_DIR } from '../config.js';
import { AppError } from '../lib/errors.js';

export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
];

const TOKEN_FILE = path.join(TOKENS_DIR, 'google.json');
// CSRF state for the callback is stored on disk, so a backend restart during consent is harmless.
const STATE_FILE = path.join(TOKENS_DIR, 'oauth-state.json');

let authClient = null; // OAuth2 client with credentials loaded
let needsReconnect = false; // set when Google answers invalid_grant

function newClient() {
  return new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret,
    config.google.redirectUri,
  );
}

async function readTokenFile() {
  try {
    return JSON.parse(await fs.readFile(TOKEN_FILE, 'utf8'));
  } catch {
    return null;
  }
}

async function writeTokenFile(data) {
  await fs.mkdir(TOKENS_DIR, { recursive: true });
  // mode 0o600 = owner read/write only (best effort; Windows ignores POSIX modes)
  await fs.writeFile(TOKEN_FILE, JSON.stringify(data, null, 2), { mode: 0o600 });
}

/** Status for /api/health. Does not call Google. */
export async function getGoogleAuthState() {
  if (!config.configured.googleClient) return 'not_configured';
  if (needsReconnect) return 'reconnect_required';
  const t = await readTokenFile();
  return t?.refresh_token ? 'authorized' : 'not_authorized';
}

/** Returns an authorized OAuth2 client or throws a clear AppError. */
export async function getGoogleAuth() {
  if (!config.configured.googleClient) {
    throw new AppError(
      'GOOGLE_NOT_CONFIGURED',
      'Google OAuth client is not configured in server/.env.',
      503,
    );
  }
  if (needsReconnect) {
    throw new AppError(
      'GOOGLE_RECONNECT',
      'Google authorization expired. Click "Reconnect Google".',
      401,
    );
  }
  if (authClient) return authClient;

  const t = await readTokenFile();
  if (!t?.refresh_token) {
    throw new AppError(
      'GOOGLE_NOT_AUTHORIZED',
      'Google is not authorized yet. Open /auth/google.',
      401,
    );
  }
  const client = newClient();
  client.setCredentials({ refresh_token: t.refresh_token });
  // Google may rotate the refresh token; persist it if that happens.
  client.on('tokens', (tokens) => {
    if (tokens.refresh_token) {
      writeTokenFile({
        ...t,
        refresh_token: tokens.refresh_token,
        updated_at: new Date().toISOString(),
      }).catch((e) => console.error('[google] Could not save rotated token:', e.message));
    }
  });
  authClient = client;
  return client;
}

/** Called by services when Google returns invalid_grant (token expired / revoked). */
export function markGoogleReconnectRequired() {
  needsReconnect = true;
  authClient = null;
}

/** Wraps a Google API call: converts invalid_grant into the reconnect state. */
export async function withGoogle(fn) {
  const auth = await getGoogleAuth();
  try {
    return await fn(auth);
  } catch (err) {
    const raw = String(err?.response?.data?.error ?? err?.message ?? '');
    if (/invalid_grant/i.test(raw)) {
      markGoogleReconnectRequired();
      throw new AppError(
        'GOOGLE_RECONNECT',
        'Google authorization expired. Click "Reconnect Google".',
        401,
      );
    }
    throw err;
  }
}

// ---------------------------------------------------------------- Express handlers

const RESULT_URL = (result) => `${config.clientOrigin}/settings?google=${result}`;

export async function startGoogleAuth(_req, res) {
  if (!config.configured.googleClient) {
    return res
      .status(503)
      .type('text/plain')
      .send(
        'Google OAuth is not configured. Fill GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in server/.env and restart.',
      );
  }
  let state;
  try {
    state = await createState(STATE_FILE);
  } catch (err) {
    console.error('[google] Could not store OAuth state:', err.message);
    return res
      .status(500)
      .type('text/plain')
      .send('Could not start Google sign-in (state storage failed).');
  }

  const url = newClient().generateAuthUrl({
    access_type: 'offline', // we need a refresh token
    prompt: 'consent', // always return a refresh token, also on reconnect
    scope: GOOGLE_SCOPES,
    include_granted_scopes: false,
    state,
  });
  res.redirect(url);
}

export async function googleCallback(req, res) {
  const { code, state, error } = req.query;
  const stateResult = await consumeState(STATE_FILE, state).catch(() => 'unknown');

  if (error) return res.redirect(RESULT_URL('denied'));
  if (stateResult === 'expired') return res.redirect(RESULT_URL('expired_state'));
  if (stateResult !== 'valid' || typeof code !== 'string' || code.length > 2048) {
    return res.redirect(RESULT_URL('invalid_state'));
  }

  try {
    const { tokens } = await newClient().getToken(code);
    const granted = String(tokens.scope || '').split(' ');
    const missing = GOOGLE_SCOPES.filter((s) => !granted.includes(s));
    if (missing.length) return res.redirect(RESULT_URL('missing_scopes'));
    if (!tokens.refresh_token) return res.redirect(RESULT_URL('no_refresh_token'));

    await writeTokenFile({
      refresh_token: tokens.refresh_token,
      scope: tokens.scope,
      obtained_at: new Date().toISOString(),
    });
    authClient = null;
    needsReconnect = false;
    console.log('[google] Authorization saved to .tokens/google.json');
    res.redirect(RESULT_URL('connected'));
  } catch (err) {
    console.error('[google] Token exchange failed:', err.message);
    res.redirect(RESULT_URL('exchange_failed'));
  }
}
