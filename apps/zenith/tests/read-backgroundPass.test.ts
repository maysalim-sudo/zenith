import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backgroundPass, currentBackground, finishBackground, passStatus, resetBackground } from '../src/read/features/cloudflare/backgroundPass.ts';

test('a blocked site is passed in the background, one site at a time', async () => {
  resetBackground();
  const a = backgroundPass('ravenscans');
  const b = backgroundPass('kissmanga');
  assert.equal(currentBackground(), 'ravenscans');
  assert.equal(passStatus('ravenscans'), 'passing');
  assert.equal(passStatus('kissmanga'), 'passing', 'waiting its turn');
  finishBackground(true);
  assert.equal(await a, true);
  assert.equal(passStatus('ravenscans'), 'open');
  assert.equal(currentBackground(), 'kissmanga');
  finishBackground(false);
  assert.equal(await b, false);
  assert.equal(passStatus('kissmanga'), 'needs-you', 'a box to tick: Salim decides');
  assert.equal(currentBackground(), null);
});

test('asking again for a site already being passed waits for the same pass', async () => {
  resetBackground();
  const a = backgroundPass('ravenscans');
  const b = backgroundPass('ravenscans');
  assert.equal(a, b);
  finishBackground(true);
  assert.equal(await b, true);
});

test('a site that needs a tick is not tried in the background again until asked by hand', async () => {
  resetBackground();
  const a = backgroundPass('ravenscans');
  finishBackground(false);
  await a;
  assert.equal(await backgroundPass('ravenscans'), false, 'no hidden retry loop');
  assert.equal(currentBackground(), null);
});
