import { StyleSheet, View } from 'react-native';
import type { LibraryItem, Status } from '@zenith/api/lib/types';
import { useSnack } from '@/store/snack';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { moveMenu } from '../menu/items';
import { Button } from '../parts/Button';
import { T } from '../parts/T';
import { canPlan } from '../tonight/model';
import { canMark } from './bulk';
import { titleActions } from './titleActions';

/** What can be done to all the picked titles. */
export function BulkActions({ items, style }: { items: LibraryItem[]; style?: object }) {
  return (
    <View style={[styles.actions, style]}>
      <Button label="Tonight" icon="plus" disabled={!items.some(canPlan)} onPress={() => void titleActions.tonight(items)} />
      <Button label="Move to" menu={() => moveMenu(items)} onPick={(id) => void titleActions.moveTo(items, id.split(':')[1] as Status)} />
      <Button label="Mark watched" icon="check" disabled={!items.some(canMark)} onPress={() => void titleActions.watched(items)} />
      <Button label="Remove" kind="quiet" danger onPress={() => titleActions.remove(items)} />
    </View>
  );
}

/** The same at the foot of a shelf, while more than one title is picked. */
export function BulkBar({ items, onClear }: { items: LibraryItem[]; onClear: () => void }) {
  const t = useTheme();
  const message = useSnack() !== null;
  return (
    <View style={[styles.over, message && styles.above]} pointerEvents="box-none">
      <View style={[styles.bar, { backgroundColor: t.c.surface2 }]}>
        <T w="600">{items.length} selected</T>
        <BulkActions items={items} />
        <Button label="Pick none" iconOnly icon="x" kind="quiet" onPress={onClear} />
      </View>
    </View>
  );
}

export const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  over: { position: 'absolute', left: 0, right: 0, bottom: 20, alignItems: 'center' },
  above: { bottom: 92 },
  bar: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 18, paddingRight: 8, borderRadius: desk.radius.bar, borderWidth: 1, borderColor: desk.line, boxShadow: desk.shadow },
});
