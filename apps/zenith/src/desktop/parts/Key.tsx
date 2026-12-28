import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { T } from './T';

/** A key's cap, as on the keyboard. */
export function Key({ children, onInk }: { children: string; onInk?: boolean }) {
  const t = useTheme();
  return (
    <View aria-hidden style={[styles.key, { backgroundColor: onInk ? desk.keyOnInk : t.c.surface4 }]}>
      <T s="t11" w="500" c={onInk ? desk.keyInk : 2}>
        {children}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  key: { height: 18, borderRadius: desk.radius.key, paddingHorizontal: 5, justifyContent: 'center' },
});
