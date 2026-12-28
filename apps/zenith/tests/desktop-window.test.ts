import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const html = readFileSync(join(root, 'public/index.html'), 'utf8');
const caps = JSON.parse(readFileSync(join(root, 'src-tauri/capabilities/default.json'), 'utf8'));

// The window has no system frame (Zenith draws its own), so a page that fails to start must
// still leave a way to move and close it.
test('the window can be moved and closed before the app has started', () => {
  assert.match(html, /data-tauri-drag-region/);
  assert.match(html, /plugin:window\|close/);
});

test('the page may move, size and close its window', () => {
  for (const p of ['minimize', 'toggle-maximize', 'close', 'start-dragging']) assert.ok(caps.permissions.includes(`core:window:allow-${p}`), p);
});
