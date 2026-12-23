import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useDesktop } from '@/ui/desktop';
import { makeStyles, useTheme } from '@/ui/theme';
import { Text } from './Text';
import { PressableScale } from './PressableScale';

/**
 * The one way to add something, on every tab. Tab screens end above the
 * floating tab bar, so a plain bottom offset keeps it clear of the bar.
 */
export function Fab() {
  const t = useTheme();
  const styles = useStyles();
  // The desktop has no floating round button: a labelled one at the top right
  // (left of the screen's own header icon).
  if (useDesktop()) {
    return (
      <PressableScale onPress={() => router.push('/search')} accessibilityRole="button" accessibilityLabel="Search and add a show or movie" style={styles.top}>
        <Ionicons name="add" size={18} color={t.c.onAccent} />
        <Text variant="bodyStrong" style={{ color: t.c.onAccent }}>
          Add
        </Text>
      </PressableScale>
    );
  }
  return (
    <PressableScale
      onPress={() => router.push('/search')}
      scale={0.92}
      accessibilityRole="button"
      accessibilityLabel="Search and add a show or movie"
      style={styles.fab}
    >
      <LinearGradient colors={[t.c.accent, t.c.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fill}>
        <Ionicons name="add" size={30} color={t.c.onAccent} />
      </LinearGradient>
    </PressableScale>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
  top: {
    position: 'absolute',
    top: t.space.md,
    right: 88,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.xs,
    minHeight: 40,
    paddingHorizontal: t.space.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.c.accent,
  },
  fab: {
    position: 'absolute',
    right: t.space.lg,
    bottom: t.space.lg,
    width: 60,
    height: 60,
    borderRadius: t.radius.pill,
    shadowColor: t.c.accent,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  fill: { flex: 1, borderRadius: t.radius.pill, alignItems: 'center', justifyContent: 'center' },
})
);
