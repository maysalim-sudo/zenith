import { Image } from 'expo-image';
import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { backdrop, poster } from '@zenith/api/lib/format';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { play } from '@/watch/nav';
import { epName } from '../library/view';
import type { MenuItem } from '../menu/items';
import { openMenu } from '../menu/store';
import { Icon } from '../parts/Icon';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { element, web } from '../parts/web';
import type { TonightItem } from '../tonight/model';
import { DayNumber, open, said, WithMenu } from './parts';
import { dayMenu, planOn, takePlanOff } from './planActions';
import type { Mine, PlanRow } from './plans';
import { inFull, say } from './say';
import type { DayDrag } from './useDayDrag';
import { whenLabel, type DayRow } from './weeks';

/** A day is never narrower; the week scrolls sideways instead. */
const DAY_MIN = 156;
/** From here a day has room for "Season finale" too. */
const DAY_WIDE = 230;

interface WeekProps {
  days: string[];
  byDay: Map<string, DayRow[]>;
  /** What is planned after today, and what is in Tonight. */
  plans: Map<string, PlanRow[]>;
  tonight: TonightItem[];
  today: string;
  mine: Mine;
  drag: DayDrag;
  width: number;
  /** Said across the week. */
  note?: ReactNode;
}

/** Seven days side by side, only as tall as what is on them. */
export function Week({ days, byDay, plans, tonight, today, mine, drag, width, note }: WeekProps) {
  const t = useTheme();
  const [start] = days;
  // When it scrolls sideways, today is in view.
  useEffect(() => {
    const el = element(drag.week.current);
    if (!el) return;
    const at = days.indexOf(today);
    el.scrollTo({ left: at < 0 ? 0 : Math.max(0, ((at + 0.5) * el.scrollWidth) / 7 - el.clientWidth / 2) });
  }, [start, today]); // eslint-disable-line react-hooks/exhaustive-deps

  const planned = useMemo(() => {
    const now: PlanRow[] = tonight.map((item, at) => ({ place: { day: today, at }, what: { mediaType: item.mediaType, tmdbId: item.tmdbId, ...(item.again ? { again: true as const } : null) }, item }));
    return new Map([...plans, [today, now]]);
  }, [plans, tonight, today]);

  const dragging = drag.lift !== null;
  return (
    <View ref={drag.week} style={[styles.scroll, { backgroundColor: t.c.surface1 }, dragging && styles.stuck]}>
      <View style={styles.week}>
        {days.map((d) => {
          const now = d === today;
          const rows = byDay.get(d) ?? [];
          // Planned on the day it comes out: once is enough.
          const mineToo = (planned.get(d) ?? []).filter(({ item: i }) => !rows.some((r) => r.mediaType === i.mediaType && r.tmdbId === i.tmdbId && (i.season === undefined || r.line === epName({ season: i.season, episode: i.episode! }))));
          return (
            <View key={d} style={[styles.day, now && { backgroundColor: t.c.surface2 }]} {...web({ role: 'group', 'aria-label': inFull(d), dataSet: { day: d } })}>
              <View style={[styles.head, dragging && d < today && styles.gone]}>
                <T s="t12" w="500" c={now ? 1 : 2} style={styles.name}>
                  {say(d, { weekday: 'short' })}
                </T>
                <DayNumber day={d} today={today} />
              </View>
              {rows.map((r) => (
                <Release key={r.key} row={r} day={d} today={today} mine={mine} wide={width / 7 > DAY_WIDE} />
              ))}
              {mineToo.map((p) => (
                <Plan key={p.item.id} plan={p} today={today} mine={mine} drag={drag} />
              ))}
              {drag.over === d ? <View pointerEvents="none" style={[styles.over, { borderColor: t.c.text }]} /> : null}
            </View>
          );
        })}
      </View>
      {note ? (
        <View pointerEvents="box-none" style={styles.note}>
          <View style={[styles.said, { backgroundColor: t.c.surface1 }]}>{note}</View>
        </View>
      ) : null}
    </View>
  );
}

function Thing({ art, title, line, status, now, seen }: { art: string | null; title: string; line: string; status: string; now: boolean; seen?: boolean }) {
  const t = useTheme();
  return (
    <>
      <View style={[styles.art, { backgroundColor: t.c.surface3 }]}>{art ? <Image source={{ uri: art }} style={[StyleSheet.absoluteFill, seen && styles.seen]} contentFit="cover" pointerEvents="none" /> : null}</View>
      <View style={styles.words}>
        <T w="500" c={seen ? 2 : 1} numberOfLines={1}>
          {title}
        </T>
        <T s="t12" c={2} numberOfLines={1}>
          {line}
        </T>
        <View style={styles.status}>
          <T s="t12" c={now ? t.c.accent : 2} numberOfLines={1} style={styles.grow}>
            {status}
          </T>
          {seen ? <Icon name="check" size={12} color={desk.text2} /> : null}
        </View>
      </View>
    </>
  );
}

