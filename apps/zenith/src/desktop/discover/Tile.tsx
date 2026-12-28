import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { Icon } from '../parts/Icon';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { element, web } from '../parts/web';

/** Under the picture: the name and one line. */
export const TILE_WORDS = 44;
export const TILE_GAP = 18;

interface TileProps {
  title: string;
  line: string;
  width: number;
  height: number;
  art: ReactNode;
  onOpen: (at: { x: number; y: number }) => void;
  onMenu: (at: { x: number; y: number }) => void;
  /** The round button under the mouse; it's in the right-click menu too. */
  plus?: { label: string; run: () => void };
  /** Words over the foot of a wide picture instead of under it. */
  wide?: boolean;
}

const middle = (e: MouseEvent) => {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
  // Enter has no place of its own.
  return e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : { x: r.left + 20, y: r.top + 40 };
};

/** A title to discover: click opens it, right-click asks what else. */
export function Tile({ title, line, width, height, art, onOpen, onMenu, plus, wide }: TileProps) {
  const t = useTheme();
  const [near, setNear] = useState(false);
  return (
    <View
      style={{ width }}
      {...web({
        dataSet: { tile: 'true' },
        onMouseEnter: () => setNear(true),
        onMouseLeave: () => setNear(false),
        onContextMenu: (e: MouseEvent) => {
          e.preventDefault();
          onMenu(middle(e));
        },
      })}
    >
      <Tap label={line ? `${title}, ${line}` : title} hover={null} accessibilityRole="link" onPress={(e) => onOpen(middle(e as unknown as MouseEvent))} style={wide ? styles.wide : styles.poster}>
        <View style={[styles.art, { height, backgroundColor: t.c.surface2 }, wide && styles.wide]}>
          {art}
          {near ? <View style={[StyleSheet.absoluteFill, { backgroundColor: desk.hover }]} pointerEvents="none" /> : null}
        </View>
        {wide ? null : (
          <View style={styles.words}>
            <T w="500" numberOfLines={1}>
              {title}
            </T>
            <T s="t12" c={2} numberOfLines={1}>
              {line}
            </T>
          </View>
        )}
      </Tap>
      {near && plus ? (
        <Tap label={plus.label} onPress={plus.run} hover={desk.onInkHover} style={styles.plus} {...({ title: plus.label } as object)}>
          <Icon name="plus" size={16} color={desk.ink} weight={2} />
        </Tap>
      ) : null}
    </View>
  );
}

/** The arrow keys go from tile to tile, wherever those are on the page. */
export function walkTiles(e: KeyboardEvent, box: unknown) {
  const from = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-tile]');
  if (!from || !/^Arrow/.test(e.key) || e.ctrlKey || e.altKey || e.metaKey) return;
  const all = [...(element(box)?.querySelectorAll<HTMLElement>('[data-tile]') ?? [])];
  const at = all.indexOf(from);
  const here = from.getBoundingClientRect();
  let to: HTMLElement | undefined;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') to = all[at + (e.key === 'ArrowLeft' ? -1 : 1)];
  else {
    const down = e.key === 'ArrowDown';
    const far = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      // The nearest line first, then the one most straight above or below.
      return Math.abs(r.top - here.top) * 10 + Math.abs(r.left - here.left);
    };
    const there = all.filter((el) => (down ? el.getBoundingClientRect().top > here.top + 20 : el.getBoundingClientRect().top < here.top - 20));
    to = there.sort((a, b) => far(a) - far(b))[0];
  }
  e.preventDefault();
  to?.querySelector<HTMLElement>('[role=link],a')?.focus();
}

const styles = StyleSheet.create({
  poster: { borderRadius: desk.radius.poster },
  art: { borderRadius: desk.radius.poster, overflow: 'hidden' },
  wide: { borderRadius: desk.radius.menu },
  words: { height: TILE_WORDS, paddingTop: 7 },
  plus: { position: 'absolute', right: 8, top: 8, width: 28, height: 28, borderRadius: desk.radius.round, backgroundColor: desk.onInk, alignItems: 'center', justifyContent: 'center' },
});
