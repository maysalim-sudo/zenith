import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desktopIndex } from '../src/lib/settingsIndex.ts';
import { COMMANDS, commandsFor, nothingTyped } from '../src/desktop/palette/commands.ts';
import { bestFirst, fold, rank } from '../src/desktop/palette/rank.ts';
import { PAGES } from '../src/desktop/shell/pages.ts';

const list = (...labels: string[]) => labels.map((label) => ({ label }));
const found = (query: string, ...labels: string[]) => rank(query, list(...labels), 9).map((i) => i.label);

test('the start of the title beats the start of a word, which beats the middle', () => {
  assert.deepEqual(found('bear', 'Forbearance', 'The Bear', 'Andor', 'Bear Hunt'), ['Bear Hunt', 'The Bear', 'Forbearance']);
  // The whole title first of all, and the shorter of two alike.
  assert.deepEqual(found('dune', 'Dune: Part Two', 'Dune'), ['Dune', 'Dune: Part Two']);
});

test('accents, case and punctuation don’t matter', () => {
  assert.deepEqual(found('shogun', 'Shōgun'), ['Shōgun']);
  assert.deepEqual(found('dandadan', 'Dan Da Dan'), ['Dan Da Dan']);
  assert.deepEqual(found('dan da dan', 'DanDaDan'), ['DanDaDan']);
  assert.deepEqual(found('greys anatomy', 'Grey’s Anatomy'), ['Grey’s Anatomy']);
  assert.deepEqual(found('spider man', 'Spider-Man'), ['Spider-Man']);
});

test('words in any order, all of them', () => {
  assert.deepEqual(found('rings lord', 'The Lord of the Rings', 'Lord of War'), ['The Lord of the Rings']);
});

test('letters in Arabic match with or without marks', () => {
  assert.equal(fold('مُحَمَّد'), fold('محمد'));
  assert.equal(fold('أحمد'), fold('احمد'));
  assert.equal(fold('مـــد'), fold('مد'));
  assert.deepEqual(found('الهيبه', 'الهيبة'), ['الهيبة']);
});

test('nothing but marks finds nothing; only as many as asked for', () => {
  assert.deepEqual(found('?!', 'Andor'), []);
  assert.equal(rank('a', list('Aa', 'Ab', 'Ac'), 2).length, 2);
});

test('a title beats other words for it', () => {
  const all = [{ label: 'Theme', words: 'dark colour' }, { label: 'Dark' }];
  assert.deepEqual(rank('dark', all, 9).map((i) => i.label), ['Dark', 'Theme']);
});

test('every page, every setting and every whole-app action can be found', () => {
  for (const p of PAGES) assert.ok(rank(p.label, COMMANDS, 5).some((c) => c.id === `page:${p.id}`), p.id);
  for (const s of desktopIndex()) assert.ok(rank(s.title, COMMANDS, 6).some((c) => c.id === `setting:${s.id}`), s.id);
  for (const [words, id] of [['sync', 'sync'], ['sign in', 'signIn'], ['log out', 'setting:signOut'], ['sidebar', 'sidebar'], ['settings', 'settings']]) assert.ok(rank(words, COMMANDS, 6).some((c) => c.id === id), id);
  assert.equal(new Set(COMMANDS.map((c) => c.id)).size, COMMANDS.length);
});

test('two shelves with the same name say which is which', () => {
  const same = COMMANDS.filter((c) => c.id.endsWith(':completed')).map((c) => c.label);
  assert.deepEqual(same, ['Completed (Watch)', 'Completed (Read)']);
});

test('only what can be done: sign in or out, never both; no privacy policy without a page for it', () => {
  const ids = (user: boolean, privacy = true) => commandsFor({ user, privacy }).map((c) => c.id);
  assert.ok(ids(true).includes('setting:signOut') && ids(true).includes('sync') && !ids(true).includes('signIn'));
  assert.ok(ids(false).includes('signIn') && !ids(false).includes('setting:signOut') && !ids(false).includes('sync'));
  assert.ok(ids(true).includes('setting:privacyPolicy') && !ids(true, false).includes('setting:privacyPolicy'));
});

test('nothing typed: the last eight searches, then the pages', () => {
  const recent = Array.from({ length: 10 }, (_, i) => `search ${i}`);
  const rows = nothingTyped(recent);
  assert.deepEqual(rows.recent, recent.slice(0, 8));
  assert.deepEqual(rows.pages.map((c) => c.id), PAGES.map((p) => `page:${p.id}`));
});

test('what the server found: the ones that match by name first, the rest in its order', () => {
  const names = bestFirst('sev', list('Love Me as I Am', 'Meni Sev', 'Se7en', 'Seven Samurai')).map((i) => i.label);
  assert.deepEqual(names, ['Seven Samurai', 'Meni Sev', 'Love Me as I Am', 'Se7en']);
  // Alike by name, the server knows best: the well-known Dune before the shorter-lived one.
  assert.deepEqual(bestFirst('dune', list('Dune: Part Three', 'Dune: Prophecy', 'Dune')).map((i) => i.label), ['Dune', 'Dune: Part Three', 'Dune: Prophecy']);
});
