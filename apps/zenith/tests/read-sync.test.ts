import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addSaved, removeSaved, setShelf, type SavedTitle } from '../src/read/store/libraryModel.ts';
import { markChapters, setPage, type Progress } from '../src/read/store/progressModel.ts';
import { fromAccount, progressChanges, queue, rebase, titleChanges, withGuest, type Change } from '../src/read/store/syncModel.ts';

const A = 'https://www.mangaread.org/manga/a/';
const B = 'https://www.mangaread.org/manga/b/';
const ref = (url: string) => ({ source: 'mangaread' as const, url, name: url.slice(-2, -1), cover: null, genres: [] });
const ch = (url: string, n: number) => ({ url: `${url}chapter-${n}/`, name: `Chapter ${n}` });

test('titleChanges: added, moved and removed titles', () => {
  const one = addSaved([], ref(A), 10, 1);
  const two = addSaved(one, ref(B), 5, 2);
  assert.deepEqual(titleChanges([], one), [{ kind: 'title', key: A, title: one[0] }]);
  assert.deepEqual(titleChanges(one, two), [{ kind: 'title', key: B, title: two[0] }]);
  const moved = setShelf(two, A, 'completed');
  assert.deepEqual(titleChanges(two, moved), [{ kind: 'title', key: A, title: moved[1] }]);
  assert.deepEqual(titleChanges(moved, removeSaved(moved, B)), [{ kind: 'title', key: B, title: null }]);
  assert.deepEqual(titleChanges(two, two), []);
});

test('progressChanges: a new place, marks, and a removed entry', () => {
  const p1 = setPage({}, A, ch(A, 1), 3, 10, ref(A));
  assert.deepEqual(progressChanges({}, p1), [{ kind: 'progress', key: A, entry: p1[A] }]);
  const p2 = markChapters(p1, A, [ch(A, 1).url], true, 11);
  assert.deepEqual(progressChanges(p1, p2), [{ kind: 'progress', key: A, entry: p2[A] }]);
  const { [A]: _gone, ...p3 } = p2;
  assert.deepEqual(progressChanges(p2, p3), [{ kind: 'progress', key: A, entry: null }]);
});

test('queue keeps one entry per title, the latest winning', () => {
  let outbox: Change[] = [];
  let p: Progress = {};
  for (let page = 0; page < 50; page++) {
    const next = setPage(p, A, ch(A, 1), page, 100 + page, ref(A));
    outbox = queue(outbox, progressChanges(p, next));
    p = next;
  }
  assert.equal(outbox.length, 1);
  assert.equal(outbox[0].kind === 'progress' && outbox[0].entry?.page, 49);
});

test('queue keeps titles and progress for the same URL apart, and a later change moves to the end', () => {
  const t = addSaved([], ref(A), 10, 1);
  let outbox = queue([], titleChanges([], t));
  outbox = queue(outbox, progressChanges({}, setPage({}, A, ch(A, 1), 0, 5)));
  outbox = queue(outbox, titleChanges(t, setShelf(t, A, 'planned')));
  assert.deepEqual(outbox.map((c) => c.kind), ['progress', 'title']);
});

test('rebase lays unsent changes over the account copy', () => {
  const account = { library: addSaved(addSaved([], ref(A), 10, 1), ref(B), 5, 2), progress: setPage({}, A, ch(A, 2), 0, 50, ref(A)) };
  const outbox: Change[] = [
    { kind: 'title', key: B, title: null },
    { kind: 'progress', key: A, entry: setPage({}, A, ch(A, 3), 7, 60, ref(A))[A] },
  ];
  const out = rebase(account, outbox);
  assert.deepEqual(out.library.map((s) => s.url), [A]);
  assert.equal(out.progress[A].chapterName, 'Chapter 3');
  assert.equal(out.progress[A].page, 7);
});

test('rebase adds unsent new titles, newest saved first', () => {
  const account = { library: addSaved([], ref(A), 10, 1), progress: {} };
  const mine = addSaved([], ref(B), 3, 9)[0];
  const out = rebase(account, [{ kind: 'title', key: B, title: mine }]);
  assert.deepEqual(out.library.map((s) => s.url), [B, A]);
});

test('a title removed on another device is gone after the sync (nothing unsent for it)', () => {
  const phone = addSaved(addSaved([], ref(A), 10, 1), ref(B), 5, 2);
  const account = { library: phone.filter((s) => s.url !== B), progress: {} };
  assert.deepEqual(rebase(account, []).library.map((s) => s.url), [A]);
});

test('fromAccount turns the server copy into the phone\'s shapes and drops unknown sites', () => {
  const title: SavedTitle = { ...ref(A), shelf: 'reading', savedAt: 1, knownChapters: 3 };
  const out = fromAccount({
    titles: [title, { ...title, url: B, source: 'gone-site' }],
    progress: [
      { titleUrl: A, chapterUrl: ch(A, 1).url, chapterName: 'Chapter 1', page: 2, readChapters: [], at: 9, title: ref(A) },
      { titleUrl: B, chapterUrl: '', chapterName: '', page: 0, readChapters: [ch(B, 1).url], at: 3 },
    ],
  });
  assert.deepEqual(out.library, [title]);
  assert.deepEqual(Object.keys(out.progress), [A, B]);
  assert.equal(out.progress[A].title?.name, 'a');
  assert.equal(out.progress[B].title, undefined);
});

test('withGuest shows manga not moved yet next to the account\'s, without changing the account\'s shelves', () => {
  const account = { library: [{ ...addSaved([], ref(A), 10, 1)[0], shelf: 'completed' as const }], progress: setPage({}, A, ch(A, 9), 0, 90, ref(A)) };
  const guest = { library: addSaved(addSaved([], ref(A), 10, 5), ref(B), 2, 6), progress: { ...setPage({}, A, ch(A, 1), 0, 10, ref(A)), ...setPage({}, B, ch(B, 4), 2, 70, ref(B)) } };
  const out = withGuest(account, guest);
  assert.deepEqual(out.library.map((s) => [s.url, s.shelf]), [[B, 'reading'], [A, 'completed']]);
  assert.equal(out.progress[A].chapterName, 'Chapter 9');
  assert.equal(out.progress[B].chapterName, 'Chapter 4');
});
