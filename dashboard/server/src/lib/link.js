// Linking rules between Sheet rows, Trello cards and Gmail drafts (MASTER_PROMPT 3.4).
// Pure functions only; Gmail draft lookup lives in services/gmail.js (it needs I/O).

export const TICKET_LISTS = [
  'New Tickets',
  'In Progress',
  'Waiting for Customer',
  'Human Review',
  'Resolved',
];
export const NO_TICKET = 'No ticket';

const field = (desc, label) => {
  const re = new RegExp(`^\\*\\*${label}:\\*\\*[ \\t]*(.*)$`, 'mi');
  const m = String(desc || '').match(re);
  const v = m ? m[1].trim() : '';
  return v && v !== '-' ? v : null;
};

/** Parses the markdown description written by the n8n "Priority & Routing Rules" node. */
export function parseCardDescription(desc) {
  return {
    ticketRef: field(desc, 'Ticket'),
    summary: field(desc, 'Summary'),
    nextStep: field(desc, 'Recommended next step'),
    messageId: field(desc, 'Message ID'),
    originalEmail: field(desc, 'Original email'),
  };
}

/** "https://trello.com/c/AbCd1234" or ".../c/AbCd1234/12-title" -> "AbCd1234" */
export function shortLinkFromUrl(url) {
  const m = String(url || '').match(/trello\.com\/c\/([A-Za-z0-9]+)/);
  return m ? m[1] : null;
}

/** "[HIGH] COMPLAINT - subject (TCK-20261129-ABC123)" -> "TCK-20261129-ABC123" */
export function ticketRefFromName(name) {
  const m = String(name || '').match(/\((TCK-\d{8}-[A-Z0-9]+)\)\s*$/i);
  return m ? m[1].toUpperCase() : null;
}

/**
 * Builds lookup maps for open board cards. `lists` = [{ id, name }].
 * Each card gets `listName` and the parsed description fields.
 */
export function buildCardIndex(cards = [], lists = []) {
  const listNames = new Map(lists.map((l) => [l.id, l.name]));
  const byId = new Map();
  const byShortLink = new Map();
  const byMessageId = new Map();
  const enriched = cards.map((c) => {
    const parsed = parseCardDescription(c.desc);
    const card = {
      ...c,
      listName: listNames.get(c.idList) ?? null,
      parsed,
      ticketRef: parsed.ticketRef || ticketRefFromName(c.name),
    };
    byId.set(card.id, card);
    if (card.shortLink) byShortLink.set(card.shortLink, card);
    if (parsed.messageId) byMessageId.set(parsed.messageId, card);
    return card;
  });
  return { cards: enriched, byId, byShortLink, byMessageId };
}

/** Finds the Trello card for a log row: ticket_id -> ticket_url shortLink -> description Message ID. */
export function findCardForRow(row, index) {
  if (!row || !index) return null;
  if (row.ticket_id && index.byId.has(row.ticket_id)) return index.byId.get(row.ticket_id);
  const sl = shortLinkFromUrl(row.ticket_url);
  if (sl && index.byShortLink.has(sl)) return index.byShortLink.get(sl);
  if (row.message_id && index.byMessageId.has(row.message_id))
    return index.byMessageId.get(row.message_id);
  return null;
}

/** True when the log says a ticket was created, but no open card was found (archived/deleted). */
export function ticketExpectedButMissing(row, card) {
  return !card && Boolean(row?.ticket_id || row?.ticket_url || row?.ticket_ref);
}

/** Status = name of the card's Trello list; no card -> "No ticket". */
export function ticketStatus(card) {
  if (!card) return NO_TICKET;
  return card.listName || 'Unknown list';
}

export function resolveSummary(row, card) {
  return row?.summary || card?.parsed?.summary || null;
}

export function resolveNextStep(row, card) {
  return row?.recommended_action || card?.parsed?.nextStep || null;
}

/** Joins a log row with its card into the shape the API returns. */
export function linkRow(row, index) {
  const card = findCardForRow(row, index);
  return {
    row,
    card,
    status: ticketStatus(card),
    ticketMissing: ticketExpectedButMissing(row, card),
    summary: resolveSummary(row, card),
    nextStep: resolveNextStep(row, card),
    ticketRef: row?.ticket_ref || card?.ticketRef || null,
  };
}
