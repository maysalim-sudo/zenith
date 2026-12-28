import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NO_VISITS, record, step, type Visits } from '../src/desktop/shell/visits.ts';

const page = (href: string) => ({ href, over: false });
const over = (href: string) => ({ href, over: true });
const after = (...visits: { href: string; over: boolean }[]) => visits.reduce((v, x) => record(v, x), NO_VISITS as Visits);

test('back from a shelf goes to the shelf before it, on the same route', () => {
  const v = after(page('/library?shelf=watching'), page('/library?shelf=paused'));
  assert.deepEqual(step(v, -1)!.move, { how: 'navigate', href: '/library?shelf=watching' });
});

test('back from a title closes it, so the list keeps its place; forward opens it again', () => {
  const v = after(page('/'), over('/title/tv/1'));
  const back = step(v, -1)!;
  assert.deepEqual(back.move, { how: 'back' });
  assert.deepEqual(step(back.visits, 1)!.move, { how: 'push', href: '/title/tv/1' });
});

test('back to a title that a page was opened from opens the title again', () => {
  const v = after(page('/'), over('/title/tv/1'), page('/upcoming'));
  assert.deepEqual(step(v, -1)!.move, { how: 'push', href: '/title/tv/1' });
});

test('back between two titles closes the top one', () => {
  assert.deepEqual(step(after(page('/'), over('/title/tv/1'), over('/title/tv/2')), -1)!.move, { how: 'back' });
});

test('back closes only what is really underneath: after going back to a title and on again, too', () => {
  // / → title 1 → calendar, back (title 1 opened again over the calendar), back again: Tonight, not the calendar.
  const once = step(after(page('/'), over('/title/tv/1'), page('/upcoming')), -1)!.visits;
  assert.deepEqual(step(once, -1)!.move, { how: 'navigate', href: '/' });
});

test('a screen that goes back by itself moves back here too', () => {
  const v = after(page('/'), over('/title/tv/1'), page('/'));
  assert.equal(v.at, 0);
  assert.equal(v.list.length, 2);
});

test('going somewhere new drops what was ahead', () => {
  const back = step(after(page('/'), page('/upcoming')), -1)!.visits;
  const v = record(back, page('/profile'));
  assert.deepEqual(v.list.map((x) => x.href), ['/', '/profile']);
  assert.equal(step(v, 1), null);
});

test('a repeat adds nothing; nowhere to go gives nothing', () => {
  const v = after(page('/'), page('/'));
  assert.equal(v.list.length, 1);
  assert.equal(step(v, -1), null);
  assert.equal(step(NO_VISITS, -1), null);
});

test('100 at most: the oldest go', () => {
  const v = after(...Array.from({ length: 130 }, (_, i) => page(`/p${i}`)));
  assert.equal(v.list.length, 100);
  assert.equal(v.list[v.at].href, '/p129');
});

test('the sidebar’s Watching → Paused → Watching is three visits, not a way back', () => {
  const v = after(page('/a'), page('/b'), page('/a'));
  assert.equal(v.list.length, 3);
  assert.deepEqual(step(v, -1)!.move, { how: 'navigate', href: '/b' });
});

test('the next chapter takes the place of this one: back still leads to the title', () => {
  let v = after(page('/read'), over('/manga/title/x'), over('/manga/chapter/1')); // 3 screens deep
  v = record(v, over('/manga/chapter/2'), 3);
  assert.deepEqual(v.list.map((x) => x.href), ['/read', '/manga/title/x', '/manga/chapter/2']);
  assert.deepEqual(step(v, -1)!.move, { how: 'back' });
});

test('closing two screens at once lands on the right visit', () => {
  const v = record(after(page('/'), over('/title/tv/1'), over('/play/tv/1')), page('/'), 1);
  assert.equal(v.at, 0);
});
