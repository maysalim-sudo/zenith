import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSearch } from '../src/read/sources/madara.ts';
import { getChapters } from '../src/read/sources/index.ts';

const li = (n: number) => `<li class="wp-manga-chapter"><a href="https://site.test/manga/x/chapter-${n}/">Chapter ${n}</a></li>`;

test('newer Madara result grids (ArHentai) are read too', () => {
  const r = parseSearch(readFileSync(new URL('./fixtures/arhentai-browse.html', import.meta.url), 'utf8'), 'https://arhentai.net', 'arbxcomix');
  assert.ok(r.length > 5, String(r.length));
  assert.ok(r.every((x) => x.url.startsWith('https://arhentai.net/') && x.name), JSON.stringify(r[0]));
  assert.equal(new Set(r.map((x) => x.url)).size, r.length, 'each title once');
});

test('chapters on the title page are used when the chapter address fails (older Madara sites)', async () => {
  const fetcher = async (_s: string, url: string, opts?: { method?: string }) => {
    if (opts?.method === 'POST') throw new Error('hizomanga answered 404');
    return `<ul>${li(2)}${li(1)}</ul>`;
  };
  const list = await getChapters({ source: 'sparkmanga', url: 'https://site.test/manga/x/' }, fetcher);
  assert.deepEqual(list.map((c) => c.name), ['Chapter 2', 'Chapter 1']);
});

test("older Madara sites are asked through admin-ajax with the title's number (Niji)", async () => {
  const asked: { url: string; body?: string }[] = [];
  const fetcher = async (_s: string, url: string, opts?: { method?: string; body?: string }) => {
    asked.push({ url, body: opts?.body });
    if (url.endsWith('/ajax/chapters/')) return '';
    if (url.endsWith('admin-ajax.php')) return `<ul>${li(3)}${li(2)}${li(1)}</ul>`;
    return '<div id="manga-chapters-holder" data-id="4938"></div>';
  };
  const list = await getChapters({ source: 'niji', url: 'https://niji-translations.com/manga/x/' }, fetcher);
  assert.equal(list.length, 3);
  const call = asked.find((a) => a.url.endsWith('admin-ajax.php'));
  assert.equal(call?.url, 'https://niji-translations.com/wp-admin/admin-ajax.php');
  assert.equal(call?.body, 'action=manga_get_chapters&manga=4938');
});

test('locked chapters that link to "#" are skipped', async () => {
  const { parseChapters } = await import('../src/read/sources/madara.ts');
  const html = `<ul><li class="wp-manga-chapter"><a href="#">Chapter 9 (locked)</a></li>${li(1)}</ul>`;
  assert.deepEqual(parseChapters(html, 'https://site.test').map((c) => c.name), ['Chapter 1']);
});
