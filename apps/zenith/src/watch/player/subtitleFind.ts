// Finds the subtitle files a server's page knows about, in its own answers (JSON) or in what it
// asks for. Runs inside the servers' frames: scripts/frame.mjs compiles it into frame.js, so it
// imports nothing. The wrapper and the app check what it finds again (protocol.ts checkSubs).

export interface FoundSubtitle {
  url: string;
  label: string;
  language?: string;
}

const MAX_FOUND = 50;
const MAX_DEPTH = 8;
const MAX_NODES = 5000;
const SUBTITLE_FILE = /\.(vtt|srt)$/i;
const NOT_SUBTITLE = /\.(m3u8|mpd|mp4|m4s|ts|jpe?g|png|webp|gif|json|js|css)$/i;
const LIST_KEYS = /^(captions|subtitles|subs|tracks|texttracks)$/i;
const ADDRESS_KEYS = ['url', 'file', 'src', 'link', 'path'];
const NAME_KEYS = ['label', 'name', 'display', 'language', 'lang', 'title'];
const CODE_KEYS = ['srclang', 'lang', 'language', 'code', 'iso'];
const CODE = /^[a-z]{2,3}([-_][a-z0-9]{2,4})?$/i;

function webAddress(value: string, base: string): URL | null {
  try {
    const u = new URL(value, base);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u : null;
  } catch {
    return null;
  }
}

function text(o: Record<string, unknown>, keys: string[], test?: RegExp): string | undefined {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === 'string' && v.trim() && (!test || test.test(v.trim()))) return v.trim();
  }
  return undefined;
}

function fromObject(o: Record<string, unknown>, inList: boolean, base: string, count: number): FoundSubtitle | null {
  const raw = text(o, ADDRESS_KEYS);
  if (!raw) return null;
  const u = webAddress(raw, base);
  if (!u || NOT_SUBTITLE.test(u.pathname)) return null;
  const kind = String(o.kind ?? '').toLowerCase();
  if (kind && kind !== 'captions' && kind !== 'subtitles') return null;
  const format = String(o.type ?? o.format ?? '').toLowerCase();
  const looks = SUBTITLE_FILE.test(u.pathname) || kind !== '' || /^(text\/)?(vtt|srt|webvtt|subrip)$/.test(format) || inList;
  if (!looks) return null;
  const language = text(o, CODE_KEYS, CODE);
  const found: FoundSubtitle = { url: u.href, label: text(o, NAME_KEYS) ?? language ?? `Subtitles ${count + 1}` };
  if (language) found.language = language;
  return found;
}

/** The subtitle files in a server's answer (parsed JSON), best guess, each once. */
export function subtitlesIn(data: unknown, base: string): FoundSubtitle[] {
  const found: FoundSubtitle[] = [];
  const seen: Record<string, true> = {};
  let nodes = 0;
  const walk = (v: unknown, depth: number, inList: boolean) => {
    if (found.length >= MAX_FOUND || depth > MAX_DEPTH || ++nodes > MAX_NODES || typeof v !== 'object' || v === null) return;
    if (Array.isArray(v)) {
      for (const item of v) walk(item, depth + 1, inList);
      return;
    }
    const o = v as Record<string, unknown>;
    const sub = fromObject(o, inList, base, found.length);
    if (sub) {
      if (!seen[sub.url]) {
        seen[sub.url] = true;
        found.push(sub);
      }
      return;
    }
    for (const k of Object.keys(o)) walk(o[k], depth + 1, LIST_KEYS.test(k));
  };
  walk(data, 0, false);
  return found;
}

/** A subtitle file the page asks for by address (.vtt or .srt), or null. */
export function subtitleFromAddress(address: string, base: string): FoundSubtitle | null {
  const u = webAddress(address, base);
  if (!u || !SUBTITLE_FILE.test(u.pathname)) return null;
  const name = decodeURIComponent(u.pathname.split('/').pop() ?? '').replace(SUBTITLE_FILE, '');
  return { url: u.href, label: name.slice(0, 80) || 'Subtitles' };
}
