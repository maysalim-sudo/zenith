import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkState } from '../src/watch/player/protocol.ts';
import { levelFor, ownState, proxied, qualityList, type VideoSnapshot } from '../src/watch/player/ownStream.ts';

const video = (over: Partial<VideoSnapshot> = {}): VideoSnapshot => ({
  paused: false,
  ended: false,
  readyState: 4,
  currentTime: 12.5,
  duration: 3435,
  bufferedEnd: 40,
  playbackRate: 1,
  volume: 1,
  muted: false,
  ...over,
});

test("the own video's report passes the player's own checks", () => {
  const s = ownState(video(), ['1080p', '720p'], '720p');
  assert.deepEqual(checkState(s), s);
  assert.equal(s.playing, true);
  assert.equal(s.buffering, false);
  assert.equal(s.time, 12.5);
  assert.equal(s.quality, '720p');
  assert.deepEqual(s.tracks, []);
  assert.equal(s.track, -1);
  assert.equal(s.ownVideo, true);
});

test("the own video's subtitle tracks are reported with the one showing", () => {
  const s = ownState(video(), [], 'auto', { list: [{ label: 'Español' }, { label: 'English', language: 'en' }], showing: 1 });
  assert.deepEqual(checkState(s), s);
  assert.equal(s.tracks.length, 2);
  assert.equal(s.track, 1);
});

test('waiting for data while playing counts as buffering; paused does not', () => {
  assert.equal(ownState(video({ readyState: 2 }), [], 'auto').buffering, true);
  assert.equal(ownState(video({ readyState: 2, paused: true }), [], 'auto').buffering, false);
});

test('an unknown or endless length reports 0, and odd numbers stay in range', () => {
  for (const duration of [NaN, Infinity]) assert.equal(ownState(video({ duration }), [], 'auto').duration, 0);
  const s = ownState(video({ currentTime: -1, bufferedEnd: 1e9, playbackRate: 16, volume: 2 }), [], 'auto');
  assert.deepEqual(checkState(s), s);
});

test('the end of the video is reported as ended', () => {
  assert.equal(ownState(video({ ended: true }), [], 'auto').event, 'ended');
});

test('qualities: best first, one per height, only real heights', () => {
  assert.deepEqual(qualityList([360, 1080, 720, 1080, 0, 50]), ['1080p', '720p', '360p']);
  assert.deepEqual(qualityList([]), []);
});

test('a picked quality maps back to its level; auto and unknown mean automatic', () => {
  const heights = [360, 1080, 720];
  assert.equal(levelFor('720p', heights), 2);
  assert.equal(levelFor('auto', heights), -1);
  assert.equal(levelFor('480p', heights), -1);
});

test('the proxied address carries the target and the Referer', () => {
  const convert = (path: string, scheme: string) => `${scheme}://localhost/${encodeURIComponent(path)}`;
  assert.equal(
    proxied(convert, 'https://cdn.example/a.m3u8?x=1', 'https://vidlink.pro/tv/1'),
    'zstream://localhost/https%3A%2F%2Fcdn.example%2Fa.m3u8%3Fx%3D1?r=https%3A%2F%2Fvidlink.pro%2Ftv%2F1'
  );
});
