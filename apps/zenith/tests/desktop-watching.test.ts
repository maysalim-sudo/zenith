import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { TonightItem } from '../src/desktop/tonight/model.ts';
import { afterThis, endsLine, idOf, minutesLeft, stage, whatsNext } from '../src/desktop/watching/model.ts';
import { episodeAfter } from '../src/watch/lib/playLabel.ts';

const item = (id: string, minutes = 50) => ({ id, mediaType: id.startsWith('tv') ? 'tv' : 'movie', tmdbId: 1, title: id, line: '', art: null, minutes, about: false }) as TonightItem;
const ep = { season: 2, episode: 8 };
const list = [item('tv:95396:2:7'), item('tv:1:1:18', 25), item('movie:9', 106)];

test('started from Tonight, the next thing is the next one on Tonight', () => {
  assert.deepEqual(whatsNext({ tonight: list, current: 'tv:95396:2:7', nextEpisode: ep, fromTonight: true }), { kind: 'tonight', item: list[1] });
  // Seen to the end, it has left the plan already.
  assert.deepEqual(whatsNext({ tonight: list.slice(1), current: 'tv:95396:2:7', nextEpisode: ep, fromTonight: true }), { kind: 'tonight', item: list[1] });
});

test('when the evening is over, nothing starts by itself', () => {
  assert.equal(whatsNext({ tonight: list.slice(0, 1), current: 'tv:95396:2:7', nextEpisode: ep, fromTonight: true }), null);
});

test('opened anywhere else, the next episode', () => {
  assert.deepEqual(whatsNext({ tonight: list, current: 'tv:95396:2:7', nextEpisode: ep, fromTonight: false }), { kind: 'episode', episode: ep });
  assert.equal(whatsNext({ tonight: list, current: 'movie:9', nextEpisode: null, fromTonight: false }), null);
});

test('what comes after this, without what’s playing', () => {
  assert.deepEqual(afterThis(list, 'tv:1:1:18').map((i) => i.id), ['tv:95396:2:7', 'movie:9']);
});

test('when it ends', () => {
  const now = new Date(2026, 11, 26, 20, 34);
  assert.equal(endsLine({ now, left: 31, after: 165 }), 'Ends at 23:50, or 21:05 if you stop here');
  assert.equal(endsLine({ now, left: 31, after: 0 }), 'Ends at 21:05');
});

test('minutes left follow the speed', () => {
  assert.equal(minutesLeft({ time: 1334, duration: 3180, rate: 1 }), 31);
  assert.equal(minutesLeft({ time: 0, duration: 3600, rate: 2 }), 30);
  assert.equal(minutesLeft({ time: 0, duration: 0, rate: 1 }), null);
});

test('what’s playing has the id it has on Tonight', () => {
  assert.equal(idOf('tv', 95396, 2, 7), 'tv:95396:2:7');
  assert.equal(idOf('movie', 9, undefined, undefined), 'movie:9');
});

test('the video as drawn, and always 16 to 9', () => {
  assert.deepEqual(stage({ width: 1384, height: 856, dock: true, theater: false, full: false }), { dock: 360, width: 1024, height: 576 });
  // Theater: no dock, the whole width, and the title still shows under it.
  assert.deepEqual(stage({ width: 1384, height: 856, dock: true, theater: true, full: false }), { dock: 0, width: 1384, height: 779 });
  // A very wide window never pushes the title off the page.
  const wide = stage({ width: 2504, height: 1000, dock: true, theater: false, full: false });
  assert.equal(wide.height, 880);
  assert.equal(wide.width, Math.round((880 * 16) / 9));
  assert.equal(stage({ width: 844, height: 516, dock: true, theater: false, full: false }).dock, 280);
  assert.deepEqual(stage({ width: 1920, height: 1080, dock: true, theater: false, full: true }), { dock: 0, width: 1920, height: 1080 });
});

test('the episode after this one, over the end of a season, and only once it’s out', () => {
  const seasons = [{ seasonNumber: 0, episodeCount: 3 }, { seasonNumber: 1, episodeCount: 9 }, { seasonNumber: 2, episodeCount: 10 }];
  assert.deepEqual(episodeAfter(seasons, { season: 1, episode: 9 }), { season: 2, episode: 1 });
  assert.deepEqual(episodeAfter(seasons, { season: 2, episode: 7 }), { season: 2, episode: 8 });
  assert.equal(episodeAfter(seasons, { season: 2, episode: 10 }), null);
  assert.equal(episodeAfter(seasons, { season: 2, episode: 7 }, { season: 2, episode: 7 }), null);
});
