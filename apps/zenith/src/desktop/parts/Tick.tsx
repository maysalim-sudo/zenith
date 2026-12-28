import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { Icon } from './Icon';
import { web } from './web';

/** Watched or not: a circle to tick. The place to click is bigger than what's drawn. */
export function Tick({ on, label, size = 18, onArt, onToggle }: { on: boolean; label: string; size?: number; onArt?: boolean; onToggle: () => void }) {
  const t = useTheme();
  const press = (e: { stopPropagation(): void }) => {
    e.stopPropagation();
    onToggle();
  };
  return (
    <View
      {...web({
        role: 'checkbox',
        tabIndex: 0,
        'aria-checked': on,
        'aria-label': label,
        onClick: press,
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          if (!e.repeat) press(e);
        },
      })}
      style={styles.room}
    >
      <View style={[styles.ring, { width: size, height: size }, on ? { backgroundColor: desk.sel, borderWidth: 0 } : { borderColor: onArt ? t.c.text : desk.text3 }]}>
        {on ? <Icon name="check" size={Math.round(size * 0.66)} color={t.c.text} weight={1.8} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', ...web({ cursor: 'pointer' }) },
  ring: { borderRadius: desk.radius.round, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
