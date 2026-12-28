import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pictureStore } from '../src/read/features/titles/pictureStore.ts';

const kit = (limit: number) => {
  const closed: string[] = [];
  let loads = 0;
  const store = pictureStore<{ size: number; name: string }>({ limit, open: (b) => `blob:${b.name}`, close: (u) => void closed.push(u) });
  const load = (name: string, size = 10) => async () => (loads++, { name, size });
  return { store, closed, load, loads: () => loads };
};

test('the same picture in two places is fetched once', async () => {
  const k = kit(100);
  const [a, b] = [k.store.hold('a', k.load('a')), k.store.hold('a', k.load('a'))];
  assert.equal(await a.ready, 'blob:a');
  assert.equal(await b.ready, 'blob:a');
  assert.equal(k.loads(), 1);
  assert.equal(k.store.peek('a'), 'blob:a');
});

test('let go of, it stays ready until others need the room', async () => {
  const k = kit(20);
  for (const n of ['a', 'b', 'c']) {
    const h = k.store.hold(n, k.load(n));
    await h.ready;
    h.release();
  }
  // The one unused longest went.
  assert.deepEqual(k.closed, ['blob:a']);
  assert.equal(k.store.peek('a'), null);
  assert.equal(k.store.peek('c'), 'blob:c');
});

test('a picture on screen is never thrown away, however big', async () => {
  const k = kit(5);
  const h = k.store.hold('a', k.load('a', 500));
  await h.ready;
  const other = k.store.hold('b', k.load('b', 500));
  await other.ready;
  other.release();
  assert.deepEqual(k.closed, ['blob:b']);
  h.release();
  // Letting go twice counts once.
  h.release();
  assert.deepEqual(k.closed, ['blob:b', 'blob:a']);
});

test('one that failed is fetched again the next time', async () => {
  const k = kit(100);
  const h = k.store.hold('a', async () => Promise.reject(new Error('no')));
  await assert.rejects(h.ready);
  h.release();
  assert.equal(await k.store.hold('a', k.load('a')).ready, 'blob:a');
});

test('let go of before it came: kept for the next one, within the room there is', async () => {
  const k = kit(5);
  const h = k.store.hold('a', k.load('a', 10));
  h.release();
  await h.ready;
  assert.deepEqual(k.closed, ['blob:a']);
});
