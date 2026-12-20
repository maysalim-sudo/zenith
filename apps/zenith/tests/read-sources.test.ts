import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_READING_SETTINGS, mergeReadingSettings } from '../src/read/store/settingsModel.ts';
import { SITES, siteOf, enabledSites } from '../src/read/sources/sites.ts';
import { canShow } from '../src/read/sources/safety.ts';
import { DEFAULT_QUERY, isFiltered } from '../src/read/sources/filters.ts';

test('your five sites start switched on; new ones start off', () => {
  assert.deepEqual(DEFAULT_READING_SETTINGS.sources, ['ravenscans', 'kissmanga', 'mangagg', 'manhwatop', 'mangaread']);
  assert.ok(SITES.length > 5);
});

test('every site has a language', () => {
  for (const s of SITES) assert.ok(['en', 'ar'].includes(s.lang), s.id);
  assert.equal(siteOf('sparkmanga').lang, 'ar');
});

test('saved sources keep only sites that exist, and never none', () => {
  assert.deepEqual(mergeReadingSettings({ sources: ['sparkmanga', 'nope', 'kissmanga'] }).sources, ['sparkmanga', 'kissmanga']);
  assert.deepEqual(mergeReadingSettings({ sources: [] }).sources, DEFAULT_READING_SETTINGS.sources);
  assert.deepEqual(mergeReadingSettings({}).sources, DEFAULT_READING_SETTINGS.sources);
});

test('adult sites are left out while Adult titles is off', () => {
  const on = ['kissmanga', 'arbxcomix', 'sparkmanga'] as const;
  assert.deepEqual(enabledSites([...on], false).map((s) => s.id), ['kissmanga', 'sparkmanga']);
  assert.deepEqual(enabledSites([...on], true).map((s) => s.id), ['kissmanga', 'sparkmanga', 'arbxcomix'], 'in list order');
});

test("an adult site's titles never show with the switch off, whatever their genres", () => {
  const t = { source: 'arbxcomix' as const, genres: ['Romance'] };
  assert.equal(canShow(t, false), false);
  assert.equal(canShow(t, true), true);
  assert.equal(canShow({ ...t, genres: ['Lolicon'] }, true), false, 'blocked stays blocked');
});

test('a search over your switched-on sites is not a filter', () => {
  const mine = ['kissmanga', 'mangagg'] as const;
  assert.equal(isFiltered({ ...DEFAULT_QUERY, sites: [...mine] }, [...mine]), false);
  assert.equal(isFiltered({ ...DEFAULT_QUERY, sites: ['kissmanga'] }, [...mine]), true);
});
