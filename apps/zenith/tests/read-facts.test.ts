import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseTitle } from '../src/read/sources/madara.ts';
import { parseThemesiaTitle } from '../src/read/sources/themesia.ts';

const page = (site: string) => readFileSync(new URL(`./fixtures/${site}-title.html`, import.meta.url), 'utf8');
const facts = ({ author, status, type }: { author?: string; status?: string; type?: string }) => ({ author, status, type });

test('who made it, whether it goes on, and its kind, from a title’s page', () => {
  assert.deepEqual(facts(parseTitle(page('mangaread'), 'https://www.mangaread.org/manga/x/', 'mangaread')), { author: 'Daul', status: 'Ongoing', type: 'Manhwa' });
  assert.deepEqual(facts(parseTitle(page('manhwatop'), 'https://manhwatop.com/manga/x/', 'manhwatop')), { author: 'Chugong / h-goon', status: 'Ongoing', type: 'Manhwa' });
  // "Updating" is the site's word for not known.
  assert.deepEqual(facts(parseTitle(page('kissmanga'), 'https://kissmanga.in/manga/x/', 'kissmanga')), { author: undefined, status: 'Ongoing', type: 'Manhwa' });
  // Who posted it isn't who made it.
  assert.deepEqual(facts(parseThemesiaTitle(page('ravenscans'), 'https://ravenscans.org/manga/x/', 'ravenscans')), { author: undefined, status: 'Ongoing', type: 'Manhwa' });
});
