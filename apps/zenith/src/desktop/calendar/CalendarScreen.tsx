import { useQueries } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { movieQuery } from '@zenith/api/data/catalog';
import { useCalendar, useLibrary } from '@zenith/api/data/library';
import { poster } from '@zenith/api/lib/format';
import { localToday } from '@/home/continue';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { usePane } from '@/ui/usePane';
import { Button } from '../parts/Button';
import { Empty, Failed } from '../parts/Empty';
import { Icon } from '../parts/Icon';
import { Segmented } from '../parts/Segmented';
import { StillLoading } from '../parts/Skeleton';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { web } from '../parts/web';
import { go } from '../shell/go';
import { useTonight } from '../tonight/store';
import { useMinute } from '../tonight/useMinute';
import { ComingUp, FreeEvenings } from './Below';
import { comingUp, evenings, undated, type ShowKind } from './coming';
import { DayNumber, EDGE, open, said, WithMenu } from './parts';
import { resolve, type Mine } from './plans';
import { useMine, usePlans } from './planStore';
import { inFull, say } from './say';
import { useDaysKept } from './store';
import { Dragged, useDayDrag } from './useDayDrag';
import { Week } from './Week';
import { dayRows, filmsToAsk, firstDay, monthOf, rangeLabel, stepBy, weekOf, whenLabel, type DayRow, type Film } from './weeks';

type Mode = 'week' | 'month' | 'list';
type Kind = ShowKind;

/** Below this the heading says the months in short. */
const TIGHT = 980;
/** The heading over the free evenings, and the room left under them. */
const HEAD = 56;
const FOOT = 24;
const MONTH_ROW = 104;
const MONTH_LINE = 22;

/** As it was left, until the app closes. `day` null: today, whichever day that is. */
let kept: { mode: Mode; kind: Kind; day: string | null } = { mode: 'week', kind: 'all', day: null };

