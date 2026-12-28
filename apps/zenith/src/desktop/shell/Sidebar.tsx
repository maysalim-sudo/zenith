import { ScrollView, StyleSheet, View } from 'react-native';
import { desk } from '@/ui/theme/desktop';
import { useTheme } from '@/ui/theme';
import { Icon } from '../parts/Icon';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { Foot } from './Foot';
import { go } from './go';
import { PAGES, type Page, type PageId } from './pages';
import { useCounts } from './useCounts';
import { UpdateRow } from './UpdateRow';
import { SIDEBAR } from './useShell';

/** The pages, and every shelf with how much is on it. */
export function Sidebar({ active }: { active: PageId | null }) {
  const t = useTheme();
  const counts = useCounts();
  const row = (p: Page) => {
    const on = p.id === active;
    const count = counts[p.id];
    return (
      <Tap key={p.id} label={count ? `${p.label}, ${count}` : p.label} selected={on} accessibilityRole="link" onPress={() => go.to(p.href)} style={styles.row}>
        <Icon name={p.icon} color={on ? t.c.text : desk.text2} />
        <T w={on ? '600' : '400'} c={on ? 1 : 2} style={styles.grow} numberOfLines={1}>
          {p.label}
        </T>
        {count ? (
          <T s="t12" c={3}>
            {count}
          </T>
        ) : null}
      </Tap>
    );
  };
  const group = (id: Page['group']) => PAGES.filter((p) => p.group === id).map(row);
  const heading = (label: string) => (
    <T s="t12" w="600" c={3} accessibilityRole="header" style={styles.heading}>
      {label}
    </T>
  );
  return (
    <View role="navigation" aria-label="Zenith" style={styles.side}>
      <ScrollView contentContainerStyle={styles.list}>
        {group('top')}
        {heading('Watch')}
        {group('watch')}
        {heading('Read')}
        {group('read')}
      </ScrollView>
      <UpdateRow />
      <Foot />
    </View>
  );
}

const styles = StyleSheet.create({
  side: { width: SIDEBAR },
  list: { paddingTop: 8, paddingBottom: 8, paddingHorizontal: 10, gap: 1 },
  row: { height: 30, borderRadius: desk.radius.row, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10 },
  heading: { marginTop: 13, marginBottom: 6, marginLeft: 10 },
  grow: { flex: 1 },
});
