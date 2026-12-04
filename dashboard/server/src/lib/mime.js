// Pure helpers for Gmail API message payloads. Output is always plain text:
// the frontend renders it escaped (no HTML is ever passed through).

const MAX_BODY_CHARS = 20000;

export function decodeBase64Url(data = '') {
  if (!data) return '';
  const b64 = data.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(b64, 'base64').toString('utf8');
}

export function getHeader(headers = [], name) {
  const h = headers.find((x) => x.name?.toLowerCase() === name.toLowerCase());
  return h ? String(h.value ?? '') : '';
}

/** "Marko K. <marko@example.com>" -> { name: 'Marko K.', email: 'marko@example.com' } */
export function parseAddress(value = '') {
  const v = String(value).trim();
  const m = v.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1].trim() || null, email: m[2].trim().toLowerCase() };
  return { name: null, email: v.toLowerCase() };
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(s) {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, e) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : '';
    }
    return ENTITIES[e.toLowerCase()] ?? all;
  });
}

/** Converts HTML to readable plain text. The result is never treated as HTML again. */
export function htmlToText(html = '') {
  return decodeEntities(
    String(html)
      .replace(/<(script|style|head|title)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|tr|h[1-6]|blockquote)>/gi, '\n')
      .replace(/<li[^>]*>/gi, '• ')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/\r/g, '')
    .replace(/[^\S\n]+/g, ' ') // collapse spaces/tabs/nbsp, keep newlines
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Depth-first search for the first non-attachment part with the given MIME type. */
function findPart(part, mimeType) {
  if (!part) return null;
  if (part.mimeType === mimeType && part.body?.data && !part.filename) return part;
  for (const p of part.parts || []) {
    const found = findPart(p, mimeType);
    if (found) return found;
  }
  return null;
}

/** Extracts the body as plain text: prefers text/plain, falls back to stripped text/html. */
export function extractBody(payload) {
  let text = '';
  const plain = findPart(payload, 'text/plain');
  if (plain) {
    text = decodeBase64Url(plain.body.data).replace(/\r/g, '').trim();
  } else {
    const html = findPart(payload, 'text/html');
    if (html) text = htmlToText(decodeBase64Url(html.body.data));
  }
  const truncated = text.length > MAX_BODY_CHARS;
  return { text: truncated ? text.slice(0, MAX_BODY_CHARS) : text, truncated };
}

/** Normalizes a Gmail users.messages.get (format=full or metadata) response. */
export function parseMessage(msg) {
  const headers = msg?.payload?.headers || [];
  const from = parseAddress(getHeader(headers, 'From'));
  const dateHeader = getHeader(headers, 'Date');
  const internal = Number(msg?.internalDate);
  const body =
    msg?.payload?.body !== undefined || msg?.payload?.parts ? extractBody(msg.payload) : null;
  return {
    id: msg?.id ?? null,
    threadId: msg?.threadId ?? null,
    from,
    to: getHeader(headers, 'To'),
    subject: getHeader(headers, 'Subject'),
    date:
      Number.isFinite(internal) && internal > 0
        ? new Date(internal).toISOString()
        : dateHeader || null,
    snippet: decodeEntities(String(msg?.snippet ?? '')),
    labelIds: msg?.labelIds || [],
    body: body?.text ?? '',
    bodyTruncated: body?.truncated ?? false,
  };
}
