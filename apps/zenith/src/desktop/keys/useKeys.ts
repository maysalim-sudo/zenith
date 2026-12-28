import { useEffect, useRef } from 'react';
import { command, type Command, type KeyLike, type Scope } from './keymap';

// One listener for every key on the desktop. A menu or dialog on top is a layer:
// it gets every key, and nothing under it gets any.

type Handle = (c: Command, extend: boolean) => void | false;
interface Listener {
  scope: Scope;
  handle: { current: Handle };
}
type Layer = { current: (e: KeyboardEvent) => void };

let listeners: Listener[] = [];
let layers: Layer[] = [];

const BUTTONS = 'button,a[href],[role=button],[role=link],[role=radio],[role=checkbox],[role=switch],[role=tab]';

export function like(e: KeyboardEvent): KeyLike {
  const el = e.target instanceof HTMLElement ? e.target : null;
  const { key, code, ctrlKey, metaKey, altKey, shiftKey, repeat } = e;
  return { key, code, ctrlKey, metaKey, altKey, shiftKey, repeat, typing: isTyping(el), onButton: !!el?.closest(BUTTONS) };
}

export const isTyping = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/** Before anything on the page: the player and the reader have keys of their own. */
function onLayerKey(e: KeyboardEvent) {
  e.stopImmediatePropagation();
  layers.at(-1)?.current(e);
}

function onKey(e: KeyboardEvent) {
  if (e.defaultPrevented) return;
  const k = like(e);
  // A page first, the whole app after it.
  for (const l of [...listeners].sort((a, b) => Number(a.scope === 'app') - Number(b.scope === 'app'))) {
    const c = command(k, l.scope);
    if (c && l.handle.current(c.command, c.extend) !== false) return e.preventDefault();
    // Held down it does nothing more, and mustn't scroll the page either.
    if (!c && k.repeat && command({ ...k, repeat: false }, l.scope)) return e.preventDefault();
  }
}

function listen() {
  if (listeners.length) window.addEventListener('keydown', onKey);
  else window.removeEventListener('keydown', onKey);
  if (layers.length) window.addEventListener('keydown', onLayerKey, true);
  else window.removeEventListener('keydown', onLayerKey, true);
}

/** The keys of a scope while `on`. `handle` returns false when it did nothing with one. */
export function useKeys(scope: Scope, on: boolean, handle: Handle) {
  const latest = useRef(handle);
  latest.current = handle;
  useEffect(() => {
    if (!on) return;
    const mine: Listener = { scope, handle: latest };
    listeners = [...listeners, mine];
    listen();
    return () => {
      listeners = listeners.filter((l) => l !== mine);
      listen();
    };
  }, [scope, on]);
}

/** Whether a menu or such has every key now. */
export const hasLayer = () => layers.length > 0;

/** Every key, while something is open on top. */
export function useKeyLayer(on: boolean, handle: (e: KeyboardEvent) => void) {
  const latest = useRef(handle);
  latest.current = handle;
  useEffect(() => {
    if (!on) return;
    const mine: Layer = latest;
    layers = [...layers, mine];
    listen();
    return () => {
      layers = layers.filter((l) => l !== mine);
      listen();
    };
  }, [on]);
}
