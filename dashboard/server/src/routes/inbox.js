// Smart Inbox API:
//   GET /api/inbox            merged list (Sheet + Trello status + Gmail sender/snippet)
//   GET /api/inbox/counts     small counts for the sidebar badge and the notification bell
//   GET /api/inbox/:messageId full detail (Gmail original, AI fields, Trello card, draft)
import { Router } from 'express';
import config from '../config.js';
import { getLog } from '../services/sheets.js';
import { getCardIndex } from '../services/trello.js';
import { getMessage, getMessageMeta, draftForRow } from '../services/gmail.js';
import { buildInboxItems, parseInboxQuery, queryInbox } from '../lib/inbox.js';
import { linkRow, TICKET_LISTS } from '../lib/link.js';
import { AppError } from '../lib/errors.js';

const router = Router();
const ID_RE = /^[A-Za-z0-9_-]{4,64}$/;

const settle = (p) =>
  p.then(
    (v) => ({ ok: true, v }),
    (e) => ({ ok: false, e }),
  );

async function loadItems() {
  const [log, trello] = await Promise.all([getLog(), settle(getCardIndex())]);
  const items = buildInboxItems(log.rows, trello.ok ? trello.v : null);
  const warnings = trello.ok
    ? []
    : [{ source: 'trello', message: `Ticket status unavailable: ${trello.e.message}` }];
  return { log, trello, items, warnings };
}

const gmailBase = () => `https://mail.google.com/mail/u/${config.gmailAccountIndex}/`;

router.get('/', async (req, res, next) => {
  try {
    const query = parseInboxQuery(req.query);
    const { items, warnings, log } = await loadItems();
    const result = queryInbox(items, query);

    // Sender name + snippet from Gmail, only for the visible page (cached 60 s).
    const metas = await Promise.allSettled(result.items.map((i) => getMessageMeta(i.messageId)));
    if (metas.some((m) => m.status === 'rejected')) {
      warnings.push({
        source: 'gmail',
        message: 'Some sender names/snippets could not be loaded from Gmail.',
      });
    }
    const page = result.items.map((item, idx) => {
      const m = metas[idx].status === 'fulfilled' ? metas[idx].value : null;
      const out = { ...item, senderName: m?.from?.name || null, snippet: m?.snippet || '' };
      delete out.receivedMs; // internal sort field
      return out;
    });

    res.json({
      ...result,
      items: page,
      query,
      warnings,
      updatedAt: new Date(log.loadedAt).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/counts', async (_req, res, next) => {
  try {
    const { items, trello } = await loadItems();
    res.json({
      total: items.length,
      newTickets: trello.ok ? items.filter((i) => i.status === 'New Tickets').length : null,
      reviewQueue: trello.ok ? items.filter((i) => i.inReviewQueue).length : null,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:messageId', async (req, res, next) => {
  try {
    const { messageId } = req.params;
    if (!ID_RE.test(messageId)) throw new AppError('INVALID_ID', 'Invalid message ID', 400);

    const [log, trello] = await Promise.all([getLog(), settle(getCardIndex())]);
    const row = log.rows.find((r) => r.message_id === messageId);
    if (!row) throw new AppError('NOT_FOUND', 'This email is not in the log (yet).', 404);

    const link = linkRow(row, trello.ok ? trello.v : null);
    const warnings = trello.ok
      ? []
      : [{ source: 'trello', message: `Ticket status unavailable: ${trello.e.message}` }];

    const [emailRes, draftRes] = await Promise.all([
      settle(getMessage(messageId)),
      settle(draftForRow(row)),
    ]);

    let email = null;
    let emailError = null;
    if (!emailRes.ok) emailError = emailRes.e.message;
    else if (!emailRes.v) emailError = 'The original email no longer exists in Gmail (deleted).';
    else email = emailRes.v;

    let draft;
    if (!draftRes.ok) draft = { state: 'error', message: draftRes.e.message };
    else draft = { state: draftRes.v.state, ...(draftRes.v.draft || {}) };
    if (draft.state === 'failed')
      draft.reason = row.error || 'Draft generation failed (see the log).';

    const card = link.card
      ? {
          id: link.card.id,
          name: link.card.name,
          listName: link.card.listName,
          url: link.card.shortUrl || link.card.url,
          lastActivity: link.card.dateLastActivity || null,
        }
      : null;

    const threadId = row.thread_id || email?.threadId || messageId;
    res.json({
      messageId,
      threadId,
      receivedAt: row.receivedAt ? new Date(row.receivedAt).toISOString() : email?.date || null,
      processedAt: row.processedAt ? new Date(row.processedAt).toISOString() : null,
      subject: row.subject || email?.subject || '',
      sender: {
        email: row.sender_email || email?.from?.email || '',
        name: email?.from?.name || null,
      },
      email: email && {
        body: email.body,
        bodyTruncated: email.bodyTruncated,
        to: email.to,
        date: email.date,
      },
      emailError,
      ai: {
        summary: link.summary,
        nextStep: link.nextStep,
        category: row.primary_category || null,
        secondaryCategories: row.secondary_categories,
        priority: row.priority || null,
        priorityRule: row.priority_rule || null,
        aiSuggestedPriority: row.ai_suggested_priority || null,
        sentiment: row.sentiment || null,
        language: row.language || null,
        department: row.department || null,
        requiresReview: row.requires_human_review,
        reviewReasons: String(row.review_reason || '')
          .split(';')
          .map((s) => s.trim())
          .filter(Boolean),
        provider: row.ai_provider || null,
        aiStatus: row.ai_status || null,
        logStatus: row.status,
        error: row.error || null,
      },
      ticket: { ref: link.ticketRef, status: link.status, missing: link.ticketMissing, card },
      draft,
      allowedLists: TICKET_LISTS,
      links: {
        gmailThread: `${gmailBase()}#all/${encodeURIComponent(threadId)}`,
        gmailDrafts: `${gmailBase()}#drafts`,
      },
      warnings,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
