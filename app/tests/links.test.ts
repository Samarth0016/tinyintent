import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLink, routeForLink } from '../src/engine/links.ts';

test('parse link with defaults', () => {
  assert.deepEqual(parseLink('tinyintent://parse?text=torch%20on&model=qwen3-0.6b&exec=1'), {
    kind: 'parse',
    text: 'torch on',
    model: 'qwen3-0.6b',
    threads: 4,
    constrained: true,
    exec: true,
  });
});

test('parse link honours mode=free and threads', () => {
  const l = parseLink('tinyintent://parse?text=x&mode=free&threads=6');
  assert.equal(l?.kind, 'parse');
  assert.equal(l && l.kind === 'parse' && l.constrained, false);
  assert.equal(l && l.kind === 'parse' && l.threads, 6);
});

test('parse link falls back to 4 threads on junk and fills missing fields', () => {
  assert.deepEqual(parseLink('tinyintent://parse?threads=abc'), {
    kind: 'parse',
    text: '',
    model: null,
    threads: 4,
    constrained: true,
    exec: false,
  });
});

test('eval link with all models runs both modes', () => {
  assert.deepEqual(parseLink('tinyintent://eval?models=all&threads=4'), {
    kind: 'eval',
    models: 'all',
    threads: 4,
    modes: [true, false],
  });
});

test('eval link with model list and explicit mode', () => {
  assert.deepEqual(parseLink('tinyintent://eval?models=qwen3-0.6b,qwen2.5-0.5b&mode=free'), {
    kind: 'eval',
    models: ['qwen3-0.6b', 'qwen2.5-0.5b'],
    threads: 4,
    modes: [false],
  });
});

test('eval link without models means all', () => {
  const l = parseLink('tinyintent://eval');
  assert.equal(l && l.kind === 'eval' && l.models, 'all');
});

test('bench link thread lists', () => {
  assert.deepEqual(parseLink('tinyintent://bench?model=qwen3-0.6b'), {
    kind: 'bench',
    model: 'qwen3-0.6b',
    threads: [2, 4, 6, 8],
  });
  const l = parseLink('tinyintent://bench?model=qwen3-0.6b&threads=6');
  assert.deepEqual(l && l.kind === 'bench' && l.threads, [6]);
});

test('non-command links are ignored', () => {
  assert.equal(parseLink('https://example.com'), null);
  assert.equal(parseLink('tinyintent://unknown'), null);
  assert.equal(parseLink('not a url'), null);
});

test('routeForLink sends parse to the assistant and eval/bench to developer', () => {
  assert.equal(routeForLink('tinyintent://parse?text=x'), '/');
  assert.equal(routeForLink('tinyintent://eval?models=all'), '/developer');
  assert.equal(routeForLink('/bench?model=x'), '/developer');
  assert.equal(routeForLink('/parse?text=x'), '/');
});

test('routeForLink leaves ordinary paths alone', () => {
  assert.equal(routeForLink('/developer'), '/developer');
  assert.equal(routeForLink('/'), '/');
});
