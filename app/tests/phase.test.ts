import { test } from 'node:test';
import assert from 'node:assert/strict';
import { awaiting, consumesBack, INITIAL, reduce, type AssistantState, type Phase } from '../src/assistant/phase.ts';

const at = (phase: Phase, requestId: number | null = null): AssistantState => ({ phase, requestId });

test('LISTEN from resting phases starts listening; ignored while thinking', () => {
  for (const p of ['idle', 'result', 'typing', 'voiceSetup'] as Phase[]) {
    assert.equal(reduce(at(p), { type: 'LISTEN' }).phase, 'listening', p);
  }
  const thinking = at('thinking', 1);
  assert.equal(reduce(thinking, { type: 'LISTEN' }), thinking);
});

test('voice outcomes', () => {
  assert.equal(reduce(at('listening'), { type: 'VOICE_FINAL' }).phase, 'thinking');
  assert.equal(reduce(at('listening'), { type: 'VOICE_EMPTY' }).phase, 'idle');
  const idle = at('idle');
  assert.equal(reduce(idle, { type: 'VOICE_EMPTY' }), idle);
});

test('VOICE_BLOCKED shows the setup card except while thinking', () => {
  assert.equal(reduce(at('idle'), { type: 'VOICE_BLOCKED' }).phase, 'voiceSetup');
  assert.equal(reduce(at('listening'), { type: 'VOICE_BLOCKED' }).phase, 'voiceSetup');
  const thinking = at('thinking', 2);
  assert.equal(reduce(thinking, { type: 'VOICE_BLOCKED' }), thinking);
});

test('typing', () => {
  assert.equal(reduce(at('idle'), { type: 'TYPE' }).phase, 'typing');
  assert.equal(reduce(at('result', 1), { type: 'TYPE' }).phase, 'typing');
  const thinking = at('thinking', 1);
  assert.equal(reduce(thinking, { type: 'TYPE' }), thinking);
  assert.equal(reduce(at('typing'), { type: 'SUBMIT' }).phase, 'thinking');
});

test('requests: started from anywhere, settled only for the current id', () => {
  const started = reduce(at('listening'), { type: 'REQUEST_STARTED', id: 3 });
  assert.deepEqual(started, { phase: 'thinking', requestId: 3 });
  assert.equal(reduce(started, { type: 'REQUEST_SETTLED', id: 2 }), started);
  assert.deepEqual(reduce(started, { type: 'REQUEST_SETTLED', id: 3 }), { phase: 'result', requestId: 3 });
});

test('DISMISS returns to idle from every phase, including a pending request', () => {
  for (const p of ['result', 'typing', 'listening', 'voiceSetup', 'thinking'] as Phase[]) {
    assert.equal(reduce(at(p, 1), { type: 'DISMISS' }).phase, 'idle', p);
  }
});

test('a dismissed request settling later does not reopen the panel', () => {
  const dismissed = reduce(at('thinking', 4), { type: 'DISMISS' });
  assert.equal(reduce(dismissed, { type: 'REQUEST_SETTLED', id: 4 }), dismissed);
});

test('awaiting: only a screen still thinking about that request announces its result', () => {
  assert.equal(awaiting(at('thinking', 3), 3), true);
  assert.equal(awaiting(at('thinking', 3), 2), false);
  assert.equal(awaiting(reduce(at('thinking', 3), { type: 'DISMISS' }), 3), false);
  assert.equal(awaiting(at('listening', 3), 3), false);
});

test('back is consumed everywhere but idle', () => {
  assert.equal(consumesBack(INITIAL), false);
  assert.equal(consumesBack(at('result', 1)), true);
  assert.equal(consumesBack(at('thinking', 1)), true);
});
