import { test } from 'node:test';
import assert from 'node:assert/strict';
import { all, click, keep, move, NOTHING, one } from '../src/desktop/library/selection.ts';

const keys = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const plain = { shift: false, ctrl: false };
const shift = { shift: true, ctrl: false };
const ctrl = { shift: false, ctrl: true };

test('shift picks everything between; ctrl adds or takes one; a plain click picks one', () => {
  let s = click(NOTHING, keys, 'b', plain);
  assert.deepEqual(s.picked, ['b']);
  s = click(s, keys, 'e', shift);
  assert.deepEqual(s.picked, ['b', 'c', 'd', 'e']);
  s = click(s, keys, 'c', shift); // still from b
  assert.deepEqual(s.picked, ['b', 'c']);
  s = click(s, keys, 'h', ctrl);
  assert.deepEqual(s.picked, ['b', 'c', 'h']);
  s = click(s, keys, 'b', ctrl);
  assert.deepEqual(s.picked, ['c', 'h']);
  assert.deepEqual(click(s, keys, 'a', plain), one('a'));
});

test('shift upwards picks in the shelf’s order', () => {
  assert.deepEqual(click(one('d'), keys, 'b', shift).picked, ['b', 'c', 'd']);
});

test('arrows move by one, and by a row', () => {
  assert.equal(move(one('b'), keys, 'right', 3, false).focus, 'c');
  assert.equal(move(one('b'), keys, 'down', 3, false).focus, 'e');
  assert.equal(move(one('e'), keys, 'up', 3, false).focus, 'b');
  assert.equal(move(one('b'), keys, 'up', 3, false).focus, 'b');
  assert.equal(move(one('a'), keys, 'left', 3, false).focus, 'a');
  assert.equal(move(one('b'), keys, 'end', 3, false).focus, 'h');
  assert.equal(move(NOTHING, keys, 'down', 3, false).focus, 'a');
  assert.deepEqual(move(NOTHING, [], 'down', 3, false), NOTHING);
});

test('down in the last short row goes to the last poster, not nowhere', () => {
  assert.equal(move(one('e'), keys, 'down', 6, false).focus, 'h');
  assert.equal(move(one('g'), keys, 'down', 6, false).focus, 'g'); // already in the last row
});

test('shift with the arrows picks along the way, and back again', () => {
  let s = move(one('b'), keys, 'right', 3, true);
  s = move(s, keys, 'right', 3, true);
  assert.deepEqual(s.picked, ['b', 'c', 'd']);
  assert.deepEqual(move(s, keys, 'left', 3, true).picked, ['b', 'c']);
});

test('everything', () => assert.deepEqual(all(keys).picked, keys));

test('a title that left the shelf leaves the selection; focus goes to its neighbour', () => {
  const after = keys.filter((k) => k !== 'c');
  assert.deepEqual(keep(one('c'), keys, after), one('d'));
  assert.deepEqual(keep(one('h'), keys, keys.slice(0, 7)), one('g'));
  const some = click(one('b'), keys, 'd', shift);
  assert.deepEqual(keep(some, keys, after).picked, ['b', 'd']);
  assert.deepEqual(keep(one('a'), ['a'], []), NOTHING);
});

test('the shelf in another order changes nothing', () => {
  const s = one('c');
  assert.equal(keep(s, keys, [...keys].reverse()), s);
});
