import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activePage, isBare, isOver, isDialog, isPassing, hrefOf, PAGES, watchCounts, pageUnder } from '../src/desktop/shell/pages.ts';

test('every status and every manga shelf has a page, in the order of the picture', () => {
  assert.deepEqual(PAGES.filter((p) => p.group === 'top').map((p) => p.label), ['Tonight', 'Calendar', 'Discover', 'Stats']);
  assert.deepEqual(PAGES.filter((p) => p.group === 'watch').map((p) => p.id), ['watch:watching', 'watch:waiting', 'watch:plan_to_watch', 'watch:completed', 'watch:paused', 'watch:dropped']);
  assert.deepEqual(PAGES.filter((p) => p.group === 'watch').map((p) => p.label), ['Watching', 'Up to date', 'Plan to watch', 'Completed', 'Paused', 'Dropped']);
  assert.deepEqual(PAGES.filter((p) => p.group === 'read').map((p) => p.id), ['read:reading', 'read:planned', 'read:onhold', 'read:completed', 'read:dropped']);
  assert.deepEqual(PAGES.filter((p) => p.group === 'read').map((p) => p.label), ['Reading', 'Plan to read', 'On hold', 'Completed', 'Dropped']);
});

test('every page leads to itself', () => {
  for (const p of PAGES) {
    const [path, query] = p.href.split('?');
    assert.equal(activePage(path, Object.fromEntries(new URLSearchParams(query))), p.id);
  }
});

test('no shelf named, or an unknown one: the first', () => {
  assert.equal(activePage('/library', {}), 'watch:watching');
  assert.equal(activePage('/library', { shelf: 'nope' }), 'watch:watching');
  assert.equal(activePage('/read', {}), 'read:reading');
});

test('a title page keeps no page selected; manga search belongs to Discover', () => {
  assert.equal(activePage('/title/tv/1', {}), null);
  assert.equal(activePage('/manga/search', {}), 'discover');
  assert.equal(activePage('/browse', {}), 'discover');
});

test('what lies over the pages, and what is only a dialog', () => {
  assert.equal(isOver('/library'), false);
  assert.equal(isOver('/browse'), true);
  assert.equal(isOver('/title/tv/1'), true);
  assert.equal(isDialog('/settings'), true);
  assert.equal(isDialog('/status/tv/1'), true);
  assert.equal(isDialog('/title/tv/1'), false);
});

test('an address keeps its search words but not the parts already in its path', () => {
  assert.equal(hrefOf(['(tabs)', 'library'], { shelf: 'paused' }), '/library?shelf=paused');
  assert.equal(hrefOf(['(tabs)'], {}), '/');
  assert.equal(hrefOf(['title', '[type]', '[id]'], { type: 'tv', id: '1' }), '/title/tv/1');
  assert.equal(hrefOf(['manga', 'search'], { q: 'one piece' }), '/manga/search?q=one+piece');
});

test('a manga page opens again: the site’s address inside ours stays whole', () => {
  const url = 'https://www.mangaread.org/manga/one-piece/';
  assert.equal(hrefOf(['manga', 'title', '[source]', '[url]'], { source: 'mangaread', url }), `/manga/title/mangaread/${encodeURIComponent(url)}`);
});

test('the phone’s Watch tab only sends you on, so Back never lands there', () => {
  assert.equal(isPassing('/watch'), true);
  // Seasons and episodes live inside the title page.
  assert.equal(isPassing('/season/1/2'), true);
  assert.equal(isPassing('/episode/1/2/7'), true);
  assert.equal(isDialog('/episode/1/2/7'), false);
  // The phone's searches are all in Discover.
  for (const p of ['/browse', '/manga/search', '/manga/browse/mangaread']) assert.equal(isPassing(p), true, p);
  assert.equal(isPassing('/find'), false);
  assert.equal(isPassing('/library'), false);
});

test('counts by status', () => {
  const c = watchCounts([{ status: 'watching' }, { status: 'watching' }, { status: 'waiting' }]);
  assert.equal(c.watching, 2);
  assert.equal(c.waiting, 1);
  assert.equal(c.paused, 0);
});

test('the reader has the window to itself', () => {
  assert.equal(isBare('/manga/chapter/mangaread/https%3A%2F%2Fx'), true);
  assert.equal(isBare('/manga/title/mangaread/https%3A%2F%2Fx'), false);
  assert.equal(isBare('/play/tv/1'), false);
});

test('a dialog leaves the window as the page under it has it', () => {
  // Settings over the player, the reader and a shelf: the page is still there behind it.
  assert.deepEqual(pageUnder('/settings', { at: 'theme' }, '/play/tv/95396?season=2'), { pathname: '/play/tv/95396', params: { season: '2' } });
  assert.deepEqual(pageUnder('/auth', {}, '/library?shelf=paused'), { pathname: '/library', params: { shelf: 'paused' } });
  // No dialog: where you are.
  assert.deepEqual(pageUnder('/read', { shelf: 'onhold' }, '/library?shelf=paused'), { pathname: '/read', params: { shelf: 'onhold' } });
  // Opened straight at a dialog: Tonight is under it.
  assert.deepEqual(pageUnder('/settings', {}, undefined), { pathname: '/', params: {} });
});
