// GET /api/drafts?status=all|created|failed&q=  list (no draft text)
// GET /api/drafts/:messageId                    one draft's text, fetched on demand from Gmail
import { Router } from 'express';
import config from '../config.js';
import { getLog } from '../services/sheets.js';
import { draftForRow } from '../services/gmail.js';
import { buildDrafts, parseDraftQuery, queryDrafts } from '../lib/drafts.js';
import { AppError } from '../lib/errors.js';

const router = Router();
const ID_RE = /^[A-Za-z0-9_-]{4,64}$/;
const draftsUrl = () => `https://mail.google.com/mail/u/${config.gmailAccountIndex}/#drafts`;

router.get('/', async (req, res, next) => {
  try {
    const log = await getLog();
    const result = queryDrafts(buildDrafts(log.rows), parseDraftQuery(req.query));
    res.json({
      ...result,
      draftsUrl: draftsUrl(),
      updatedAt: new Date(log.loadedAt).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:messageId', async (req, res, next) => {
  try {
    const { messageId } = req.params;
    if (!ID_RE.test(messageId)) throw new AppError('INVALID_ID', 'Invalid message ID', 400);
    const log = await getLog();
    const row = log.rows.find((r) => r.message_id === messageId);
    if (!row) throw new AppError('NOT_FOUND', 'This email is not in the log.', 404);

    let draft;
    try {
      const d = await draftForRow(row);
      draft = { state: d.state, ...(d.draft || {}) };
    } catch (err) {
      draft = { state: 'error', message: err.message };
    }
    if (draft.state === 'failed')
      draft.reason = row.error || 'Draft generation failed (see the log).';
    res.json({
      messageId,
      draft,
      requiresReview: row.requires_human_review,
      draftsUrl: draftsUrl(),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
