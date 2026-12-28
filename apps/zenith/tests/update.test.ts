import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FEED, newer, readPhoneFeed, rowWords, words, type Found, type Phase } from '../src/update/model.ts';
import { createUpdates, type Checked, type Updater } from '../src/update/updates.ts';

const found: Found = { version: '2.1.0', notes: 'Faster search.' };
const root = new URL('../', import.meta.url);
const json = (path: string) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));

// One version for every kind of Zenith.

test('the phone, the desktop and the package carry the same version', () => {
  const { version } = json('package.json');
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(json('app.json').expo.version, version);
  assert.equal(json('src-tauri/tauri.conf.json').version, '../package.json');
});

test('Android’s own number follows from the version, so it always grows', () => {
  const { version, android } = json('app.json').expo;
  const [a, b, c] = version.split('.').map(Number);
  assert.equal(android.versionCode, a * 10000 + b * 100 + c);
});

test('the desktop asks the same place as the phone, and only takes what is signed', () => {
  const { updater } = json('src-tauri/tauri.conf.json').plugins;
  assert.deepEqual(updater.endpoints, [`${FEED}{{target}}.json`]);
  assert.equal(updater.requireSignedVersion, true);
  assert.match(Buffer.from(updater.pubkey, 'base64').toString(), /minisign public key/);
  assert.ok(!updater.dangerousInsecureTransportProtocol && !updater.allowDowngrades);
  assert.ok(FEED.startsWith('https://'));
});

test('newer compares number by number', () => {
  assert.ok(newer('2.0.10', '2.0.9'));
  assert.ok(newer('3.0.0', '2.9.9'));
  assert.ok(!newer('2.0.0', '2.0.0'));
  assert.ok(!newer('1.9.9', '2.0.0'));
  assert.ok(!newer('nonsense', '2.0.0'));
});

test('the phone’s feed: only a newer version, only over https', () => {
  const feed = { version: '2.1.0', notes: 'Faster search.', url: 'https://example.com/z.apk', size: 1234 };
  assert.deepEqual(readPhoneFeed(feed, '2.0.0'), feed);
  assert.equal(readPhoneFeed(feed, '2.1.0'), null);
  assert.throws(() => readPhoneFeed({ ...feed, url: 'http://example.com/z.apk' }, '2.0.0'));
  assert.throws(() => readPhoneFeed({ version: '2.1.0' }, '2.0.0'));
  assert.throws(() => readPhoneFeed('<html>', '2.0.0'));
});

// What Settings says.

const say = (p: Phase, phone = false) => words(p, { version: '2.0.0', phone });

test('Settings says which version this is, and offers one thing to do', () => {
  assert.deepEqual(say({ at: 'idle' }), { line: 'You have Zenith 2.0.0.', button: 'Check for updates', does: 'check' });
  assert.deepEqual(say({ at: 'checking' }), { line: 'Checking…', button: null, does: null });
  assert.equal(say({ at: 'current' }).line, 'Zenith 2.0.0 is the newest version.');
  assert.deepEqual(say({ at: 'found', found }), { line: 'Zenith 2.1.0 is out. Faster search.', button: 'Update', does: 'load' });
  assert.equal(say({ at: 'loading', found, part: 0.456 }).line, 'Downloading Zenith 2.1.0, 45 %');
  assert.equal(say({ at: 'loading', found, part: null }).line, 'Downloading Zenith 2.1.0…');
});

test('on the phone the button is short, so the line beside it has room', () => {
  assert.equal(words({ at: 'idle' }, { version: '2.0.0', phone: true }).button, 'Check');
  assert.equal(words({ at: 'idle' }, { version: '2.0.0', phone: false }).button, 'Check for updates');
});

test('a ready update says when it installs', () => {
  assert.deepEqual(say({ at: 'ready', found, onClose: true }), { line: 'Zenith 2.1.0 is ready. It installs when you close Zenith, or restart now.', button: 'Restart now', does: 'install' });
  assert.equal(say({ at: 'ready', found, onClose: false }).line, 'Zenith 2.1.0 is ready. Zenith restarts to install it.');
  assert.deepEqual(say({ at: 'ready', found, onClose: false }, true), { line: 'Zenith 2.1.0 is ready. Android asks before it installs.', button: 'Install', does: 'install' });
});

test('what failed can be tried again, from where it failed', () => {
  assert.equal(say({ at: 'failed', doing: 'check' }).does, 'check');
  assert.equal(say({ at: 'failed', doing: 'load', found }).does, 'load');
  assert.equal(say({ at: 'failed', doing: 'install', found, onClose: true }).does, 'install');
  assert.equal(say({ at: 'failed', doing: 'load', found }).button, 'Try again');
});

test('the sidebar’s row: only while there is something to say, and never silent about what failed', () => {
  const found = { version: '2.1.0', notes: null };
  for (const p of [{ at: 'off' }, { at: 'idle' }, { at: 'checking' }, { at: 'current' }, { at: 'failed', doing: 'check' }] as const) assert.equal(rowWords(p), null);
  assert.deepEqual(rowWords({ at: 'found', found }), { line: 'Zenith 2.1.0 is out', button: 'Update' });
  assert.deepEqual(rowWords({ at: 'loading', found, part: 0.419 }), { line: 'Downloading 2.1.0, 41 %', button: null });
  assert.deepEqual(rowWords({ at: 'loading', found, part: null }), { line: 'Downloading 2.1.0…', button: null });
  assert.deepEqual(rowWords({ at: 'ready', found, onClose: true }), { line: 'Zenith 2.1.0 is ready', button: 'Restart' });
  assert.deepEqual(rowWords({ at: 'installing', found }), { line: 'Installing 2.1.0…', button: null });
  assert.deepEqual(rowWords({ at: 'failed', doing: 'load', found }), { line: 'Couldn’t download', button: 'Try again' });
  assert.deepEqual(rowWords({ at: 'failed', doing: 'install', found, onClose: true }), { line: 'Couldn’t install', button: 'Try again' });
});

