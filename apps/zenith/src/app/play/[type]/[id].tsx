import { router, useLocalSearchParams } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { windowLabel } from '@/desktop/windows/label';
import { PipScreen } from '@/desktop/watching/PipScreen';
import { WatchScreen } from '@/desktop/watching/WatchScreen';
import { useDesktop } from '@/ui/desktop';
import { WatchSession } from '@/watch/WatchSession';
import { chrome } from '@/watch/player/chrome';

/**
 * Plays an episode or movie: fullscreen, in landscape on the phone; on the desktop with its
 * episodes beside it (src/desktop/watching).
 * zenithstreaming://play/tv/1396?season=2&episode=5 lands here.
 */
export default function PlayRoute() {
  const desktop = useDesktop();
  if (windowLabel === 'player') return <PipScreen />;
  return desktop ? <WatchScreen /> : <PlayScreen />;
}

function PlayScreen() {
  const p = useLocalSearchParams<{ type: string; id: string; season?: string; episode?: string; autoplay?: string }>();
  const type = p.type === 'movie' ? 'movie' : 'tv';

  // Landscape while playing; back to normal on the way out.
  useEffect(() => {
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    return () => {
      void ScreenOrientation.unlockAsync().catch(() => {});
    };
  }, []);

  return (
    <View style={styles.root}>
      <WatchSession
        type={type}
        id={Number(p.id)}
        season={type === 'tv' ? Math.max(1, Number(p.season) || 1) : undefined}
        episode={type === 'tv' ? Math.max(1, Number(p.episode) || 1) : undefined}
        autoplay={p.autoplay === '1'}
        fullscreen
        onFullscreenChange={(on) => !on && router.back()}
        onBack={() => router.back()}
        onEpisode={(season, episode) => router.setParams({ season: String(season), episode: String(episode), autoplay: '1' })}
      />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: chrome.black } });
