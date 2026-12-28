import { LinearGradient } from 'expo-linear-gradient';
import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { formatTimestamp } from '@/watch/lib/time';
import type { ControlsProps } from '@/watch/player/PlayerView';
import { Icon } from '../parts/Icon';
import type { DeskIcon } from '../parts/icons';
import { Key } from '../parts/Key';
import { useOnArt } from '../parts/onArt';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { Track } from '../parts/Track';
import { web } from '../parts/web';

interface Props extends ControlsProps {
  title: string;
  nextLabel: string | null;
  theater: boolean;
  onTheater: () => void;
  onPip?: () => void;
  onFullscreen: () => void;
  /** Right-click on the picture. */
  onMenu: (at: { x: number; y: number }) => void;
}

const DOUBLE_MS = 300;

/** The desktop's controls over the picture. A click pauses, a double click is full screen. */
export function Controls(p: Props) {
  const t = useTheme();
  const onArt = useOnArt();
  const { state, ready, visible, send } = p;
  const [held, setHeld] = useState<number | null>(null);
  const clicked = useRef(0);
  const duration = state?.duration ?? 0;
  const time = held !== null ? held * duration : (state?.time ?? 0);
  const volume = state?.muted ? 0 : (state?.volume ?? 1);
  const show = visible || held !== null;

  const click = () => {
    const now = Date.now();
    if (now - clicked.current < DOUBLE_MS) p.onFullscreen();
    clicked.current = now;
    send({ action: 'toggle' });
    p.wake();
  };
  return (
    <>
      {/* The server's page (and its ads) never gets a click while Zenith's controls are there. */}
      {ready ? (
        <View
          style={StyleSheet.absoluteFill}
          {...web({
            onClick: click,
            onContextMenu: (e: MouseEvent) => {
              e.preventDefault();
              p.onMenu({ x: e.clientX, y: e.clientY });
            },
          })}
        />
      ) : null}
      {/* Until it plays, the server's page has a title of its own there. */}
      {ready && show ? (
        <View pointerEvents="none" style={styles.top}>
          <LinearGradient colors={[desk.shade, 'transparent']} style={StyleSheet.absoluteFill} />
          <T s="t14" w="600" c={desk.onInk} numberOfLines={1} style={styles.title}>
            {p.title}
          </T>
        </View>
      ) : null}
      {p.skipIntro ? (
        <Tap label="Skip intro" hover={desk.shadeDeep} onPress={p.skipIntro} style={[styles.intro, onArt]}>
          <T w="500" c={desk.onInk}>
            Skip intro
          </T>
          <Key>S</Key>
        </Tap>
      ) : null}
      {ready && show ? (
        <View style={styles.foot} pointerEvents="box-none" {...web({ onMouseMove: p.wake })}>
          <LinearGradient pointerEvents="none" colors={['transparent', desk.shadeDeep]} style={StyleSheet.absoluteFill} />
          <View style={styles.time}>
            <T s="t12" c={desk.onInk} style={styles.clock}>
              {formatTimestamp(time)}
            </T>
            <Track
              label="Time"
              value={duration ? time / duration : 0}
              loaded={duration ? Math.min(1, (state?.buffered ?? 0) / duration) : 0}
              color={t.c.accent}
              text={`${formatTimestamp(time)} of ${formatTimestamp(duration)}`}
              say={(at) => formatTimestamp(at * duration)}
              onHold={setHeld}
              onChange={(at) => send({ action: 'seek', time: at * duration })}
            />
            <T s="t12" c={desk.onInk} style={[styles.clock, styles.right]}>
              -{formatTimestamp(duration - time)}
            </T>
          </View>
          <View style={styles.buttons}>
            <Control icon={state?.playing ? 'pause' : 'play'} filled label={state?.playing ? 'Pause' : 'Play'} keys="Space" size={21} onPress={() => send({ action: 'toggle' })} edge="left" />
            <Control icon="rotate-cw" flip label={`Back ${p.skipSeconds} s`} keys="←" onPress={() => send({ action: 'seekBy', delta: -p.skipSeconds })} />
            <Control icon="rotate-cw" label={`Forward ${p.skipSeconds} s`} keys="→" onPress={() => send({ action: 'seekBy', delta: p.skipSeconds })} />
            {p.onNext && p.nextLabel ? <Control icon="skip-forward" label={`Next: ${p.nextLabel}`} keys="N" onPress={p.onNext} /> : null}
            <Control icon="volume-2" off={volume === 0} label={volume === 0 ? 'Sound on' : 'Mute'} keys="M" onPress={() => send({ action: 'setMuted', muted: !state?.muted })} />
            <View style={styles.volume}>
              <Track
                label="Volume"
                live
                value={volume}
                color={desk.onInk}
                onChange={(at) => {
                  if (state?.muted && at > 0) send({ action: 'setMuted', muted: false });
                  send({ action: 'setVolume', volume: Math.round(at * 20) / 20 });
                }}
              />
            </View>
            <View style={styles.grow} />
            {(state?.qualities.length ?? 0) > 1 ? (
              <Control label="Quality" onPress={() => p.openMenu('quality')}>
                <T s="t12" w="600" c={desk.onInk}>
                  {state?.quality === 'auto' ? 'Auto' : state?.quality}
                </T>
              </Control>
            ) : null}
            <Control icon="captions" on={(state?.track ?? -1) >= 0} label="Subtitles" keys="C" onPress={() => p.openMenu('subtitles')} />
            <Control icon="settings" label="Player menu" onPress={() => p.openMenu('root')} />
            {p.onPip ? <Control icon="picture-in-picture-2" label="Small window" keys="P" onPress={p.onPip} /> : null}
            {p.fullscreen ? null : <Control icon="rectangle-horizontal" on={p.theater} label="Theater" keys="T" onPress={p.onTheater} />}
            <Control icon="maximize" on={p.fullscreen} label={p.fullscreen ? 'Leave full screen' : 'Full screen'} keys="F" onPress={p.onFullscreen} edge="right" />
          </View>
        </View>
      ) : null}
    </>
  );
}

