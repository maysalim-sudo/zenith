import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useDesktop } from '@/ui/desktop';
import { makeStyles } from '@/ui/theme';

/**
 * A screen the phone shows as a bottom sheet (status, episode, sort, Trakt): on
 * the desktop it's a small window in the middle, closed by Esc or a click outside.
 */
export function DesktopDialog({ children }: { children: ReactNode }) {
  const desktop = useDesktop();
  const styles = useStyles();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  useEffect(() => {
    if (!desktop) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [desktop]);
  if (!desktop) return <>{children}</>;
  return (
    <View style={styles.backdrop}>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={styles.card} accessibilityViewIsModal>
        <ScrollView>{children}</ScrollView>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.c.scrim, padding: t.space.xl },
    card: { width: '100%', maxWidth: 440, maxHeight: '90%', borderRadius: t.radius.panel, overflow: 'hidden', borderWidth: t.size.hairline, borderColor: t.c.rim, backgroundColor: t.c.surface1 },
  })
);
