import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { command } from '../keys/keymap';
import { hasLayer, like } from '../keys/useKeys';
import { TITLEBAR, useShell } from '../shell/useShell';
import { element, web } from './web';

/** Room kept round a dialog in a small window. */
const ROOM = 24;
const STOPS = 'button,input,textarea,a[href],[tabindex]:not([tabindex="-1"])';

/** The open ones, the top one last: only that one has the keys. */
let open: object[] = [];

interface DialogProps {
  label: string;
  width: number;
  /** Always this high; otherwise as high as what's in it. */
  height?: number;
  onClose: () => void;
  /** Esc is for something in it first (a filled search box): true when it was. */
  onEscape?: () => boolean;
  /** What the keys start on (a selector); otherwise the dialog itself. */
  first?: string;
  children: ReactNode;
}

/** A task over the page: the page is dimmed, the keys stay inside, Esc and a click beside it close it. */
export function Dialog({ label, width, height, onClose, onEscape, first, children }: DialogProps) {
  const t = useTheme();
  const win = useWindowDimensions();
  const { bar } = useShell();
  const panel = useRef<ComponentRef<typeof View>>(null);
  const latest = useRef({ onClose, onEscape });
  latest.current = { onClose, onEscape };

  useEffect(() => {
    const me = {};
    open = [...open, me];
    const box = element(panel.current)!;
    const before = document.activeElement as HTMLElement | null;
    ((first && box.querySelector<HTMLElement>(first)) || box).focus({ preventScroll: true });
    // Before anything on the page, and after a menu that's open on top of this.
    const key = (e: KeyboardEvent) => {
      if (open.at(-1) !== me || hasLayer() || e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat && !latest.current.onEscape?.()) latest.current.onClose();
      } else if (e.key === 'Tab') {
        const stops = [...box.querySelectorAll<HTMLElement>(STOPS)].filter((el) => el.offsetParent !== null && !el.hasAttribute('disabled') && el.tabIndex >= 0);
        const at = stops.indexOf(document.activeElement as HTMLElement);
        const inside = box.contains(document.activeElement);
        const to = e.shiftKey ? (at <= 0 ? stops.at(-1) : null) : at === stops.length - 1 || !inside ? stops[0] : null;
        if (!to) return;
        e.preventDefault();
        to.focus();
      }
    };
    // The page behind hears none (the player and the shelves listen on the window); the whole app's keys go on.
    const keep = (e: KeyboardEvent) => {
      if (!command(like(e), 'app')) e.stopPropagation();
    };
    window.addEventListener('keydown', key, true);
    document.addEventListener('keydown', keep);
    return () => {
      open = open.filter((o) => o !== me);
      window.removeEventListener('keydown', key, true);
      document.removeEventListener('keydown', keep);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={styles.over} pointerEvents="box-none">
      <View style={[StyleSheet.absoluteFill, { backgroundColor: desk.scrim }]} pointerEvents="none" />
      {/* The title bar still moves and closes the window. */}
      <View style={[StyleSheet.absoluteFill, { top: bar ? TITLEBAR : 0 }]} {...web({ onMouseDown: onClose })} />
      <View
        ref={panel}
        {...web({ role: 'dialog', 'aria-modal': true, 'aria-label': label, tabIndex: -1 })}
        style={[styles.panel, { width: Math.min(width, win.width - ROOM * 2), maxHeight: win.height - ROOM * 2, backgroundColor: t.c.surface1 }, height ? { height } : null]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  over: { position: 'fixed' as 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 80, alignItems: 'center', justifyContent: 'center' },
  panel: { borderRadius: desk.radius.dialog, borderWidth: 1, borderColor: desk.line, boxShadow: desk.shadow, overflow: 'hidden', ...web({ outlineStyle: 'none' }) },
});
