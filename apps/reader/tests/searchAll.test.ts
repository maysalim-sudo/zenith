import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SiteBlocked } from '../src/sources/http.ts';
import { searchAll, type SiteResult } from '../src/sources/index.ts';
import type { SourceId, TitleRef } from '../src/sources/types.ts';

const ref = (source: SourceId, genres: string[] = []): TitleRef => ({ source, url: `https://${source}.test/t/`, name: `A title on ${source}`, cover: null, genres });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function collect(it: AsyncIterable<SiteResult>) {
  const out: SiteResult[] = [];
  for await (const r of it) out.push(r);
  return out;
}

test("one failing source doesn't hide the others", async () => {
  const fetcher = async (source: SourceId) => {
    if (source === 'mangagg') throw new Error('down');
    if (source === 'ravenscans') throw new SiteBlocked('ravenscans');
    return [ref(source)];
  };
  const all = await collect(searchAll('solo', false, fetcher));
  assert.equal(all.length, 5);
  const by = Object.fromEntries(all.map((r) => [r.source, r]));
  assert.equal(by.mangagg.status, 'failed');
  assert.equal(by.ravenscans.status, 'blocked');
  for (const s of ['kissmanga', 'manhwatop', 'mangaread'] as const) {
    assert.equal(by[s].status, 'ok');
    assert.equal(by[s].results.length, 1);
  }
});

test('results arrive as each site finishes', async () => {
  const fetcher = async (source: SourceId) => {
    await wait(source === 'mangaread' ? 10 : 50);
    return [ref(source)];
  };
  const all = await collect(searchAll('solo', false, fetcher));
  assert.equal(all[0].source, 'mangaread');
});

test('adult results are hidden when the switch is off', async () => {
  const fetcher = async (source: SourceId) => [ref(source, ['Smut']), ref(source, ['Action'])];
  const off = await collect(searchAll('solo', false, fetcher));
  assert.ok(off.every((r) => r.results.length === 1));
  const on = await collect(searchAll('solo', true, fetcher));
  assert.ok(on.every((r) => r.results.length === 2));
});

test('a Cloudflare check is recognised from its answer', async () => {
  const { isChallenge } = await import('../src/sources/http.ts');
  assert.equal(isChallenge(403, 'challenge', ''), true);
  assert.equal(isChallenge(503, null, '<title>Just a moment...</title>'), true);
  assert.equal(isChallenge(200, null, '<html>manga</html>'), false);
});
