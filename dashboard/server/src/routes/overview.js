// GET /api/overview?range=today|7d|30d
import { Router } from 'express';
import { getLog, getErrors } from '../services/sheets.js';
import { getCardIndex } from '../services/trello.js';
import { getMessageMeta } from '../services/gmail.js';
import { computeOverview, RANGES } from '../lib/overview.js';
import { getSettings } from '../lib/settings.js';
import { AppError } from '../lib/errors.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const range = String(req.query.range || '7d');
    if (!RANGES[range])
      throw new AppError('INVALID_RANGE', 'range must be one of: today, 7d, 30d', 400);

    // The log is required; errors tab and Trello are optional (partial data + warning).
    const [log, errorsRes, trelloRes, settings] = await Promise.all([
      getLog(),
      getErrors().then(
        (v) => ({ ok: true, v }),
        (e) => ({ ok: false, e }),
      ),
      getCardIndex().then(
        (v) => ({ ok: true, v }),
        (e) => ({ ok: false, e }),
      ),
      getSettings(),
    ]);

    const data = computeOverview({
      rows: log.rows,
      errors: errorsRes.ok ? errorsRes.v.rows : null,
      cardIndex: trelloRes.ok ? trelloRes.v : null,
      range,
      minutesPerEmail: settings.timeSavedMinutesPerEmail,
    });

    // Sender display names come from Gmail (not stored in the Sheet). Fetched lazily, cached 60 s.
    const metas = await Promise.allSettled(
      data.recentTickets.map((t) => getMessageMeta(t.messageId)),
    );
    data.recentTickets = data.recentTickets.map((t, i) => {
      const m = metas[i].status === 'fulfilled' ? metas[i].value : null;
      return {
        ...t,
        senderName: m?.from?.name || null,
        senderEmail: t.senderEmail || m?.from?.email || '',
      };
    });

    const warnings = [];
    if (!trelloRes.ok) warnings.push({ source: 'trello', message: trelloRes.e.message });
    if (!errorsRes.ok) warnings.push({ source: 'errors', message: errorsRes.e.message });

    res.json({
      ...data,
      warnings,
      updatedAt: new Date(
        Math.min(log.loadedAt, trelloRes.ok ? trelloRes.v.loadedAt : Infinity),
      ).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
