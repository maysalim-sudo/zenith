import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '@/ui/kit/Icon';
import { makeStyles } from '@/ui/theme';
import { chrome } from './chrome';

/** Desktop: the mute button and a volume slider (drag or click anywhere on it). */
export default function VolumeSlider({ volume, muted, onChange, onMute }: { volume: number; muted: boolean; onChange: (v: number) => void; onMute: () => void }) {
  const styles = useStyles();
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const box = useRef({ x: 0, width: 1 });
  const [drag, setDrag] = useState<number | null>(null);
  const measure = () => {
    // On the desktop the element's box is there at once; elsewhere it comes back from measureInWindow.
    const el = ref.current as unknown as { getBoundingClientRect?: () => { left: number; width: number } } | null;
    if (el?.getBoundingClientRect) {
      const r = el.getBoundingClientRect();
      box.current = { x: r.left, width: Math.max(r.width, 1) };
      return;
    }
    ref.current?.measureInWindow((x: number, _y: number, width: number) => (box.current = { x, width: Math.max(width, 1) }));
  };
  const at = (pageX: number) => Math.round(Math.min(1, Math.max(0, (pageX - box.current.x) / box.current.width)) * 20) / 20;
  const shown = drag ?? (muted ? 0 : volume);
  const icon = shown === 0 ? 'volume-mute' : shown < 0.5 ? 'volume-low' : 'volume-high';
  return (
    <View style={styles.row}>
      <Pressable onPress={onMute} accessibilityRole="button" accessibilityLabel={muted ? 'Unmute' : 'Mute'} style={styles.mute}>
        <Icon name={icon} color={chrome.white} size={20} />
      </Pressable>
      <View
        ref={ref}
        onLayout={measure}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Volume"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(shown * 100) }}
        style={styles.hit}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          measure();
          const v = at(e.nativeEvent.pageX);
          setDrag(v);
          onChange(v);
        }}
        onResponderMove={(e) => {
          const v = at(e.nativeEvent.pageX);
          setDrag(v);
          onChange(v);
        }}
        onResponderRelease={() => setDrag(null)}
        onResponderTerminate={() => setDrag(null)}
      >
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${shown * 100}%` }]} />
        </View>
        <View style={[styles.thumb, { left: `${shown * 100}%` }]} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center' },
    mute: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    hit: { width: 90, height: 28, justifyContent: 'center' },
    track: { height: 4, borderRadius: 2, backgroundColor: chrome.white20, overflow: 'hidden' },
    fill: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: chrome.white },
    thumb: { position: 'absolute', width: 12, height: 12, borderRadius: t.radius.pill, marginLeft: -6, backgroundColor: chrome.white },
  })
);
