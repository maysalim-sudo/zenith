import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chapterPageCount } from '../src/read/sources/madara.ts';
import { getChapters } from '../src/read/sources/index.ts';

const page = (id: string) => readFileSync(new URL(`./fixtures/${id}-chapters.html`, import.meta.url), 'utf8');
const li = (n: number) => `<li class="wp-manga-chapter"><a href="https://mangagg.com/manga/x/chapter-${n}/">Chapter ${n}</a></li>`;
const listPage = (nums: number[], pages: number) =>
  `<ul>${nums.map(li).join('')}</ul>` +
  (pages > 1 ? `<div class="pagination">${Array.from({ length: pages }, (_, i) => `<span class="page"><a href="/?t=${i + 1}" data-page="${i + 1}">${i + 1}</a></span>`).join('')}</div>` : '');

test('a chapter list split into pages says how many pages it has', () => {
  assert.equal(chapterPageCount(page('mangagg')), 14);
});

test('a chapter list on one page has one page', () => {
  assert.equal(chapterPageCount(page('mangaread')), 1);
  assert.equal(chapterPageCount(page('manhwatop')), 1);
});

test('every page of a split chapter list is read, newest first, down to chapter 1', async () => {
  const asked: string[] = [];
  const fetcher = async (_s: string, url: string) => {
    asked.push(url);
    const t = Number(new URL(url).searchParams.get('t') ?? '1');
    const nums = t === 1 ? [6, 5] : t === 2 ? [4, 3] : [2, 1];
    return listPage(nums, 3);
  };
  const list = await getChapters({ source: 'mangagg', url: 'https://mangagg.com/manga/x/' }, fetcher);
  assert.deepEqual(list.map((c) => c.name), ['Chapter 6', 'Chapter 5', 'Chapter 4', 'Chapter 3', 'Chapter 2', 'Chapter 1']);
  assert.ok(asked.includes('https://mangagg.com/manga/x/ajax/chapters/?t=2'), asked.join('\n'));
});

test('a chapter on two pages shows once', async () => {
  const fetcher = async (_s: string, url: string) => (url.includes('t=2') ? listPage([3, 2, 1], 2) : listPage([4, 3], 2));
  const list = await getChapters({ source: 'mangagg', url: 'https://mangagg.com/manga/x/' }, fetcher);
  assert.deepEqual(list.map((c) => c.name), ['Chapter 4', 'Chapter 3', 'Chapter 2', 'Chapter 1']);
});
