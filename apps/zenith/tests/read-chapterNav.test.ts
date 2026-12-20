import { test } from 'node:test';
import assert from 'node:assert/strict';
import { neighbours } from '../src/read/features/reader/chapterNav.ts';

const list = [3, 2, 1].map((n) => ({ url: `c${n}`, name: `Chapter ${n}`, date: null }));

test('next is the newer chapter, previous the older one', () => {
  assert.equal(neighbours(list, 'c2').next?.url, 'c3');
  assert.equal(neighbours(list, 'c2').prev?.url, 'c1');
});

test('the newest has no next, the first no previous, an unknown one neither', () => {
  assert.equal(neighbours(list, 'c3').next, null);
  assert.equal(neighbours(list, 'c1').prev, null);
  assert.deepEqual(neighbours(list, 'x'), { prev: null, next: null });
});
