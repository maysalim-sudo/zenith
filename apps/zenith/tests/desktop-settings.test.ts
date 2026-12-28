import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeDesktopSettings, ROW_HEIGHT } from '../src/desktop/settings/model.ts';

test('nothing saved: the drawing', () => {
  assert.deepEqual(mergeDesktopSettings(null), { posterSize: 122, rows: 'comfortable', details: true, sidebar: true, view: 'grid', twoPages: true });
  assert.deepEqual(ROW_HEIGHT, { comfortable: 47, compact: 36 });
});

test('saved desktop settings are checked', () => {
  assert.equal(mergeDesktopSettings('{"posterSize":900}').posterSize, 200);
  assert.equal(mergeDesktopSettings('{"posterSize":20}').posterSize, 100);
  assert.equal(mergeDesktopSettings('{"posterSize":"big","rows":"tiny"}').posterSize, 122);
  assert.equal(mergeDesktopSettings('{"posterSize":"big","rows":"tiny"}').rows, 'comfortable');
  assert.equal(mergeDesktopSettings('not json').posterSize, 122);
  assert.equal(mergeDesktopSettings('null').posterSize, 122);
});

test('what was chosen is kept', () => {
  const s = mergeDesktopSettings('{"posterSize":160,"rows":"compact","details":false,"sidebar":false,"view":"list","twoPages":false}');
  assert.deepEqual(s, { posterSize: 160, rows: 'compact', details: false, sidebar: false, view: 'list', twoPages: false });
});
