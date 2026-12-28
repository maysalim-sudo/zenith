import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { openPalette } from '../palette/store';
import { Icon } from '../parts/Icon';
import type { DeskIcon } from '../parts/icons';
import { Key } from '../parts/Key';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { setDesktopSettings, useDesktopSettings } from '../settings/store';
import { useGo } from './go';
import { RAIL, SIDEBAR, TITLEBAR, useShell } from './useShell';
import { DRAG, WindowControls } from './WindowStrip';

/** Zenith's own title bar: the mark, the sidebar's button, back, forward, search, and the window's buttons. */
export function TitleBar() {
  const t = useTheme();
  const { back, forward, canBack, canForward } = useGo();
  const { side, canToggle } = useShell();
  const { sidebar } = useDesktopSettings();
  const rail = side === 'rail';
  const button = (label: string, icon: DeskIcon, onPress: () => void, on: boolean) => (
    <Tap label={label} onPress={onPress} disabled={!on} style={styles.button}>
      {({ hovered }) => <Icon name={icon} color={!on ? t.c.surface4 : hovered ? t.c.text : desk.text2} />}
    </Tap>
  );
  return (
    <View {...DRAG} style={[styles.bar, { backgroundColor: t.c.page }]}>
      <View style={[styles.mark, { width: rail ? RAIL + 8 : SIDEBAR, paddingLeft: rail ? 17 : 18 }]}>
        <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
          <Path d="M5 6 L17 6 L6 19 L19 19" stroke={t.c.accent} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx={20.6} cy={5} r={2} fill={t.c.text} />
        </Svg>
        {rail ? null : (
          <T s="t14" w="600">
            Zenith
          </T>
        )}
      </View>
      <View style={styles.buttons}>
        {button(sidebar ? 'Hide the sidebar' : 'Show the sidebar', 'panel-left', () => setDesktopSettings({ sidebar: !sidebar }), canToggle)}
        {button('Back', 'arrow-left', back, canBack)}
        {button('Forward', 'arrow-right', forward, canForward)}
      </View>
      <View style={styles.middle} pointerEvents="box-none">
        <Tap label="Search or type a command" onPress={() => openPalette()} hover={t.c.surface3} style={[styles.search, { backgroundColor: t.c.surface2 }]}>
          <Icon name="search" size={14} color={desk.text2} />
          <T c={3} style={styles.hint} numberOfLines={1}>
            Search or type a command
          </T>
          <Key>Ctrl</Key>
          <Key>K</Key>
        </Tap>
      </View>
      <View style={styles.grow} />
      <WindowControls />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: TITLEBAR, flexDirection: 'row', alignItems: 'center' },
  mark: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttons: { flexDirection: 'row', gap: 4, marginLeft: 5 },
  button: { width: 30, height: 30, borderRadius: desk.radius.row, alignItems: 'center', justifyContent: 'center' },
  // Over the bar, so the box stays in the window's middle whatever stands beside it.
  middle: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  search: { width: '46%', maxWidth: 460, height: 30, borderRadius: desk.radius.box, borderWidth: 1, borderColor: desk.line, flexDirection: 'row', alignItems: 'center', gap: 3, paddingLeft: 9, paddingRight: 6 },
  grow: { flex: 1 },
  hint: { flex: 1, marginLeft: 5 },
});
