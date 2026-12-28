import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { web } from './web';

/** On or off, at once. */
export function Switch({ label, value, disabled, onChange }: { label: string; value: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  const t = useTheme();
  const flip = () => !disabled && onChange(!value);
  return (
    <View
      {...web({
        role: 'switch',
        tabIndex: disabled ? -1 : 0,
        'aria-checked': value,
        'aria-label': label,
        'aria-disabled': disabled,
        onClick: flip,
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          if (!e.repeat) flip();
        },
      })}
      style={[styles.track, { backgroundColor: value ? t.c.accent : t.c.surface4 }, disabled && styles.off]}
    >
      <View style={[styles.knob, value ? { right: 2, backgroundColor: t.c.onAccent } : { left: 2, backgroundColor: desk.text2 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: 36, height: 20, borderRadius: desk.radius.round, ...web({ cursor: 'pointer' }) },
  knob: { position: 'absolute', top: 2, width: 16, height: 16, borderRadius: desk.radius.round },
  off: { opacity: 0.5 },
});
