import { getCurrentWindow } from '@tauri-apps/api/window';
import { isDesktopApp } from '@/ui/desktop';

/** This window's name in the app: 'main', 'title-3' or 'player'. A browser tab counts as the main one. */
export const windowLabel = isDesktopApp ? getCurrentWindow().label : 'main';

/** The first window: it saves the pages and talks to the server in the background; it closes the others. */
export const isMainWindow = () => windowLabel === 'main';
