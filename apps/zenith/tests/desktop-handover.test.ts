import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// The desktop has screens of its own (src/desktop). No phone screen has a second, stretched layout for it.

const SRC = join(import.meta.dirname, '..', 'src');
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(name) ? [p] : [];
  });
const rel = (p: string) => relative(SRC, p).replaceAll('\\', '/');
const text = (p: string) => readFileSync(p, 'utf8');

/** Shared by both: the player, and the frame round the small dialogs. */
const SHARED = ['components/DesktopDialog.tsx', 'watch/player/PlayerView.tsx', 'watch/player/PlayerSettings.tsx'];

test('only the shared parts ask whether this is the desktop', () => {
  const asking = files(SRC)
    .filter((p) => /\buseDesktop\b/.test(text(p)))
    .map(rel)
    .filter((p) => !p.startsWith('desktop/') && !p.startsWith('app/') && p !== 'ui/desktop.ts' && !SHARED.includes(p));
  assert.deepEqual(asking, []);
});

test('every page leads to a desktop screen, another page or a dialog', () => {
  const left = files(join(SRC, 'app'))
    .filter((p) => !/(^|[\\/])(_layout|\+not-found)\.tsx$/.test(p))
    .filter((p) => !/<DesktopDialog/.test(text(p)) && !/(useDesktop\(\) \?|desktop \?|if \(desktop\) return|if \(!desktop\) return|!desktop \|\|)[^;]*</.test(text(p)))
    .map(rel);
  assert.deepEqual(left, []);
});

test('a page asks once, to choose its screen: no widths of its own for the desktop', () => {
  const styled = files(join(SRC, 'app'))
    .filter((p) => !p.endsWith('_layout.tsx'))
    .filter((p) => /\bdesktop && |\(desktop \? \{|frameWide/.test(text(p)))
    .map(rel);
  assert.deepEqual(styled, []);
});

test('Reduce motion is asked of the theme, which knows the setting, never of the computer alone', () => {
  const asks = files(join(SRC, 'desktop')).filter((p) => text(p).includes('prefers-reduced-motion')).map(rel);
  assert.deepEqual(asks, []);
});