test('a development copy says it doesn’t update', () => {
  assert.deepEqual(say({ at: 'off' }), { line: 'Zenith 2.0.0, a development copy. It doesn’t update itself.', button: null, does: null });
});

// What happens, and when.

function fake(answers: (Checked | Error)[], o: { auto?: boolean; load?: () => Promise<{ onClose: boolean }>; install?: () => Promise<void> } = {}) {
  const did: string[] = [];
  const updater: Updater = {
    check: async () => {
      did.push('check');
      const a = answers.shift() ?? { kind: 'none' };
      if (a instanceof Error) throw a;
      return a;
    },
    load: async (f, onPart) => {
      did.push(`load ${f.version}`);
      onPart(0.5);
      return o.load ? o.load() : { onClose: true };
    },
    install: async () => {
      did.push('install');
      await o.install?.();
    },
  };
  const seen: string[] = [];
  const u = createUpdates(updater, { mayLoad: async () => o.auto ?? true });
  u.subscribe(() => seen.push(u.get().at));
  return { u, did, seen };
}
const isFound = (version = '2.1.0'): Checked => ({ kind: 'found', found: { ...found, version } });

test('by itself: looks, downloads, and stops there', async () => {
  const { u, did, seen } = fake([isFound()]);
  await u.look();
  assert.deepEqual(did, ['check', 'load 2.1.0']);
  assert.deepEqual(u.get(), { at: 'ready', found, onClose: true });
  assert.ok(!seen.includes('checking'), 'looking by itself shows nothing');
});

test('with updating by itself off it only says there is one', async () => {
  const { u, did } = fake([isFound()], { auto: false });
  await u.look();
  assert.deepEqual(did, ['check']);
  assert.equal(u.get().at, 'found');
});

test('looking by itself keeps quiet about a missing connection; asked by hand it says so', async () => {
  const { u } = fake([new Error('offline'), new Error('offline')]);
  await u.look();
  assert.equal(u.get().at, 'idle');
  await u.check();
  assert.deepEqual(u.get(), { at: 'failed', doing: 'check' });
});

test('by hand: checks, then waits for the button', async () => {
  const { u, did } = fake([isFound(), isFound()], { auto: false });
  await u.check();
  assert.equal(u.get().at, 'found');
  await u.load();
  assert.equal(u.get().at, 'ready');
  await u.install();
  assert.deepEqual(did, ['check', 'load 2.1.0', 'install']);
});

test('checking by hand with updating by itself on downloads at once', async () => {
  const { u } = fake([isFound()]);
  await u.check();
  assert.equal(u.get().at, 'ready');
});

test('a download that fails by itself goes back to "is out"; by hand it says so', async () => {
  const load = () => Promise.reject(new Error('cut off'));
  const a = fake([isFound()], { load });
  await a.u.look();
  assert.equal(a.u.get().at, 'found');
  await a.u.load();
  assert.deepEqual(a.u.get(), { at: 'failed', doing: 'load', found });
});

test('two at once are one', async () => {
  const { u, did } = fake([isFound(), isFound()]);
  await Promise.all([u.look(), u.check(), u.look()]);
  assert.deepEqual(did, ['check', 'load 2.1.0']);
});

test('one that is ready stays ready when nothing newer is found, and makes way for a newer one', async () => {
  const { u, did } = fake([isFound(), { kind: 'none' }, new Error('offline'), isFound(), isFound('2.2.0')]);
  await u.look();
  await u.look();
  await u.look();
  await u.look();
  assert.equal(u.get().at, 'ready');
  assert.deepEqual(did.filter((d) => d.startsWith('load')), ['load 2.1.0']);
  await u.look();
  assert.deepEqual(did.filter((d) => d.startsWith('load')), ['load 2.1.0', 'load 2.2.0']);
  assert.equal((u.get() as { found: Found }).found.version, '2.2.0');
});

test('one downloaded before (by another window) is ready at once', async () => {
  const { u, did } = fake([{ kind: 'found', found, ready: { onClose: true } }]);
  await u.check();
  assert.deepEqual(did, ['check']);
  assert.equal(u.get().at, 'ready');
});

test('an install that comes back (Android’s question answered with no) leaves it ready', async () => {
  const { u } = fake([isFound()]);
  await u.look();
  await u.install();
  assert.equal(u.get().at, 'ready');
});

test('an install that fails says so and can be tried again', async () => {
  let ok = false;
  const { u } = fake([isFound()], { install: () => (ok ? Promise.resolve() : Promise.reject(new Error('read-only'))) });
  await u.look();
  await u.install();
  assert.deepEqual(u.get(), { at: 'failed', doing: 'install', found, onClose: true });
  ok = true;
  await u.install();
  assert.equal(u.get().at, 'ready');
});

test('a development copy never looks twice', async () => {
  const { u, did } = fake([{ kind: 'off' }]);
  await u.look();
  await u.look();
  assert.deepEqual(did, ['check']);
  assert.equal(u.get().at, 'off');
});
