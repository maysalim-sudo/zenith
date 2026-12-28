import { Platform, useWindowDimensions } from 'react-native';
import { isDesktopLayout } from './desktopRule';

/** Whether this page runs in the desktop app's own window (Tauri), not in a browser or on the phone. */
export const isDesktopApp = '__TAURI_INTERNALS__' in globalThis;

/** Whether to draw the desktop's own layout (src/desktop) instead of the phone's. */
export function useDesktop(): boolean {
  const { width } = useWindowDimensions();
  return isDesktopLayout({ web: Platform.OS === 'web', app: isDesktopApp, width });
}
