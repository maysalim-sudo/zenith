import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isWrongVideo } from '../src/watch/player/wrongVideo.ts';

const min = (m: number) => m * 60;

test('a film where an anime episode should be is the wrong video', () => {
  // vidcore, when it doesn't have the episode, plays an unrelated 1 h 26 min film: seen with a
  // 6-minute short-form anime (TMDB 334779) and it would be as wrong for a 24-minute one.
  assert.equal(isWrongVideo(min(86), 6), true);
  assert.equal(isWrongVideo(min(86), 24), true);
});

test('episodes and movies of about the right length are fine', () => {
  assert.equal(isWrongVideo(min(24), 24), false);
  assert.equal(isWrongVideo(min(57), 80), false, "TMDB's usual length for a show can be off");
  assert.equal(isWrongVideo(min(48), 24), false, 'a double-length finale');
  assert.equal(isWrongVideo(min(181), 169), false, 'a longer cut of a movie');
});

test('shorter is never judged (ads can come first), nor unknown runtimes', () => {
  assert.equal(isWrongVideo(30, 24), false);
  assert.equal(isWrongVideo(min(86), null), false);
  assert.equal(isWrongVideo(min(86), 0), false);
  assert.equal(isWrongVideo(min(30), 6), false, "under half an hour longer: TMDB's short runtime may just be off");
  assert.equal(isWrongVideo(0, 24), false);
});
