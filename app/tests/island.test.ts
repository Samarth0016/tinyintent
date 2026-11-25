import { test } from 'node:test';
import assert from 'node:assert/strict';
import { below, islandFrame } from '../src/assistant/island.ts';

const W = 411;

test('no cutout: centred default pill', () => {
  assert.deepEqual(islandFrame([], W), { x: 149.5, y: 10, width: 112, height: 34, anchored: false });
});

test('A32 teardrop notch', () => {
  assert.deepEqual(islandFrame([{ x: 188, y: 0, width: 35, height: 30 }], W), {
    x: 149.5,
    y: 6,
    width: 112,
    height: 42,
    anchored: true,
  });
});

test('centred punch hole', () => {
  assert.deepEqual(islandFrame([{ x: 191, y: 10, width: 29, height: 29 }], W), {
    x: 149.5,
    y: 6,
    width: 112,
    height: 41,
    anchored: true,
  });
});

test('top-left punch hole stays at the hole, clamped on screen', () => {
  assert.deepEqual(islandFrame([{ x: 20, y: 12, width: 28, height: 28 }], W), {
    x: 8,
    y: 6,
    width: 112,
    height: 40,
    anchored: true,
  });
});

test('wide notch widens the pill', () => {
  assert.deepEqual(islandFrame([{ x: 100, y: 0, width: 211, height: 32 }], W), {
    x: 76,
    y: 6,
    width: 259,
    height: 44,
    anchored: true,
  });
});

test('cutouts away from the top are ignored', () => {
  assert.deepEqual(islandFrame([{ x: 190, y: 880, width: 30, height: 30 }], W), islandFrame([], W));
});

test('the topmost cutout wins', () => {
  const f = islandFrame(
    [
      { x: 300, y: 40, width: 20, height: 20 },
      { x: 20, y: 12, width: 28, height: 28 },
    ],
    W,
  );
  assert.equal(f.x, 8);
});

test('below() stacks content under a frame', () => {
  assert.equal(below({ x: 0, y: 6, width: 112, height: 42 }, 20), 68);
});
