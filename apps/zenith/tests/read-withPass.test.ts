import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SiteBlocked } from '../src/read/sources/http.ts';
import { withPass } from '../src/read/sources/withPass.ts';

test('a check is passed once, then the request is tried again', async () => {
  let calls = 0;
  let passes = 0;
  const load = async () => {
    calls++;
    if (calls === 1) throw new SiteBlocked('ravenscans');
    return 'page';
  };
  assert.equal(await withPass('ravenscans', load, async () => (passes++, true)), 'page');
  assert.equal(calls, 2);
  assert.equal(passes, 1);
});

test('a cancelled pass gives back the check', async () => {
  const load = async () => {
    throw new SiteBlocked('mangagg');
  };
  await assert.rejects(withPass('mangagg', load, async () => false), SiteBlocked);
});

test('other errors never ask for a pass', async () => {
  let passes = 0;
  await assert.rejects(withPass('kissmanga', async () => { throw new Error('down'); }, async () => (passes++, true)), /down/);
  assert.equal(passes, 0);
});
