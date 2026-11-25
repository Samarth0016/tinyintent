import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSerialQueue } from '../src/engine/serialQueue.ts';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test('tasks run one at a time in submission order', async () => {
  const run = createSerialQueue();
  const events: string[] = [];
  const a = run(async () => {
    events.push('a:start');
    await sleep(30);
    events.push('a:end');
    return 'A';
  });
  const b = run(async () => {
    events.push('b:start');
    events.push('b:end');
    return 'B';
  });
  assert.deepEqual(await Promise.all([a, b]), ['A', 'B']);
  assert.deepEqual(events, ['a:start', 'a:end', 'b:start', 'b:end']);
});

test('a rejected task does not block the next one', async () => {
  const run = createSerialQueue();
  const a = run(async () => {
    await sleep(10);
    throw new Error('boom');
  });
  const b = run(async () => 'B');
  await assert.rejects(a, /boom/);
  assert.equal(await b, 'B');
});
