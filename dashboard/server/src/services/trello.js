// Trello REST API (key + token stay on the backend; never logged, never returned).
import config from '../config.js';
import { cached, invalidate } from '../lib/cache.js';
import { AppError, toAppError } from '../lib/errors.js';
import { TICKET_LISTS, buildCardIndex } from '../lib/link.js';

const BASE = 'https://api.trello.com/1';
const CARDS_TTL = 20_000;
const LISTS_TTL = 5 * 60_000;
const CARD_ID_RE = /^[A-Za-z0-9]{8,24}$/; // 24-char id or 8-char shortLink
const CARD_FIELDS = 'name,desc,idList,shortLink,shortUrl,url,dateLastActivity,closed';

function ensureConfigured() {
  if (!config.configured.trello) {
    throw new AppError(
      'TRELLO_NOT_CONFIGURED',
      'Trello is not configured (TRELLO_API_KEY / TRELLO_TOKEN / TRELLO_BOARD_ID).',
      503,
    );
  }
}

async function request(pathname, { method = 'GET', query = {} } = {}) {
  ensureConfigured();
  const url = new URL(BASE + pathname);
  for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
  url.searchParams.set('key', config.trello.apiKey);
  url.searchParams.set('token', config.trello.token);

  let res;
  try {
    res = await fetch(url, {
      method,
      signal: AbortSignal.timeout(8000),
      headers: { Accept: 'application/json' },
    });
  } catch (err) {
    // err.message never contains the URL, so the token cannot leak here
    throw toAppError(err, 'Trello');
  }
  if (!res.ok) throw toAppError({ status: res.status }, 'Trello');
  return res.json();
}

export async function getMe() {
  const me = await request('/members/me', { query: { fields: 'username' } });
  return { username: me.username };
}

/** Open lists of the board, resolved by name. Cached 5 min. */
export function getLists() {
  return cached('trello:lists', LISTS_TTL, async () => {
    const lists = await request(`/boards/${encodeURIComponent(config.trello.boardId)}/lists`, {
      query: { fields: 'name,closed', filter: 'open' },
    });
    const byName = new Map(lists.map((l) => [l.name.trim(), l.id]));
    return {
      lists: lists.map((l) => ({ id: l.id, name: l.name.trim() })),
      idByName: Object.fromEntries(
        TICKET_LISTS.filter((n) => byName.has(n)).map((n) => [n, byName.get(n)]),
      ),
      missing: TICKET_LISTS.filter((n) => !byName.has(n)),
    };
  });
}

/** All open cards on the board + lookup index (see lib/link.js). Cached 20 s. */
export function getCardIndex() {
  return cached('trello:cards', CARDS_TTL, async () => {
    const [{ lists }, cards] = await Promise.all([
      getLists(),
      request(`/boards/${encodeURIComponent(config.trello.boardId)}/cards`, {
        query: { fields: CARD_FIELDS, filter: 'open' },
      }),
    ]);
    return { ...buildCardIndex(cards, lists), loadedAt: Date.now() };
  });
}

/** Moves a card to one of the 5 allowed lists (validated by name). */
export async function moveCard(cardId, listName) {
  if (typeof cardId !== 'string' || !CARD_ID_RE.test(cardId)) {
    throw new AppError('INVALID_ID', 'Invalid Trello card ID', 400);
  }
  if (!TICKET_LISTS.includes(listName)) {
    throw new AppError('INVALID_LIST', `List must be one of: ${TICKET_LISTS.join(', ')}`, 400);
  }
  const { idByName } = await getLists();
  const idList = idByName[listName];
  if (!idList)
    throw new AppError(
      'LIST_NOT_FOUND',
      `Trello list "${listName}" was not found on the board.`,
      502,
    );

  const card = await request(`/cards/${cardId}`, {
    method: 'PUT',
    query: { idList, fields: CARD_FIELDS },
  });
  invalidate('trello:cards');
  return { id: card.id, idList: card.idList, listName };
}
