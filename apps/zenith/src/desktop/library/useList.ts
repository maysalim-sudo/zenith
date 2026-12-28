import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import type { FlatList, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, View } from 'react-native';
import { element } from '../parts/web';
import { getDesktopSettings, POSTER_MAX, POSTER_MIN, setDesktopSettings } from '../settings/store';
import { keep, NOTHING, one, type Selection } from './selection';

// What the shelves and the chapter table have in common: picking, scrolling to what's picked, and
// where the keys go.

/** What is picked, kept right while the list changes. `first`: something always is, the first when nothing else. */
export function usePicking(keys: string[], first: boolean, was?: Selection) {
  const fresh = (sel: Selection) => (first && !sel.picked.length && keys.length ? one(keys[0]) : sel);
  const [state, setState] = useState(() => ({ keys, sel: fresh(keep(was ?? NOTHING, was?.picked ?? [], keys)) }));
  if (state.keys !== keys) setState({ keys, sel: fresh(keep(state.sel, state.keys, keys)) });
  const setSel = useCallback((to: (s: Selection, keys: string[]) => Selection) => setState((s) => ({ ...s, sel: to(s.sel, s.keys) })), []);
  return { sel: state.sel, setSel };
}

/** Rows of one height, `columns` to a row, `top` under the list's edge. `from`: how far down it opens. */
export function useReveal<L>(keys: string[], { columns, rowHeight, top, from = 0 }: { columns: number; rowHeight: number; top: number; from?: number }) {
  const list = useRef<FlatList<L>>(null);
  const y = useRef(from);
  const room = useRef(0);
  useEffect(() => {
    if (y.current) list.current?.scrollToOffset({ offset: y.current, animated: false });
  }, []);
  /** Scrolls just enough to show it; `middle`: puts it a third down. */
  const reveal = (key: string | null, middle = false) => {
    const i = key === null ? -1 : keys.indexOf(key);
    if (i < 0) return;
    const start = top + Math.floor(i / columns) * rowHeight;
    const to = middle ? start - room.current / 3 : start < y.current + top ? start - top : start + rowHeight > y.current + room.current ? start + rowHeight - room.current : null;
    if (to !== null) list.current?.scrollToOffset({ offset: Math.max(0, to), animated: false });
  };
  return {
    list,
    y,
    reveal,
    onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => void (y.current = e.nativeEvent.contentOffset.y),
    onLayout: (e: LayoutChangeEvent) => void (room.current = e.nativeEvent.layout.height),
  };
}

/** The view that takes the keys. A click lands on the part that scrolls; this is what a screen reader listens to. */
export function useListBox(resizes = false) {
  const box = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    const el = element(box.current);
    // Ctrl and the wheel: bigger or smaller posters.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const s = getDesktopSettings();
      if (resizes && s.view === 'grid') setDesktopSettings({ posterSize: Math.min(POSTER_MAX, Math.max(POSTER_MIN, s.posterSize - Math.sign(e.deltaY) * 10)) });
    };
    const focus = (e: FocusEvent) => (e.target as HTMLElement).tabIndex === -1 && el?.focus({ preventScroll: true });
    el?.addEventListener('wheel', wheel, { passive: false });
    el?.addEventListener('focusin', focus);
    return () => {
      el?.removeEventListener('wheel', wheel);
      el?.removeEventListener('focusin', focus);
    };
  }, [resizes]);
  return { box, take: () => element(box.current)?.focus({ preventScroll: true }) };
}
