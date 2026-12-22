import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, HOME_ROWS, MAX_PINNED, mergeSettings, patchSettings, pinFilter, unpinRow } from '../src/watch/store/settingsModel.ts';

const kd = { type: 'tv' as const, country: 'KR', genre: 18, sort: 'popular' as const };

test('nothing saved gives the defaults', () => {
  assert.deepEqual(mergeSettings(undefined), DEFAULT_SETTINGS);
  assert.deepEqual(mergeSettings(null), DEFAULT_SETTINGS);
});

test('corrupt JSON gives the defaults', () => {
  assert.deepEqual(mergeSettings('{bad'), DEFAULT_SETTINGS);
});

test('a partial player keeps the other player defaults', () => {
  const s = mergeSettings(JSON.stringify({ player: { gestures: false } }));
  assert.equal(s.player.gestures, false);
  assert.equal(s.player.autoplayNext, DEFAULT_SETTINGS.player.autoplayNext);
  assert.equal(s.player.resume, DEFAULT_SETTINGS.player.resume);
});

test('home rows drop unknown ids and append missing known ones', () => {
  const s = mergeSettings({ home: { rows: ['anime', 'nope', 'continue'] } });
  assert.deepEqual(s.home.rows.slice(0, 2), ['anime', 'continue']);
  assert.equal(s.home.rows.length, HOME_ROWS.length);
  assert.ok(!s.home.rows.includes('nope' as never));
});

test('pinning a filter adds a row at the top of Home', () => {
  const p = pinFilter(DEFAULT_SETTINGS, kd, 'a1')!;
  const s = patchSettings(DEFAULT_SETTINGS, p);
  assert.equal(s.home.rows[0], 'pin:a1');
  assert.deepEqual(s.home.pinned, [{ id: 'a1', filter: kd }]);
  assert.equal(pinFilter(s, kd, 'a2'), null, 'the same filter twice is refused');
});

test('pinned rows survive a save and reload, and bad ones are dropped', () => {
  const s = patchSettings(DEFAULT_SETTINGS, pinFilter(DEFAULT_SETTINGS, kd, 'a1')!);
  const back = mergeSettings(JSON.stringify({ ...s, home: { ...s.home, pinned: [...s.home.pinned, { id: 'BAD ID', filter: kd }, { id: 'x', filter: { type: 'nope' } }], rows: [...s.home.rows, 'pin:ghost'] } }));
  assert.deepEqual(back.home.pinned, [{ id: 'a1', filter: kd }]);
  assert.equal(back.home.rows[0], 'pin:a1');
  assert.ok(!back.home.rows.includes('pin:ghost' as never));
});

test('a pinned row missing from the saved order is added back', () => {
  const back = mergeSettings({ home: { rows: ['anime'], pinned: [{ id: 'a1', filter: kd }] } });
  assert.ok(back.home.rows.includes('pin:a1'));
});

test('no more than the limit of pinned rows', () => {
  let s = DEFAULT_SETTINGS;
  for (let i = 0; i < MAX_PINNED; i++) s = patchSettings(s, pinFilter(s, { ...kd, genre: null, country: `A${String.fromCharCode(65 + i)}` }, `p${i}`)!);
  assert.equal(pinFilter(s, kd, 'one-more'), null);
});

test('unpinning removes the row everywhere', () => {
  const s = patchSettings(DEFAULT_SETTINGS, pinFilter(DEFAULT_SETTINGS, kd, 'a1')!);
  const hidden = patchSettings(s, { home: { hidden: [...s.home.hidden, 'pin:a1'] } });
  const out = patchSettings(hidden, unpinRow(hidden, 'a1'));
  assert.deepEqual(out.home.pinned, []);
  assert.ok(!out.home.rows.includes('pin:a1'));
  assert.ok(!out.home.hidden.includes('pin:a1'));
});

test('adult titles are off unless saved on', () => {
  assert.equal(DEFAULT_SETTINGS.adultTitles, false);
  assert.equal(mergeSettings({}).adultTitles, false);
  assert.equal(mergeSettings({ adultTitles: 'yes' }).adultTitles, false);
  assert.equal(mergeSettings({ adultTitles: true }).adultTitles, true);
});

test('video quality defaults to Auto and odd saved values fall back', () => {
  assert.equal(DEFAULT_SETTINGS.player.quality, 'auto');
  assert.equal(mergeSettings({ player: { quality: '720p' } }).player.quality, '720p');
  assert.equal(mergeSettings({ player: { quality: '4k' } }).player.quality, 'auto');
});

test('patching is deep and keeps the rest', () => {
  const s = patchSettings(DEFAULT_SETTINGS, { player: { gestures: false }, home: { hero: 'hidden' } });
  assert.equal(s.player.gestures, false);
  assert.equal(s.player.autoplayNext, DEFAULT_SETTINGS.player.autoplayNext);
  assert.equal(s.home.hero, 'hidden');
  assert.deepEqual(s.home.rows, DEFAULT_SETTINGS.home.rows);
  assert.equal(s.adultTitles, false);
});

test('old saved settings get the new player defaults', () => {
  const p = mergeSettings({ player: { gestures: false } }).player;
  assert.deepEqual(p, { ...DEFAULT_SETTINGS.player, gestures: false });
  assert.equal(p.countdown, 10);
  assert.equal(p.skipSeconds, 10);
  assert.equal(p.skipIntro, true);
  assert.equal(p.remember, true);
  assert.equal(p.remembered, null);
  assert.equal(p.subtitleSize, 'M');
  assert.equal(p.subtitleColour, 'white');
  assert.equal(p.subtitleBox, true);
  assert.equal(p.subtitleRaise, false);
  assert.equal(p.fit, 'fit');
  assert.equal(p.boost, 1);
});

test('odd player values fall back', () => {
  const p = mergeSettings({ player: { countdown: 7, skipSeconds: 'x', boost: 3, remembered: { volume: 2, rate: 9 }, subtitleSize: 'XXL', fit: 'zoom' } }).player;
  assert.equal(p.countdown, 10);
  assert.equal(p.skipSeconds, 10);
  assert.equal(p.boost, 1);
  assert.deepEqual(p.remembered, { volume: 1, rate: 4 });
  assert.equal(p.subtitleSize, 'M');
  assert.equal(p.fit, 'fit');
  assert.equal(mergeSettings({ player: { remembered: 'x' } }).player.remembered, null);
  assert.equal(mergeSettings({ player: { countdown: 0, boost: 1.5 } }).player.countdown, 0);
});
