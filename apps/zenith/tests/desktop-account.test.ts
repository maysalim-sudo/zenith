import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountMenu } from '../src/desktop/shell/accountMenu.ts';

const ids = (o: Parameters<typeof accountMenu>[0]) => accountMenu(o).map((i) => i.id);

test('signed in: the account, a sync, Trakt, Settings, and the way out', () => {
  assert.deepEqual(ids({ user: true, offline: false }), ['account', 'sync', 'trakt', 'settings', 'signOut']);
});

test('signed out: the way in and Settings, nothing that needs an account', () => {
  assert.deepEqual(ids({ user: false, offline: false }), ['signIn', 'settings']);
});

test('offline: nothing that needs the server can be picked, and it’s still there to read', () => {
  const off = accountMenu({ user: true, offline: true }).filter((i) => i.disabled).map((i) => i.id);
  assert.deepEqual(off, ['sync']);
  assert.ok(accountMenu({ user: false, offline: true }).find((i) => i.id === 'signIn')!.disabled);
});
