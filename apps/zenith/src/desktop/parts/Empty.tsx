import { StyleSheet, View } from 'react-native';
import { useIsOffline } from '@zenith/api/lib/network';
import { desk } from '@/ui/theme/desktop';
import { Button } from './Button';
import { Icon } from './Icon';
import type { DeskIcon } from './icons';
import { T } from './T';

/** Nothing to show here, why, and what to do about it. */
export function Empty({ icon, text, action }: { icon?: DeskIcon; text: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.box}>
      {icon ? <Icon name={icon} size={22} color={desk.text3} /> : null}
      <T c={2} style={styles.text}>
        {text}
      </T>
      {action ? <Button label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

/** A part that didn't load: what, why, and Try again. */
export function Failed({ what, error, onRetry }: { what: string; error: unknown; onRetry: () => void }) {
  const offline = useIsOffline();
  const why = offline ? 'You’re offline. It will load when you’re back.' : ((error as Error | null)?.message ?? '');
  return <Empty icon={offline ? 'cloud-off' : undefined} text={`Couldn’t load ${what}. ${why}`} action={{ label: 'Try again', onPress: onRetry }} />;
}

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  text: { textAlign: 'center', maxWidth: 360 },
});
