import { test } from 'node:test';
import assert from 'node:assert/strict';
import { languageName, normalizeLocale, pickLocale } from '../src/voice/locale.ts';

test('normalizeLocale', () => {
  assert.equal(normalizeLocale('en_IN'), 'en-in');
  assert.equal(normalizeLocale('EN-us'), 'en-us');
});

test('an installed fallback beats downloading the preferred locale', () => {
  assert.deepEqual(pickLocale(['en-US'], ['en-US', 'en-IN'], null), { status: 'ready', locale: 'en-US' });
});

test('en-IN wins when installed, whatever the spelling', () => {
  assert.deepEqual(pickLocale(['en_IN', 'en-US'], [], null), { status: 'ready', locale: 'en-IN' });
});

test('nothing installed: download the preferred supported locale', () => {
  assert.deepEqual(pickLocale([], ['en-IN', 'en-US'], null), { status: 'needs-download', locale: 'en-IN' });
  assert.deepEqual(pickLocale([], ['en-US'], null), { status: 'needs-download', locale: 'en-US' });
  assert.deepEqual(pickLocale([], [], null), { status: 'needs-download', locale: 'en-US' });
});

test('an override is honoured even if another locale is installed', () => {
  assert.deepEqual(pickLocale(['en-US'], ['en-IN', 'en-US'], 'en-IN'), { status: 'needs-download', locale: 'en-IN' });
  assert.deepEqual(pickLocale(['en-IN', 'en-US'], [], 'en-US'), { status: 'ready', locale: 'en-US' });
});

test('languageName', () => {
  assert.equal(languageName('en-IN'), 'English (India)');
  assert.equal(languageName('en-US'), 'English (US)');
  assert.equal(languageName('hi-IN'), 'hi-IN');
});
