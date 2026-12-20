// Manga library and reading progress on the account, against an in-memory MongoDB.
const test = require('node:test');
const assert = require('node:assert/strict');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongo;
let server;
let base;

test.before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongo.getUri();
  process.env.JWT_SECRET = 'test-secret';
  process.env.TMDB_API_KEY = 'unused';
  const app = require('../src/app');
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://localhost:${server.address().port}/api`;
});

test.after(async () => {
  server?.close();
  await require('mongoose').disconnect();
  await mongo?.stop();
});

async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

let n = 0;
async function user() {
  n++;
  const reg = await call('POST', '/auth/register', { username: `reader${n}`, email: `r${n}@example.com`, password: 'longenough' });
  assert.equal(reg.status, 201);
  return reg.body.token;
}

const URL_A = 'https://example.com/manga/solo';
const URL_B = 'https://example.com/manga/tower';
const ref = (url = URL_A, extra = {}) => ({ source: 'mangadex', url, name: `Title ${url.slice(-5)}`, cover: null, genres: ['Action'], ...extra });
const title = (url = URL_A, extra = {}) => ({ ...ref(url), shelf: 'reading', savedAt: 1000, knownChapters: 10, ...extra });
const place = (titleUrl = URL_A, extra = {}) => ({
  titleUrl,
  chapterUrl: `${titleUrl}/ch-3`,
  chapterName: 'Chapter 3',
  page: 4,
  readChapters: [`${titleUrl}/ch-1`, `${titleUrl}/ch-2`],
  at: 5000,
  title: ref(titleUrl),
  ...extra,
});
const plain = (doc) => {
  const { _id, userId, __v, createdAt, updatedAt, ...rest } = doc;
  return rest;
};

test('needs sign-in', async () => {
  const res = await call('GET', '/manga');
  assert.equal(res.status, 401);
});

test('save, move to a shelf and remove a title', async () => {
  const token = await user();
  assert.equal((await call('PUT', '/manga/titles', title(), token)).status, 200);
  await call('PUT', '/manga/titles', title(URL_A, { shelf: 'completed' }), token);
  let all = await call('GET', '/manga', null, token);
  assert.equal(all.body.titles.length, 1);
  assert.deepEqual(plain(all.body.titles[0]), title(URL_A, { shelf: 'completed' }));

  const del = await call('DELETE', `/manga/titles?url=${encodeURIComponent(URL_A)}`, null, token);
  assert.equal(del.status, 200);
  all = await call('GET', '/manga', null, token);
  assert.equal(all.body.titles.length, 0);
});

test('titles come newest saved first', async () => {
  const token = await user();
  await call('PUT', '/manga/titles', title(URL_A, { savedAt: 1 }), token);
  await call('PUT', '/manga/titles', title(URL_B, { savedAt: 2 }), token);
  const all = await call('GET', '/manga', null, token);
  assert.deepEqual(all.body.titles.map((t) => t.url), [URL_B, URL_A]);
});

test('saving progress keeps the newest and lets chapters be unmarked', async () => {
  const token = await user();
  await call('PUT', '/manga/progress', place(), token);
  // An older save from a slow device doesn't move you back.
  const old = await call('PUT', '/manga/progress', place(URL_A, { chapterUrl: `${URL_A}/ch-1`, chapterName: 'Chapter 1', at: 4000 }), token);
  assert.equal(old.status, 200);
  assert.equal(old.body.progress.chapterName, 'Chapter 3');

  await call('PUT', '/manga/progress', place(URL_A, { readChapters: [`${URL_A}/ch-1`], at: 6000 }), token);
  const all = await call('GET', '/manga', null, token);
  assert.equal(all.body.progress.length, 1);
  assert.deepEqual(plain(all.body.progress[0]), place(URL_A, { readChapters: [`${URL_A}/ch-1`], at: 6000 }));

  await call('DELETE', `/manga/progress?titleUrl=${encodeURIComponent(URL_A)}`, null, token);
  assert.equal((await call('GET', '/manga', null, token)).body.progress.length, 0);
});

test('progress for a title that is not saved is kept', async () => {
  const token = await user();
  await call('PUT', '/manga/progress', place(URL_B), token);
  const all = await call('GET', '/manga', null, token);
  assert.equal(all.body.titles.length, 0);
  assert.equal(all.body.progress[0].titleUrl, URL_B);
  assert.equal(all.body.progress[0].title.name, ref(URL_B).name);
});

test('marked chapters of a title not started yet (no chapter) are kept', async () => {
  const token = await user();
  const marks = { titleUrl: URL_A, chapterUrl: '', chapterName: '', page: 0, readChapters: [`${URL_A}/ch-1`], at: 10 };
  assert.equal((await call('PUT', '/manga/progress', marks, token)).status, 200);
  const all = await call('GET', '/manga', null, token);
  assert.deepEqual(plain(all.body.progress[0]), marks);
});

