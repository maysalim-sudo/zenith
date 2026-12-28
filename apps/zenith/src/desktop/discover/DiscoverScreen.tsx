import { useInfiniteQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, type ComponentRef, type ReactNode } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useCatalogList, useForYou, useSearch, type ListName } from '@zenith/api/data/catalog';
import { api } from '@zenith/api/lib/api';
import { itemKey } from '@zenith/api/lib/format';
import { useIsOffline } from '@zenith/api/lib/network';
import type { CatalogItem, CatalogPage } from '@zenith/api/lib/types';
import { LANGUAGES } from '@/lib/searchFilters';
import { DEFAULT_QUERY } from '@/read/sources/filters';
import { showSnack } from '@/store/snack';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { usePane } from '@/ui/usePane';
import { useBrowse } from '@/watch/data/browse';
import { COUNTRIES, sameFilter, TAGS, tagsFor, type BrowseFilter } from '@/watch/lib/browse';
import { groupByReason } from '@/watch/lib/home';
import { getWatchSettings, pinFilter, setWatchSettings, unpinRow, useWatchSettings } from '@/watch/store/settings';
import { gridColumns } from '../library/view';
import type { MenuItem } from '../menu/items';
import { openPopover } from '../menu/Popover';
import { Button } from '../parts/Button';
import { Empty, Failed } from '../parts/Empty';
import { Segmented } from '../parts/Segmented';
import { StillLoading } from '../parts/Skeleton';
import { T } from '../parts/T';
import { web } from '../parts/web';
import { go } from '../shell/go';
import { FoundRow, FoundTile, Ghost, useMine, type Mine } from './FoundTile';
import { MangaDiscover } from './MangaDiscover';
import {
  allowed, changed, discoverUrl, fromPin, genresOf, heading, HOME, mangaHref, mode, narrowed, pageOf, quickPicks, readView, rowsFor, toHref, toPin, withKind,
  type DiscoverView, type Filters, type Kind, type Sort,
} from './model';
import { PANEL_WIDTH, PickPanel } from './PickPanel';
import { TILE_GAP, walkTiles } from './Tile';
import { WordsBox } from './WordsBox';

export const EDGE = 24;
/** What a scroll bar takes from the page. */
const BAR = 10;
/** Eight beside each other in a window of 1440, as in the drawing. */
export const TILE = 129;
const WIDE_MIN = 300;
const LONG = 30 * 60_000;
/** Typed results are narrowed here, so some pages hold nothing: this many are asked for by themselves. */
const LOOK = 6;
const WINDOWFUL = 5;

const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 60 }, (_, i) => THIS_YEAR - i);
const RATINGS = [9, 8, 7, 6, 5];
const STATUS = { airing: 'Still going', ended: 'Ended' } as const;
const SORT: Record<Sort, string> = { popular: 'Popular first', rating: 'Best rated first', newest: 'Newest first' };

/** The kinds, the filters and the order, in as many lines as they need. */
export function Toolbar({ kind, words, onKind, children }: { kind: Kind; words: string; onKind: (k: Kind) => void; children: ReactNode }) {
  return (
    <View style={styles.toolbar}>
      <Segmented<Kind>
        label="What to discover"
        value={kind}
        options={[...(words.trim() ? [{ value: 'all' as const, label: 'All' }] : []), { value: 'tv', label: 'Shows' }, { value: 'movie', label: 'Movies' }, { value: 'manga', label: 'Manga' }]}
        onChange={onKind}
      />
      {children}
    </View>
  );
}

const open = (v: DiscoverView) => go.to(v.kind === 'manga' ? mangaHref({ ...DEFAULT_QUERY, text: v.words }, DEFAULT_QUERY.sites) : toHref(pageOf(v)));

