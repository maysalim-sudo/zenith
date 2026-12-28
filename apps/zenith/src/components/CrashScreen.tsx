import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import { crashDetails } from '@/lib/boot';
import { WindowStrip } from '@/desktop/shell/WindowStrip';
import { makeStyles } from '@/ui/theme';
import { Button } from './Button';
import { Logo } from './Logo';
import { Text } from './Text';

/** Instead of a dead or white screen when something throws while drawing. */
export function CrashScreen({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  const styles = useStyles();
  const [copied, setCopied] = useState(false);
  const details = () => crashDetails(error, Platform.OS, new Date());
  const share = async () => {
    try {
      if (Platform.OS === 'web') {
        await navigator.clipboard.writeText(details());
        setCopied(true);
      } else await Share.share({ message: details() });
    } catch {
      // Nothing to do: the message is on screen.
    }
  };
  const home = () => {
    if (Platform.OS === 'web') return window.location.assign('/');
    try {
      router.replace('/');
    } catch {
      // The navigator may be what broke; trying again rebuilds it.
    }
    void retry();
  };
  return (
    <View style={styles.screen}>
      <WindowStrip />
      <Logo size={72} />
      <Text variant="heading" style={styles.center}>
        Something broke
      </Text>
      <Text tone="muted" style={styles.center} numberOfLines={4}>
        {error.message}
      </Text>
      <Button label="Try again" onPress={() => void retry()} style={styles.button} />
      <Button label="Go home" variant="secondary" onPress={home} style={styles.button} />
      <Button label={copied ? 'Copied' : Platform.OS === 'web' ? 'Copy details' : 'Share details'} variant="secondary" onPress={share} style={styles.button} />
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.c.page, alignItems: 'center', justifyContent: 'center', gap: t.space.md, padding: t.space.xxl },
    center: { textAlign: 'center', maxWidth: 420 },
    button: { minWidth: 200 },
  })
);
