import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import { backdrop } from '@zenith/api/lib/format';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { useKeyLayer } from '../keys/useKeys';
import { epName } from '../library/view';
import { T } from '../parts/T';
import { element, web } from '../parts/web';
import type { TonightItem } from '../tonight/model';
import { dayName, planOn, preview } from './planActions';
import type { Mine, Place, Planned } from './plans';

/** The pointer has to move this far before a click becomes a drag. */
const SLOP = 5;
/** This near the edge of a week wider than the window, it scrolls. */
const SHORE = 48;
const CARD = { width: 166, height: 94 };

export interface Lift {
  what: Planned;
  from: Place | null;
  item: TonightItem;
}

type Box = RefObject<ComponentRef<typeof View> | null>;

export interface DayDrag {
  /** On the whole screen, on the week that scrolls sideways, and on the card under the pointer. */
  root: Box;
  week: Box;
  card: Box;
  lift: Lift | null;
  over: string | null;
  /** For what can be dragged. */
  hold: (lift: Lift) => object;
}

/** Dragging a title onto a day. The week finds its days by `data-day`. */
export function useDayDrag(mine: Mine, today: string): DayDrag {
  const root: Box = useRef(null);
  const week: Box = useRef(null);
  const card: Box = useRef(null);
  const press = useRef<{ lift: Lift; x: number; y: number; moving: boolean; end: () => void } | null>(null);
  const [lift, setLift] = useState<Lift | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const dayAt = (x: number, y: number): string | null => {
    const el = element(week.current);
    const r = el?.getBoundingClientRect();
    if (!el || !r || y < r.top || y > r.bottom || x < r.left || x > r.right) return null;
    const cells = [...el.querySelectorAll<HTMLElement>('[data-day]')];
    const day = cells.find((c) => x < c.getBoundingClientRect().right)?.dataset.day;
    return day && day >= today ? day : null;
  };
  const follow = () => {
    const p = press.current;
    const [el, box] = [element(card.current), element(root.current)];
    if (!p || !el || !box) return;
    const r = box.getBoundingClientRect();
    el.style.transform = `translate(${p.x - r.left - CARD.width / 2}px, ${p.y - r.top - CARD.height / 2}px)`;
    setOver(dayAt(p.x, p.y));
  };
  const stop = () => {
    press.current?.end();
    press.current = null;
    setLift(null);
    setOver(null);
  };

  const latest = useRef({ mine, follow, dayAt });
  latest.current = { mine, follow, dayAt };
  useEffect(() => stop, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The card follows from its first frame on; near an edge the week moves along under it.
  useEffect(() => {
    if (!lift) return;
    latest.current.follow();
    let frame = 0;
    const step = () => {
      const [el, p] = [element(week.current), press.current];
      if (el && p) {
        const r = el.getBoundingClientRect();
        const by = p.y < r.top || p.y > r.bottom ? 0 : p.x < r.left + SHORE ? -8 : p.x > r.right - SHORE ? 8 : 0;
        const was = el.scrollLeft;
        if (by) el.scrollLeft += by;
        if (el.scrollLeft !== was) latest.current.follow();
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [lift]);
  useKeyLayer(lift !== null, (e) => {
    e.preventDefault();
    if (e.key === 'Escape') stop();
  });

  const hold = (what: Lift) =>
    web({
      onDragStart: (e: Event) => e.preventDefault(),
      onPointerDown: (e: PointerEvent) => {
        if (e.button !== 0 || press.current) return;
        const from = { x: e.clientX, y: e.clientY };
        const go = (m: PointerEvent) => {
          const p = press.current;
          if (!p || m.pointerId !== e.pointerId) return;
          [p.x, p.y] = [m.clientX, m.clientY];
          if (p.moving) return latest.current.follow();
          if (Math.hypot(p.x - from.x, p.y - from.y) < SLOP) return;
          p.moving = true;
          setLift(what);
        };
        const drop = (m: PointerEvent) => {
          const p = press.current;
          if (!p || m.pointerId !== e.pointerId) return;
          const day = p.moving ? latest.current.dayAt(m.clientX, m.clientY) : null;
          stop();
          if (day) planOn(latest.current.mine, what.what, what.from, day);
        };
        window.addEventListener('pointermove', go);
        window.addEventListener('pointerup', drop);
        window.addEventListener('pointercancel', stop);
        window.addEventListener('blur', stop);
        const end = () => {
          window.removeEventListener('pointermove', go);
          window.removeEventListener('pointerup', drop);
          window.removeEventListener('pointercancel', stop);
          window.removeEventListener('blur', stop);
        };
        press.current = { lift: what, ...from, moving: false, end };
      },
    });

  return { root, week, card, lift, over, hold };
}

/** The card under the pointer; over the whole screen, so nothing under it lights up. */
export function Dragged({ drag, mine, today }: { drag: DayDrag; mine: Mine; today: string }) {
  const t = useTheme();
  const { lift, over } = drag;
  if (!lift) return null;
  const got = over && over !== lift.from?.day ? preview(mine, lift.what, lift.from, over) : null;
  const { item } = got && typeof got === 'object' ? got : lift;
  const ep = item.season === undefined ? 'Movie' : epName({ season: item.season, episode: item.episode! });
  const line = got === 'none' ? 'No more to plan' : got === 'same' ? 'Already on this day' : got && over ? (over === today ? `${ep} tonight` : `${ep} on ${dayName(over, today)}`) : ep;
  return (
    <View style={styles.cover}>
      <View ref={drag.card} style={[styles.card, { backgroundColor: t.c.surface3 }]}>
        {item.art ? <Image source={{ uri: backdrop(item.art, 'w780')! }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        <LinearGradient colors={['transparent', desk.shadeDeep]} style={StyleSheet.absoluteFill} />
        <View style={styles.words}>
          <T w="600" numberOfLines={1}>
            {item.title}
          </T>
          <T s="t12" c={desk.onArtText} numberOfLines={1}>
            {line}
          </T>
        </View>
        <View style={styles.ring} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, zIndex: 5, overflow: 'hidden', ...web({ cursor: 'grabbing' }) },
  card: { position: 'absolute', left: 0, top: 0, ...CARD, borderRadius: desk.radius.box, overflow: 'hidden', boxShadow: desk.shadow },
  words: { position: 'absolute', left: 10, right: 10, bottom: 8 },
  ring: { ...StyleSheet.absoluteFill, borderRadius: desk.radius.box, borderWidth: 1, borderColor: desk.onArtLine },
});