/** Something new to watch or read: rows made for you, filters, and typed words. */
export function DiscoverScreen() {
  const t = useTheme();
  const params = useLocalSearchParams();
  const { adultTitles } = useWatchSettings();
  const key = JSON.stringify(params);
  const view = useMemo(() => pageOf(allowed(readView(params), adultTitles)), [key, adultTitles]); // eslint-disable-line react-hooks/exhaustive-deps
  const box = useRef<ComponentRef<typeof View>>(null);
  return (
    <View ref={box} style={[styles.screen, { backgroundColor: t.c.surface1 }]} {...web({ onKeyDown: (e: KeyboardEvent) => walkTiles(e, box.current) })}>
      {view.kind === 'manga' ? <MangaDiscover params={params} onKind={(kind) => open({ ...HOME, kind, words: view.words })} /> : <Titles view={view} />}
    </View>
  );
}

function Titles({ view: v }: { view: DiscoverView }) {
  const { adultTitles, home } = useWatchSettings();
  const f = v.filters;
  const is = mode(v);
  const filter = (patch: Partial<Filters>) => open({ ...v, filters: { ...f, ...patch } });

  const any = (label: string, on: boolean): MenuItem => ({ id: 'any', label, checked: on });
  const menuOf = <K extends 'country' | 'language' | 'year' | 'rating' | 'status'>(k: K, name: string, all: string, options: { value: NonNullable<Filters[K]>; label: string }[], width?: number) => {
    const now = options.find((o) => o.value === f[k]);
    return (
      <Button
        label={now ? (k === 'rating' ? `Rating ${now.label}` : now.label) : f[k] !== null ? String(f[k]) : name}
        kind="quiet"
        on={f[k] !== null}
        menuWidth={width}
        menu={() => [any(all, f[k] === null), ...options.map((o, i): MenuItem => ({ id: String(o.value), label: o.label, checked: o.value === f[k], line: i === 0 }))]}
        onPick={(id) => filter({ [k]: options.find((o) => String(o.value) === id)?.value ?? null } as Partial<Filters>)}
      />
    );
  };

  const genres = genresOf(v.kind);
  const tags = is === 'words' ? [] : tagsFor(adultTitles);
  const genreLabel = [genres.find((g) => g.id === f.genre)?.label, TAGS.find((x) => x.key === v.tag)?.label].filter(Boolean).join(', ');
  const pickGenre = (at: { x: number; y: number }) =>
    openPopover(
      'Genre',
      at,
      PANEL_WIDTH,
      <PickPanel
        find="Find a genre"
        options={[{ id: 'any', label: 'Any genre' }, ...genres.map((g) => ({ id: `g${g.id}`, label: g.label })), ...tags.map((x) => ({ id: `t${x.key}`, label: x.label }))]}
        chosen={[...(f.genre ? [`g${f.genre}`] : []), ...(v.tag ? [`t${v.tag}`] : [])]}
        onChange={([id]) => {
          if (id === undefined || id === 'any') return open({ ...v, tag: null, filters: { ...f, genre: null } });
          if (id.startsWith('t')) return open({ ...v, tag: tags.find((x) => `t${x.key}` === id)?.key ?? null });
          filter({ genre: Number(id.slice(1)) });
        }}
      />
    );

  const pin = toPin(v);
  const picks = quickPicks(adultTitles);
  const sorts = (Object.keys(SORT) as Sort[]).map((s) => ({ id: s, label: s === 'popular' && is === 'words' ? 'Best match first' : SORT[s] }));
  return (
    <>
      <Toolbar kind={v.kind} words={v.words} onKind={(k) => open(withKind(v, k))}>
        <Button label={genreLabel || 'Genre'} kind="quiet" on={!!genreLabel} panel={pickGenre} />
        {is === 'words' ? null : menuOf('country', 'Country', 'Any country', COUNTRIES.map((c) => ({ value: c.code, label: c.label })))}
        {menuOf('year', 'Year', 'Any year', YEARS.map((y) => ({ value: y, label: String(y) })), 150)}
        {menuOf('rating', 'Rating', 'Any rating', RATINGS.map((r) => ({ value: r, label: `${r}+` })), 150)}
        {menuOf('language', 'Language', 'Any language', LANGUAGES.map((l) => ({ value: l.code, label: l.label })))}
        {v.kind === 'tv' && is !== 'words' ? menuOf('status', 'Status', 'Any status', (['airing', 'ended'] as const).map((s) => ({ value: s, label: STATUS[s] }))) : null}
        {changed(v) ? <Button label="Clear" kind="quiet" onPress={() => open({ ...HOME, kind: v.kind })} /> : null}
        <View style={styles.grow} />
        <Button
          label="Quick picks"
          kind="quiet"
          menu={() => picks.map((p) => ({ id: p.id, label: p.label, checked: !!pin && sameFilter(p.filter, pin) }))}
          onPick={(id) => open(fromPin(picks.find((p) => p.id === id)!.filter))}
        />
        <Button label={sorts.find((s) => s.id === f.sort)!.label} kind="quiet" menu={() => sorts.map((s) => ({ ...s, checked: s.id === f.sort }))} onPick={(id) => filter({ sort: id as Sort })} />
      </Toolbar>
      <Results key={toHref(v)} view={v} home={home} pin={pin} />
    </>
  );
}

