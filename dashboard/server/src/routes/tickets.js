// Tickets API.
//   GET   /api/tickets?list=&q=&priority=&category=&sort=  Trello cards enriched with log data
//   PATCH /api/tickets/:cardId/status  { list }            move a card between the 5 lists
import { Router } from 'express';
import { getCardIndex, moveCard } from '../services/trello.js';
import { getLog } from '../services/sheets.js';
import { TICKET_LISTS } from '../lib/link.js';
import { buildTickets, parseTicketQuery, queryTickets } from '../lib/tickets.js';
import { AppError } from '../lib/errors.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const query = parseTicketQuery(req.query);
    // Trello is required (status source of truth); the log only enriches the cards.
    const [index, log] = await Promise.all([
      getCardIndex(),
      getLog().then(
        (v) => ({ ok: true, v }),
        (e) => ({ ok: false, e }),
      ),
    ]);
    const items = buildTickets(index, log.ok ? log.v.rows : []);
    const warnings = log.ok
      ? []
      : [
          {
            source: 'sheets',
            message: `Log unavailable, showing Trello data only: ${log.e.message}`,
          },
        ];
    res.json({
      ...queryTickets(items, query),
      query,
      lists: TICKET_LISTS,
      warnings,
      updatedAt: new Date(index.loadedAt).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:cardId/status', async (req, res, next) => {
  try {
    const { cardId } = req.params;
    const list = req.body?.list;
    if (typeof list !== 'string' || !TICKET_LISTS.includes(list)) {
      throw new AppError('INVALID_LIST', `list must be one of: ${TICKET_LISTS.join(', ')}`, 400);
    }
    // Only cards that are on OUR board can be moved (never arbitrary card IDs).
    const index = await getCardIndex();
    const card = index.byId.get(cardId) || index.byShortLink.get(cardId);
    if (!card)
      throw new AppError(
        'CARD_NOT_ON_BOARD',
        'This card is not on the configured Trello board.',
        404,
      );

    const moved = await moveCard(card.id, list);
    res.json({ cardId: moved.id, list: moved.listName, previousList: card.listName });
  } catch (err) {
    next(err);
  }
});

export default router;
