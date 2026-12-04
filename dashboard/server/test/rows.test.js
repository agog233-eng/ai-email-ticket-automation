import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLogRows, parseErrorRows, parseDate, parseBool } from '../src/lib/rows.js';
import { LOG_VALUES } from './fixtures.js';

test('parseDate handles ISO with Z and with offset', () => {
  assert.equal(parseDate('2026-11-29T09:24:00.000Z'), Date.UTC(2026, 10, 29, 9, 24));
  assert.equal(parseDate('2026-11-29T10:24:00.000+01:00'), Date.UTC(2026, 10, 29, 9, 24));
});

test('parseDate handles Sheets-formatted local dates', () => {
  assert.equal(parseDate('2026-11-30 08:00:00'), new Date(2026, 10, 30, 8, 0, 0).getTime());
  assert.equal(parseDate('11/30/2026 8:05:00'), new Date(2026, 10, 30, 8, 5, 0).getTime());
  assert.equal(parseDate('30.11.2026 08:05'), new Date(2026, 10, 30, 8, 5).getTime());
  assert.equal(parseDate(''), null);
  assert.equal(parseDate('not a date'), null);
});

test('parseBool is case-insensitive', () => {
  assert.equal(parseBool('TRUE'), true);
  assert.equal(parseBool('true'), true);
  assert.equal(parseBool('False'), false);
  assert.equal(parseBool(''), false);
});

test('parseLogRows skips empty rows, de-duplicates and normalizes', () => {
  const { rows, skippedEmpty, duplicatesRemoved, missingColumns } = parseLogRows(LOG_VALUES);
  assert.equal(rows.length, 2);
  assert.equal(skippedEmpty, 2);
  assert.equal(duplicatesRemoved, 1);
  assert.deepEqual(missingColumns, []);

  const m2 = rows.find((r) => r.message_id === 'msg002');
  assert.equal(m2.status, 'NEEDS_REVIEW', 'latest processed_at wins');

  const m1 = rows.find((r) => r.message_id === 'msg001');
  assert.equal(m1.primary_category, 'CUSTOMER_SUPPORT');
  assert.equal(m1.priority, 'HIGH');
  assert.equal(m1.ai_provider, 'gemini');
  assert.equal(m1.sender_email, 'marko.k@example.com');
  assert.deepEqual(m1.secondary_categories, ['COMPLAINT', 'REFUND_REQUEST']);
  assert.equal(m1.requires_human_review, false);
  assert.equal(m1.input_tokens, 664);
});

test('parseLogRows sorts newest received first', () => {
  const { rows } = parseLogRows(LOG_VALUES);
  assert.deepEqual(
    rows.map((r) => r.message_id),
    ['msg002', 'msg001'],
  );
});

test('parseLogRows reports missing optional columns on older sheets', () => {
  const header = LOG_VALUES[0].slice(0, 28);
  const { missingColumns, rows } = parseLogRows([header, LOG_VALUES[1].slice(0, 28)]);
  assert.deepEqual(missingColumns, ['ticket_id', 'draft_id', 'summary', 'recommended_action']);
  assert.equal(rows[0].summary, '');
});

test('parseLogRows tolerates garbage input', () => {
  assert.deepEqual(parseLogRows(undefined).rows, []);
  assert.deepEqual(parseLogRows([]).rows, []);
});

test('parseErrorRows normalizes type and sorts newest first', () => {
  const { rows } = parseErrorRows([
    [
      'timestamp',
      'workflow_name',
      'execution_id',
      'execution_url',
      'failed_node',
      'error_type',
      'error_message',
      'recommended_action',
    ],
    [
      '2026-11-29T10:00:00Z',
      'wf',
      '11',
      '',
      'Create Trello Card',
      'permanent',
      'Bad request',
      'Fix IDs',
    ],
    [],
    ['2026-11-30T10:00:00Z', 'wf', '12', '', 'Gemini', 'weird', 'Oops', ''],
  ]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].execution_id, '12');
  assert.equal(rows[0].error_type, 'UNKNOWN');
  assert.equal(rows[1].error_type, 'PERMANENT');
});
