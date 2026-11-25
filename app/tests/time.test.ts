import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reminderStart } from '../src/time.ts';

// Wednesday 25 Nov 2026, 10:00 local time
const now = new Date(2026, 10, 25, 10, 0);

test('tomorrow at a time', () => {
  const r = reminderStart({ date: 'tomorrow', time: '09:00' }, now);
  assert.deepEqual(r, { begin: new Date(2026, 10, 26, 9, 0), allDay: false });
});

test('weekday without time is all-day at 09:00', () => {
  const r = reminderStart({ date: 'friday' }, now);
  assert.deepEqual(r, { begin: new Date(2026, 10, 27, 9, 0), allDay: true });
});

test('relative delay', () => {
  const r = reminderStart({ after_seconds: 1800 }, now);
  assert.deepEqual(r, { begin: new Date(2026, 10, 25, 10, 30), allDay: false });
});

test('time already passed today rolls to tomorrow', () => {
  const r = reminderStart({ time: '08:00' }, now);
  assert.deepEqual(r, { begin: new Date(2026, 10, 26, 8, 0), allDay: false });
});
