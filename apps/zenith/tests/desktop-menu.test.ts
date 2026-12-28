import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { LibraryItem, UpNextEntry } from '@zenith/api/lib/types';
import { jump, menuHeight, titleMenu, withoutKeys, type MenuItem } from '../src/desktop/menu/items.ts';
import { beside, place } from '../src/desktop/menu/place.ts';

const base = { posterPath: null, status: 'watching' as const, progress: { season: 2, episode: 6 } };
const show: LibraryItem = { ...base, tmdbId: 1, mediaType: 'tv', showName: 'Severance' };
const film: LibraryItem = { ...base, tmdbId: 2, mediaType: 'movie', showName: 'Dune', status: 'plan_to_watch' };
const next = { show, status: 'watching', progress: show.progress, next: { season: 2, episode: 7, aired: true }, nextToAir: null, remaining: 4, totalEpisodes: 19, seasonEpisodeCount: 10 } as UpNextEntry;
const labels = (items: MenuItem[]) => items.map((i) => i.label);
const sub = (items: MenuItem[], id: string) => items.find((i) => i.id === id)!.sub!;
const every = { tonight: true };

test('one show', () => {
  assert.deepEqual(labels(titleMenu([show], next, every)), ['Play S2 E7', 'Add to Tonight', 'Open', 'Mark S2 E7 watched', 'Move to', 'Your rating', 'Copy link', 'Remove from library']);
});

test('what isn’t there yet isn’t in the menu', () => {
  assert.ok(!labels(titleMenu([show], next)).includes('Add to Tonight'));
  assert.ok(!labels(titleMenu([show], next)).includes('Open in a new window'));
});

test('a film', () => {
  assert.deepEqual(labels(titleMenu([film], undefined)).slice(0, 3), ['Play', 'Open', 'Mark watched']);
  assert.ok(labels(titleMenu([{ ...film, isWatched: true, status: 'completed' }], undefined)).includes('Mark not watched'));
});

test('a show with nothing new to watch can’t be marked; one not started yet can', () => {
  const marks = (i: LibraryItem) => labels(titleMenu([i], undefined)).filter((l) => l.startsWith('Mark'));
  assert.deepEqual(marks({ ...show, status: 'waiting' }), []);
  assert.deepEqual(marks({ ...show, status: 'completed' }), []);
  assert.deepEqual(marks({ ...show, status: 'plan_to_watch' }), ['Mark next episode watched']);
});

test('several titles: only what makes sense for all', () => {
  assert.deepEqual(labels(titleMenu([show, film], undefined, every)), ['Add 2 to Tonight', 'Mark watched', 'Move to', 'Remove 2 from library']);
});

test('Move to ticks where it is now, and Up to date can’t be chosen', () => {
  const to = sub(titleMenu([{ ...show, status: 'waiting' }], undefined), 'move');
  assert.deepEqual(labels(to), ['Watching', 'Plan to watch', 'Paused', 'Completed', 'Dropped']);
  assert.deepEqual(to.filter((i) => i.checked).map((i) => i.label), ['Watching']);
});

test('a film can’t be Watching or Paused; with a show beside it neither', () => {
  assert.deepEqual(labels(sub(titleMenu([film], undefined), 'move')), ['Plan to watch', 'Watched', 'Dropped']);
  const both = sub(titleMenu([show, film], undefined), 'move');
  assert.deepEqual(labels(both), ['Plan to watch', 'Completed', 'Dropped']);
  assert.ok(both.every((i) => !i.checked)); // they're on different shelves
});

test('your rating: ticked, and only taken away when there is one', () => {
  const rated = sub(titleMenu([{ ...show, rating: 8 }], next), 'rating');
  assert.deepEqual(rated.filter((i) => i.checked).map((i) => i.id), ['rate:8']);
  assert.equal(rated.at(-1)!.id, 'rate:none');
  assert.ok(!sub(titleMenu([show], next), 'rating').some((i) => i.id === 'rate:none'));
});

const win = { width: 1440, height: 900 };
test('near the edge the menu opens the other way and stays in the window', () => {
  const size = { width: 262, height: 300 };
  assert.deepEqual(place({ x: 400, y: 200 }, size, win), { x: 400, y: 200 });
  assert.deepEqual(place({ x: 1400, y: 880 }, size, win), { x: 1138, y: 580 });
  assert.deepEqual(place({ x: 100, y: 700 }, { width: 262, height: 800 }, win), { x: 100, y: 92 }); // too tall for either way
  assert.deepEqual(place({ x: 5, y: 5 }, { width: 262, height: 1200 }, win), { x: 8, y: 8 });
});

test('a submenu opens on the right, on the left when there’s no room', () => {
  assert.deepEqual(beside({ x: 400, y: 300, width: 262 }, { width: 200, height: 150 }, win), { x: 658, y: 294 });
  assert.deepEqual(beside({ x: 1170, y: 300, width: 262 }, { width: 200, height: 150 }, win), { x: 974, y: 294 });
  assert.equal(beside({ x: 400, y: 850, width: 262 }, { width: 200, height: 150 }, win).y, 742);
});

test('the height is known before it is drawn', () => {
  assert.equal(menuHeight([{ id: 'a', label: 'A' }, { id: 'b', label: 'B', line: true }]), 12 + 60 + 9);
});

test('a letter jumps to the next line that starts with it, and round again', () => {
  const items = ['Play', 'Open', 'Paused', 'Copy'].map((label) => ({ id: label, label }));
  assert.equal(jump(items, 0, 'p'), 2);
  assert.equal(jump(items, 2, 'p'), 0);
  assert.equal(jump(items, 0, 'z'), 0);
  assert.equal(jump(items, -1, 'o'), 1);
});

test('Tonight only for what can still be watched', () => {
  const done: LibraryItem = { ...show, status: 'waiting' };
  assert.ok(!labels(titleMenu([done], undefined, every)).includes('Add to Tonight'));
  assert.ok(labels(titleMenu([{ ...film, isWatched: true }], undefined, every)).includes('Add to Tonight'));
  const several = titleMenu([done, { ...done, tmdbId: 9 }], undefined, every);
  assert.equal(several.find((i) => i.id === 'tonight')!.disabled, true);
  assert.equal(titleMenu([done, film], undefined, every).find((i) => i.id === 'tonight')!.disabled, false);
});

test('where the shelf’s keys don’t work, the menu doesn’t name them', () => {
  const menu = withoutKeys(titleMenu([show], next, every));
  assert.ok(menu.every((i) => i.keys === undefined));
  assert.deepEqual(labels(menu), labels(titleMenu([show], next, every)));
});
