import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncedLine } from '../src/desktop/shell/synced.ts';

const now = Date.parse('2026-12-26T20:12:00');
const ago = (minutes: number) => now - minutes * 60_000;

test('when it last synced', () => {
  assert.equal(syncedLine({ guest: false, offline: false, at: ago(0), now }), 'Synced just now');
  assert.equal(syncedLine({ guest: false, offline: false, at: ago(5), now }), 'Synced 5 min ago');
  assert.equal(syncedLine({ guest: false, offline: false, at: ago(125), now }), 'Synced 2 h ago');
  assert.equal(syncedLine({ guest: false, offline: false, at: ago(60 * 50), now }), 'Synced 2 days ago');
  assert.equal(syncedLine({ guest: false, offline: false, at: ago(60 * 24), now }), 'Synced yesterday');
});

test('a clock set back never gives a time to come', () => {
  assert.equal(syncedLine({ guest: false, offline: false, at: now + 90_000, now }), 'Synced just now');
});

test('nothing loaded yet, offline, and no account', () => {
  assert.equal(syncedLine({ guest: false, offline: false, at: 0, now }), 'Syncing…');
  assert.equal(syncedLine({ guest: false, offline: true, at: ago(5), now }), 'Offline, showing what’s saved');
  assert.equal(syncedLine({ guest: true, offline: false, at: 0, now }), 'Sign in to keep it safe');
});
