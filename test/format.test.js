import test from 'node:test';
import assert from 'node:assert';
import { formatEventDate } from '../public/js/format.js';

test('formatEventDate formats valid date in UTC without seconds', () => {
  const dateStr = '2026-12-14T18:30:45Z';
  const formatted = formatEventDate(dateStr, 'UTC');
  assert.strictEqual(formatted, '14 Dec 2026, 18:30');
});

test('formatEventDate returns Date unknown for invalid input', () => {
  const formatted = formatEventDate('not a date');
  assert.strictEqual(formatted, 'Date unknown');
});