interface ControlProps {
  icon?: DeskIcon;
  label: string;
  keys?: string;
  size?: number;
  filled?: boolean;
  flip?: boolean;
  on?: boolean;
  off?: boolean;
  /** At the picture's edge, its words start or end there. */
  edge?: 'left' | 'right';
  onPress: () => void;
  children?: ReactNode;
}

/** A button on the picture; what it does and its key show above it under the mouse. */
export function Control({ icon, label, keys, size = 19, filled, flip, on, off, edge, onPress, children }: ControlProps) {
  const t = useTheme();
  return (
    <Tap label={label} hover={desk.selHover} onPress={onPress} style={styles.control}>
      {({ hovered }) => (
        <>
          {icon ? (
            <View style={[flip && styles.flip, off && styles.off]}>
              <Icon name={icon} size={size} color={on ? t.c.accent : desk.onInk} filled={filled} weight={1.75} />
            </View>
          ) : null}
          {children}
          {hovered ? (
            <View pointerEvents="none" style={[styles.words, edge === 'left' ? styles.fromLeft : edge === 'right' ? styles.fromRight : styles.middle]}>
              <T s="t12" w="500" c={desk.onInk} numberOfLines={1}>
                {label}
              </T>
              {keys ? <Key>{keys}</Key> : null}
            </View>
          ) : null}
        </>
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 0, right: 0, top: 0, height: 90, paddingHorizontal: 24, paddingTop: 20 },
  title: { maxWidth: '70%' },
  intro: { position: 'absolute', right: 24, top: 14, height: 30, paddingLeft: 12, paddingRight: 8, gap: 8, flexDirection: 'row', alignItems: 'center', borderRadius: desk.radius.row },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 170, justifyContent: 'flex-end', paddingBottom: 14 },
  time: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, gap: 12 },
  clock: { minWidth: 34, fontVariant: ['tabular-nums'] },
  right: { minWidth: 40, textAlign: 'right' },
  buttons: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15, height: 40, gap: 2 },
  control: { minWidth: 36, height: 34, paddingHorizontal: 7, borderRadius: desk.radius.row, alignItems: 'center', justifyContent: 'center' },
  flip: { transform: [{ scaleX: -1 }] },
  off: { opacity: 0.45 },
  volume: { width: 72, flexDirection: 'row', marginLeft: 4 },
  grow: { flex: 1 },
  words: { position: 'absolute', bottom: 40, height: 28, paddingHorizontal: 9, gap: 8, flexDirection: 'row', alignItems: 'center', borderRadius: desk.radius.key, backgroundColor: desk.shadeDeep },
  middle: { left: '50%', transform: [{ translateX: '-50%' }] },
  fromLeft: { left: 0 },
  fromRight: { right: 0 },
});
