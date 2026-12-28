import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { desk } from '@/ui/theme/desktop';
import { T } from './T';
import { element, web } from './web';

interface TrackProps {
  label: string;
  /** 0 to 1. */
  value: number;
  /** What's loaded, 0 to 1. */
  loaded?: number;
  color: string;
  /** What it says above the mouse. */
  say?: (at: number) => string;
  /** What a screen reader says. */
  text?: string;
  /** While it's held (null: let go). */
  onHold?: (at: number | null) => void;
  /** At once while dragging, or only when let go. */
  live?: boolean;
  onChange: (at: number) => void;
}

/** A line to click or drag on: the video's time, the volume. */
export function Track({ label, value, loaded = 0, color, say, text, onHold, live, onChange }: TrackProps) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const at = (e: PointerEvent) => {
    const r = element(box.current)!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width)));
  };
  const hold = (v: number) => {
    setHeld(v);
    onHold?.(v);
    if (live) onChange(v);
  };
  const shown = held ?? value;
  const bubble = held ?? over;
  return (
    <View
      ref={box}
      style={styles.hit}
      {...web({
        role: 'slider',
        'aria-label': label,
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': Math.round(shown * 100),
        'aria-valuetext': text,
        onPointerDown: (e: PointerEvent) => {
          if (e.button !== 0) return;
          element(box.current)!.setPointerCapture(e.pointerId);
          hold(at(e));
        },
        onPointerMove: (e: PointerEvent) => (held === null ? setOver(at(e)) : hold(at(e))),
        onPointerUp: (e: PointerEvent) => {
          if (held === null) return;
          setHeld(null);
          onHold?.(null);
          if (!live) onChange(at(e));
        },
        onPointerCancel: () => {
          setHeld(null);
          onHold?.(null);
        },
        onPointerLeave: () => setOver(null),
      })}
    >
      <View pointerEvents="none" style={[styles.line, { backgroundColor: desk.onArt }]}>
        <View style={[styles.fill, { width: `${loaded * 100}%`, backgroundColor: desk.onArtLine }]} />
        <View style={[styles.fill, { width: `${shown * 100}%`, backgroundColor: color }]} />
      </View>
      {over !== null || held !== null ? <View pointerEvents="none" style={[styles.knob, { left: `${shown * 100}%` }]} /> : null}
      {say && bubble !== null ? (
        <View pointerEvents="none" style={[styles.bubble, { left: `${bubble * 100}%` }]}>
          <T s="t12" w="500" c={desk.onInk}>
            {say(bubble)}
          </T>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hit: { flex: 1, height: 22, justifyContent: 'center', cursor: 'pointer' },
  line: { height: 4, borderRadius: desk.radius.key, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  knob: { position: 'absolute', width: 14, height: 14, marginLeft: -7, borderRadius: desk.radius.round, backgroundColor: desk.onInk },
  bubble: { position: 'absolute', bottom: 24, transform: [{ translateX: '-50%' }], paddingHorizontal: 8, height: 24, justifyContent: 'center', borderRadius: desk.radius.key, backgroundColor: desk.shadeDeep },
});
