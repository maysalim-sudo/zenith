import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_READING_SETTINGS, mergeReadingSettings } from '../src/read/store/settingsModel.ts';

test('the test runner works', () => {
  assert.equal(1 + 1, 2);
});

test('settings read back to the defaults when nothing is saved', () => {
  assert.deepEqual(mergeReadingSettings(null), DEFAULT_READING_SETTINGS);
});
