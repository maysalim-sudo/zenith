import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// The all-in-one app arrives as an update to Zenith Tracker: same ID, same storage, no ads.
const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p: string) => readFileSync(join(root, p), 'utf8');
function files(dir: string): string[] {
  return readdirSync(join(root, dir)).flatMap((f) => {
    const p = join(dir, f);
    return statSync(join(root, p)).isDirectory() ? files(p) : [p];
  });
}
const source = files('src').filter((f) => /\.(ts|tsx)$/.test(f));
const allCode = source.map(read).join('\n') + read('../../packages/api/src/store/guest.ts') + read('../../packages/api/src/store/session.ts');

test("Tracker's storage keys are read as they are, so nothing is lost in the update", () => {
  for (const key of ['zenith-session', 'zenith-guest-library', 'zenith-prefs', 'zenith-tracker:settings', 'zenith-query-cache'])
    assert.ok(allCode.includes(`'${key}'`), key);
});

test('it installs over Tracker: same application ID, scheme and name', () => {
  const app = JSON.parse(read('app.json')).expo;
  assert.equal(app.android.package, 'com.salimmay.zenith');
  assert.equal(app.scheme, 'zenith');
  assert.equal(app.name, 'Zenith');
});

test('no ads anywhere: code, packages or config', () => {
  const config = read('app.json') + read('package.json');
  for (const word of ['google-mobile-ads', 'tracking-transparency']) assert.ok(!config.includes(word), word);
  for (const f of source) for (const word of ['AdSlot', 'startAds', '@/ads/']) assert.ok(!read(f).includes(word), `${f}: ${word}`);
});

test('the five tabs, in order', () => {
  const layout = read('src/app/(tabs)/_layout.tsx');
  const names = [...layout.matchAll(/\{ name: '([a-z]+)', title: '([A-Za-z ]+)'/g)].map((m) => `${m[1]}:${m[2]}`);
  assert.deepEqual(names, ['index:Home', 'watch:Watch', 'read:Read', 'find:Search', 'profile:You']);
});

test('Zenith can see its sibling apps (Android 11+ needs them declared)', () => {
  const plugin = read('plugins/withSiblingApps.js');
  for (const scheme of ['zenithstreaming', 'zenithreader']) assert.ok(plugin.includes(`'${scheme}'`), scheme);
  assert.ok(read('app.json').includes('./plugins/withSiblingApps'));
});

test('Zenith can see Zenith Music by its app id (it has no link of its own)', () => {
  const withSiblingApps = require('../plugins/withSiblingApps.js');
  const manifest = { manifest: {} as Record<string, any> };
  const out = withSiblingApps.addQueries(manifest);
  const packages = out.manifest.queries[0].package.map((p: { $: Record<string, string> }) => p.$['android:name']);
  assert.deepEqual(packages, ['app.zenith.music']);
  // Running it twice doesn't add it twice.
  assert.equal(withSiblingApps.addQueries(out).manifest.queries[0].package.length, 1);
});
