import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finishPass, requestPass } from '../src/read/features/cloudflare/passStore.ts';

test('a site asked twice waits for one pass', { timeout: 2000 }, async () => {
  const a = requestPass('ravenscans');
  const b = requestPass('ravenscans');
  assert.equal(a, b);
  finishPass(true);
  assert.equal(await a, true);
});

test('passes are taken one at a time, in order', { timeout: 2000 }, async () => {
  const first = requestPass('mangagg');
  const second = requestPass('manhwatop');
  finishPass(false);
  assert.equal(await first, false);
  finishPass(true);
  assert.equal(await second, true);
});
