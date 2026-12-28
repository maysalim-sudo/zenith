import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { backdrop } from '@zenith/api/lib/format';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { useKeyLayer } from '../keys/useKeys';
import { clock } from '../library/view';
import { Button } from '../parts/Button';
import { Icon } from '../parts/Icon';
import { useOnArt } from '../parts/onArt';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { element, web } from '../parts/web';
import { drop, dropIndex, moveTo, strip, ticks, timeOf, type TonightItem } from './model';
import { tonight } from './store';

const TOP = 30;
const HEIGHT = 236;
/** The pointer has to move this far before a click becomes a drag. */
const SLOP = 4;
/** Dragged this near the strip's edge, it scrolls. */
const SHORE = 56;

interface StripProps {
  list: TonightItem[];
  now: Date;
  width: number;
  picked: string | null;
  onPick: (id: string) => void;
  onPlay: (i: TonightItem) => void;
  onOff: (i: TonightItem) => void;
  onMenu: (i: TonightItem, at: { x: number; y: number }) => void;
  onAdd: () => void;
}

interface Drag {
  id: string;
  /** Where in the block it was taken. */
  grip: number;
  /** The block's left edge now. */
  x: number;
  index: number;
}

export function StripView({ list, now, width, picked, onPick, onPlay, onOff, onMenu, onAdd }: StripProps) {
  const t = useTheme();
  const box = useRef<ComponentRef<typeof View>>(null);
  const press = useRef<{ id: string; from: number; grip: number; at: number } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  const shown = useMemo(() => (drag ? moveTo(list, drag.id, drag.index) : list), [list, drag]);
  const s = useMemo(() => strip(shown, width), [shown, width]);
  const marks = useMemo(() => ticks(s, shown, now, width), [s, shown, now, width]);
  const others = useMemo(() => (drag ? strip(drop(list, drag.id), width) : null), [list, drag?.id, width]); // eslint-disable-line react-hooks/exhaustive-deps

  const inStrip = (clientX: number) => {
    const el = element(box.current)!;
    return clientX - el.getBoundingClientRect().left + el.scrollLeft;
  };
  const follow = () => {
    const p = press.current;
    if (!p) return;
    const without = strip(drop(list, p.id), width);
    // It stays on the strip: from the first place to the last.
    const x = Math.max(0, Math.min(inStrip(p.at) - p.grip, without.end));
    setDrag({ id: p.id, grip: p.grip, x, index: dropIndex(without, x) });
  };

  // Near an edge the strip moves along under the block.
  const dragging = drag !== null;
  const latest = useRef(follow);
  latest.current = follow;
  useEffect(() => {
    if (!dragging) return;
    let frame = 0;
    const step = () => {
      const el = element(box.current);
      const p = press.current;
      if (el && p) {
        const r = el.getBoundingClientRect();
        const by = p.at < r.left + SHORE ? -10 : p.at > r.right - SHORE ? 10 : 0;
        const was = el.scrollLeft;
        if (by) el.scrollLeft += by;
        if (el.scrollLeft !== was) latest.current();
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [dragging]);

  const stop = () => {
    press.current = null;
    setDrag(null);
  };
  useKeyLayer(dragging, (e) => {
    e.preventDefault();
    if (e.key === 'Escape') stop();
  });
  // Taken off or watched while it was held.
  useEffect(() => {
    if (drag && !list.some((i) => i.id === drag.id)) stop();
  }, [list, drag]);

  useEffect(() => {
    if (picked) document.getElementById(`tonight-${picked}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [picked, list]);

  const hold = (id: string) => ({
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as HTMLElement).closest('[role=button]')) return;
      const b = s.blocks.find((x) => x.id === id)!;
      press.current = { id, from: e.clientX, at: e.clientX, grip: inStrip(e.clientX) - b.x };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      const p = press.current;
      if (!p || p.id !== id) return;
      p.at = e.clientX;
      if (drag || Math.abs(e.clientX - p.from) > SLOP) follow();
    },
    onPointerUp: () => {
      if (!press.current) return;
      onPick(id);
      if (drag) tonight.moveTo(id, drag.index);
      stop();
    },
    onPointerCancel: stop,
  });

  const byId = new Map(shown.map((i) => [i.id, i]));
  const at = new Map(s.blocks.map((b, n) => [b.id, { ...b, n }]));
  return (
    <View
      ref={box}
      style={[styles.box, { width }]}
      {...web({ role: 'listbox', tabIndex: list.length ? 0 : -1, 'aria-label': 'Tonight’s plan', 'aria-orientation': 'horizontal', 'aria-activedescendant': picked ? `tonight-${picked}` : undefined })}
    >
      <View style={{ width: Math.max(width, s.end - 4), height: TOP + HEIGHT }}>
        <T s="t12" w="600" c={t.c.accent} style={styles.now}>
          Now {timeOf(now)}
        </T>
        {marks.map((m) => (
          <View key={m.label} style={[styles.mark, { left: m.x }]}>
            <T s="t12" c={3}>
              {m.label}
            </T>
          </View>
        ))}
        <View style={styles.line} />
        {/* In the list's own order, so a block stays the same element while it moves. */}
        {[...at.values()]
          .sort((a, b) => (a.id < b.id ? -1 : 1))
          .map((b) => {
            const i = byId.get(b.id)!;
            const mine = drag?.id === b.id;
            return (
              <Block
                key={b.id}
                item={i}
                x={mine ? drag.x : b.x}
                width={b.width}
                first={b.n === 0}
                place={`${b.n + 1} of ${shown.length}`}
                held={mine}
                quiet={dragging}
                picked={picked === b.id}
                hold={hold(b.id)}
                onPlay={() => onPlay(i)}
                onOff={() => onOff(i)}
                onMenu={(p) => onMenu(i, p)}
              />
            );
          })}
        {!list.length || (s.room !== null && !drag) ? (
          <Tap label={s.room && list.length ? `Add something, room for ${clock(s.room)}` : 'Add something'} onPress={onAdd} style={[styles.slot, { left: s.end, width: width - s.end }]}>
            <Icon name="plus" size={18} color={desk.text2} />
            <T s="t12" c={2} style={styles.room}>
              {list.length ? `Room for\n${clock(s.room!)}` : 'Add something'}
            </T>
          </Tap>
        ) : null}
      </View>
    </View>
  );
}

interface BlockProps {
  item: TonightItem;
  x: number;
  width: number;
  first: boolean;
  place: string;
  held: boolean;
  /** Something is being dragged: no buttons under the mouse. */
  quiet: boolean;
  picked: boolean;
  hold: object;
  onPlay: () => void;
  onOff: () => void;
  onMenu: (at: { x: number; y: number }) => void;
}

function Block({ item, x, width, first, place, held, quiet, picked, hold, onPlay, onOff, onMenu }: BlockProps) {
  const t = useTheme();
  const onArt = useOnArt();
  const [hovered, setHovered] = useState(false);
  const over = hovered && !quiet;
  const length = `${item.about ? 'about ' : ''}${clock(item.minutes)}`;
  // A narrow block has room for the short line only.
  const narrow = width < 150;
  const line = narrow ? item.line.split(' · ')[0] : item.line;
  return (
    <View
      {...web({
        id: `tonight-${item.id}`,
        role: 'option',
        'aria-selected': picked,
        'aria-label': `${item.title}, ${item.line}, ${length}, ${place}`,
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
        onDoubleClick: (e: MouseEvent) => !(e.target as HTMLElement).closest('[role=button]') && onPlay(),
        onContextMenu: (e: MouseEvent) => {
          e.preventDefault();
          onMenu({ x: e.clientX, y: e.clientY });
        },
        ...hold,
      })}
      style={[
        styles.block,
        { width, backgroundColor: t.c.surface3, transform: [{ translateX: x }] },
        held ? styles.held : t.reduceMotion ? null : web({ transitionProperty: 'transform', transitionDuration: `${t.motion.fast}ms`, transitionTimingFunction: 'ease-out' }),
      ]}
    >
      {item.art ? <Image source={{ uri: backdrop(item.art, width > 420 ? 'w1280' : 'w780')! }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={item.id} pointerEvents="none" /> : null}
      <LinearGradient colors={['transparent', desk.shadeDeep]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      {first || over ? (
        <View style={styles.play}>
          <Button label="Play" icon="play" kind="main" iconOnly={width < 110} onPress={onPlay} />
        </View>
      ) : null}
      <View style={styles.words} pointerEvents="none">
        <T s={narrow ? 't14' : 't16'} w="600" numberOfLines={1}>
          {item.title}
        </T>
        <View style={styles.facts}>
          {width > 104 ? (
            <T s="t12" c={desk.onArtText} numberOfLines={1} style={styles.fact}>
              {line}
            </T>
          ) : null}
          <T s="t12" c={desk.onArtText} numberOfLines={1}>
            {length}
          </T>
        </View>
      </View>
      {over || held ? (
        <>
          <LinearGradient colors={[desk.shadeMid, 'transparent']} style={styles.top} pointerEvents="none" />
          <View style={styles.grip} pointerEvents="none">
            <Icon name="grip-vertical" color={t.c.text} />
          </View>
        </>
      ) : null}
      {over ? (
        <Tap label={`Take ${item.title} off Tonight`} onPress={onOff} style={[styles.off, onArt]}>
          <Icon name="x" color={t.c.text} />
        </Tap>
      ) : null}
      {picked || over || held ? <View pointerEvents="none" style={[styles.ring, { borderColor: picked ? t.c.accent : desk.onArtLine }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginLeft: 28, overflow: 'auto' as 'scroll', ...web({ outlineStyle: 'none', overflowY: 'hidden', scrollbarWidth: 'thin' }) },
  now: { position: 'absolute', left: 0, top: 0 },
  mark: { position: 'absolute', top: 0, height: 18, borderLeftWidth: 1, borderColor: desk.line, paddingLeft: 6 },
  line: { position: 'absolute', left: 0, right: 0, top: 22, height: 1, backgroundColor: desk.line },
  block: { position: 'absolute', left: 0, top: TOP, height: HEIGHT, borderRadius: desk.radius.menu, overflow: 'hidden', ...web({ cursor: 'grab', userSelect: 'none', touchAction: 'pan-x' }) },
  held: { zIndex: 2, boxShadow: desk.shadow, ...web({ cursor: 'grabbing' }) },
  words: { position: 'absolute', left: 14, right: 12, bottom: 13 },
  facts: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 1 },
  fact: { flexShrink: 1 },
  play: { position: 'absolute', left: 14, bottom: 62 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, height: 56 },
  grip: { position: 'absolute', right: 12, top: 12 },
  off: { position: 'absolute', left: 8, top: 8, width: 28, height: 28, borderRadius: desk.radius.row, alignItems: 'center', justifyContent: 'center' },
  ring: { ...StyleSheet.absoluteFill, borderRadius: desk.radius.menu, borderWidth: 2 },
  slot: { position: 'absolute', top: TOP, height: HEIGHT, borderRadius: desk.radius.menu, borderWidth: 1, borderStyle: 'dashed', borderColor: desk.text3, alignItems: 'center', justifyContent: 'center', gap: 10 },
  room: { textAlign: 'center' },
});
