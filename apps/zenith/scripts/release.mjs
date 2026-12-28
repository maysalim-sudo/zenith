// Zenith's releases. See RELEASE.md.
//   node scripts/release.mjs version 2.0.1          the new version, in every file that has it
//   node scripts/release.mjs pack "What is new"     what was built here -> release/<version>/, with its feeds
//   node scripts/release.mjs publish [--yes]        puts that on GitHub; without --yes it only says what it would do
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { apkIs, feeds, isNext, isReleased, withVersion } from './release-lib.mjs';

const REPO = 'maysalim-sudo/zenith';
const FEEDS = 'zenith-updates';
const root = join(import.meta.dirname, '..');
const at = (...p) => join(root, ...p);
const read = (p) => JSON.parse(readFileSync(at(p), 'utf8'));
const version = read('package.json').version;
const tag = `zenith-v${version}`;
const dir = at('release', version);

const stop = (why) => {
  console.error(why);
  process.exit(1);
};

function setVersion(next) {
  if (!isNext(next, version)) stop(`"${next}" doesn't come after ${version} (like 2.0.1; the last two numbers up to 99)`);
  const files = { pkg: 'package.json', lock: 'package-lock.json', app: 'app.json' };
  const changed = withVersion(Object.fromEntries(Object.entries(files).map(([k, f]) => [k, read(f)])), next);
  for (const [k, f] of Object.entries(files)) {
    const crlf = readFileSync(at(f), 'utf8').includes('\r\n');
    const text = JSON.stringify(changed[k], null, 2) + '\n';
    writeFileSync(at(f), crlf ? text.replaceAll('\n', '\r\n') : text);
  }
  console.log(`${version} -> ${next}`);
}

/** Where the builds leave their files. ZENITH_TARGET: a cargo target folder somewhere else. */
function built() {
  const target = process.env.ZENITH_TARGET ?? at('src-tauri', 'target');
  const inside = (d) => (existsSync(d) ? readdirSync(d).map((n) => join(d, n)) : []);
  const desktop = ['nsis', 'appimage', 'deb'].flatMap((k) => inside(join(target, 'release', 'bundle', k))).filter((f) => isReleased(f) && f.includes(`_${version}_`));
  const apk = process.env.ZENITH_APK ?? at('android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  const about = join(dirname(apk), 'output-metadata.json');
  const fits = existsSync(apk) && existsSync(about) && apkIs(JSON.parse(readFileSync(about, 'utf8')), version);
  if (existsSync(apk) && !fits) console.log(`Left out: ${apk} is not version ${version}`);
  return { desktop, apk: fits ? apk : null };
}

function pack(notes = '') {
  const { desktop, apk } = built();
  mkdirSync(dir, { recursive: true });
  for (const f of desktop) {
    const name = basename(f);
    copyFileSync(f, join(dir, name));
    if (existsSync(`${f}.sig`)) copyFileSync(`${f}.sig`, join(dir, `${name}.sig`));
  }
  if (apk) copyFileSync(apk, join(dir, `zenith-${version}.apk`));
  const files = readdirSync(dir)
    .filter(isReleased)
    .map((name) => ({ name, size: statSync(join(dir, name)).size, signature: existsSync(join(dir, `${name}.sig`)) ? readFileSync(join(dir, `${name}.sig`), 'utf8').trim() : undefined }));
  for (const n of readdirSync(dir)) if (n.endsWith('.json')) rmSync(join(dir, n));
  const urlOf = (name) => `https://github.com/${REPO}/releases/download/${tag}/${encodeURIComponent(name)}`;
  for (const [name, feed] of Object.entries(feeds({ version, notes, date: new Date().toISOString(), files, urlOf }))) writeFileSync(join(dir, name), JSON.stringify(feed, null, 2) + '\n');
  writeFileSync(join(dir, 'notes.md'), notes + '\n');
  console.log(readdirSync(dir).map((n) => `  ${n}`).join('\n'));
}

function publish(yes) {
  if (!existsSync(dir)) stop('Nothing packed for this version yet: run "pack" first');
  const names = readdirSync(dir);
  const files = names.filter(isReleased).map((n) => join(dir, n));
  const feed = names.filter((n) => n.endsWith('.json')).map((n) => join(dir, n));
  const gh = (...args) => {
    console.log(`gh ${args.join(' ')}`);
    if (yes) execFileSync('gh', [...args, '--repo', REPO], { stdio: 'inherit' });
  };
  /** The names of a release's files; null if there is no such release. */
  const inRelease = (t) => {
    try {
      return JSON.parse(execFileSync('gh', ['release', 'view', t, '--repo', REPO, '--json', 'assets'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })).assets.map((a) => a.name);
    } catch (e) {
      if (/not found/i.test(String(e.stderr))) return null;
      return stop(`Couldn't ask GitHub about ${t}: ${e.stderr || e.message}`);
    }
  };
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const commit = git('rev-parse', 'HEAD');
  // The release points at the code it was built from.
  const why = git('status', '--porcelain', '--', '.') ? 'there are changes that are not committed' : git('branch', '-r', '--contains', commit) ? '' : 'this commit is not on GitHub yet';
  if (why && yes) stop(`Not published: ${why}`);
  if (why) console.log(`Not ready to publish: ${why}\n`);
  // Linux may be built on another day: its files join the same release.
  const there = inRelease(tag);
  const missing = files.filter((f) => !there?.includes(basename(f)));
  if (there && missing.length) gh('release', 'upload', tag, ...missing);
  if (!there) gh('release', 'create', tag, ...files, '--target', commit, '--title', `Zenith ${version}`, '--notes-file', join(dir, 'notes.md'));
  if (!inRelease(FEEDS)) gh('release', 'create', FEEDS, '--target', commit, '--prerelease', '--title', 'Zenith update feed', '--notes', 'Every installed Zenith looks here for its newest version. Nothing to download by hand.');
  // Last: from here on every installed Zenith sees the new version.
  gh('release', 'upload', FEEDS, ...feed, '--clobber');
  if (!yes) console.log('\nNothing was sent. Add --yes to do it.');
}

const [what, ...rest] = process.argv.slice(2);
if (what === 'version') setVersion(rest[0]);
else if (what === 'pack') pack(rest[0]);
else if (what === 'publish') publish(rest.includes('--yes'));
else stop('version <x.y.z> | pack "notes" | publish [--yes]');
