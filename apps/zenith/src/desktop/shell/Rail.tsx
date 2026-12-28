import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { Icon } from '../parts/Icon';
import type { DeskIcon } from '../parts/icons';
import { Tap } from '../parts/Tap';
import { openSettings } from './account';
import { go } from './go';
import { PAGES, type PageId } from './pages';
import { UpdateRow } from './UpdateRow';
import { RAIL } from './useShell';

/** The sidebar as icons: when it's hidden, when the window is small, and while watching or reading. */
export function Rail({ active }: { active: PageId | null }) {
  const t = useTheme();
  const button = (label: string, icon: DeskIcon, onPress: () => void, on = false) => (
    <Tap key={label} label={label} selected={on} accessibilityRole={label === 'Settings' ? 'button' : 'link'} onPress={onPress} style={styles.button}>
      <Icon name={icon} size={18} color={on ? t.c.text : desk.text2} />
    </Tap>
  );
  return (
    <View role="navigation" aria-label="Zenith" style={styles.rail}>
      {PAGES.filter((p) => p.group === 'top').map((p) => button(p.label, p.icon, () => go.to(p.href), p.id === active))}
      <View style={styles.line} />
      {button('Watch', 'tv', () => go.to('/library?shelf=watching'), !!active?.startsWith('watch:'))}
      {button('Read', 'book-open', () => go.to('/read?shelf=reading'), !!active?.startsWith('read:'))}
      <View style={styles.grow} />
      <UpdateRow small />
      {button('Settings', 'settings', () => openSettings())}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { width: RAIL, paddingTop: 8, paddingBottom: 10, alignItems: 'center', gap: 4 },
  button: { width: 40, height: 36, borderRadius: desk.radius.box, alignItems: 'center', justifyContent: 'center' },
  line: { width: 28, height: 1, backgroundColor: desk.line, marginVertical: 6 },
  grow: { flex: 1 },
});
