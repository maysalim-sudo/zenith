import { useEffect, useRef, useState, useSyncExternalStore, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { element, web } from '../parts/web';
import { EDGE, place } from './place';

// A small panel under a button or at the mouse, with more in it than a menu's lines.

interface OpenPopover {
  id: number;
  at: { x: number; y: number };
  width: number;
  label: string;
  body: ReactNode;
}
let open: OpenPopover | null = null;
let count = 0;
const listeners = new Set<() => void>();
const set = (next: OpenPopover | null) => {
  open = next;
  listeners.forEach((l) => l());
};

/** `body` keeps its own state, takes the keys (useKeyLayer) and closes it with `closePopover`. */
export const openPopover = (label: string, at: { x: number; y: number }, width: number, body: ReactNode) => set({ id: ++count, label, at, width, body });
export const closePopover = () => set(null);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const snapshot = () => open;

export function PopoverHost() {
  const p = useSyncExternalStore(subscribe, snapshot, snapshot);
  return p ? <Opened key={p.id} {...p} /> : null;
}

function Opened({ at, width, label, body }: OpenPopover) {
  const t = useTheme();
  const win = useWindowDimensions();
  // Its height is only known once it's there; until then it isn't seen.
  const [height, setHeight] = useState<number | null>(null);
  const panel = useRef<ComponentRef<typeof View>>(null);

  // The keys go to it, and back to where they were.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const el = element(panel.current);
    if (el && !el.contains(before)) el.focus({ preventScroll: true });
    return () => before?.focus({ preventScroll: true });
  }, []);
  const first = useRef(win);
  useEffect(() => {
    if (first.current.width !== win.width || first.current.height !== win.height) closePopover();
  }, [win.width, win.height]);

  const pos = place(at, { width, height: height ?? 0 }, win);
  return (
    <View
      style={styles.over}
      {...web({
        onMouseDown: (e: MouseEvent) => e.target === e.currentTarget && closePopover(),
        onContextMenu: (e: MouseEvent) => {
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          closePopover();
        },
      })}
    >
      <View
        ref={panel}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        {...web({ role: 'dialog', 'aria-label': label, tabIndex: -1 })}
        style={[styles.panel, { width, left: pos.x, top: pos.y, backgroundColor: t.c.surface3 }, height === null && styles.unseen]}
      >
        {body}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  over: { position: 'fixed' as 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 90 },
  panel: { position: 'absolute', maxHeight: `calc(100vh - ${EDGE * 2}px)` as unknown as number, borderRadius: desk.radius.bar, borderWidth: 1, borderColor: desk.line, boxShadow: desk.shadow, ...web({ outlineStyle: 'none' }) },
  unseen: { opacity: 0 },
});
