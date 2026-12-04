import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeBase64Url,
  extractBody,
  htmlToText,
  parseAddress,
  parseMessage,
} from '../src/lib/mime.js';

const b64url = (s) =>
  Buffer.from(s, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

test('decodeBase64Url decodes UTF-8 (Bosnian characters)', () => {
  assert.equal(
    decodeBase64Url(b64url('Poštovanje, narudžba ćevapi đ')),
    'Poštovanje, narudžba ćevapi đ',
  );
  assert.equal(decodeBase64Url(''), '');
});

test('extractBody prefers text/plain over html', () => {
  const payload = {
    mimeType: 'multipart/alternative',
    parts: [
      { mimeType: 'text/html', body: { data: b64url('<p>HTML</p>') } },
      { mimeType: 'text/plain', body: { data: b64url('Plain text') } },
    ],
  };
  assert.equal(extractBody(payload).text, 'Plain text');
});

test('extractBody falls back to stripped html and ignores attachments', () => {
  const payload = {
    mimeType: 'multipart/mixed',
    parts: [
      { mimeType: 'text/plain', filename: 'notes.txt', body: { data: b64url('attachment') } },
      {
        mimeType: 'text/html',
        body: {
          data: b64url('<style>p{}</style><p>Hello&nbsp;<b>there</b></p><script>alert(1)</script>'),
        },
      },
    ],
  };
  assert.equal(extractBody(payload).text, 'Hello there');
});

test('htmlToText removes scripts and keeps line breaks', () => {
  assert.equal(
    htmlToText('<div>A<br>B</div><img src=x onerror=alert(1)>C &lt;tag&gt;'),
    'A\nB\nC <tag>',
  );
});

test('parseAddress handles name + email and bare email', () => {
  assert.deepEqual(parseAddress('"Marko K." <Marko@Example.com>'), {
    name: 'Marko K.',
    email: 'marko@example.com',
  });
  assert.deepEqual(parseAddress('ana@example.com'), { name: null, email: 'ana@example.com' });
});

test('parseMessage normalizes a Gmail message', () => {
  const m = parseMessage({
    id: 'm1',
    threadId: 't1',
    internalDate: String(Date.UTC(2026, 10, 29, 9, 24)),
    snippet: 'Hvala &amp; pozdrav',
    payload: {
      headers: [
        { name: 'From', value: 'Ana P. <ana@example.com>' },
        { name: 'Subject', value: 'Pitanje' },
      ],
      mimeType: 'text/plain',
      body: { data: b64url('Tekst') },
    },
  });
  assert.equal(m.from.name, 'Ana P.');
  assert.equal(m.subject, 'Pitanje');
  assert.equal(m.body, 'Tekst');
  assert.equal(m.snippet, 'Hvala & pozdrav');
  assert.equal(m.date, '2026-11-29T09:24:00.000Z');
});
