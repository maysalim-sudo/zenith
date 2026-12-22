import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkCommand, checkState } from '../src/watch/player/protocol.ts';

test('only known commands get through', () => {
  assert.equal(checkCommand({ action: 'format-disk' }), null);
  assert.equal(checkCommand(null), null);
  assert.equal(checkCommand('play'), null);
  assert.deepEqual(checkCommand({ action: 'toggle', extra: 1 }), { action: 'toggle' });
});

test('command arguments are bounded', () => {
  assert.equal(checkCommand({ action: 'seek', time: 1e12 }), null);
  assert.deepEqual(checkCommand({ action: 'seek', time: 90 }), { action: 'seek', time: 90 });
  assert.deepEqual(checkCommand({ action: 'setRate', rate: 2 }), { action: 'setRate', rate: 2 });
  assert.equal(checkCommand({ action: 'setRate', rate: 10 }), null);
  assert.equal(checkCommand({ action: 'seekBy', delta: -4000 }), null);
  assert.equal(checkCommand({ action: 'setVolume', volume: 1.5 }), null);
  assert.equal(checkCommand({ action: 'setTrack', index: 1.5 }), null);
  assert.deepEqual(checkCommand({ action: 'setTrack', index: -1 }), { action: 'setTrack', index: -1 });
  assert.equal(checkCommand({ action: 'clean', on: 'yes' }), null);
  assert.equal(checkCommand({ action: 'setMuted', muted: 1 }), null);
});

const state = (extra: Record<string, unknown> = {}) => ({
  event: 'state',
  playing: true,
  buffering: false,
  time: 120,
  duration: 3000,
  buffered: 180,
  rate: 1,
  volume: 1,
  muted: false,
  tracks: [{ label: 'English', language: 'en' }],
  track: -1,
  ...extra,
});

test('a well-formed state passes, cleaned', () => {
  const s = checkState(state({ extra: 'dropped' }));
  assert.ok(s);
  assert.equal(s.time, 120);
  assert.equal('extra' in s, false);
});

test('broken numbers are refused', () => {
  assert.equal(checkState(state({ time: Number.NaN })), null);
  assert.equal(checkState(state({ duration: 1e9 })), null);
  assert.equal(checkState(state({ rate: 0 })), null);
  assert.equal(checkState(state({ playing: 'yes' })), null);
  assert.equal(checkState(state({ event: 'hack' })), null);
});

test('too many tracks are refused, long labels are cut', () => {
  assert.equal(checkState(state({ tracks: Array.from({ length: 500 }, () => ({ label: 'x' })) })), null);
  const s = checkState(state({ tracks: [{ label: 'a'.repeat(10000), language: 'b'.repeat(100) }] }));
  assert.equal(s?.tracks[0].label.length, 80);
  assert.equal(s?.tracks[0].language?.length, 16);
});

test('a track index outside the list reads as off', () => {
  assert.equal(checkState(state({ track: 7 }))?.track, -1);
});

// Review C1: every frame (ads included) can reach the app's message handler.
import { checkAppMessage } from '../src/watch/player/protocol.ts';

const WRAPPER = 'https://localhost';
const good = JSON.stringify({ c: 'state', p: state() });

test('the app only takes messages from the wrapper page', () => {
  assert.equal(checkAppMessage(good, 'https://ads.example.com'), null);
  // The listener reports an origin, sometimes with a path or trailing slash.
  assert.ok(checkAppMessage(good, 'https://localhost/player/'));
  assert.ok(checkAppMessage(good, WRAPPER));
});

test('forged states, unknown kinds and huge messages are dropped', () => {
  assert.equal(checkAppMessage(JSON.stringify({ c: 'state', p: { time: 95, duration: 100, playing: true } }), WRAPPER), null);
  assert.equal(checkAppMessage(JSON.stringify({ c: 'state', p: {} }), WRAPPER), null);
  assert.equal(checkAppMessage(JSON.stringify({ c: 'navigate', p: 'x' }), WRAPPER), null);
  assert.equal(checkAppMessage('not json', WRAPPER), null);
  assert.equal(checkAppMessage(JSON.stringify({ c: 'load', p: 'x'.repeat(40000) }), WRAPPER), null);
});

test('a cleared stream, a problem and a page load pass', () => {
  assert.deepEqual(checkAppMessage(JSON.stringify({ c: 'state', p: null }), WRAPPER), { c: 'state', p: null });
  assert.deepEqual(checkAppMessage(JSON.stringify({ c: 'problem', p: null }), WRAPPER), { c: 'problem' });
  assert.deepEqual(checkAppMessage(JSON.stringify({ c: 'load', p: null }), WRAPPER), { c: 'load' });
});