/** Not every webview knows it yet, and some have it under its old name. */
const FIRST = () => {
  const locale = new Intl.Locale(navigator.language) as { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
  return firstDay(locale.getWeekInfo?.() ?? locale.weekInfo);
};
/** What comes out on which day: the shows you follow, and the films on your list. */
export function CalendarScreen() {
  const t = useTheme();
  const { width } = usePane();
  useMinute(); // so today moves on at midnight
  const today = localToday();
  const [state, setState] = useState(kept);
  const set = (patch: Partial<typeof kept>) => setState((s) => (kept = { ...s, ...patch }));
  const { mode, kind } = state;
  const day = state.day ?? today;
  const first = useMemo(FIRST, []);

  const calendar = useCalendar();
  const daysKept = useDaysKept();
  const library = useLibrary();
  const { mine, owned, known } = useMine();

  const asked = useMemo(() => filmsToAsk(owned, today), [owned, today]);
  const { films, noDate } = useQueries({
    queries: asked.map((id) => movieQuery(id)),
    combine: (all): { films: Film[]; noDate: number[] } => ({
      films: all.flatMap(({ data }) => (data?.releaseDate ? { tmdbId: data.tmdbId, title: data.title, posterPath: data.posterPath, releaseDate: data.releaseDate } : [])),
      noDate: all.flatMap(({ data }) => (data && !data.releaseDate ? data.tmdbId : [])),
    }),
  });

  // What was kept is there at once, also with no connection; it already has what the server just sent.
  const episodes = daysKept?.length ? daysKept : (calendar.data?.episodes ?? []);
  const byDay = useMemo(() => {
    const [e, f] = [kind === 'movie' ? [] : episodes, kind === 'tv' ? [] : films];
    const days = [...new Set([...e.map((x) => x.airDate), ...f.map((x) => x.releaseDate)])].sort();
    return new Map(days.map((d) => [d, dayRows(d, e, f, owned)]).filter((d): d is [string, DayRow[]] => d[1].length > 0));
  }, [episodes, films, owned, kind]);

  const shown = mode === 'week' ? weekOf(day, first) : mode === 'month' ? monthOf(day, first) : [...byDay.keys()].filter((d) => d >= today);
  const something = shown.some((d) => byDay.has(d));
  const missing = kind !== 'movie' && !calendar.data;
  const loading = !something && ((!library.data && library.isLoading) || daysKept === null || (missing && calendar.isLoading));
  const failed = kind !== 'movie' && (calendar.isError || (missing && !calendar.isLoading));

  // Under the week: what comes next and what could fill an evening, whichever week is shown.
  const plans = usePlans();
  const tonight = useTonight();
  const planned = useMemo(() => resolve(plans, tonight, mine, today), [plans, tonight, mine, today]);
  const coming = useMemo(() => comingUp(byDay, kind === 'movie' ? [] : [...mine.entries.values()], today), [byDay, mine, kind, today]);
  const without = useMemo(() => undated(owned, coming, noDate, kind), [owned, coming, noDate, kind]);
  const free = useMemo(() => {
    const notOut = new Set([...noDate, ...films.filter((f) => f.releaseDate > today).map((f) => f.tmdbId)]);
    return known || kind === 'movie' ? evenings(mine, { plans, tonight }, today, kind, notOut) : [];
  }, [mine, plans, tonight, today, kind, films, noDate, known]);
  const drag = useDayDrag(mine, today);

  const tight = width < TIGHT;
  // Without the scrollbar, which on Windows takes room.
  const [inside, setInside] = useState(0);
  const [body, setBody] = useState(0);
  const [freeAt, setFreeAt] = useState(0);
  const page = inside || width - 1;
  const past = mode === 'week' && !something && !loading && shown[6] < today;
  const hasNone = !loading && !failed && !coming.length && !without.length && !free.length;
  const message = loading ? (
    <StillLoading />
  ) : failed ? (
    <Failed what="the calendar" error={calendar.error} onRetry={() => void calendar.refetch()} />
  ) : (
    <Nothing mode={mode} kind={kind} empty={owned.length === 0} past={(shown.at(-1) ?? today) < today} next={[...byDay.keys()].find((d) => d >= today && !shown.includes(d))} onGo={(d) => set({ day: d })} />
  );
  const step = (by: -1 | 1) => set({ day: stepBy(mode === 'month' ? 'month' : 'week', day, by) });
  const isNow = mode === 'week' ? weekOf(today, first)[0] === shown[0] : day.slice(0, 7) === today.slice(0, 7);
  return (
    <View ref={drag.root} style={[styles.screen, { backgroundColor: t.c.surface1 }]}>
      <View style={styles.toolbar}>
        <T s="t18" w="600" accessibilityRole="header" accessibilityLiveRegion="polite" numberOfLines={1} style={styles.heading}>
          {mode === 'list' ? 'Coming up' : rangeLabel(mode, day, first, today, undefined, tight ? 'short' : 'long')}
        </T>
        {mode === 'list' ? null : (
          <View style={styles.steps}>
            <Button label={mode === 'week' ? 'The week before' : 'The month before'} iconOnly icon="chevron-left" kind="quiet" onPress={() => step(-1)} />
            <Button label={mode === 'week' ? 'The week after' : 'The month after'} iconOnly icon="chevron-right" kind="quiet" onPress={() => step(1)} />
          </View>
        )}
        <View style={styles.grow} />
        {failed && something ? <Button label="Couldn’t refresh, try again" iconOnly={tight} icon="refresh-cw" kind="quiet" onPress={() => void calendar.refetch()} /> : null}
        {mode === 'list' ? null : <Button label="Today" disabled={isNow} onPress={() => set({ day: null })} />}
        <Segmented<Kind>
          label="Show"
          value={kind}
          options={[
            { value: 'all', label: 'All' },
            { value: 'tv', label: 'Shows' },
            { value: 'movie', label: 'Movies' },
          ]}
          onChange={(k) => set({ kind: k })}
        />
        <Segmented<Mode>
          label="Show as"
          value={mode}
          options={[
            { value: 'week', label: 'Week' },
            { value: 'month', label: 'Month' },
            { value: 'list', label: 'List' },
          ]}
          onChange={(m) => set({ mode: m })}
        />
      </View>
      <View style={styles.body}>
        {mode === 'week' ? (
          <ScrollView style={styles.fill} contentContainerStyle={styles.page} onLayout={(e) => setBody(e.nativeEvent.layout.height)} onContentSizeChange={(w) => setInside(Math.floor(w))}>
            <Week days={shown} byDay={byDay} plans={planned} tonight={tonight} today={today} mine={mine} drag={drag} width={page} note={past ? <T c={2}>{PAST}</T> : undefined} />
            {hasNone ? (
              <View style={styles.none}>{message}</View>
            ) : (
              <>
                <ComingUp coming={coming} undated={without} width={page - EDGE * 2} mine={mine} loading={loading} failed={failed && !coming.length ? <Failed what="what’s coming" error={calendar.error} onRetry={() => void calendar.refetch()} /> : null} />
                <View onLayout={(e) => setFreeAt(e.nativeEvent.layout.y)}>
                  <FreeEvenings list={free} width={page - EDGE * 2} room={body - freeAt - HEAD - FOOT} mine={mine} drag={drag} />
                </View>
              </>
            )}
          </ScrollView>
        ) : mode === 'month' ? (
          <Month days={shown} month={day.slice(0, 7)} byDay={byDay} today={today} mine={mine} onDay={(d) => set({ mode: 'week', day: d })} />
        ) : (
          <List days={shown} byDay={byDay} today={today} mine={mine} />
        )}
        {something || mode === 'week' ? null : (
          <View style={[styles.over, mode !== 'list' && styles.underDays]} pointerEvents="box-none">
            {message}
          </View>
        )}
      </View>
      <Dragged drag={drag} mine={mine} today={today} />
    </View>
  );
}

const PAST = 'Nothing here. Zenith keeps the days it has shown you, so the past fills in as you use it.';

function Nothing({ mode, kind, empty, past, next, onGo }: { mode: Mode; kind: Kind; empty: boolean; past: boolean; next?: string; onGo: (day: string) => void }) {
  if (empty) return <Empty icon="calendar" text="The shows and films you add stand here on the day they come out." action={{ label: 'Open Discover', onPress: () => go.to('/find') }} />;
  const what = kind === 'movie' ? 'No films' : kind === 'tv' ? 'No episodes' : 'Nothing';
  if (mode === 'list') return <Empty text={`${what} with a date yet.`} />;
  if (past) return <Empty text={PAST} />;
  return <Empty text={`${what} this ${mode}.`} action={next ? { label: `Go to ${say(next, { day: 'numeric', month: 'long' })}`, onPress: () => onGo(next) } : undefined} />;
}

interface ViewProps {
  days: string[];
  byDay: Map<string, DayRow[]>;
  today: string;
  mine: Mine;
}

function Month({ days, month, byDay, today, mine, onDay }: ViewProps & { month: string; onDay: (day: string) => void }) {
  const t = useTheme();
  const [height, setHeight] = useState(0);
  const weeks = days.length / 7;
  const cell = Math.max(MONTH_ROW, height / weeks);
  const fits = Math.max(1, Math.floor((cell - 38) / MONTH_LINE));
  return (
    <View style={styles.month}>
      <View style={styles.names}>
        {days.slice(0, 7).map((d) => (
          <T key={d} s="t12" w="500" c={2} style={styles.name}>
            {say(d, { weekday: 'short' })}
          </T>
        ))}
      </View>
      <View style={styles.scroll} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        {Array.from({ length: weeks }, (_, w) => (
          <View key={days[w * 7]} style={[styles.monthRow, { height: cell }]}>
            {days.slice(w * 7, w * 7 + 7).map((d) => {
              const rows = byDay.get(d) ?? [];
              const some = rows.length > fits ? rows.slice(0, fits - 1) : rows;
              const other = d.slice(0, 7) !== month;
              return (
                <View key={d} style={[styles.cell, d === today && { backgroundColor: t.c.surface2 }]} {...web({ role: 'group', 'aria-label': inFull(d) })}>
                  <Tap label={`Open the week of ${inFull(d)}`} onPress={() => onDay(d)} style={[styles.toDay, other && styles.other]}>
                    <DayNumber day={d} today={today} small />
                  </Tap>
                  {some.map((r) => (
                    <WithMenu key={r.key} title={r} mine={mine}>
                      <Tap label={said(r, d, today)} accessibilityRole="link" onPress={() => open(r)} style={styles.line}>
                        {r.watched ? <Icon name="check" size={12} color={desk.text3} /> : null}
                        <T s="t12" w="500" c={r.watched ? 3 : 1} numberOfLines={1} style={styles.lineTitle}>
                          {r.title}
                        </T>
                        <T s="t11" c={3}>
                          {r.mediaType === 'tv' ? r.line : ''}
                        </T>
                      </Tap>
                    </WithMenu>
                  ))}
                  {rows.length > some.length ? (
                    <Tap label={`${rows.length - some.length} more on ${inFull(d)}`} onPress={() => onDay(d)} style={styles.line}>
                      <T s="t12" c={2}>
                        {rows.length - some.length} more
                      </T>
                    </Tap>
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

function List({ days, byDay, today, mine }: ViewProps) {
  const t = useTheme();
  return (
    <ScrollView contentContainerStyle={styles.list}>
      {days.map((d) => (
        <View key={d} style={styles.listDay}>
          <View style={styles.listHead}>
            <T s="t14" w="600" accessibilityRole="header">
              {inFull(d)}
            </T>
            <T c={d === today ? t.c.accent : 3}>{whenLabel(d, today, false)}</T>
          </View>
          {(byDay.get(d) ?? []).map((r) => {
            const uri = poster(r.posterPath, 'w185');
            return (
              <WithMenu key={r.key} title={r} mine={mine}>
                <Tap label={said(r, d, today)} accessibilityRole="link" onPress={() => open(r)} style={styles.row}>
                  <View style={[styles.small, { backgroundColor: t.c.surface3 }]}>{uri ? <Image source={{ uri }} style={[StyleSheet.absoluteFill, r.watched && styles.seen]} contentFit="cover" pointerEvents="none" /> : null}</View>
                  <View style={styles.rowWords}>
                    <T w="500" numberOfLines={1}>
                      {r.title}
                    </T>
                    <T s="t12" c={2} numberOfLines={1}>
                      {[r.line, r.mark, r.name].filter(Boolean).join(' · ')}
                    </T>
                  </View>
                  {r.watched ? (
                    <T s="t12" c={3}>
                      Watched
                    </T>
                  ) : null}
                </Tap>
              </WithMenu>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}

const line = { borderColor: desk.line };
const styles = StyleSheet.create({
  screen: { flex: 1 },
  fill: { flex: 1 },
  page: { flexGrow: 1, paddingBottom: 24 },
  none: { flex: 1, minHeight: 220 },
  toolbar: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: EDGE, borderBottomWidth: 1, ...line },
  heading: { flexShrink: 1 },
  steps: { flexDirection: 'row', gap: 2, marginLeft: 18 },
  grow: { flex: 1 },
  body: { flex: 1, minHeight: 0 },
  over: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  underDays: { top: 74 },
  scroll: { flex: 1, ...web({ overflow: 'auto' }) },
  seen: { opacity: 0.5 },
  month: { flex: 1 },
  names: { height: 34, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, ...line },
  name: { flex: 1, paddingLeft: 12 },
  monthRow: { flexDirection: 'row', borderBottomWidth: 1, ...line },
  cell: { flex: 1, minWidth: 0, borderRightWidth: 1, padding: 5, overflow: 'hidden', ...line },
  toDay: { alignSelf: 'flex-start', borderRadius: desk.radius.key, marginBottom: 3 },
  other: { opacity: 0.6 },
  line: { height: MONTH_LINE, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 6, borderRadius: desk.radius.key },
  lineTitle: { flex: 1, minWidth: 0 },
  list: { paddingHorizontal: EDGE, paddingTop: 20, paddingBottom: 40, maxWidth: 860 },
  listDay: { marginBottom: 22 },
  listHead: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: 6 },
  row: { height: 64, marginHorizontal: -8, paddingHorizontal: 8, borderRadius: desk.radius.box, flexDirection: 'row', alignItems: 'center', gap: 13 },
  small: { width: 36, height: 54, borderRadius: desk.radius.key, overflow: 'hidden' },
  rowWords: { flex: 1, minWidth: 0 },
});
