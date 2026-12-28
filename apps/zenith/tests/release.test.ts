import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apkIs, feeds, isNext, withVersion } from '../scripts/release-lib.mjs';
import { readPhoneFeed } from '../src/update/model.ts';

const URL_OF = (name: string) => `https://example.com/v/${name}`;

test('a new version goes into every file that has one', () => {
  const next = withVersion(
    { pkg: { name: 'zenith', version: '2.0.0' }, lock: { version: '2.0.0', packages: { '': { version: '2.0.0' }, 'node_modules/x': { version: '1.0.0' } } }, app: { expo: { version: '2.0.0', android: { versionCode: 20000, package: 'p' } } } },
    '2.1.3'
  );
  assert.equal(next.pkg.version, '2.1.3');
  assert.equal(next.lock.version, '2.1.3');
  assert.equal(next.lock.packages[''].version, '2.1.3');
  assert.equal(next.lock.packages['node_modules/x'].version, '1.0.0');
  assert.deepEqual(next.app.expo, { version: '2.1.3', android: { versionCode: 20103, package: 'p' } });
});

test('only a later version, and one Android can count', () => {
  assert.ok(isNext('2.0.1', '2.0.0'));
  assert.ok(!isNext('2.0.0', '2.0.0') && !isNext('1.9.0', '2.0.0'));
  assert.ok(!isNext('2.0.100', '2.0.0') && !isNext('2.1', '2.0.0') && !isNext('v2.1.0', '2.0.0'));
});

test('an Android build left over from before is not taken for this version', () => {
  const built = (versionName: string, versionCode: number) => ({ elements: [{ versionName, versionCode }] });
  assert.ok(apkIs(built('2.0.0', 20000), '2.0.0'));
  assert.ok(!apkIs(built('2.0.0', 1), '2.0.0')); // before versions were counted
  assert.ok(!apkIs(built('1.9.0', 10900), '2.0.0'));
  assert.ok(!apkIs(null, '2.0.0'));
});

test('each kind of Zenith gets its own feed, only for the files that are there', () => {
  const files = [
    { name: 'Zenith_2.1.0_x64-setup.exe', size: 5, signature: 'win' },
    { name: 'zenith-2.1.0.apk', size: 1234 },
  ];
  const f = feeds({ version: '2.1.0', notes: 'Faster.', date: '2026-12-28T20:00:00.000Z', files, urlOf: URL_OF });
  assert.deepEqual(Object.keys(f).sort(), ['android.json', 'windows.json']);
  assert.deepEqual(f['windows.json'], {
    version: '2.1.0',
    notes: 'Faster.',
    pub_date: '2026-12-28T20:00:00.000Z',
    platforms: { 'windows-x86_64': { signature: 'win', url: URL_OF('Zenith_2.1.0_x64-setup.exe') } },
  });
  assert.equal(readPhoneFeed(f['android.json'], '2.0.0')?.size, 1234);
});

test('Linux: the AppImage and the .deb each update with their own kind', () => {
  const files = [
    { name: 'Zenith_2.1.0_amd64.AppImage', size: 5, signature: 'app' },
    { name: 'Zenith_2.1.0_amd64.deb', size: 5, signature: 'deb' },
  ];
  const f = feeds({ version: '2.1.0', notes: '', date: 'd', files, urlOf: URL_OF });
  assert.deepEqual(Object.keys(f['linux.json'].platforms).sort(), ['linux-x86_64-appimage', 'linux-x86_64-deb']);
});

test('a desktop file without its signature, or of another version, stops the release', () => {
  const go = (files: { name: string; size: number; signature?: string }[]) => () => feeds({ version: '2.1.0', notes: '', date: 'd', files, urlOf: URL_OF });
  assert.throws(go([{ name: 'Zenith_2.1.0_x64-setup.exe', size: 5 }]), /signature/);
  assert.throws(go([{ name: 'Zenith_2.0.0_x64-setup.exe', size: 5, signature: 's' }]), /2\.0\.0/);
  assert.throws(go([]), /nothing/i);
});
