import { useEffect, useRef } from 'react';
import { keyAction, type KeyAction } from './controls';

/** Desktop: the player's keyboard shortcuts while it's open (never while typing in a field). */
export function usePlayerKeys(on: boolean, handle: (action: KeyAction) => void) {
  const latest = useRef(handle);
  latest.current = handle;
  useEffect(() => {
    if (!on) return;
    const listener = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target instanceof HTMLElement ? e.target : null;
      // Space on a button that was reached with Tab presses the button.
      if (e.key === ' ' && el?.closest('[role=button],[role=tab],[role=checkbox],[role=switch],button,a') && el.matches(':focus-visible')) return;
      const action = keyAction({ key: e.key, code: e.code, target: el });
      // Held down, only skipping and volume go on.
      if (action && e.repeat && !['back', 'forward', 'volUp', 'volDown'].includes(action)) return e.preventDefault();
      if (!action) return;
      e.preventDefault();
      latest.current(action);
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [on]);
}

/**
 * Desktop: while the video is covered by Zenith's own controls, the keys are Zenith's. A server's
 * page that took them (it was clicked, or takes them as it loads) gives them back.
 */
export function useOwnKeys(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const take = () => {
      if (document.activeElement?.tagName === 'IFRAME') (document.activeElement as HTMLElement).blur();
    };
    take();
    // The window hears "blur" when a frame in it takes the keys; it's the active element just after.
    const later = () => setTimeout(take, 0);
    window.addEventListener('blur', later);
    return () => window.removeEventListener('blur', later);
  }, [on]);
}

/** Desktop: the whole window fullscreen (F), or back. */
export async function toggleWindowFullscreen() {
  try {
    const { isTauri } = await import('@tauri-apps/api/core');
    if (isTauri()) {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const w = getCurrentWindow();
      await w.setFullscreen(!(await w.isFullscreen()));
      return;
    }
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    // Not allowed here: nothing happens.
  }
}

/** Desktop: moving the mouse over the player shows its controls; the pointer hides with them. */
export function useMouseWake(on: boolean, wake: () => void, hideCursor: boolean) {
  const latest = useRef(wake);
  latest.current = wake;
  useEffect(() => {
    if (!on) return;
    let last = 0;
    const listener = () => {
      const now = Date.now();
      if (now - last < 250) return;
      last = now;
      latest.current();
    };
    window.addEventListener('mousemove', listener);
    return () => window.removeEventListener('mousemove', listener);
  }, [on]);
  useEffect(() => {
    if (!on || !hideCursor) return;
    const before = document.body.style.cursor;
    document.body.style.cursor = 'none';
    return () => {
      document.body.style.cursor = before;
    };
  }, [on, hideCursor]);
}
