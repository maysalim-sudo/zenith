import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DESKTOP_GROUPS, DESKTOP_SETTINGS, GROUPS, SETTINGS_INDEX, desktopIndex, filterSettings } from '../src/lib/settingsIndex.ts';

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
  assert.deepEqual(GROUPS, ['Look', 'Up Next', 'Library', 'Browse', 'Player', 'Reading', 'Account', 'Privacy', 'Updates']);
});

test('player and browse settings are findable by the words people use', () => {
  for (const [q, id] of [['subtitles', 'subtitleLanguage'], ['1080p', 'quality'], ['autoplay', 'autoplayNext'], ['hero', 'hero'], ['double tap', 'gestures'], ['hentai', 'watchAdultTitles'], ['rows', 'homeRows']] as const) {
    assert.ok(filterSettings(q).some((e) => e.id === id), q);
  }
});

const onDesktop = (q: string) => filterSettings(q, desktopIndex()).map((e) => e.id);

test('the desktop has its own settings: poster size, rows, the details pane, two pages', () => {
  assert.deepEqual(DESKTOP_SETTINGS.map((e) => e.id), ['posterSize', 'rowHeight', 'detailsPane', 'twoPages']);
  for (const [q, id] of [['poster size', 'posterSize'], ['compact', 'rowHeight'], ['two pages', 'twoPages'], ['details', 'detailsPane']] as const) assert.ok(onDesktop(q).includes(id), q);
  // The phone knows nothing of them.
  for (const e of DESKTOP_SETTINGS) assert.ok(!SETTINGS_INDEX.some((s) => s.id === e.id), e.id);
});

test('what only the phone has isn’t on the desktop: the big poster, gestures', () => {
  assert.ok(!onDesktop('big poster').includes('hero'));
  assert.ok(!desktopIndex().some((e) => e.id === 'hero' || e.id === 'gestures'));
  // Everything else is.
  for (const e of SETTINGS_INDEX) if (e.id !== 'hero' && e.id !== 'gestures') assert.ok(desktopIndex().some((d) => d.id === e.id), e.id);
});

test('the desktop’s groups, by the names its pages have, and Look in the order of the picture', () => {
  assert.deepEqual(DESKTOP_GROUPS, ['Look', 'Up next', 'Library', 'Discover', 'Player', 'Reading', 'Account', 'Privacy', 'Updates']);
  for (const e of desktopIndex()) assert.ok((DESKTOP_GROUPS as string[]).includes(e.group), e.id);
  assert.deepEqual(desktopIndex().filter((e) => e.group === 'Look').map((e) => e.id), ['theme', 'posterColour', 'glass', 'posterSize', 'rowHeight', 'reduceMotion', 'detailsPane']);
  assert.deepEqual(desktopIndex().filter((e) => e.group === 'Reading').map((e) => e.id), ['mangaMode', 'twoPages', 'pagesDirection', 'adultTitles', 'sources']);
  assert.ok(onDesktop('discover').includes('homeRows'));
  assert.ok(onDesktop('browse').includes('homeRows'));
  assert.equal(new Set(desktopIndex().map((e) => e.id)).size, desktopIndex().length);
});

test('updates are findable by the words people use, on both', () => {
  for (const q of ['update', 'version', 'check for updates', 'newest']) {
    assert.ok(filterSettings(q).some((e) => e.id === 'updates'), q);
    assert.ok(onDesktop(q).includes('updates'), q);
  }
  assert.ok(onDesktop('automatic').includes('autoUpdate'));
});
