import { useWindowDimensions } from 'react-native';
import { useDesktop } from '@/ui/desktop';
import { useDesktopSettings } from '../settings/store';
import { isMainWindow, windowLabel } from '../windows/label';
import { usePage } from './go';
import { isBare, isWide } from './pages';
import { useWindowState } from './windowControls';

export const TITLEBAR = 44;
export const SIDEBAR = 232;
export const RAIL = 56;
/** Below this window width there's room for the rail only, and for no details pane. */
export const NARROW = 1100;

export interface ShellShape {
  /** What stands beside the page: nothing on the phone, in full screen and in the reader. */
  side: 'sidebar' | 'rail' | null;
  /** Whether the title bar is there (the reader draws its own). */
  bar: boolean;
  /** Hiding or showing the sidebar would change something right now. */
  canToggle: boolean;
}

export function useShell(): ShellShape {
  const desktop = useDesktop();
  const { width } = useWindowDimensions();
  const { sidebar } = useDesktopSettings();
  const { fullscreen } = useWindowState();
  // A title's own window keeps to the title: the rail is enough there.
  const { pathname } = usePage();
  const canToggle = width >= NARROW && !isWide(pathname) && isMainWindow();
  if (!desktop || fullscreen || isBare(pathname) || windowLabel === 'player') return { side: null, bar: false, canToggle: false };
  return { side: sidebar && canToggle ? 'sidebar' : 'rail', bar: true, canToggle };
}
