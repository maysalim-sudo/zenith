// Zenith's updates: what is known about them, and what Settings says. Pure, so tests run it.

/**
 * Where every Zenith asks for the newest version: windows.json, linux.json and android.json of one
 * release that stays (its files are replaced). scripts/release.mjs writes them, and
 * src-tauri/tauri.conf.json has the same address.
 */
export const FEED = 'https://github.com/maysalim-sudo/zenith/releases/download/zenith-updates/';

export interface Found {
  version: string;
  notes: string | null;
}
/** The phone loads the file itself. */
export interface PhoneFound extends Found {
  url: string;
  size: number;
}

export type Phase =
  /** A development copy. */
  | { at: 'off' }
  | { at: 'idle' }
  | { at: 'checking' }
  | { at: 'current' }
  | { at: 'found'; found: Found }
  /** `part`: 0 to 1; null while the size isn't known. */
  | { at: 'loading'; found: Found; part: number | null }
  /** `onClose`: it installs by itself when Zenith closes. */
  | { at: 'ready'; found: Found; onClose: boolean }
  | { at: 'installing'; found: Found }
  | { at: 'failed'; doing: 'check' }
  | { at: 'failed'; doing: 'load'; found: Found }
  | { at: 'failed'; doing: 'install'; found: Found; onClose: boolean };

export interface Words {
  line: string;
  button: string | null;
  does: 'check' | 'load' | 'install' | null;
}

/** What Settings says about it, and the one thing its button does. */
export function words(p: Phase, { version, phone }: { version: string; phone: boolean }): Words {
  const only = (line: string): Words => ({ line, button: null, does: null });
  switch (p.at) {
    case 'off':
      return only(`Zenith ${version}, a development copy. It doesn’t update itself.`);
    case 'idle':
      return { line: `You have Zenith ${version}.`, button: phone ? 'Check' : 'Check for updates', does: 'check' };
    case 'checking':
      return only('Checking…');
    case 'current':
      return { line: `Zenith ${version} is the newest version.`, button: 'Check again', does: 'check' };
    case 'found':
      return { line: [`Zenith ${p.found.version} is out.`, p.found.notes].filter(Boolean).join(' '), button: 'Update', does: 'load' };
    case 'loading':
      return only(`Downloading Zenith ${p.found.version}${p.part === null ? '…' : `, ${Math.floor(p.part * 100)} %`}`);
    case 'ready': {
      const how = phone ? 'Android asks before it installs.' : p.onClose ? 'It installs when you close Zenith, or restart now.' : 'Zenith restarts to install it.';
      return { line: `Zenith ${p.found.version} is ready. ${how}`, button: phone ? 'Install' : 'Restart now', does: 'install' };
    }
    case 'installing':
      return only(`Installing Zenith ${p.found.version}…`);
    case 'failed':
      if (p.doing === 'check') return { line: 'Couldn’t check for updates. Is this device online?', button: 'Try again', does: 'check' };
      if (p.doing === 'load') return { line: `Couldn’t download Zenith ${p.found.version}.`, button: 'Try again', does: 'load' };
      return { line: `Couldn’t install Zenith ${p.found.version}.`, button: 'Try again', does: 'install' };
  }
}

/** The same for the one row in the desktop's sidebar; null while there is nothing to say. Its button does what Settings' does. */
export function rowWords(p: Phase): { line: string; button: string | null } | null {
  switch (p.at) {
    case 'found':
      return { line: `Zenith ${p.found.version} is out`, button: 'Update' };
    case 'loading':
      return { line: `Downloading ${p.found.version}${p.part === null ? '…' : `, ${Math.floor(p.part * 100)} %`}`, button: null };
    case 'ready':
      return { line: `Zenith ${p.found.version} is ready`, button: 'Restart' };
    case 'installing':
      return { line: `Installing ${p.found.version}…`, button: null };
    case 'failed':
      return p.doing === 'check' ? null : { line: p.doing === 'load' ? 'Couldn’t download' : 'Couldn’t install', button: 'Try again' };
    default:
      return null;
  }
}

const numbers = (v: string) => (/^\d+\.\d+\.\d+$/.test(v) ? v.split('.').map(Number) : null);

/** Whether version `a` comes after `b`; false for anything that isn't a version. */
export function newer(a: string, b: string): boolean {
  const [x, y] = [numbers(a), numbers(b)];
  if (!x || !y) return false;
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}

/** android.json: the version in it if it's newer than this one, else null. Throws on anything else. */
export function readPhoneFeed(json: unknown, version: string): PhoneFound | null {
  const f = json as Partial<PhoneFound> | null;
  if (!f || typeof f !== 'object' || typeof f.version !== 'string' || typeof f.url !== 'string' || !f.url.startsWith('https://') || typeof f.size !== 'number') throw new Error('Not an update feed');
  return newer(f.version, version) ? { version: f.version, notes: typeof f.notes === 'string' ? f.notes : null, url: f.url, size: f.size } : null;
}
