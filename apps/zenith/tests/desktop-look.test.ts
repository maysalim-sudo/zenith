import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDesktopLayout } from '../src/ui/desktopRule.ts';
import { contrast } from '../src/ui/theme/contrast.ts';
import { desk } from '../src/ui/theme/desktop.ts';
import { THEME_NAMES, THEMES } from '../src/ui/theme/themes.ts';

test('the desktop app is always desktop; a browser from 900; a phone never', () => {
  assert.equal(isDesktopLayout({ web: true, app: true, width: 480 }), true);
  assert.equal(isDesktopLayout({ web: true, app: false, width: 899 }), false);
  assert.equal(isDesktopLayout({ web: true, app: false, width: 900 }), true);
  assert.equal(isDesktopLayout({ web: false, app: false, width: 1400 }), false);
});

for (const name of THEME_NAMES) {
  test(`${name}: desktop greys are readable`, () => {
    const p = THEMES[name];
    for (const back of [p.page, p.surface1, p.surface2])
      for (const ink of [p.text, desk.text2, desk.text3]) assert.ok(contrast(ink, back) >= 4.5, `${ink} on ${back}: ${contrast(ink, back).toFixed(2)}`);
  });
}

for (const name of THEME_NAMES) {
  test(`${name}: menus are readable`, () => {
    const back = THEMES[name].surface3;
    for (const ink of [THEMES[name].text, desk.text2, desk.danger]) assert.ok(contrast(ink, back) >= 4.5, `${ink} on ${back}: ${contrast(ink, back).toFixed(2)}`);
  });
}

test('the main button: ink on white', () => {
  assert.ok(contrast(desk.ink, desk.onInk) >= 4.5);
});
