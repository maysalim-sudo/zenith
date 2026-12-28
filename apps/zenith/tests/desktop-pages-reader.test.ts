import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fit, held, offsets, pageAt, shownLabel, spreadOf, spreads, turn } from '../src/desktop/read/pages.ts';

test('the first page alone, then pairs', () => assert.deepEqual(spreads([1.4, 1.4, 1.4, 1.4, 1.4], true), [[0], [1, 2], [3, 4]]));
test('a wide picture stands alone and pairs go on after it', () => assert.deepEqual(spreads([1.4, 1.4, 0.7, 1.4, 1.4], true), [[0], [1], [2], [3, 4]]));
test('one at a time', () => assert.deepEqual(spreads([1.4, 0.7, 1.4], false), [[0], [1], [2]]));
test('sizes not known yet count as tall', () => assert.deepEqual(spreads([undefined, undefined, undefined, undefined], true), [[0], [1, 2], [3]]));

test('learning a page is wide keeps you on your page', () => {
  const before = spreads([1.4, 1.4, undefined, 1.4, 1.4, 1.4], true);
  const after = spreads([1.4, 1.4, 0.7, 1.4, 1.4, 1.4], true);
  for (let page = 0; page < 6; page++) {
    assert.ok(before[spreadOf(before, page)].includes(page));
    assert.ok(after[spreadOf(after, page)].includes(page));
  }
});

test('a page past the end is the last', () => {
  assert.equal(spreadOf([[0], [1, 2]], 9), 1);
  assert.equal(spreadOf([], 0), 0);
});

test('right to left: the left arrow goes on', () => {
  assert.equal(turn('left', 'rtl'), 1);
  assert.equal(turn('right', 'rtl'), -1);
  assert.equal(turn('left', 'ltr'), -1);
  assert.equal(turn('right', 'ltr'), 1);
});

test('one page chapters, and none', () => {
  assert.deepEqual(spreads([1.4], true), [[0]]);
  assert.deepEqual(spreads([], true), []);
});

test('a strip: where each page starts, by its own shape', () => {
  // 100 wide; a page not seen yet takes the usual shape.
  assert.deepEqual(offsets([2, undefined, 0.5], 100), [0, 200, 340, 390]);
});

test('a strip: the page you are at, and the last one once its end is on screen', () => {
  const at = offsets([2, 2, 2, 0.2], 100); // 0 200 400 600 620
  assert.equal(pageAt(at, 0, 300), 0);
  assert.equal(pageAt(at, 150, 300), 1); // a third down the window
  assert.equal(pageAt(at, 320, 300), 3); // a short last page never reaches a third
  assert.equal(pageAt(at, 90, 900), 3); // all of it fits
  assert.equal(pageAt([0], 0, 300), 0);
});

test('pages fill the height, side by side as high as each other', () => {
  assert.deepEqual(fit([2, 2], 1000, 800), [{ width: 400, height: 800 }, { width: 400, height: 800 }]);
  // Not the same shape: the same height still.
  assert.deepEqual(fit([2, 1], 2000, 800), [{ width: 400, height: 800 }, { width: 800, height: 800 }]);
});

test('too wide for the window: smaller, with the gap between them counted', () => {
  assert.deepEqual(fit([1, 1], 802, 800), [{ width: 400, height: 400 }, { width: 400, height: 400 }]);
  assert.deepEqual(fit([0.5], 800, 800), [{ width: 800, height: 400 }]);
  assert.deepEqual(fit([undefined], 1400, 1400), [{ width: 1000, height: 1400 }]);
});

test('a strip stays where you are when a page above turns out longer', () => {
  const before = offsets([undefined, undefined, 2], 100); // 0 140 280 480
  const after = offsets([10, undefined, 2], 100); // 0 1000 1140 1340
  assert.equal(held(before, after, 300), 1160);
  // Inside a page whose own length changes: as far through it as before.
  assert.equal(held(before, after, 70), 500);
  assert.equal(held([0], [0], 0), 0);
});

test('which pages are on screen, in words', () => {
  assert.equal(shownLabel([12, 13], 32), 'Pages 13 and 14 of 32');
  assert.equal(shownLabel([0], 32), 'Page 1 of 32');
});
