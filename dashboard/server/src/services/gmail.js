// Gmail access (read-only scope). Email content is fetched on demand and only kept
// in memory for up to 60 s. Nothing is written to disk.
import { google } from 'googleapis';
import { withGoogle } from '../auth/google.js';
import { cached } from '../lib/cache.js';
import { AppError, toAppError } from '../lib/errors.js';
import { parseMessage, extractBody, getHeader, parseAddress } from '../lib/mime.js';

const gmail = google.gmail('v1');
const TTL = 60_000;
const OPTS = { timeout: 10_000 };
const ID_RE = /^[A-Za-z0-9_-]{4,64}$/;

function assertId(id, what) {
  if (typeof id !== 'string' || !ID_RE.test(id)) {
    throw new AppError('INVALID_ID', `Invalid ${what} ID`, 400);
  }
}

async function call(fn) {
  try {
    return await withGoogle(fn);
  } catch (err) {
    throw toAppError(err, 'Gmail');
  }
}

/** Health check: confirms the token works for Gmail. Returns totals only. */
export async function getProfile() {
  const res = await call((auth) => gmail.users.getProfile({ auth, userId: 'me' }, OPTS));
  return { messagesTotal: res.data.messagesTotal ?? null };
}

/** Full original email (plain-text body). Returns null if the message no longer exists. */
export function getMessage(id) {
  assertId(id, 'message');
  return cached(`gmail:msg:${id}`, TTL, async () => {
    try {
      const res = await call((auth) =>
        gmail.users.messages.get({ auth, userId: 'me', id, format: 'full' }, OPTS),
      );
      return parseMessage(res.data);
    } catch (err) {
      if (err.code === 'UPSTREAM_NOT_FOUND') return null;
      throw err;
    }
  });
}

/** Lightweight metadata for list views: sender name, subject, snippet. */
export function getMessageMeta(id) {
  assertId(id, 'message');
  return cached(`gmail:meta:${id}`, TTL, async () => {
    try {
      const res = await call((auth) =>
        gmail.users.messages.get(
          {
            auth,
            userId: 'me',
            id,
            format: 'metadata',
            metadataHeaders: ['From', 'Subject', 'Date'],
          },
          OPTS,
        ),
      );
      // Headers only -> parseMessage returns an empty body; drop those fields.
      const meta = parseMessage({ ...res.data, payload: { headers: res.data.payload?.headers } });
      delete meta.body;
      delete meta.bodyTruncated;
      return meta;
    } catch (err) {
      if (err.code === 'UPSTREAM_NOT_FOUND') return null;
      throw err;
    }
  });
}

function parseDraft(d) {
  const msg = d.message || {};
  const headers = msg.payload?.headers || [];
  const body = extractBody(msg.payload);
  return {
    id: d.id,
    messageId: msg.id ?? null,
    threadId: msg.threadId ?? null,
    subject: getHeader(headers, 'Subject'),
    to: parseAddress(getHeader(headers, 'To')),
    body: body.text,
    bodyTruncated: body.truncated,
  };
}

/** Draft by ID. Returns null if it no longer exists (sent or deleted by a human). */
export function getDraft(id) {
  assertId(id, 'draft');
  return cached(`gmail:draft:${id}`, TTL, async () => {
    try {
      const res = await call((auth) =>
        gmail.users.drafts.get({ auth, userId: 'me', id, format: 'full' }, OPTS),
      );
      return parseDraft(res.data);
    } catch (err) {
      if (err.code === 'UPSTREAM_NOT_FOUND') return null;
      throw err;
    }
  });
}

/** All drafts as { id, messageId, threadId } (max 500), cached 60 s. */
function listDrafts() {
  return cached('gmail:drafts:list', TTL, async () => {
    const out = [];
    let pageToken;
    for (let page = 0; page < 5; page++) {
      const res = await call((auth) =>
        gmail.users.drafts.list({ auth, userId: 'me', maxResults: 100, pageToken }, OPTS),
      );
      for (const d of res.data.drafts || []) {
        out.push({
          id: d.id,
          messageId: d.message?.id ?? null,
          threadId: d.message?.threadId ?? null,
        });
      }
      pageToken = res.data.nextPageToken;
      if (!pageToken) break;
    }
    return out;
  });
}

/** Fallback for older rows without draft_id: finds the draft in the same thread. */
export async function findDraftByThread(threadId) {
  assertId(threadId, 'thread');
  const match = (await listDrafts()).find((d) => d.threadId === threadId);
  return match ? getDraft(match.id) : null;
}

/**
 * Resolves the AI draft for a log row (rules from MASTER_PROMPT 3.4).
 * Returns { state: 'found' | 'missing' | 'not_created' | 'failed', draft }.
 */
export async function draftForRow(row) {
  if (row.draft_status === 'FAILED') return { state: 'failed', draft: null };
  if (row.draft_status !== 'CREATED') return { state: 'not_created', draft: null };
  let draft = null;
  if (row.draft_id && ID_RE.test(row.draft_id)) draft = await getDraft(row.draft_id);
  if (!draft && row.thread_id && ID_RE.test(row.thread_id))
    draft = await findDraftByThread(row.thread_id);
  return draft ? { state: 'found', draft } : { state: 'missing', draft: null };
}