test('a stream address from a frame: web addresses only, with the page it came from', async () => {
  const { checkStream } = await import('../src/watch/player/protocol.ts');
  assert.deepEqual(checkStream({ url: 'https://cdn.example/v/master.m3u8?t=1', referer: 'https://vidlink.pro/tv/1/1/1' }), { url: 'https://cdn.example/v/master.m3u8?t=1', referer: 'https://vidlink.pro/tv/1/1/1' });
  assert.equal(checkStream({ url: 'javascript:alert(1)', referer: 'https://x.test/' }), null);
  assert.equal(checkStream({ url: 'https://cdn.example/a.m3u8', referer: 'file:///etc/passwd' }), null);
  assert.equal(checkStream({ url: 'https://cdn.example/' + 'a'.repeat(5000), referer: 'https://x.test/' }), null);
  assert.equal(checkStream({ url: '--play-and-exit', referer: 'https://x.test/' }), null, 'never something VLC would read as an option');
  assert.equal(checkStream(null), null);
});

test('the wrapper passes a checked stream address on to the app', async () => {
  const { checkAppMessage } = await import('../src/watch/player/protocol.ts');
  const msg = JSON.stringify({ c: 'stream', p: { url: 'https://cdn.example/a.m3u8', referer: 'https://vidlink.pro/' } });
  assert.deepEqual(checkAppMessage(msg, 'https://localhost/player/'), { c: 'stream', p: { url: 'https://cdn.example/a.m3u8', referer: 'https://vidlink.pro/' } });
  assert.equal(checkAppMessage(JSON.stringify({ c: 'stream', p: { url: 'ftp://x/a.m3u8', referer: 'https://vidlink.pro/' } }), 'https://localhost/player/'), null);
});

test('the new player commands get through, bounded', () => {
  assert.deepEqual(checkCommand({ action: 'setFit', fit: 'fill' }), { action: 'setFit', fit: 'fill' });
  assert.equal(checkCommand({ action: 'setFit', fit: 'zoom' }), null);
  assert.deepEqual(checkCommand({ action: 'setBoost', gain: 1.5 }), { action: 'setBoost', gain: 1.5 });
  assert.equal(checkCommand({ action: 'setBoost', gain: 3 }), null);
  const style = { size: 'L', colour: 'yellow', box: false, raise: true };
  assert.deepEqual(checkCommand({ action: 'setSubtitleStyle', style: { ...style, extra: 1 } }), { action: 'setSubtitleStyle', style });
  assert.equal(checkCommand({ action: 'setSubtitleStyle', style: { ...style, size: 'XXL' } }), null);
  assert.equal(checkCommand({ action: 'setSubtitleStyle', style: { ...style, box: 'yes' } }), null);
  assert.deepEqual(checkCommand({ action: 'setSubtitleDelay', seconds: -1.5 }), { action: 'setSubtitleDelay', seconds: -1.5 });
  assert.equal(checkCommand({ action: 'setSubtitleDelay', seconds: 0.3 }), null);
  assert.equal(checkCommand({ action: 'setSubtitleDelay', seconds: 11 }), null);
});

test('an added subtitle file is bounded: cue count, times, text and label', () => {
  const cues = [{ start: 1, end: 2, text: 'x'.repeat(900) }];
  const c = checkCommand({ action: 'addSubtitles', label: 'L'.repeat(200), cues });
  assert.ok(c && c.action === 'addSubtitles');
  assert.equal(c.label.length, 80);
  assert.equal(c.cues[0].text.length, 500);
  assert.equal(checkCommand({ action: 'addSubtitles', label: 'a', cues: [{ start: 2, end: 2, text: 'x' }] }), null);
  assert.equal(checkCommand({ action: 'addSubtitles', label: 'a', cues: Array.from({ length: 20001 }, (_, i) => ({ start: i, end: i + 1, text: 'x' })) }), null);
  assert.equal(checkCommand({ action: 'addSubtitles', label: 'a', cues: 'nope' }), null);
});

test('a report from the own video says so; anything else about it is dropped', () => {
  assert.equal(checkState(state({ ownVideo: true }))?.ownVideo, true);
  assert.equal(checkState(state({ ownVideo: 'yes' }))?.ownVideo, undefined);
  assert.equal(checkState(state())?.ownVideo, undefined);
});
