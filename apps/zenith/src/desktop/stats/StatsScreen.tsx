import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useStats } from '@zenith/api/data/library';
import { useIsOffline } from '@zenith/api/lib/network';
import { itemKey, poster } from '@zenith/api/lib/format';
import type { Stats, StatsRange, StatsType } from '@zenith/api/lib/types';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { openTitle } from '@/watch/nav';
import { useMine } from '../discover/FoundTile';
import { pickTitle } from '../library/titleActions';
import { clock } from '../library/view';
import { HAS, titleMenu, withoutKeys } from '../menu/items';
import { openMenu } from '../menu/store';
import { Empty, Failed } from '../parts/Empty';
import { Segmented } from '../parts/Segmented';
import { Skeleton, StillLoading } from '../parts/Skeleton';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { web } from '../parts/web';
import { axis, months, monthsTitle, ranked, type Month } from './model';

const TYPES: { value: StatsType; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'tv', label: 'Shows' },
  { value: 'movie', label: 'Movies' },
];
const RANGES: { value: StatsRange; label: string }[] = [
  { value: 'month', label: 'This month' },
  { value: 'year', label: 'This year' },
  { value: 'all', label: 'All time' },
];

const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
};

/** Your watching, in numbers. */
export function StatsScreen() {
  const t = useTheme();
  const [type, setType] = useState<StatsType>('all');
  const [range, setRange] = useState<StatsRange>('year');
  const offline = useIsOffline();
  const q = useStats(range, type);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.c.surface1 }} contentContainerStyle={styles.page}>
      <View style={styles.head}>
        <T s="t26" w="600" accessibilityRole="header" style={styles.grow}>
          Stats
        </T>
        <Segmented label="Shows or movies" value={type} options={TYPES} onChange={setType} />
        <Segmented label="From when" value={range} options={RANGES} onChange={setRange} />
      </View>
      {q.data ? (
        <Numbers s={q.data} type={type} />
      ) : q.isError || offline ? (
        <Failed what="your numbers" error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <View style={styles.loading}>
          <Skeleton width={520} height={44} />
          <Skeleton width={760} height={260} />
          <StillLoading />
        </View>
      )}
    </ScrollView>
  );
}

function Numbers({ s, type }: { s: Stats; type: StatsType }) {
  const list = useMemo(() => months(s.monthly, thisMonth()), [s.monthly]);
  const statuses = ranked(s.statuses);
  const top = s.topShows.filter((x) => x.minutes > 0);
  const watched = s.minutes > 0 || s.period.minutes > 0 || s.monthly.some((m) => m.minutes > 0);
  if (!watched && !s.titles) return <Empty icon="chart-no-axes-column" text="Your numbers appear once you’ve watched something." />;
  return (
    <>
      <View style={styles.numbers}>
        <Fact label="Time watched" value={clock(s.period.minutes)} />
        {type === 'movie' ? null : <Fact label="Episodes" value={s.period.episodes.toLocaleString()} />}
        {type === 'tv' ? null : <Fact label="Movies" value={s.period.movies.toLocaleString()} />}
        {/* The whole library's, whatever the time chosen. */}
        {type === 'movie' ? null : <Fact label={s.anime ? `Shows in library, ${s.anime.toLocaleString()} anime` : 'Shows in library'} value={s.shows.toLocaleString()} />}
      </View>
      <View style={styles.line} />
      {watched ? (
        <Chart list={list} />
      ) : (
        <View style={styles.none}>
          <Empty text="Your numbers appear once you’ve watched something." />
        </View>
      )}
      <View style={styles.line} />
      <View style={styles.halves}>
        <Bars title="Library" side={`${s.titles.toLocaleString()} ${s.titles === 1 ? 'title' : 'titles'}`} rows={statuses} />
        <Bars title="Top genres" side="by titles in your library" rows={s.genres} />
      </View>
      {top.length ? <TopShows shows={top} /> : null}
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact} accessible accessibilityLabel={`${label}: ${value}`}>
      <T c={2} numberOfLines={1}>
        {label}
      </T>
      <T s="t22" w="600">
        {value}
      </T>
    </View>
  );
}

const PLOT = 270;
const SIDE = 32;

