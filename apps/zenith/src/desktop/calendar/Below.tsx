import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { backdrop, poster } from '@zenith/api/lib/format';
import type { LibraryItem } from '@zenith/api/lib/types';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { clock, epName, seenPart } from '../library/view';
import { Button } from '../parts/Button';
import { Icon } from '../parts/Icon';
import { Skeleton, StillLoading } from '../parts/Skeleton';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { web } from '../parts/web';
import { go } from '../shell/go';
import type { Coming, Evening } from './coming';
import { EDGE, open, WithMenu, type Title } from './parts';
import { dayMenu, planOn } from './planActions';
import type { Mine } from './plans';
import type { DayDrag } from './useDayDrag';

// Under the week: what comes next, and what could fill a free evening.

const GAP = 14;
const POSTER_MIN = 144;
const PICTURE_MIN = 196;
/** The words under a poster and under a picture. */
const POSTER_WORDS = 62;
const PICTURE_WORDS = 46;
const ROW_GAP = 16;

const across = (width: number, least: number) => {
  const columns = Math.max(2, Math.floor((width + GAP) / (least + GAP)));
  return { columns, each: (width - GAP * (columns - 1)) / columns };
};

function Section({ title, note, action, children }: { title: string; note?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <T s="t16" w="600" accessibilityRole="header">
          {title}
        </T>
        <T c={2} numberOfLines={1} style={styles.note}>
          {note ?? ''}
        </T>
        {action}
      </View>
      {children}
    </View>
  );
}

interface Card extends Title {
  key: string;
  title: string;
  posterPath: string | null;
  when: string | null;
  line: string;
}
const dated = (c: Coming): Card => c;
const noDate = (i: LibraryItem): Card => ({ key: `${i.mediaType}:${i.tmdbId}`, mediaType: i.mediaType, tmdbId: i.tmdbId, title: i.showName, posterPath: i.posterPath, when: null, line: 'No date yet' });

/** "4 more coming up, 16 with no date yet" */
function restLabel(coming: number, without: number): string {
  if (!without) return `${coming} more coming up`;
  return coming ? `${coming} more coming up, ${without} with no date yet` : `${without} more ${without === 1 ? 'has' : 'have'} no date yet`;
}

/** Each title once, soonest first; then the ones without a date, as far as they fit. */
export function ComingUp({ coming, undated, width, mine, loading, failed }: { coming: Coming[]; undated: LibraryItem[]; width: number; mine: Mine; loading: boolean; failed: ReactNode }) {
  const [all, setAll] = useState(false);
  const { columns, each } = across(width, POSTER_MIN);
  const height = Math.round(each * 1.5);
  if (failed || loading)
    return (
      <Section title="Coming up">
        {failed ? <View style={styles.message}>{failed}</View> : null}
        {loading ? (
          <View style={styles.grid}>
            {Array.from({ length: columns }, (_, i) => (
              <Skeleton key={i} width={each} height={height} radius="box" />
            ))}
            <StillLoading />
          </View>
        ) : null}
      </Section>
    );
  const cards = [...coming.map(dated), ...undated.map(noDate)];
  if (!cards.length) return null;
  const over = cards.length > columns;
  const shown = over && !all ? cards.slice(0, columns - 1) : cards;
  const rest = cards.slice(shown.length);
  const names = rest.slice(0, 3).map((c) => c.title);
  return (
    <Section title="Coming up" action={over ? <Button label={all ? 'Show less' : 'Show all'} kind="quiet" onPress={() => setAll(!all)} style={styles.action} /> : undefined}>
      <View style={styles.grid}>
        {shown.map((c) => (
          <Poster key={c.key} card={c} width={each} height={height} mine={mine} />
        ))}
        {rest.length ? <Rest label={restLabel(Math.max(0, coming.length - shown.length), Math.min(rest.length, undated.length))} names={names} more={rest.length > names.length} width={each} height={height} onPress={() => setAll(true)} /> : null}
      </View>
    </Section>
  );
}

function Rest({ label, names, more, width, height, onPress }: { label: string; names: string[]; more: boolean; width: number; height: number; onPress: () => void }) {
  const t = useTheme();
  return (
    <Tap label={`${label}. Show them`} hover={t.c.surface3} onPress={onPress} style={[styles.rest, { width, height, backgroundColor: t.c.surface2 }]}>
      <Icon name="calendar" size={18} color={desk.text2} />
      <T w="500" numberOfLines={3} style={styles.restLabel}>
        {label}
      </T>
      <T s="t12" c={2} numberOfLines={4} style={styles.restNames}>
        {names.join(', ')}
        {more ? ' and others' : ''}
      </T>
      <T s="t12" w="500">
        Show them
      </T>
    </Tap>
  );
}

function Poster({ card: c, width, height, mine }: { card: Card; width: number; height: number; mine: Mine }) {
  const t = useTheme();
  const uri = poster(c.posterPath);
  return (
    <WithMenu title={c} mine={mine} style={{ width }}>
      <Tap label={[c.title, c.when, c.line].filter(Boolean).join(', ')} hover={null} accessibilityRole="link" onPress={() => open(c)} style={styles.card}>
        {({ hovered }) => (
          <>
            <View style={[styles.poster, { height, backgroundColor: t.c.surface3 }]}>
              {uri ? (
                <Image source={{ uri }} style={[StyleSheet.absoluteFill, !c.when && !hovered && styles.dim]} contentFit="cover" recyclingKey={c.key} pointerEvents="none" />
              ) : (
                <T w="600" c={2} style={styles.noArt} numberOfLines={4}>
                  {c.title}
                </T>
              )}
              {hovered ? <View style={[StyleSheet.absoluteFill, { backgroundColor: desk.hover }]} /> : null}
            </View>
            <View style={[styles.words, { height: POSTER_WORDS }]}>
              <T w="500" c={c.when ? 1 : 2} numberOfLines={1}>
                {c.title}
              </T>
              {c.when ? (
                <T s="t12" w="500" numberOfLines={1}>
                  {c.when}
                </T>
              ) : null}
              <T s="t12" c={2} numberOfLines={1}>
                {c.line}
              </T>
            </View>
          </>
        )}
      </Tap>
    </WithMenu>
  );
}

