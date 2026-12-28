import { getCurrentWindow } from '@tauri-apps/api/window';
import { useSyncExternalStore } from 'react';
import { isDesktopApp } from '@/ui/desktop';

/** The window itself: Zenith draws its own buttons for it. */
export const windowControls = {
  minimize: () => void getCurrentWindow().minimize(),
  toggleMaximize: () => void getCurrentWindow().toggleMaximize(),
  close: () => void getCurrentWindow().close(),
};

let state = { maximized: false, fullscreen: false };
const listeners = new Set<() => void>();

async function look() {
  const w = isDesktopApp ? getCurrentWindow() : null;
  const next = w ? { maximized: await w.isMaximized(), fullscreen: await w.isFullscreen() } : { maximized: false, fullscreen: !!document.fullscreenElement };
  if (next.maximized === state.maximized && next.fullscreen === state.fullscreen) return;
  state = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  if (!listeners.size) {
    window.addEventListener('resize', look);
    document.addEventListener('fullscreenchange', look);
    void look();
  }
  listeners.add(l);
  return () => {
    listeners.delete(l);
    if (listeners.size) return;
    window.removeEventListener('resize', look);
    document.removeEventListener('fullscreenchange', look);
  };
};
const snapshot = () => state;

/** Whether the window is maximised or full screen (in a browser: its full screen). */
export const useWindowState = () => useSyncExternalStore(subscribe, snapshot, snapshot);
