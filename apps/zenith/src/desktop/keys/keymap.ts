// Which key does what. Pure, so tests run it; useKeys.ts listens.

export type Scope = 'app' | 'shelf' | 'tonight' | 'reader';
export type Command =
  | 'palette' | 'settings' | 'sidebar' | 'back' | 'forward' | 'page1' | 'page2' | 'page3' | 'page4' | 'close'
  | 'left' | 'right' | 'up' | 'down' | 'home' | 'end' | 'all' | 'open' | 'openWindow' | 'play' | 'tonight' | 'watched' | 'copy' | 'find' | 'remove' | 'menu'
  | 'earlier' | 'later' | 'onward' | 'backward' | 'chapterBack' | 'chapterOn' | 'full';

export interface KeyLike {
  key: string;
  code: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  /** Held down. */
  repeat: boolean;
  /** In a text box. */
  typing: boolean;
  /** On a button or a link, which Enter and Space press. */
  onButton: boolean;
}

/** The letter, by what the key prints if that's a to z, else by its place (Arabic). */
function letterOf(e: KeyLike): string | null {
  if (/^[a-z]$/i.test(e.key)) return e.key.toLowerCase();
  return e.key.length === 1 && e.key.charCodeAt(0) < 128 ? null : (/^Key([A-Z])$/.exec(e.code)?.[1].toLowerCase() ?? null);
}

const MOVES: Record<string, Command> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Home: 'home', End: 'end' };

function app(e: KeyLike, ctrl: boolean, letter: string | null): Command | null {
  if (e.altKey) return ctrl || e.shiftKey ? null : e.key === 'ArrowLeft' ? 'back' : e.key === 'ArrowRight' ? 'forward' : null;
  if (e.key === 'Escape') return 'close';
  if (!ctrl || e.shiftKey) return null;
  if (letter === 'k') return 'palette';
  if (e.typing) return null;
  if (letter === 'b') return 'sidebar';
  if (e.code === 'Comma') return 'settings';
  const digit = /^Digit([1-4])$/.exec(e.code)?.[1];
  return digit ? (`page${digit}` as Command) : null;
}

function shelf(e: KeyLike, ctrl: boolean, letter: string | null): Command | null {
  if (e.altKey) return null;
  if (e.key === 'Escape') return 'close';
  if (e.typing) return null;
  if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) return 'menu';
  if (e.key in MOVES) return ctrl ? null : MOVES[e.key];
  if (ctrl) {
    if (e.key === 'Enter') return e.onButton ? null : 'openWindow';
    if (e.shiftKey) return null;
    return letter === 'a' ? 'all' : letter === 'c' ? 'copy' : letter === 'f' ? 'find' : null;
  }
  // These change something: once for each press.
  if (e.repeat || e.shiftKey) return null;
  if (e.key === 'Enter') return e.onButton ? null : 'open';
  if (e.key === ' ') return e.onButton ? null : 'play';
  if (e.key === 'Delete') return 'remove';
  return letter === 't' ? 'tonight' : letter === 'w' ? 'watched' : null;
}

function tonight(e: KeyLike, ctrl: boolean): Command | null {
  if (e.typing || ctrl || e.altKey) return null;
  if (e.key === 'ArrowLeft') return e.shiftKey ? 'earlier' : 'left';
  if (e.key === 'ArrowRight') return e.shiftKey ? 'later' : 'right';
  if (e.key === 'Escape') return 'close';
  if (e.repeat || e.shiftKey) return null;
  return e.key === 'Delete' ? 'remove' : e.key === ' ' && !e.onButton ? 'play' : null;
}

const TURNS: Record<string, Command> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Home: 'home', End: 'end', PageUp: 'backward', PageDown: 'onward' };

function reader(e: KeyLike, ctrl: boolean, letter: string | null): Command | null {
  if (e.typing || ctrl || e.altKey) return null;
  if (e.key === 'Escape') return 'close';
  if (e.key === ' ') return e.onButton ? null : e.shiftKey ? 'backward' : 'onward';
  if (e.shiftKey) return null;
  if (e.key in TURNS) return TURNS[e.key];
  // These open something: once for each press.
  if (e.repeat) return null;
  // By their place: an Arabic keyboard has letters there.
  if (e.key === '[' || e.code === 'BracketLeft') return 'chapterBack';
  if (e.key === ']' || e.code === 'BracketRight') return 'chapterOn';
  return letter === 'f' ? 'full' : null;
}

/** What this key means here; null when it's not for us. `extend`: with Shift. */
export function command(e: KeyLike, scope: Scope): { command: Command; extend: boolean } | null {
  const ctrl = e.ctrlKey || e.metaKey;
  // AltGr says Ctrl + Alt, and types a character.
  if (ctrl && e.altKey) return null;
  const letter = letterOf(e);
  const c = scope === 'app' ? app(e, ctrl, letter) : scope === 'shelf' ? shelf(e, ctrl, letter) : scope === 'reader' ? reader(e, ctrl, letter) : tonight(e, ctrl);
  return c ? { command: c, extend: e.shiftKey } : null;
}
