import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crashDetails } from '../src/lib/boot.ts';

test('crash details carry the message, place, time and a short stack', () => {
  const stack = Array.from({ length: 30 }, (_, i) => `at f${i}`).join('\n');
  const d = crashDetails({ message: 'boom', stack }, 'web', new Date('2026-12-23T10:00:00Z'));
  assert.match(d, /boom/);
  assert.match(d, /2026-12-23T10:00:00.000Z · web/);
  assert.match(d, /at f11/);
  assert.doesNotMatch(d, /at f12/);
  assert.match(crashDetails(null, 'android', new Date(0)), /Unknown error/);
});
