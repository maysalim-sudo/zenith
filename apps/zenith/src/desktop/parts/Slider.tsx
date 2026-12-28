import { useRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { desk } from '@/ui/theme/desktop';
import { element, web } from './web';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** What a screen reader says. */
  text: string;
  onChange: (value: number) => void;
}

/** A number to drag, click or move with the arrows; what it changes follows at once. */
export function Slider({ label, value, min, max, step, text, onChange }: SliderProps) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const to = (v: number) => {
    const next = Math.min(max, Math.max(min, Math.round(v / step) * step));
    if (next !== value) onChange(next);
  };
  const at = (e: PointerEvent) => {
    const r = element(box.current)!.getBoundingClientRect();
    to(min + ((e.clientX - r.left - KNOB / 2) / (r.width - KNOB)) * (max - min));
  };
  const share = (value - min) / (max - min);
  const left = `calc(${share * 100}% - ${share * KNOB}px)` as unknown as number;
  return (
    <View
      ref={box}
      {...web({
        role: 'slider',
        tabIndex: 0,
        'aria-label': label,
        'aria-valuemin': min,
        'aria-valuemax': max,
        'aria-valuenow': value,
        'aria-valuetext': text,
        onPointerDown: (e: PointerEvent) => {
          if (e.button !== 0) return;
          element(box.current)!.setPointerCapture(e.pointerId);
          at(e);
        },
        onPointerMove: (e: PointerEvent) => e.buttons === 1 && at(e),
        onKeyDown: (e: KeyboardEvent) => {
          const by: Record<string, number> = { ArrowRight: value + step, ArrowUp: value + step, ArrowLeft: value - step, ArrowDown: value - step, PageUp: value + step * 4, PageDown: value - step * 4, Home: min, End: max };
          if (!(e.key in by)) return;
          e.preventDefault();
          to(by[e.key]);
        },
      })}
      style={styles.hit}
    >
      <View pointerEvents="none" style={styles.line}>
        <View style={[styles.fill, { width: `${share * 100}%` }]} />
      </View>
      <View pointerEvents="none" style={[styles.knob, { left }]} />
    </View>
  );
}

const KNOB = 16;
const styles = StyleSheet.create({
  hit: { width: 160, height: 24, justifyContent: 'center', ...web({ cursor: 'pointer', touchAction: 'none' }) },
  line: { height: 4, borderRadius: desk.radius.key, backgroundColor: desk.sel, overflow: 'hidden' },
  fill: { height: 4, backgroundColor: desk.onInk },
  knob: { position: 'absolute', width: KNOB, height: KNOB, borderRadius: desk.radius.round, backgroundColor: desk.onInk },
});
