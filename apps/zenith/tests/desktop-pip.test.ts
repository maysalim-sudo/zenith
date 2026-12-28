import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fullPath, pipPath, secondsNow } from '../src/desktop/windows/pipPath.ts';

test('the small window opens at the episode and second you were at', () => {
  assert.equal(pipPath({ type: 'tv', id: 95396, season: 2, episode: 7, seconds: 1334 }), '/play/tv/95396?season=2&episode=7&at=1334&pip=1');
});

test('a film has no season', () => {
  assert.equal(pipPath({ type: 'movie', id: 550, season: 1, episode: 1, seconds: 60 }), '/play/movie/550?at=60&pip=1');
});

test('seconds are whole and never below zero', () => {
  assert.match(pipPath({ type: 'movie', id: 550, seconds: 12.9 }), /at=12&/);
  assert.match(pipPath({ type: 'movie', id: 550, seconds: -3 }), /at=0&/);
  assert.match(pipPath({ type: 'movie', id: 550, seconds: NaN }), /at=0&/);
});

test('an evening goes on in the small window', () => {
  assert.equal(pipPath({ type: 'tv', id: 95396, season: 2, episode: 7, seconds: 5, tonight: true }), '/play/tv/95396?season=2&episode=7&from=tonight&at=5&pip=1');
});

test('it knows the window it came from, and comes back at the same second', () => {
  const path = pipPath({ type: 'tv', id: 1, season: 1, episode: 2, seconds: 90, tonight: true }, 'title-3');
  assert.equal(path, '/play/tv/1?season=1&episode=2&from=tonight&at=90&pip=1&by=title-3');
  assert.equal(fullPath(path), '/play/tv/1?season=1&episode=2&from=tonight&at=90');
});

test('sent to the small window before it has started, a video keeps the place it was going to', () => {
  // Just loaded, on its way to 5:00.
  assert.equal(secondsNow({ time: 0, asked: 300 }), 300);
  assert.equal(secondsNow({ time: undefined, asked: 300 }), 300);
  assert.equal(secondsNow({ time: 301, asked: 300 }), 301);
  // Nothing asked: the saved place is found again there.
  assert.equal(secondsNow({ time: 2, asked: undefined }), undefined);
  assert.equal(pipPath({ type: 'movie', id: 550, seconds: undefined }), '/play/movie/550?pip=1');
  assert.equal(fullPath('/play/movie/550?pip=1'), '/play/movie/550');
});