/** A bar for each month. The mouse or the arrow keys show one month's time in full. */
function Chart({ list }: { list: Month[] }) {
  const t = useTheme();
  const [at, setAt] = useState<number | null>(null);
  const marks = axis(Math.max(...list.map((m) => m.minutes)));
  const top = marks[marks.length - 1] * 60;
  const last = list.length - 1;
  const tall = (m: Month) => (m.minutes ? Math.max(3, (m.minutes / top) * PLOT) : 0);
  const keys = (e: KeyboardEvent) => {
    const to = { ArrowLeft: (at ?? last + 1) - 1, ArrowRight: (at ?? last - 1) + 1, Home: 0, End: last }[e.key];
    if (e.key === 'Escape') return setAt(null);
    if (to === undefined || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(last, to)));
  };
  return (
    <View style={styles.chart}>
      <T s="t14" w="600" accessibilityRole="header">
        {monthsTitle(list)}
      </T>
      <View
        style={styles.plot}
        role="group"
        accessibilityLabel={`${monthsTitle(list)}. The arrow keys go through the months.`}
        {...web({ tabIndex: 0, onKeyDown: keys, onFocus: () => setAt((i) => i ?? last), onBlur: () => setAt(null), onMouseLeave: () => setAt(null) })}
      >
        {marks.map((h) => (
          <View key={h} style={[styles.mark, { bottom: 24 + (h / marks[marks.length - 1]) * PLOT }]} aria-hidden>
            <T s="t12" c={3} style={styles.hours}>
              {h.toLocaleString()}
            </T>
            <View style={styles.rule} />
          </View>
        ))}
        <View style={styles.months} role="list">
          {list.map((m, i) => {
            const said = m.minutes ? clock(m.minutes) : 'nothing watched';
            const on = at === i;
            return (
              <View key={m.month} style={[styles.month, on && styles.near]} role="listitem" accessibilityLabel={`${m.label}: ${said}`} {...web({ onMouseEnter: () => setAt(i) })}>
                <View style={styles.stand}>
                  {on ? (
                    <View
                      // Beside the bar's top; the first and last ones stay on the page.
                      style={[styles.tip, { backgroundColor: t.c.surface3, bottom: Math.min(tall(m) + 10, PLOT - 30) }, i === 0 && styles.tipFirst, i === last && styles.tipLast]}
                      pointerEvents="none"
                      accessibilityLiveRegion="polite"
                    >
                      <T s="t12" c={2} numberOfLines={1}>
                        {`${m.label} ${m.month.slice(0, 4)}`}
                      </T>
                      <T w="600" numberOfLines={1}>
                        {m.minutes ? clock(m.minutes) : 'Nothing watched'}
                      </T>
                    </View>
                  ) : i === last && at === null && m.minutes ? (
                    <T s="t12" w="600" style={styles.value} aria-hidden>
                      {m.minutes >= 600 ? `${Math.round(m.minutes / 60).toLocaleString()} h` : clock(m.minutes)}
                    </T>
                  ) : null}
                  <View style={[styles.bar, { height: tall(m), backgroundColor: t.c.accent, opacity: at === null || on ? 1 : 0.6 }]} />
                </View>
                <T s="t12" c={on || i === last ? 1 : 2} style={styles.name} aria-hidden>
                  {m.label.slice(0, 3)}
                </T>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

function Bars({ title, side, rows }: { title: string; side: string; rows: { name: string; count: number }[] }) {
  const t = useTheme();
  if (!rows.length) return null;
  const most = Math.max(...rows.map((r) => r.count));
  return (
    <View style={styles.half}>
      <View style={styles.title}>
        <T s="t14" w="600" accessibilityRole="header">
          {title}
        </T>
        <T c={3} numberOfLines={1}>
          {side}
        </T>
      </View>
      <View role="list">
        {rows.map((r) => (
          <View key={r.name} style={styles.row} role="listitem" accessibilityLabel={`${r.name}: ${r.count}`}>
            <T c={2} style={styles.rowName} numberOfLines={1}>
              {r.name}
            </T>
            <View style={styles.lane}>
              <View style={[styles.flat, { flexGrow: r.count / most, backgroundColor: t.c.accent }]} />
              <T w="600" style={styles.count}>
                {r.count.toLocaleString()}
              </T>
              <View style={{ flexGrow: 1 - r.count / most }} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

function TopShows({ shows }: { shows: Stats['topShows'] }) {
  const t = useTheme();
  const mine = useMine();
  return (
    <>
      <View style={styles.line} />
      <View style={[styles.title, styles.top]}>
        <T s="t14" w="600" accessibilityRole="header">
          Most watched
        </T>
        <T c={3}>of all time</T>
      </View>
      <View style={styles.shows}>
        {shows.map((s, i) => {
          const own = mine.items.get(itemKey('tv', s.tmdbId));
          const uri = poster(s.posterPath);
          return (
            <View
              key={s.tmdbId}
              style={styles.show}
              {...web({
                onContextMenu: (e: MouseEvent) => {
                  e.preventDefault();
                  if (own) openMenu(withoutKeys(titleMenu([own], mine.entries.get(s.tmdbId), HAS)), { x: e.clientX, y: e.clientY }, (id) => pickTitle(id, [own]));
                },
              })}
            >
              <Tap label={`${i + 1}. ${s.showName}, ${clock(s.minutes)}`} accessibilityRole="link" onPress={() => openTitle('tv', s.tmdbId)} style={styles.showIn}>
                <View style={[styles.poster, { backgroundColor: t.c.surface2 }]}>{uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" pointerEvents="none" /> : null}</View>
                <View style={styles.grow}>
                  <T w="500" numberOfLines={2}>
                    {s.showName}
                  </T>
                  <T s="t12" c={2}>
                    {clock(s.minutes)}
                  </T>
                </View>
              </Tap>
            </View>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 28, paddingBottom: 40, flexGrow: 1 },
  head: { minHeight: 82, flexDirection: 'row', alignItems: 'center', gap: 6 },
  grow: { flex: 1, minWidth: 0 },
  loading: { gap: 28, paddingTop: 8 },
  numbers: { flexDirection: 'row', minHeight: 78 },
  fact: { flex: 1, maxWidth: 230, gap: 3, paddingRight: 12 },
  line: { height: 1, backgroundColor: desk.line },
  none: { height: 220 },
  chart: { paddingTop: 22, paddingBottom: 22 },
  plot: { height: PLOT + 24 + 14, marginTop: 20, borderRadius: desk.radius.box },
  mark: { position: 'absolute', left: 0, right: 0, height: 0, flexDirection: 'row', alignItems: 'center' },
  hours: { width: SIDE - 10, marginRight: 10, textAlign: 'right' },
  rule: { flex: 1, height: 1, backgroundColor: desk.line },
  months: { position: 'absolute', left: SIDE, right: 0, height: PLOT + 24, bottom: 0, flexDirection: 'row' },
  month: { flex: 1 },
  near: { zIndex: 1 },
  stand: { height: PLOT, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: 24, maxWidth: '70%', borderTopLeftRadius: desk.radius.key, borderTopRightRadius: desk.radius.key },
  value: { marginBottom: 4 },
  name: { marginTop: 7, textAlign: 'center' },
  tip: { position: 'absolute', zIndex: 1, minWidth: 112, gap: 2, paddingHorizontal: 12, paddingVertical: 8, borderRadius: desk.radius.box, borderWidth: 1, borderColor: desk.line, boxShadow: desk.shadow },
  tipFirst: { left: 0 },
  tipLast: { right: 0 },
  halves: { flexDirection: 'row', gap: 40, paddingVertical: 22 },
  half: { flex: 1, minWidth: 0 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  top: { marginTop: 22 },
  row: { height: 36, flexDirection: 'row', alignItems: 'center' },
  rowName: { width: 136 },
  lane: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  flat: { height: 12, minWidth: 4, borderTopRightRadius: desk.radius.key, borderBottomRightRadius: desk.radius.key },
  count: { marginLeft: 10 },
  shows: { flexDirection: 'row', gap: 8, marginLeft: -8, marginTop: 4 },
  show: { flex: 1, minWidth: 0, maxWidth: 280 },
  showIn: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: desk.radius.box },
  poster: { width: 48, height: 72, borderRadius: desk.radius.key, overflow: 'hidden' },
});
