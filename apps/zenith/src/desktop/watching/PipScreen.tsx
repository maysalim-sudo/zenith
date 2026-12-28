import { getCurrentWindow } from '@tauri-apps/api/window';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { formatTimestamp } from '@/watch/lib/time';
import { chrome } from '@/watch/player/chrome';
import type { KeyAction } from '@/watch/player/controls';
import type { ControlsProps } from '@/watch/player/PlayerView';
import type { PlayerHandle } from '@/watch/player/types';
import { WatchSession } from '@/watch/WatchSession';
import { epName } from '../library/view';
import { Icon } from '../parts/Icon';
import type { DeskIcon } from '../parts/icons';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { Track } from '../parts/Track';
import { web } from '../parts/web';
import { closePip, onBringBack, onOtherPlaying, pipSays } from '../windows/pip';
import { pipPath } from '../windows/pipPath';
import { useWatching } from './useWatching';

/** How often it says where it is, in case it's gone before it can answer. */
const TELL_MS = 4000;

/** The small window over everything else: the picture, and only what you need for it. */
export function PipScreen() {
  const w = useWatching();
  const by = useLocalSearchParams<{ by?: string }>().by ?? 'main';
  const player = useRef<PlayerHandle>(null);

  const where = () => pipPath(w.spot());
  const now = useRef(where);
  now.current = where;
  const back = () => void pipSays('back', now.current(), by);
  useEffect(() => {
    const tell = () => void pipSays('open', now.current(), by);
    tell();
    const timer = setInterval(tell, TELL_MS);
    const off = [onBringBack(back), onOtherPlaying(closePip)];
    return () => {
      clearInterval(timer);
      off.forEach((f) => f());
    };
  }, [by]); // eslint-disable-line react-hooks/exhaustive-deps

  const onKey = (a: KeyAction): boolean => {
    if (a === 'pip' || a === 'fullscreen') back();
    else if (a !== 'close' && a !== 'theater' && a !== 'lights' && a !== 'watched') return false;
    return true;
  };
  const title = [w.details?.title, w.type === 'tv' ? epName({ season: w.season!, episode: w.episode! }) : null].filter(Boolean).join(' · ');

  return (
    <View style={styles.page}>
      <WatchSession
        type={w.type}
        id={w.id}
        season={w.season}
        episode={w.episode}
        from={w.asked}
        autoplay
        fullscreen={false}
        onFullscreenChange={back}
        onEpisode={(season, episode) => w.go({ type: w.type, id: w.id, season, episode })}
        next={w.next}
        onState={w.heard}
        onKey={onKey}
        playerRef={player}
        controls={(c) => <Small {...c} title={title} onBack={back} />}
      />
    </View>
  );
}

function Small({ title, onBack, ...p }: ControlsProps & { title: string; onBack: () => void }) {
  const t = useTheme();
  const { state, ready, send } = p;
  const [held, setHeld] = useState<number | null>(null);
  const duration = state?.duration ?? 0;
  const time = held !== null ? held * duration : (state?.time ?? 0);
  const show = p.visible || held !== null || !ready;
  // Held anywhere on the picture, it moves.
  const drag = web({
    onMouseDown: (e: MouseEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      void getCurrentWindow().startDragging();
    },
  });
  return (
    <>
      {ready ? <View style={StyleSheet.absoluteFill} {...drag} /> : null}
      {show ? (
        <View style={styles.top} {...drag}>
          <LinearGradient pointerEvents="none" colors={[desk.shadeDeep, 'transparent']} style={StyleSheet.absoluteFill} />
          <T w="600" c={desk.onInk} numberOfLines={1} style={styles.title}>
            {title}
          </T>
          <Round icon="maximize" size={16} label="Back to the big window" onPress={onBack} />
          <Round icon="x" size={18} label="Close" onPress={closePip} />
        </View>
      ) : null}
      {ready && show ? (
        <>
          <View style={styles.middle} pointerEvents="box-none">
            <Round icon="rotate-cw" flip size={22} label={`Back ${p.skipSeconds} s`} onPress={() => send({ action: 'seekBy', delta: -p.skipSeconds })} />
            <Round icon={state?.playing ? 'pause' : 'play'} filled size={32} label={state?.playing ? 'Pause' : 'Play'} onPress={() => send({ action: 'toggle' })} />
            <Round icon="skip-forward" filled size={24} label="Next" onPress={p.onNext} />
          </View>
          <View style={styles.foot} pointerEvents="box-none">
            <LinearGradient pointerEvents="none" colors={['transparent', desk.shadeDeep]} style={StyleSheet.absoluteFill} />
            <View style={styles.times} pointerEvents="none">
              <T s="t12" c={desk.onInk}>
                {formatTimestamp(time)}
              </T>
              <T s="t12" c={desk.onInk}>
                -{formatTimestamp(duration - time)}
              </T>
            </View>
            <View style={styles.track}>
              <Track
                label="Time"
                value={duration ? time / duration : 0}
                loaded={duration ? Math.min(1, (state?.buffered ?? 0) / duration) : 0}
                color={t.c.accent}
                text={`${formatTimestamp(time)} of ${formatTimestamp(duration)}`}
                onHold={setHeld}
                onChange={(at) => send({ action: 'seek', time: at * duration })}
              />
            </View>
          </View>
        </>
      ) : null}
    </>
  );
}

function Round({ icon, label, size, filled, flip, onPress }: { icon: DeskIcon; label: string; size: number; filled?: boolean; flip?: boolean; onPress?: () => void }) {
  return (
    <Tap
      label={label}
      hover={desk.selHover}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.round, { width: size + 14, height: size + 14 }, flip && styles.flip, !onPress && styles.off]}
      {...web({ onMouseDown: (e: MouseEvent) => (e.stopPropagation(), e.preventDefault()) })}
    >
      <Icon name={icon} size={size} color={desk.onInk} filled={filled} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: chrome.black },
  top: { position: 'absolute', left: 0, right: 0, top: 0, height: 56, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8, paddingBottom: 10, gap: 2 },
  title: { flex: 1 },
  middle: { ...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 26 },
  round: { borderRadius: desk.radius.round, alignItems: 'center', justifyContent: 'center' },
  flip: { transform: [{ scaleX: -1 }] },
  off: { opacity: 0.4 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 76, justifyContent: 'flex-end' },
  times: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 },
  track: { flexDirection: 'row', paddingHorizontal: 16, height: 26 },
});
