// What a release is made of. No files and no network here, so tests run it; release.mjs does the work.

const parts = (v) => (/^\d+\.\d{1,2}\.\d{1,2}$/.test(v) ? v.split('.').map(Number) : null);
/** Android counts whole numbers: 2.1.3 is 20103. */
const code = (v) => parts(v).reduce((all, n) => all * 100 + n, 0);

export const isNext = (next, now) => !!parts(next) && code(next) > code(now);

/** Whether an Android build is this version, going by the output-metadata.json next to it. */
export const apkIs = (metadata, version) => metadata?.elements?.[0]?.versionName === version && metadata.elements[0].versionCode === code(version);

/** package.json, package-lock.json and app.json with the new version (tauri.conf.json reads package.json's). */
export function withVersion({ pkg, lock, app }, version) {
  return {
    pkg: { ...pkg, version },
    lock: { ...lock, version, packages: { ...lock.packages, '': { ...lock.packages[''], version } } },
    app: { ...app, expo: { ...app.expo, version, android: { ...app.expo.android, versionCode: code(version) } } },
  };
}

const KINDS = [
  { ends: '-setup.exe', feed: 'windows.json', key: 'windows-x86_64' },
  { ends: '.AppImage', feed: 'linux.json', key: 'linux-x86_64-appimage' },
  { ends: '.deb', feed: 'linux.json', key: 'linux-x86_64-deb' },
  { ends: '.apk', feed: 'android.json' },
];
export const isReleased = (name) => KINDS.some((k) => name.endsWith(k.ends));

/**
 * The feeds each installed Zenith asks (src/update/model.ts): one per kind of device, so one can
 * be released without the others. `files`: { name, size, signature? }.
 */
export function feeds({ version, notes, date, files, urlOf }) {
  if (!files.length) throw new Error('There is nothing to release');
  const out = {};
  for (const f of files) {
    const kind = KINDS.find((k) => f.name.endsWith(k.ends));
    if (!kind) throw new Error(`${f.name}: not a file Zenith is installed from`);
    if (!f.name.includes(version)) throw new Error(`${f.name} is not version ${version}`);
    if (!kind.key) {
      out[kind.feed] = { version, notes, url: urlOf(f.name), size: f.size };
      continue;
    }
    if (!f.signature) throw new Error(`${f.name} has no signature; build it with the signing key`);
    out[kind.feed] ??= { version, notes, pub_date: date, platforms: {} };
    out[kind.feed].platforms[kind.key] = { signature: f.signature, url: urlOf(f.name) };
  }
  return out;
}
