// Synthetic fixture data only (fictional NovaShop customers, example.com addresses).
import { LOG_COLUMNS } from '../src/lib/rows.js';

export function logRow(fields) {
  return LOG_COLUMNS.map((c) => fields[c] ?? '');
}

export const LOG_VALUES = [
  LOG_COLUMNS,
  logRow({
    message_id: 'msg001',
    thread_id: 'thr001',
    received_at: '2026-11-29T09:24:00.000Z',
    processed_at: '2026-11-29T10:24:08.000+01:00',
    sender_email: 'Marko.K@Example.com',
    subject: 'Narudžba nije stigla',
    status: 'done',
    primary_category: 'customer_support',
    secondary_categories: 'COMPLAINT, refund_request',
    priority: 'high',
    requires_human_review: 'FALSE',
    ticket_ref: 'TCK-20261129-MSG001',
    ticket_url: 'https://trello.com/c/AbCd1234',
    draft_status: 'CREATED',
    ai_provider: 'Gemini',
    ai_status: 'OK',
    input_tokens: '664',
    output_tokens: '299',
    duration_ms: '7600',
    ticket_id: 'card0000000000000000000a',
    draft_id: 'r-5681770000000000001',
    summary: 'Customer asks where the order is.',
    recommended_action: 'Check the order.',
  }),
  [], // empty row left after a manual deletion
  logRow({ message_id: '', subject: 'row without id' }),
  logRow({
    message_id: 'msg002',
    thread_id: 'thr002',
    received_at: '2026-11-30 08:00:00',
    processed_at: '2026-11-30 08:00:09',
    status: 'PROCESSING',
    primary_category: '',
    requires_human_review: 'true',
  }),
  // duplicate of msg002 with a later processed_at -> wins
  logRow({
    message_id: 'msg002',
    thread_id: 'thr002',
    received_at: '2026-11-30 08:00:00',
    processed_at: '2026-11-30 08:00:20',
    status: 'NEEDS_REVIEW',
    primary_category: 'OTHER',
    priority: 'LOW',
    requires_human_review: 'TRUE',
    ticket_url: 'https://trello.com/c/Zz9Yy8Xx/12-old-card',
    ai_provider: 'groq',
    ai_status: 'OK',
  }),
];

export const CARD_DESC = [
  '**Ticket:** TCK-20261130-MSG003',
  '**Status:** New',
  '**Summary:** Customer wants a refund for a broken kettle.',
  '**Customer intent:** -',
  '',
  '**Recommended next step:** Finance decides on the refund.',
  '**Original email:** https://mail.google.com/mail/u/0/#all/msg003',
  '**Message ID:** msg003',
].join('\n');
