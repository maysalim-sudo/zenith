import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageHeight, rememberRatio, ratioOf } from '../src/read/features/reader/pageRatios.ts';

test("a page keeps its real height after it's rebuilt, before its picture loads again", () => {
  assert.equal(pageHeight('https://x.test/1.jpg', 400), 400 * 1.4, 'unknown page: the placeholder guess');
  rememberRatio('https://x.test/1.jpg', 3.2);
  assert.equal(ratioOf('https://x.test/1.jpg'), 3.2);
  assert.equal(pageHeight('https://x.test/1.jpg', 400), 400 * 3.2, 'known page: its real height');
});

test('page by page uses the screen height whatever the picture', () => {
  rememberRatio('https://x.test/2.jpg', 5);
  assert.equal(pageHeight('https://x.test/2.jpg', 400, 800), 800);
});

test('a broken size is not remembered', () => {
  rememberRatio('https://x.test/3.jpg', Number.NaN);
  rememberRatio('https://x.test/4.jpg', 0);
  assert.equal(ratioOf('https://x.test/3.jpg'), undefined);
  assert.equal(ratioOf('https://x.test/4.jpg'), undefined);
});
