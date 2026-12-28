import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { onStored } from '../src/desktop/windows/stored.ts';
import { reloads } from '../src/lib/reloads.ts';

test('every saved thing belongs to a store that reads it again', () => {
  assert.equal(onStored('zenith-guest-library'), 'guest');
  assert.equal(onStored('zenith-session'), 'session');
  assert.equal(onStored('zenith-read:library:guest'), 'library');
  assert.equal(onStored('zenith-read:library:65f0c1'), 'library');
  assert.equal(onStored('zenith-read:progress:65f0c1'), 'progress');
  assert.equal(onStored('zenith-read:outbox:65f0c1'), 'outbox');
  for (const key of ['zenith-prefs', 'zenith-search', 'zenith-last-server', 'zenith-tracker:settings', 'zenith-watch:settings', 'zenith-read:settings', 'zenith-desktop:settings']) assert.equal(onStored(key), 'settings', key);
  assert.equal(onStored('zenith-desktop:tonight:guest'), 'tonight');
});

test('the saved pages are each window’s own, and so is what isn’t Zenith’s', () => {
  assert.equal(onStored('zenith-query-cache'), null);
  assert.equal(onStored('something-else'), null);
});

test('no key saved in the app is forgotten here', () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.tsx?$/.test(f.name) ? [join(dir, f.name)] : []));
  const src = [...files('src'), ...files('../../packages/api/src')].filter((f) => /AsyncStorage/.test(readFileSync(f, 'utf8')));
  const keys = src.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/['"`](zenith-[a-z:-]+)/g)].map((m) => m[1]));
  assert.ok(keys.length >= 9, `only ${keys.length} found`);
  // A name that goes on with a person's id, or with the store's own name.
  const whole = (k: string) => (k === 'zenith-read:' ? 'zenith-read:library:guest' : k.endsWith(':') ? `${k}guest` : k);
  for (const k of keys) if (k !== 'zenith-query-cache') assert.notEqual(onStored(whole(k)), null, k);
});

test('a store reads its saved copy again each time another window saved', async () => {
  let saved = 1;
  let shown = 0;
  const r = reloads(async () => saved, (v) => (shown = v));
  await r.reload();
  assert.equal(shown, 1);
  saved = 2;
  await r.reload();
  assert.equal(shown, 2);
});

test('an older copy never comes back over a change made here meanwhile', async () => {
  let give: (v: string) => void = () => {};
  let shown = 'mine, old';
  const r = reloads(() => new Promise<string>((ok) => (give = ok)), (v) => (shown = v));
  const reading = r.reload();
  shown = 'mine, new';
  r.changed();
  give('theirs, from before');
  await reading;
  assert.equal(shown, 'mine, new');
});

test('of two reads the later one stays, also when it answers first', async () => {
  const gives: ((v: string) => void)[] = [];
  let shown = '';
  const r = reloads(() => new Promise<string>((ok) => gives.push(ok)), (v) => (shown = v));
  const a = r.reload();
  const b = r.reload();
  gives[1]('second');
  gives[0]('first');
  await Promise.all([a, b]);
  assert.equal(shown, 'second');
});

test('a copy that can’t be read leaves things as they are', async () => {
  let shown = 'here';
  const r = reloads(async () => Promise.reject(new Error('gone')), (v: string) => (shown = v));
  await r.reload();
  assert.equal(shown, 'here');
});
