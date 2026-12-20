import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeResults, normalizeTitle, sortCards, type Card } from '../src/read/sources/merge.ts';
import type { SourceId, TitleRef } from '../src/read/sources/types.ts';

const ref = (source: SourceId, name: string, genres: string[] = [], cover: string | null = `https://${source}.test/c.jpg`): TitleRef => ({
  source,
  url: `https://${source}.test/${encodeURIComponent(name)}/`,
  name,
  cover,
  genres,
});

test('names match whatever their case, punctuation or tags', () => {
  assert.equal(normalizeTitle('SOLO LEVELING'), normalizeTitle('Solo Leveling'));
  assert.equal(normalizeTitle('Omniscient Reader’s Viewpoint'), normalizeTitle("Omniscient Reader's Viewpoint"));
  assert.equal(normalizeTitle('The Carry (Official)'), normalizeTitle('The Carry'));
  assert.equal(normalizeTitle('Stepmother’s Friends [Uncensored]'), normalizeTitle('Stepmothers Friends'));
  assert.notEqual(normalizeTitle('Solo Leveling'), normalizeTitle('Solo Leveling: Ragnarok'));
  assert.notEqual(normalizeTitle('Overgeared'), normalizeTitle('Overgeared 2'));
  assert.equal(normalizeTitle('الحقول المنسية'), 'الحقول المنسية', 'Arabic letters are kept');
});

test('the same manhwa on two sites becomes one card with both sites', () => {
  let cards: Card[] = [];
  cards = mergeResults(cards, [ref('mangaread', 'SOLO LEVELING'), ref('mangaread', 'Martial Peak')]);
  cards = mergeResults(cards, [ref('kissmanga', 'Solo Leveling')]);
  assert.equal(cards.length, 2);
  const solo = cards.find((c) => c.name.toLowerCase() === 'solo leveling')!;
  assert.deepEqual(solo.sites.map((s) => s.source), ['mangaread', 'kissmanga']);
});

test('a site listing the same title twice adds it once', () => {
  const cards = mergeResults([], [ref('kissmanga', 'Solo Leveling'), ref('kissmanga', 'Solo leveling')]);
  assert.equal(cards[0].sites.length, 1);
});

test('cards carry their languages and 18+', () => {
  let cards = mergeResults([], [ref('kissmanga', 'Lookism'), ref('mangagg', 'Wild Night', ['Smut'])]);
  cards = mergeResults(cards, [ref('sparkmanga', 'Lookism'), ref('yonaber', 'ليلة بجانب البحر')]);
  const by = (n: string) => cards.find((c) => c.name === n)!;
  assert.deepEqual(by('Lookism').langs, ['en', 'ar']);
  assert.equal(by('Lookism').adult, false);
  assert.equal(by('Wild Night').adult, true, 'adult genre');
  assert.equal(by('ليلة بجانب البحر').adult, true, 'adult site');
});

test('a card shows a cover the viewer can load directly when it has one', () => {
  let cards = mergeResults([], [ref('ravenscans', 'Lookism')]);
  assert.equal(cards[0].cover?.source, 'ravenscans');
  cards = mergeResults(cards, [ref('kissmanga', 'Lookism')]);
  assert.equal(cards[0].cover?.source, 'kissmanga', 'Ravenscans pictures go through the app; KissManga loads directly');
  const none = mergeResults([], [ref('kissmanga', 'X', [], null), ref('mangagg', 'X')]);
  assert.equal(none[0].cover?.source, 'mangagg', 'a site without a cover is skipped');
});

test('cards on more sites come first, then in the order they arrived', () => {
  let cards = mergeResults([], [ref('kissmanga', 'A'), ref('kissmanga', 'B'), ref('kissmanga', 'C')]);
  cards = mergeResults(cards, [ref('mangagg', 'C')]);
  assert.deepEqual(sortCards(cards).map((c) => c.name), ['C', 'A', 'B']);
});

test('merging never changes the cards it was given', () => {
  const before = mergeResults([], [ref('kissmanga', 'A')]);
  const snapshot = JSON.stringify(before);
  mergeResults(before, [ref('mangagg', 'A')]);
  assert.equal(JSON.stringify(before), snapshot);
});
