import { useRef, useState } from 'react';
import { PanResponder, View, type LayoutChangeEvent } from 'react-native';
import { Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

/**
 * Drag along the bar to pick a page; the page jumps when you let go. `reversed` runs it right to
 * left, for manga read right to left.
 */
export function PageSlider({ page, total, reversed, onChange }: { page: number; total: number; reversed?: boolean; onChange: (page: number) => void }) {
  const t = useTheme();
  const [width, setWidth] = useState(1);
  const [drag, setDrag] = useState<number | null>(null);
  const state = useRef({ width: 1, total, reversed, onChange });
  state.current = { width, total, reversed, onChange };

  const at = (x: number) => {
    const { width: w, total: n, reversed: r } = state.current;
    const f = Math.min(1, Math.max(0, x / w));
    return Math.round((r ? 1 - f : f) * (n - 1));
  };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => setDrag(at(e.nativeEvent.locationX)),
      onPanResponderMove: (e) => setDrag(at(e.nativeEvent.locationX)),
      onPanResponderRelease: (e) => {
        state.current.onChange(at(e.nativeEvent.locationX));
        setDrag(null);
      },
      onPanResponderTerminate: () => setDrag(null),
    })
  ).current;

  const shown = drag ?? page;
  const f = total > 1 ? shown / (total - 1) : 0;
  const x = (reversed ? 1 - f : f) * width;
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <View
        onLayout={(e: LayoutChangeEvent) => setWidth(Math.max(1, e.nativeEvent.layout.width))}
        {...pan.panHandlers}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Page"
        accessibilityValue={{ min: 1, max: total, now: shown + 1 }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(Math.min(total - 1, Math.max(0, page + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
        style={{ height: 32, justifyContent: 'center' }}
      >
        <View pointerEvents="none" style={{ height: 4, borderRadius: 2, backgroundColor: t.c.fillSelected }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: reversed ? x : 0, width: reversed ? width - x : x, height: 4, borderRadius: 2, backgroundColor: t.c.accent }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: x - 8, width: 16, height: 16, borderRadius: 8, backgroundColor: t.c.accent }} />
      </View>
      <Txt variant="meta" tone="secondary" center>
        {`${shown + 1} / ${total}`}
      </Txt>
    </View>
  );
}