test('import into an empty account brings everything', async () => {
  const token = await user();
  const res = await call('POST', '/manga/import', { titles: [title(), title(URL_B)], progress: [place(), place(URL_B)] }, token);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { titles: 2, progress: 2 });
  const all = await call('GET', '/manga', null, token);
  assert.equal(all.body.titles.length, 2);
  assert.equal(all.body.progress.length, 2);
});

test('importing twice is the same as once', async () => {
  const token = await user();
  const data = { titles: [title(), title(URL_B)], progress: [place()] };
  await call('POST', '/manga/import', data, token);
  const once = (await call('GET', '/manga', null, token)).body;
  const again = await call('POST', '/manga/import', data, token);
  assert.deepEqual(again.body, { titles: 0, progress: 1 });
  const twice = (await call('GET', '/manga', null, token)).body;
  assert.deepEqual(twice.titles.map(plain), once.titles.map(plain));
  assert.deepEqual(twice.progress.map(plain), once.progress.map(plain));
});

test('import merges with what the account has', async () => {
  const token = await user();
  await call('PUT', '/manga/titles', title(URL_A, { shelf: 'completed', savedAt: 2000, knownChapters: 5 }), token);
  await call('PUT', '/manga/progress', place(URL_A, { readChapters: [`${URL_A}/ch-9`], at: 9000, chapterName: 'Chapter 10' }), token);

  await call('POST', '/manga/import', { titles: [title(URL_A, { shelf: 'reading', savedAt: 1000, knownChapters: 12 })], progress: [place()] }, token);
  const all = (await call('GET', '/manga', null, token)).body;
  // The account's shelf and save date stay; the larger chapter count wins.
  assert.deepEqual(plain(all.titles[0]), title(URL_A, { shelf: 'completed', savedAt: 2000, knownChapters: 12 }));
  // The newer place stays; read chapters from both.
  assert.equal(all.progress[0].chapterName, 'Chapter 10');
  assert.equal(all.progress[0].at, 9000);
  assert.deepEqual([...all.progress[0].readChapters].sort(), [`${URL_A}/ch-1`, `${URL_A}/ch-2`, `${URL_A}/ch-9`]);
});

test('import takes the newer place from the phone', async () => {
  const token = await user();
  await call('PUT', '/manga/progress', place(URL_A, { at: 100, chapterName: 'Chapter 1', readChapters: [] }), token);
  await call('POST', '/manga/import', { titles: [], progress: [place()] }, token);
  const p = (await call('GET', '/manga', null, token)).body.progress[0];
  assert.equal(p.chapterName, 'Chapter 3');
  assert.equal(p.at, 5000);
});

test('one user never sees or changes another\'s manga', async () => {
  const me = await user();
  const other = await user();
  await call('POST', '/manga/import', { titles: [title()], progress: [place()] }, me);
  assert.deepEqual((await call('GET', '/manga', null, other)).body, { titles: [], progress: [] });
  await call('DELETE', `/manga/titles?url=${encodeURIComponent(URL_A)}`, null, other);
  await call('DELETE', `/manga/progress?titleUrl=${encodeURIComponent(URL_A)}`, null, other);
  const mine = (await call('GET', '/manga', null, me)).body;
  assert.equal(mine.titles.length, 1);
  assert.equal(mine.progress.length, 1);
});

test('bad input gets a clear 400', async () => {
  const token = await user();
  const bad = [
    ['PUT', '/manga/titles', title(URL_A, { shelf: 'favourites' })],
    ['PUT', '/manga/titles', title('javascript:alert(1)')],
    ['PUT', '/manga/progress', place(URL_A, { page: -1 })],
    ['POST', '/manga/import', { titles: Array.from({ length: 101 }, (_, i) => title(`${URL_A}-${i}`)), progress: [] }],
    ['POST', '/manga/import', { titles: [title()] }],
  ];
  for (const [method, path, body] of bad) {
    const res = await call(method, path, body, token);
    assert.equal(res.status, 400, `${method} ${path} ${JSON.stringify(res.body).slice(0, 120)}`);
    assert.ok(res.body.message);
  }
});

test('deleting the account deletes its manga', async () => {
  const token = await user();
  await call('POST', '/manga/import', { titles: [title()], progress: [place()] }, token);
  const del = await call('DELETE', '/auth/me', { password: 'longenough' }, token);
  assert.equal(del.status, 200, JSON.stringify(del.body));
  const me = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).userId;
  assert.equal(await require('../src/models/MangaTitle').countDocuments({ userId: me }), 0);
  assert.equal(await require('../src/models/MangaProgress').countDocuments({ userId: me }), 0);
});