const ROWS = 3;

/** `room`: the height of the page under its heading, which more rows fill. */
export function FreeEvenings({ list, width, room, mine, drag }: { list: Evening[]; width: number; room: number; mine: Mine; drag: DayDrag }) {
  if (!list.length) return null;
  const { columns, each } = across(width, PICTURE_MIN);
  const height = Math.round((each * 9) / 16);
  const rows = Math.max(1, Math.min(ROWS, Math.floor((room + ROW_GAP) / (height + PICTURE_WORDS + ROW_GAP))));
  const shown = list.slice(0, columns * rows);
  const films = list[0].item.mediaType === 'movie';
  return (
    <Section
      title="For the free evenings"
      note={films ? 'Films on your list. Drag one onto a day to plan it.' : 'Shows you haven’t finished. Drag one onto a day to plan it.'}
      action={list.length > shown.length ? <Button label={films ? 'Open Plan to watch' : 'Open Watching'} kind="quiet" onPress={() => go.to(`/library?shelf=${films ? 'plan_to_watch' : 'watching'}`)} style={styles.action} /> : undefined}
    >
      <View style={styles.grid}>
        {shown.map((e) => (
          <Picture key={`${e.item.mediaType}:${e.item.tmdbId}`} evening={e} width={each} height={height} mine={mine} drag={drag} />
        ))}
      </View>
    </Section>
  );
}

function Picture({ evening: { item, entry, next }, width, height, mine, drag }: { evening: Evening; width: number; height: number; mine: Mine; drag: DayDrag }) {
  const t = useTheme();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const what = { mediaType: item.mediaType, tmdbId: item.tmdbId };
  const share = seenPart(item);
  const line = [next.season === undefined ? next.line : epName({ season: next.season, episode: next.episode! }), `${next.about ? 'about ' : ''}${clock(next.minutes)}`, entry ? `${entry.remaining} left` : ''].filter(Boolean).join(' · ');
  const lifted = drag.lift !== null && !drag.lift.from && drag.lift.item.id === next.id;
  return (
    <WithMenu
      title={item}
      mine={mine}
      style={[styles.picture, { width }, lifted && styles.lifted]}
      {...{
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
        onFocus: (e: FocusEvent) => setFocused((e.target as HTMLElement).matches(':focus-visible')),
        onBlur: (e: FocusEvent) => !(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null) && setFocused(false),
        ...drag.hold({ what, from: null, item: next }),
      }}
    >
      <Tap label={`${item.showName}, ${line}`} hover={null} accessibilityRole="link" onPress={() => open(item)} style={styles.card}>
        <View style={[styles.poster, { height, backgroundColor: t.c.surface3 }]}>
          {next.art ? <Image source={{ uri: backdrop(next.art, 'w780')! }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={next.id} pointerEvents="none" /> : null}
          {hovered ? <View style={[StyleSheet.absoluteFill, { backgroundColor: desk.hover }]} /> : null}
          {share ? (
            <>
              <LinearGradient colors={['transparent', desk.shadeMid]} style={styles.foot} pointerEvents="none" />
              <View style={styles.bar}>
                <View style={[styles.done, { width: `${share * 100}%`, backgroundColor: t.c.accent }]} />
              </View>
            </>
          ) : null}
        </View>
        <View style={[styles.words, { height: PICTURE_WORDS }]}>
          <T w="500" numberOfLines={1}>
            {item.showName}
          </T>
          <T s="t12" c={2} numberOfLines={1}>
            {line}
          </T>
        </View>
      </Tap>
      {(hovered || focused) && !drag.lift ? (
        <View style={styles.plan}>
          <Button label="Plan" icon="plus" menu={() => dayMenu(0)} onPick={(id) => planOn(mine, what, null, id.slice(4))} />
        </View>
      ) : null}
    </WithMenu>
  );
}

const styles = StyleSheet.create({
  section: { paddingHorizontal: EDGE, paddingTop: 18, ...web({ userSelect: 'none' }) },
  head: { height: 30, flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 8 },
  note: { flex: 1, minWidth: 0 },
  action: { marginRight: -12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: ROW_GAP },
  message: { height: 200 },
  card: { borderRadius: desk.radius.box },
  poster: { borderRadius: desk.radius.box, overflow: 'hidden' },
  noArt: { padding: 10, textAlign: 'center', marginTop: 24 },
  dim: { opacity: 0.5 },
  words: { paddingTop: 8 },
  rest: { borderRadius: desk.radius.box, padding: 14, alignItems: 'flex-start' },
  restLabel: { marginTop: 14 },
  restNames: { marginTop: 8, marginBottom: 'auto' },
  picture: { ...web({ cursor: 'grab' }) },
  lifted: { opacity: 0.35 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 36 },
  bar: { position: 'absolute', left: 8, right: 8, bottom: 8, height: 3, borderRadius: 2, backgroundColor: desk.onArt, overflow: 'hidden' },
  done: { height: 3 },
  plan: { position: 'absolute', right: 8, top: 8 },
});
