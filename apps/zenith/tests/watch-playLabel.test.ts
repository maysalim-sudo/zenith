import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextToPlay, playLabel } from '../src/watch/lib/playLabel.ts';

const seasons = [
  { seasonNumber: 0, episodeCount: 3 },
  { seasonNumber: 1, episodeCount: 9 },
  { seasonNumber: 2, episodeCount: 10 },
];

test('nextToPlay: the episode after your progress, then the next season, never specials', () => {
  assert.deepEqual(nextToPlay(seasons, null), { season: 1, episode: 1 });
  assert.deepEqual(nextToPlay(seasons, { season: 1, episode: 0 }), { season: 1, episode: 1 });
  assert.deepEqual(nextToPlay(seasons, { season: 1, episode: 4 }), { season: 1, episode: 5 });
  assert.deepEqual(nextToPlay(seasons, { season: 1, episode: 9 }), { season: 2, episode: 1 });
});

test('nextToPlay: everything watched plays the last episode again', () => {
  assert.deepEqual(nextToPlay(seasons, { season: 2, episode: 10 }), { season: 2, episode: 10 });
});

test('playLabel: Play or Resume, with the episode and how far in', () => {
  assert.equal(playLabel('tv', { season: 1, episode: 2 }, null), 'Play S01E02');
  assert.equal(playLabel('tv', { season: 1, episode: 2 }, { seconds: 1920 }), 'Resume S01E02 · 32 min in');
  assert.equal(playLabel('movie', null, null), 'Play');
  assert.equal(playLabel('movie', null, { seconds: 4000 }), 'Resume · 1 h 06 min in');
});
