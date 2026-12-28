import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { Icon } from './Icon';
import type { DeskIcon } from './icons';
import { T } from './T';
import { Tap } from './Tap';

/** One of a few, side by side: words, or icons whose words a screen reader says. */
export function Segmented<K extends string>({ label, value, options, onChange }: { label: string; value: K; options: { value: K; label: string; icon?: DeskIcon }[]; onChange: (v: K) => void }) {
  const t = useTheme();
  return (
    <View accessibilityLabel={label} role="group" style={[styles.box, { backgroundColor: t.c.surface2 }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Tap key={o.value} label={o.label} selected={on} onPress={() => onChange(o.value)} style={[styles.part, o.icon && styles.icon]}>
            {({ hovered }) => (o.icon ? <Icon name={o.icon} size={14} color={on || hovered ? t.c.text : desk.text2} /> : <T w="500" c={on || hovered ? 1 : 2}>{o.label}</T>)}
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { height: 30, flexDirection: 'row', gap: 2, padding: 3, borderRadius: desk.radius.box },
  part: { height: 24, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 11, borderRadius: desk.radius.poster },
  icon: { paddingHorizontal: 8 },
});
