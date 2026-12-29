import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const at = (p: string) => new URL(`../src-tauri/${p}`, import.meta.url);
const { bundle } = JSON.parse(readFileSync(at('tauri.conf.json'), 'utf8'));

test("the Windows installer has Zenith's own icon, pictures and words", () => {
  const { nsis } = bundle.windows;
  for (const file of [nsis.installerIcon, nsis.uninstallerIcon, nsis.sidebarImage, nsis.headerImage, nsis.installerHooks, nsis.customLanguageFiles.English]) assert.ok(existsSync(at(file)), file);
  // Tauri puts a byte order mark in front of the words itself; the installer can't be built with two.
  assert.notEqual(readFileSync(at(nsis.customLanguageFiles.English))[0], 0xef);
  // Without a copyright line the installer shows its maker's name, "Nullsoft Install System".
  assert.match(bundle.copyright, /Zenith/);
  assert.equal(bundle.publisher, 'Zenith');
});

test('its pictures are plain 24-bit bitmaps, twice the size they are shown at', () => {
  const size = (file: string) => {
    const b = readFileSync(at(file));
    return [b.toString('latin1', 0, 2), b.readInt32LE(18), b.readInt32LE(22), b.readUInt16LE(28)];
  };
  assert.deepEqual(size('installer/sidebar.bmp'), ['BM', 328, 628, 24]);
  assert.deepEqual(size('installer/header.bmp'), ['BM', 300, 114, 24]);
});
