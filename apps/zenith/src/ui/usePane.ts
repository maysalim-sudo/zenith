import { useWindowDimensions } from 'react-native';
import { RAIL, SIDEBAR, TITLEBAR, useShell } from '@/desktop/shell/useShell';

/** The room a screen has: the whole window on the phone, the part beside the sidebar on the desktop. */
export function usePane(): { width: number; height: number } {
  const { width, height } = useWindowDimensions();
  const { side, bar } = useShell();
  return { width: width - (side === 'sidebar' ? SIDEBAR : side === 'rail' ? RAIL : 0), height: height - (bar ? TITLEBAR : 0) };
}
