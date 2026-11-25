import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timingLine } from '../src/engine/timing.ts';

test('timingLine matches the original developer readout', () => {
  const line = timingLine({
    latencyMs: 4210,
    timings: {
      cache_n: 980,
      prompt_n: 14,
      prompt_ms: 301.6,
      prompt_per_token_ms: 21.5,
      prompt_per_second: 46.4,
      predicted_n: 24,
      predicted_ms: 2790,
      predicted_per_token_ms: 116.2,
      predicted_per_second: 8.6,
    },
  });
  assert.equal(line, '4210 ms total | 14 new prompt tok (980 cached) in 302 ms | 24 tok at 8.6 tok/s');
});