const Release = memo(function Release({ row, day, today, mine, wide }: { row: DayRow; day: string; today: string; mine: Mine; wide: boolean }) {
  return (
    <WithMenu title={row} mine={mine}>
      <Tap label={said(row, day, today)} accessibilityRole="link" onPress={() => open(row)} style={styles.item}>
        <Thing art={poster(row.posterPath, 'w185')} title={row.title} line={wide && row.mark ? `${row.line} · ${row.mark}` : row.line} status={whenLabel(day, today, row.watched)} now={day === today && !row.watched} seen={row.watched} />
      </Tap>
    </WithMenu>
  );
});

function Plan({ plan, today, mine, drag }: { plan: PlanRow; today: string; mine: Mine; drag: DayDrag }) {
  const [hovered, setHovered] = useState(false);
  const { place, what, item } = plan;
  const now = place.day === today;
  const own = mine.items.get(`${item.mediaType}:${item.tmdbId}`);
  const off = () => takePlanOff(place, item.title);
  const ep = item.season === undefined ? item.line : epName({ season: item.season, episode: item.episode! });
  const lifted = drag.lift?.from?.day === place.day && drag.lift.from.at === place.at;
  const menu = (at: { x: number; y: number }) => {
    const items: MenuItem[] = [
      { id: 'play', label: item.season === undefined ? 'Play' : `Play ${ep}`, icon: 'play' },
      { id: 'open', label: 'Open', icon: 'rectangle-horizontal' },
      { id: 'move', label: 'Move to', icon: 'calendar', sub: dayMenu(0, place.day), line: true },
      { id: 'off', label: now ? 'Take off Tonight' : 'Take off this day', icon: 'x', keys: 'Del' },
    ];
    openMenu(items, at, (id) => (id === 'play' ? play(item.mediaType, item.tmdbId, item.season, item.episode) : id === 'open' ? open(item) : id === 'off' ? off() : planOn(mine, what, place, id.slice(4))));
  };
  const art = own?.posterPath ? poster(own.posterPath, 'w185') : item.art ? backdrop(item.art, 'w780') : null;
  return (
    <View
      style={[styles.plan, lifted && styles.lifted]}
      {...web({
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
        onContextMenu: (e: MouseEvent) => {
          e.preventDefault();
          menu({ x: e.clientX, y: e.clientY });
        },
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key !== 'Delete' || e.repeat) return;
          e.preventDefault();
          off();
        },
      })}
      {...drag.hold({ what, from: place, item })}
    >
      <Tap label={`${item.title}, ${ep}, planned for ${now ? 'tonight' : inFull(place.day)}`} accessibilityRole="link" onPress={() => open(item)} style={[styles.item, styles.dashed]}>
        <Thing art={art} title={item.title} line={ep} status={now ? 'Tonight' : 'Planned'} now={now} />
      </Tap>
      {hovered && !drag.lift ? (
        <Tap label={`Take ${item.title} off`} onPress={off} style={styles.off}>
          <Icon name="x" size={13} color={desk.text2} />
        </Tap>
      ) : null}
    </View>
  );
}

const line = { borderColor: desk.line };
const styles = StyleSheet.create({
  scroll: { ...web({ overflowX: 'auto', overflowY: 'hidden', scrollbarWidth: 'thin' }), borderBottomWidth: 1, ...line },
  // While something is dragged the days stay in view, however far down the page is.
  stuck: { zIndex: 4, ...web({ position: 'sticky', top: 0 }) },
  week: { flexDirection: 'row', width: '100%', minWidth: DAY_MIN * 7, minHeight: 134 },
  day: { flex: 1, minWidth: 0, paddingBottom: 8, borderRightWidth: 1, ...line },
  head: { height: 50, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  name: { minWidth: 27 },
  gone: { opacity: 0.4 },
  over: { position: 'absolute', left: 4, right: 4, top: 4, bottom: 4, borderRadius: desk.radius.box, borderWidth: 2, backgroundColor: desk.sel },
  item: { height: 68, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 4, paddingRight: 6, borderRadius: desk.radius.box, marginHorizontal: 6, marginBottom: 8 },
  art: { width: 40, height: 60, borderRadius: desk.radius.key, overflow: 'hidden' },
  seen: { opacity: 0.45 },
  words: { flex: 1, minWidth: 0 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  grow: { flex: 1, minWidth: 0 },
  plan: { ...web({ cursor: 'grab', userSelect: 'none' }) },
  lifted: { opacity: 0.35 },
  dashed: { borderWidth: 1, borderStyle: 'dashed', borderColor: desk.text3, paddingLeft: 3, paddingRight: 5 },
  off: { position: 'absolute', right: 9, top: 3, width: 20, height: 20, borderRadius: desk.radius.key, alignItems: 'center', justifyContent: 'center' },
  note: { position: 'absolute', left: 0, right: 0, top: 50, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  said: { paddingHorizontal: 12, paddingVertical: 4 },
});
