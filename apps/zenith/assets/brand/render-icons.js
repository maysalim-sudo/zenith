// Renders Zenith's icon set from the logo (zenith-logo.svg: 120-unit design, mark centred at 60,60).
// Re-run after changing the logo — sharp is fetched on the fly, not a project dependency:
//   npx -y -p sharp node assets/brand/render-icons.js assets/images
// The desktop app's icons (src-tauri/icons) are made from one of them:
//   npx tauri icon assets/images/desktop-icon.png -o src-tauri/icons
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const OUT = process.argv[2];
const BG = '#07090A';

// The mark alone, scaled by s and centred at (cx, cy).
function mark(s, cx, cy, { ring = '#173533', z = '#4FD1C5', dot = '#FFFFFF', showRing = true } = {}) {
  const t = `translate(${cx - 60 * s} ${cy - 60 * s}) scale(${s})`;
  return `<g transform="${t}">
    ${showRing ? `<circle cx="60" cy="60" r="46" stroke="${ring}" stroke-width="4" fill="none"/>` : ''}
    <path d="M38 38H74L42 82H82" stroke="${z}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <circle cx="86" cy="38" r="6" fill="${dot}"/>
  </g>`;
}

const svg = (size, body, bg) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ''}${body}</svg>`);

async function png(name, size, body, bg) {
  await sharp(svg(size, body, bg)).png().toFile(path.join(OUT, name));
  console.log('wrote', name);
}

(async () => {
  // iOS / store icon: full-bleed square — the OS applies its own rounded mask.
  await png('icon.png', 1024, mark(1024 / 120, 512, 512), BG);
  // Android adaptive: solid background layer + the mark inside the 66/108 safe zone.
  await png('android-icon-background.png', 1024, '', BG);
  await png('android-icon-foreground.png', 1024, mark(6, 512, 512));
  // Android 13 themed icons: one colour; the faint ring is dropped so the Z reads clearly.
  await png('android-icon-monochrome.png', 1024, mark(6, 512, 512, { z: '#FFFFFF', dot: '#FFFFFF', showRing: false }));
  // Splash: the mark on the app background colour set in app.json.
  await png('splash-icon.png', 1024, mark(1024 / 120, 512, 512));
  // The rounded tile as designed: the web page's icon, and the desktop's (see the top of this file).
  const tile = (size) => `<rect width="${size}" height="${size}" rx="${28 * size / 120}" fill="${BG}"/>${mark(size / 120, size / 2, size / 2)}`;
  await png('favicon.png', 196, tile(196));
  await png('desktop-icon.png', 1024, tile(1024));
})();
