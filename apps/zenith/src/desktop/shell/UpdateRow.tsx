import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { useUpdate } from '@/update';
import { rowWords } from '@/update/model';
import { Button } from '../parts/Button';
import { Icon } from '../parts/Icon';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { openSettings } from './account';

/** Over the sidebar's foot, only while there is a newer Zenith (`rowWords`). The rail shows it as an icon. */
export function UpdateRow({ small }: { small?: boolean }) {
  const t = useTheme();
  const { phase, act } = useUpdate();
  const row = rowWords(phase);
  if (!row) return null;
  if (small)
    return (
      <Tap label={`${row.line}, open Settings`} onPress={() => openSettings('updates')} style={styles.button}>
        <Icon name="refresh-cw" size={18} color={t.c.text} />
      </Tap>
    );
  return (
    <View style={styles.row}>
      <Tap label={`${row.line}, open Settings`} onPress={() => openSettings('updates')} style={styles.words}>
        <T s="t12" numberOfLines={1}>
          {row.line}
        </T>
      </Tap>
      {row.button ? <Button label={row.button} onPress={() => void act?.()} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: 48, borderTopWidth: 1, borderTopColor: desk.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 6 },
  words: { flex: 1, height: 30, borderRadius: desk.radius.row, justifyContent: 'center', paddingHorizontal: 6 },
  button: { width: 40, height: 36, borderRadius: desk.radius.box, alignItems: 'center', justifyContent: 'center' },
});