type Paged = Pick<ReturnType<typeof useCatalogList>, 'hasNextPage' | 'isFetchingNextPage' | 'fetchNextPage'>;
const next = (q: Paged) => () => {
  if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
};
function flat(pages: { results: CatalogItem[] }[] | undefined): CatalogItem[] {
  const seen = new Set<string>();
  return (pages ?? []).flatMap((p) => p.results).filter((i) => {
    const k = itemKey(i.mediaType, i.tmdbId);
    return !seen.has(k) && !!seen.add(k);
  });
}

function useFound(v: DiscoverView) {
  const { adultTitles } = useWatchSettings();
  const typed = mode(v) === 'words';
  const search = useSearch(typed ? v.words : '', v.kind === 'tv' || v.kind === 'movie' ? v.kind : 'multi', adultTitles);
  const list = useInfiniteQuery({
    queryKey: ['browse', 'desktop', discoverUrl(v, 0, adultTitles)],
    staleTime: LONG,
    enabled: !typed,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => api<CatalogPage>(discoverUrl(v, pageParam, adultTitles), { auth: false, signal }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
  return typed ? search : list;
}

function Results({ view: v, home, pin }: { view: DiscoverView; home: ReturnType<typeof useWatchSettings>['home']; pin: BrowseFilter | null }) {
  const { width } = usePane();
  const is = mode(v);
  const room = width - EDGE * 2 - BAR;
  const fit = gridColumns(room, TILE);
  const mine = useMine();
  const q = useFound(v);
  const items = useMemo(() => (is === 'words' ? narrowed(flat(q.data?.pages), v) : flat(q.data?.pages)), [q.data, v, is]);
  const lines = useMemo(() => Array.from({ length: Math.ceil(items.length / fit.columns) }, (_, i) => items.slice(i * fit.columns, (i + 1) * fit.columns)), [items, fit.columns]);

  // Not a windowful yet (few are left after narrowing): look a little further.
  const pages = q.data?.pages.length ?? 0;
  const few = is !== 'home' && items.length < fit.columns * WINDOWFUL && pages > 0 && pages < LOOK;
  const more = next(q);
  useEffect(() => {
    if (few) more();
  }, [few, pages, q.isFetchingNextPage]); // eslint-disable-line react-hooks/exhaustive-deps

  const everything: DiscoverView = { ...HOME, kind: 'all', words: v.words };
  const offline = useIsOffline();
  const looking = q.isLoading || (few && (q.hasNextPage || q.isFetchingNextPage));
  return (
    <FlatList
      data={lines}
      keyExtractor={(l) => itemKey(l[0].mediaType, l[0].tmdbId)}
      contentContainerStyle={styles.list}
      onEndReached={more}
      onEndReachedThreshold={1.5}
      initialNumToRender={6}
      windowSize={7}
      extraData={mine}
      ListHeaderComponent={
        <>
          {is === 'home' && (v.kind === 'tv' || v.kind === 'movie') ? <HomeRows kind={v.kind} home={home} mine={mine} room={room} fit={fit} /> : null}
          <View style={styles.head}>
            <T s="t16" w="600" accessibilityRole="header" accessibilityLiveRegion="polite" numberOfLines={1} style={styles.shrink}>
              {heading(v)}
            </T>
            {is === 'filtered' ? <Pin filter={pin} name={heading(v)} home={home} /> : null}
            <View style={styles.grow} />
            {is === 'words' ? <WordsBox value={v.words} label="Search shows and movies" onChange={(words) => open({ ...v, words })} /> : null}
          </View>
        </>
      }
      renderItem={({ item: line }) => (
        <View style={[styles.line, { gap: fit.gap }]}>
          {line.map((i) => (
            <FoundTile key={itemKey(i.mediaType, i.tmdbId)} item={i} mine={mine} width={fit.poster} />
          ))}
        </View>
      )}
      ListEmptyComponent={
        looking ? (
          <View style={[styles.line, styles.wrap, { gap: fit.gap }]}>
            {Array.from({ length: fit.columns * 2 }, (_, i) => (
              <Ghost key={i} width={fit.poster} />
            ))}
          </View>
        ) : q.isError || offline ? (
          <View style={styles.empty}>
            <Failed what="these titles" error={q.error} onRetry={() => void q.refetch()} />
          </View>
        ) : (
          <View style={styles.empty}>
            <Empty
              text={is === 'words' ? `Nothing found for “${v.words.trim()}”${toHref({ ...HOME, kind: v.kind, words: v.words }) === toHref(v) ? '. Try another spelling, or its original name.' : ' with these filters.'}` : 'Nothing has all of these. Try without one of them.'}
              action={
                is !== 'words'
                  ? { label: 'Clear the filters', onPress: () => open({ ...HOME, kind: v.kind }) }
                  : toHref(everything) !== toHref(v)
                    ? { label: 'Search shows and movies', onPress: () => open(everything) }
                    : { label: 'Search manga instead', onPress: () => open({ ...everything, kind: 'manga' }) }
              }
            />
          </View>
        )
      }
      ListFooterComponent={
        items.length && q.isFetchingNextPage ? (
          <View style={styles.foot}>
            <StillLoading />
          </View>
        ) : items.length && q.isFetchNextPageError ? (
          <View style={styles.foot}>
            <Button label="Couldn’t load more. Try again" icon="refresh-cw" onPress={more} />
          </View>
        ) : undefined
      }
    />
  );
}

/** Keeps these filters as a row here (and on the phone's Home). */
function Pin({ filter, name, home }: { filter: BrowseFilter | null; name: string; home: ReturnType<typeof useWatchSettings>['home'] }) {
  const pinned = filter && home.pinned.find((p) => sameFilter(p.filter, filter));
  const toggle = () => {
    if (!filter) return;
    const before = getWatchSettings().home;
    const undo = () => setWatchSettings({ home: before });
    if (pinned) {
      setWatchSettings(unpinRow(getWatchSettings(), pinned.id));
      return showSnack({ message: `Unpinned ${name}`, undo });
    }
    const patch = pinFilter(getWatchSettings(), filter, Date.now().toString(36));
    if (!patch) return showSnack({ message: 'Discover has as many pinned rows as it can hold. Take one off in Settings.', tone: 'error', ms: 5000 });
    setWatchSettings(patch);
    showSnack({ message: `Pinned ${name} to Discover`, undo });
  };
  return (
    <>
      <Button label={pinned ? 'Unpin' : 'Pin this'} disabled={!filter} onPress={toggle} />
      {filter ? null : (
        <T s="t12" c={3} numberOfLines={1} style={styles.shrink}>
          Pins hold type, genre, country and sort
        </T>
      )}
    </>
  );
}

interface HomeRowsProps {
  kind: 'tv' | 'movie';
  home: ReturnType<typeof useWatchSettings>['home'];
  mine: ReturnType<typeof useMine>;
  room: number;
  fit: ReturnType<typeof gridColumns>;
}

/** The rows chosen in Settings, for one kind. */
function HomeRows({ kind, home, mine, room, fit }: HomeRowsProps) {
  const { adultTitles } = useWatchSettings();
  return rowsFor(home, kind, adultTitles).map((r) =>
    'list' in r ? (
      <ListRow key={r.id} title={r.label} list={r.list} kind={kind} mine={mine} fit={fit} />
    ) : 'filter' in r ? (
      <PinRow key={r.id} title={r.label} filter={r.filter} mine={mine} fit={fit} />
    ) : (
      <PickRows key={r.id} kind={kind} mine={mine} room={room} fit={fit} />
    )
  );
}

function ListRow({ title, list, kind, mine, fit }: { title: string; list: ListName; kind: 'tv' | 'movie'; mine: Mine; fit: HomeRowsProps['fit'] }) {
  const q = useCatalogList(list);
  const items = useMemo(() => flat(q.data?.pages).filter((i) => i.mediaType === kind), [q.data, kind]);
  return <FoundRow title={title} items={items} mine={mine} fit={fit} loading={q.isLoading} more={next(q)} />;
}

function PinRow({ title, filter, mine, fit }: { title: string; filter: BrowseFilter; mine: Mine; fit: HomeRowsProps['fit'] }) {
  const q = useBrowse(filter);
  return <FoundRow title={title} items={useMemo(() => flat(q.data?.pages), [q.data])} mine={mine} fit={fit} loading={q.isLoading} more={next(q)} onAll={() => open(fromPin(filter))} />;
}

/** Because of what you watch: the first reason with wide pictures, the others as posters. */
function PickRows({ kind, mine, room, fit }: Omit<HomeRowsProps, 'home'>) {
  // Shows from your shows, films from your films: the picks start from twenty titles, and those could all be the other kind.
  const own = useMemo(() => mine.list?.filter((i) => i.mediaType === kind), [mine.list, kind]);
  const q = useForYou(own);
  const pages = q.data?.pages;
  const groups = useMemo(() => {
    const all = (pages ?? []).flatMap((p) => p.results).filter((p) => p.mediaType === kind && !mine.items.has(itemKey(p.mediaType, p.tmdbId)));
    return groupByReason(all);
  }, [pages, kind, mine.items]);
  const columns = room >= WIDE_MIN * 3 + 32 ? 3 : 2;
  const wide = { columns, gap: 16, poster: (room - (columns - 1) * 16) / columns };
  const enough = groups.length > 0 && groups.every((g) => g.items.length >= fit.columns);
  const more = useCallback(() => next(q)(), [q.hasNextPage, q.isFetchingNextPage]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!enough && pages && pages.length < LOOK) more();
  }, [enough, pages, more]);

  if (q.isLoading) return <FoundRow title="Picked for you" items={[]} mine={mine} fit={wide} wide loading />;
  return groups.map(({ reason, items }, n) => {
    const now = mine.items.get(itemKey(reason.mediaType, reason.tmdbId))?.status === 'watching';
    const title = `Because you${now ? '’re watching' : ' watched'} ${reason.name}`;
    const key = itemKey(reason.mediaType, reason.tmdbId);
    if (n === 0) return <FoundRow key={key} title={title} items={items.filter((i) => i.backdropPath)} mine={mine} fit={wide} wide />;
    return <FoundRow key={key} title={title} items={items} mine={mine} fit={fit} />;
  });
}

export const styles = StyleSheet.create({
  screen: { flex: 1 },
  toolbar: { minHeight: 54, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingHorizontal: EDGE, paddingVertical: 11, borderBottomWidth: 1, borderColor: desk.line },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  list: { paddingHorizontal: EDGE, paddingTop: 16, paddingBottom: 40 },
  head: { minHeight: 30, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flexDirection: 'row', marginBottom: TILE_GAP },
  wrap: { flexWrap: 'wrap' },
  empty: { height: 280 },
  foot: { height: 48, alignItems: 'center', justifyContent: 'center' },
});
