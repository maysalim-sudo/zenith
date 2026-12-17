import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, mergeSettings } from '../src/store/settingsModel.ts';

test('the test runner works', () => {
  assert.equal(1 + 1, 2);
});

test('settings read back to the defaults when nothing is saved', () => {
  assert.deepEqual(mergeSettings(null), DEFAULT_SETTINGS);
});
