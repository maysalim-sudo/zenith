import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { STUCK_MS } from '@/lib/boot';
import { WindowStrip } from '@/desktop/shell/WindowStrip';
import { makeStyles } from '@/ui/theme';
import { Button } from './Button';
import { Text } from './Text';
import { ZenithLoader } from './ZenithLoader';

/** While the app starts. After STUCK_MS it says so instead of spinning quietly. */
export function BootScreen({ onStuck }: { onStuck?: () => void }) {
  const styles = useStyles();
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setStuck(true);
      onStuck?.();
    }, STUCK_MS);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={styles.screen}>
      <WindowStrip />
      <ZenithLoader size={96} />
      {stuck && (
        <>
          <Text tone="muted" style={styles.center}>
            {Platform.OS === 'web' ? 'Starting is taking longer than it should.' : 'Starting is taking longer than it should. Close Zenith and open it again.'}
          </Text>
          {Platform.OS === 'web' && <Button label="Reload" onPress={() => window.location.reload()} />}
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.c.page, alignItems: 'center', justifyContent: 'center', gap: t.space.lg, padding: t.space.xxl },
    center: { textAlign: 'center', maxWidth: 320 },
  })
);
