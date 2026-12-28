import { StyleSheet, View } from 'react-native';
import { isDesktopApp } from '@/ui/desktop';
import { desk } from '@/ui/theme/desktop';
import { Icon } from '../parts/Icon';
import type { DeskIcon } from '../parts/icons';
import { Tap } from '../parts/Tap';
import { TITLEBAR } from './useShell';
import { useWindowState, windowControls } from './windowControls';

/** Holding it moves the window, and a double click maximises it (Tauri does both); its buttons still click. */
export const DRAG = { dataSet: { tauriDragRegion: 'deep' } } as object;

/** Minimise, maximise and close. Only in the app: a browser has its own. */
export function WindowControls() {
  const { maximized } = useWindowState();
  if (!isDesktopApp) return null;
  const button = (label: string, icon: DeskIcon, size: number, onPress: () => void, close = false) => (
    <Tap label={label} onPress={onPress} hover={close ? desk.close : desk.sel} style={styles.button} focusable={false}>
      {({ hovered }) => <Icon name={icon} size={size} color={hovered ? desk.onInk : desk.text2} />}
    </Tap>
  );
  return (
    <View style={styles.row}>
      {button('Minimise', 'minus', 14, windowControls.minimize)}
      {maximized ? button('Restore', 'copy', 12, windowControls.toggleMaximize) : button('Maximise', 'square', 12, windowControls.toggleMaximize)}
      {button('Close', 'x', 16, windowControls.close, true)}
    </View>
  );
}

/** Over the screens without the shell (starting, something broke): the window still moves and closes. */
export function WindowStrip() {
  if (!isDesktopApp) return null;
  return (
    <View {...DRAG} style={styles.strip}>
      <WindowControls />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  button: { width: 46, height: TITLEBAR, alignItems: 'center', justifyContent: 'center' },
  strip: { position: 'absolute', top: 0, left: 0, right: 0, height: TITLEBAR, flexDirection: 'row', justifyContent: 'flex-end', zIndex: 1 },
});
