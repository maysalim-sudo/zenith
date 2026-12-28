import { StyleSheet, View } from 'react-native';
import { showSnack } from '@/store/snack';
import { desk } from '@/ui/theme/desktop';
import { rowLabel } from '@/watch/lib/labels';
import { getWatchSettings, setWatchSettings, unpinRow, useWatchSettings, type HomeRowKey } from '@/watch/store/settings';
import { Button } from '../parts/Button';
import { Switch } from '../parts/Switch';
import { T } from '../parts/T';
import { discoverRows, moveRow } from './rows';

/** Discover's rows: which ones show, and in what order. */
export function DiscoverRows() {
  const { home, adultTitles } = useWatchSettings();
  const rows = discoverRows(home, adultTitles);
  const move = (from: number, to: number) => setWatchSettings({ home: { rows: moveRow(home.rows, rows, from, to) } });
  const show = (id: HomeRowKey, on: boolean) => setWatchSettings({ home: { hidden: on ? home.hidden.filter((h) => h !== id) : [...home.hidden, id] } });
  const unpin = (id: HomeRowKey) => {
    const before = getWatchSettings().home;
    setWatchSettings(unpinRow(getWatchSettings(), id.slice(4)));
    showSnack({ message: `Removed ${rowLabel(id, before.pinned)} from Discover`, undo: () => setWatchSettings({ home: before }) });
  };
  return (
    <View style={styles.list}>
      {rows.map((id, i) => {
        const name = rowLabel(id, home.pinned);
        const on = !home.hidden.includes(id);
        return (
          <View key={id} style={styles.row}>
            <T c={on ? 1 : 2} numberOfLines={1} style={styles.name}>
              {name}
            </T>
            {id.startsWith('pin:') ? <Button iconOnly kind="quiet" icon="x" label={`Remove ${name}`} onPress={() => unpin(id)} /> : null}
            <Button iconOnly kind="quiet" icon="arrow-up" label={`Move ${name} up`} disabled={i === 0} onPress={() => move(i, i - 1)} />
            <Button iconOnly kind="quiet" icon="arrow-down" label={`Move ${name} down`} disabled={i === rows.length - 1} onPress={() => move(i, i + 1)} />
            <Switch label={`Show ${name}`} value={on} onChange={(v) => show(id, v)} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: 10, borderRadius: desk.radius.box, borderWidth: 1, borderColor: desk.line, paddingVertical: 4 },
  row: { height: 40, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 14, paddingRight: 12 },
  name: { flex: 1 },
});
