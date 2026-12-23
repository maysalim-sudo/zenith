import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GROUPS, SETTINGS_INDEX, filterSettings } from '../src/lib/settingsIndex.ts';

test('an empty search shows everything', () => {
  assert.equal(filterSettings('').length, SETTINGS_INDEX.length);
});

test('trakt finds the Trakt row', () => {
  assert.ok(filterSettings('trakt').some((e) => e.id === 'trakt'));
});

test('colour and color both find poster colour', () => {
  assert.ok(filterSettings('colour').some((e) => e.id === 'posterColour'));
  assert.ok(filterSettings('color').some((e) => e.id === 'posterColour'));
});

test('accents and case do not matter', () => {
  assert.ok(filterSettings('THÈME').some((e) => e.id === 'theme'));
});

test('specials are findable by "season 0"', () => {
  assert.ok(filterSettings('season 0').some((e) => e.id === 'specials'));
});

test('nothing matches gives nothing', () => {
  assert.deepEqual(filterSettings('zzz'), []);
});

test('Reading has Reader\'s settings, after Player', () => {
  const reading = SETTINGS_INDEX.filter((e) => e.group === 'Reading').map((e) => e.id);
  assert.deepEqual(reading, ['mangaMode', 'pagesDirection', 'adultTitles', 'sources']);
  assert.equal(GROUPS.indexOf('Reading'), GROUPS.indexOf('Player') + 1);
});

test('reading settings are findable by the words people use', () => {
  assert.ok(filterSettings('manhwa').some((e) => e.id === 'mangaMode'));
  assert.ok(filterSettings('right to left').some((e) => e.id === 'pagesDirection'));
  assert.ok(filterSettings('18').some((e) => e.id === 'adultTitles'));
  assert.ok(filterSettings('sites').some((e) => e.id === 'sources'));
  assert.ok(filterSettings('arabic').some((e) => e.id === 'sources'));
});

test('Player and Browse have Streaming\'s settings; the Streaming link is gone', () => {
  const ids = (g: string) => SETTINGS_INDEX.filter((e) => e.group === g).map((e) => e.id);
  assert.deepEqual(ids('Player'), ['autoplayNext', 'subtitleLanguage', 'resume', 'quality', 'gestures']);
  assert.deepEqual(ids('Browse'), ['homeRows', 'hero', 'watchAdultTitles']);
  assert.ok(!SETTINGS_INDEX.some((e) => e.id === ('streaming' as never)));
  assert.deepEqual(GROUPS, ['Look', 'Up Next', 'Library', 'Browse', 'Player', 'Reading', 'Account', 'Privacy']);
});

test('player and browse settings are findable by the words people use', () => {
  for (const [q, id] of [['subtitles', 'subtitleLanguage'], ['1080p', 'quality'], ['autoplay', 'autoplayNext'], ['hero', 'hero'], ['double tap', 'gestures'], ['hentai', 'watchAdultTitles'], ['rows', 'homeRows']] as const) {
    assert.ok(filterSettings(q).some((e) => e.id === id), q);
  }
});
