import { useQueries } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { queryClient } from '@zenith/api/data/library';
import { useIsOffline } from '@zenith/api/lib/network';
import { openTitle } from '@/read/features/search/SitePicker';
import { useMangaSearch, useMySites, useSiteResults, type SiteState } from '@/read/features/search/useMangaSearch';
import { useSiteImage } from '@/read/features/titles/useSiteImage';
import { getChapters, getGenres, MissingGenre } from '@/read/sources';
import { filterGenreNames, isFiltered, SORTS, STATUSES, TYPES, type Query } from '@/read/sources/filters';
import { mergeResults, type Card } from '@/read/sources/merge';
import { siteOf } from '@/read/sources/sites';
import type { ChapterRef, SourceId } from '@/read/sources/types';
import { getLibrary, libraryStore, removeTitle, SHELVES, shelveTitle, useLibrary, type SavedTitle, type Shelf } from '@/read/store/library';
import { useReadingSettings } from '@/read/store/settings';
import { showSnack } from '@/store/snack';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { usePane } from '@/ui/usePane';
import { useKeyLayer } from '../keys/useKeys';
import { gridColumns } from '../library/view';
import { openMenu } from '../menu/store';
import { closePopover, openPopover } from '../menu/Popover';
import { Button } from '../parts/Button';
import { Empty, Failed } from '../parts/Empty';
import { StillLoading } from '../parts/Skeleton';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { openSettings } from '../shell/account';
import { go } from '../shell/go';
import { EDGE, styles, TILE, Toolbar } from './DiscoverScreen';
import { Ghost } from './FoundTile';
import { chosenLabel, mangaHref, mangaMenu, readManga, type Kind } from './model';
import { PANEL_WIDTH, PickPanel } from './PickPanel';
import { Tile } from './Tile';
import { WordsBox } from './WordsBox';

const chooseSources = () => openSettings('sources');

const RATIO = 1.45;
const BAR = 10;

/** Manga from the sources switched on in Settings: all at once, or one of them to its end. */
export function MangaDiscover({ params, onKind }: { params: Record<string, unknown>; onKind: (k: Kind) => void }) {
  const mine = useMySites();
  const key = JSON.stringify(params);
  const q = useMemo(() => readManga(params, mine), [key, mine]); // eslint-disable-line react-hooks/exhaustive-deps
  const { adultTitles } = useReadingSettings();
  const set = (patch: Partial<Query>) => go.to(mangaHref({ ...q, ...patch }, mine));
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  // Genres come from the sources themselves; one that can't be reached just adds none.
  const lists = useQueries({
    queries: mine.map((id) => ({ queryKey: ['read', 'genres', id], staleTime: Infinity, retry: 0, queryFn: () => getGenres(id) })),
    combine: (all) => all.map((l) => l.data?.map((g) => g.name) ?? []),
  });
  const genres = useMemo(() => filterGenreNames(lists, adultTitles), [lists, adultTitles]);
  const status = STATUSES.find((s) => s.id === q.status)!;
  // With nothing typed there's no best match: the sources give what's trending.
  const sorts = SORTS.filter((s) => q.text || s.id !== 'auto');
  const sort = !q.text && q.sort === 'auto' ? 'trending' : q.sort;
  const one = q.sites.length === 1 && mine.length > 1 ? q.sites[0] : mine.length === 1 ? mine[0] : null;

  return (
    <>
      <Toolbar kind="manga" words={q.text} onKind={onKind}>
        <Button label={chosenLabel('Type', q.types)} kind="quiet" on={q.types.length > 0} menu={() => TYPES.map((x) => ({ id: x, label: x, checked: q.types.includes(x) }))} onPick={(x) => set({ types: toggle(q.types, x) })} />
        <Button
          label={chosenLabel('Genre', q.genres)}
          kind="quiet"
          on={q.genres.length > 0}
          panel={(at) => openPopover('Genre', at, PANEL_WIDTH, <PickPanel find="Find a genre; titles need all you choose" many options={genres.map((g) => ({ id: g, label: g }))} chosen={q.genres} onChange={(g) => set({ genres: g })} />)}
        />
        <Button label={q.status === 'any' ? 'Status' : status.label} kind="quiet" on={q.status !== 'any'} menu={() => STATUSES.map((s) => ({ id: s.id, label: s.id === 'any' ? 'Any status' : s.label, checked: s.id === q.status }))} onPick={(id) => set({ status: id as Query['status'] })} />
        <Button
          label={q.sites.length === mine.length ? 'Source' : chosenLabel('Source', q.sites.map((s) => siteOf(s).name))}
          kind="quiet"
          on={q.sites.length < mine.length}
          menu={() => [
            { id: 'all', label: 'All sources', checked: q.sites.length === mine.length },
            ...mine.map((s, i) => ({ id: s, label: siteOf(s).name, checked: q.sites.length < mine.length && q.sites.includes(s), line: i === 0 })),
            { id: 'settings', label: 'Switch sources on or off…', line: true },
          ]}
          onPick={(id) => {
            if (id === 'settings') return chooseSources();
            if (id === 'all') return set({ sites: mine });
            const next = q.sites.length === mine.length ? [id as SourceId] : (toggle(q.sites, id) as SourceId[]);
            set({ sites: next.length ? next : mine });
          }}
        />
        {isFiltered(q, mine) || q.text ? <Button label="Clear" kind="quiet" onPress={() => go.to(mangaHref({ ...q, text: '', types: [], genres: [], status: 'any', sort: 'auto', sites: mine }, mine))} /> : null}
        <View style={styles.grow} />
        <Button label={sorts.find((s) => s.id === sort)!.label} kind="quiet" menu={() => sorts.map((s) => ({ ...s, checked: s.id === sort }))} onPick={(id) => set({ sort: id as Query['sort'] })} />
      </Toolbar>
      {mine.length === 0 ? (
        <Empty icon="book-open" text="Every source is switched off, so there’s nowhere to look." action={{ label: 'Choose sources', onPress: () => chooseSources() }} />
      ) : one ? (
        <OneSource key={mangaHref(q, mine)} source={one} q={q} all={mine.length > 1 ? () => set({ sites: mine }) : undefined} onWords={(text) => set({ text })} />
      ) : (
        <Together q={q} onWords={(text) => set({ text })} only={(s) => set({ sites: [s] })} />
      )}
    </>
  );
}

const say = (q: Query) => (q.text ? `Results for “${q.text}”` : q.sort === 'auto' ? 'Trending now' : SORTS.find((s) => s.id === q.sort)!.label);

function Together({ q, onWords, only }: { q: Query; onWords: (w: string) => void; only: (s: SourceId) => void }) {
  const found = useMangaSearch(q);
  return (
    <Cards
      key={JSON.stringify(q)}
      cards={found.cards}
      again={found.again}
      loading={found.loading}
      empty={<Empty text="Nothing found. Try other words or fewer filters, or switch more sources on in Settings." action={{ label: 'Try again', onPress: found.again }} />}
      head={
        <>
          <View style={styles.head}>
            <T s="t16" w="600" accessibilityRole="header" numberOfLines={1} style={styles.shrink}>
              {say(q)}
            </T>
            <View style={styles.grow} />
            <WordsBox value={q.text} label="Search manga" onChange={onWords} />
          </View>
          <View style={own.sites} accessibilityLabel="Sources" role="group">
            {found.asked.map((s) => (
              <Source key={s} name={siteOf(s).name} state={found.sites[s] ?? 'loading'} onOnly={() => only(s)} onRetry={() => found.retry(s)} onPass={() => void found.pass(s)} />
            ))}
          </View>
        </>
      }
    />
  );
}

/** How a source is doing: click for all it has, to try it again, or to pass its check. */
function Source({ name, state, onOnly, onRetry, onPass }: { name: string; state: SiteState; onOnly: () => void; onRetry: () => void; onPass: () => void }) {
  if (state === 'blocked') return <Button label={`${name} needs a check`} icon="lock" onPress={onPass} />;
  if (state === 'failed') return <Button label={`${name} didn’t answer, try again`} icon="refresh-cw" onPress={onRetry} />;
  const line = typeof state === 'object' ? String(state.count) : state === 'nogenre' ? 'no such genre' : state === 'checking' ? 'being checked…' : '…';
  const words = (
    <>
      <T s="t12" w="500" c={2}>
        {name}
      </T>
      <T s="t12" c={3}>
        {line}
      </T>
    </>
  );
  return typeof state === 'object' && state.count > 0 ? (
    <Tap label={`Only ${name}, ${state.count} found`} onPress={onOnly} style={own.site}>
      {words}
    </Tap>
  ) : (
    <View style={own.site}>{words}</View>
  );
}

function OneSource({ source, q, all, onWords }: { source: SourceId; q: Query; all?: () => void; onWords: (w: string) => void }) {
  const { pages, items } = useSiteResults(source, q);
  const cards = useMemo(() => mergeResults([], items), [items]);
  const { name } = siteOf(source);
  // Some give twelve at a time: enough for a windowful.
  const few = cards.length < 40 && (pages.data?.pages.length ?? 9) < 4 && pages.hasNextPage && !pages.isFetchingNextPage && !pages.isFetchNextPageError;
  useEffect(() => {
    if (few) void pages.fetchNextPage();
  }, [few]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Cards
      cards={cards}
      again={() => void pages.refetch()}
      loading={pages.isPending}
      onEnd={() => pages.hasNextPage && !pages.isFetchingNextPage && void pages.fetchNextPage()}
      empty={
        pages.error instanceof MissingGenre ? (
          <Empty text={`${name} doesn’t have one of the chosen genres.`} />
        ) : pages.isError ? (
          <Failed what={name} error={pages.error} onRetry={() => void pages.refetch()} />
        ) : (
          <Empty text={`Nothing found on ${name}. Try other words or fewer filters.`} />
        )
      }
      foot={
        cards.length && pages.isFetchNextPageError ? <Button label="Couldn’t load more. Try again" icon="refresh-cw" onPress={() => void pages.fetchNextPage()} /> : pages.isFetchingNextPage ? <StillLoading /> : null
      }
      head={
        <View style={styles.head}>
          <T s="t16" w="600" accessibilityRole="header" numberOfLines={1} style={styles.shrink}>
            {`${say(q)} on ${name}`}
          </T>
          {all ? <Button label="All sources" onPress={all} /> : null}
          <View style={styles.grow} />
          <WordsBox value={q.text} label={`Search ${name}`} onChange={onWords} />
        </View>
      }
    />
  );
}

function Cards({ cards, again, loading, head, foot, empty, onEnd }: { cards: Card[]; again: () => void; loading: boolean; head: React.ReactElement; foot?: React.ReactElement | null; empty: React.ReactElement; onEnd?: () => void }) {
  const { width } = usePane();
  const offline = useIsOffline();
  const fit = gridColumns(width - EDGE * 2 - BAR, TILE);
  const saved = useLibrary();
  const byUrl = useMemo(() => new Map(saved.map((s) => [s.url, s])), [saved]);
  const lines = useMemo(() => Array.from({ length: Math.ceil(cards.length / fit.columns) }, (_, i) => cards.slice(i * fit.columns, (i + 1) * fit.columns)), [cards, fit.columns]);
  return (
    <FlatList
      data={lines}
      keyExtractor={(l) => l[0].key}
      contentContainerStyle={styles.list}
      onEndReached={onEnd}
      onEndReachedThreshold={1}
      extraData={byUrl}
      ListHeaderComponent={head}
      renderItem={({ item: line }) => (
        <View style={[styles.line, { gap: fit.gap }]}>
          {line.map((c) => (
            <MangaTile key={c.key} card={c} saved={c.sites.map((s) => byUrl.get(s.title.url)).find(Boolean) ?? null} width={fit.poster} />
          ))}
        </View>
      )}
      ListEmptyComponent={
        offline ? (
          <View style={styles.empty}>
            <Failed what="manga" error={null} onRetry={again} />
          </View>
        ) : loading ? (
          <View style={[styles.line, styles.wrap, { gap: fit.gap }]}>
            {Array.from({ length: fit.columns * 2 }, (_, i) => (
              <Ghost key={i} width={fit.poster} />
            ))}
          </View>
        ) : (
          <View style={styles.empty}>{empty}</View>
        )
      }
      ListFooterComponent={foot ? <View style={styles.foot}>{foot}</View> : undefined}
    />
  );
}

function shelve(card: Card, saved: SavedTitle | null, shelf: Shelf) {
  const title = saved ?? card.sites[0].title;
  // Chapters already loaded aren't "new" later.
  const known = saved?.knownChapters ?? queryClient.getQueryData<ChapterRef[]>(['read', 'chapters', title.url])?.length ?? 0;
  shelveTitle(title, shelf, known);
  const label = SHELVES.find((s) => s.id === shelf)!.label;
  showSnack({ message: `${saved ? 'Moved' : 'Added'} ${title.name} to ${label}`, undo: () => (saved ? shelveTitle(saved, saved.shelf, saved.knownChapters) : removeTitle(title.url)) });
}

function forget(saved: SavedTitle) {
  removeTitle(saved.url);
  showSnack({ message: `Removed ${saved.name}`, undo: () => getLibrary().some((s) => s.url === saved.url) || libraryStore.set([...getLibrary(), saved]) });
}

function MangaTile({ card, saved, width }: { card: Card; saved: SavedTitle | null; width: number }) {
  const t = useTheme();
  const site = card.cover ? siteOf(card.cover.source) : null;
  const picture = useSiteImage(card.cover?.uri ?? null, site ? `${site.base}/` : '', !!site?.imagesViaApp);
  const names = card.sites.map((s) => siteOf(s.source).name);
  const shelf = saved ? SHELVES.find((s) => s.id === saved.shelf)!.label : null;
  const pick = (id: string) => {
    const [what, value] = id.split(':');
    if (what === 'open') return openTitle(card.sites[Number(value)].title);
    if (what === 'shelf') return shelve(card, saved, value as Shelf);
    if (what === 'remove') return saved ? forget(saved) : undefined;
    void navigator.clipboard.writeText(card.sites[0].title.url).then(
      () => showSnack({ message: 'Link copied' }),
      () => showSnack({ message: 'Couldn’t copy the link', tone: 'error' })
    );
  };
  return (
    <Tile
      title={card.name}
      line={[names.length === 1 ? names[0] : `${names.length} sources`, shelf].filter(Boolean).join(' · ')}
      width={width}
      height={Math.round(width * RATIO)}
      onOpen={(at) => (card.sites.length === 1 ? openTitle(card.sites[0].title) : openPopover(`Read ${card.name} on`, at, 300, <Sources card={card} />))}
      onMenu={(at) => openMenu(mangaMenu(card.sites, saved?.shelf ?? null), at, pick)}
      plus={saved ? undefined : { label: 'Add to Plan to read', run: () => shelve(card, null, 'planned') }}
      art={
        <>
          {picture.source ? (
            <Image source={picture.source} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={card.key} pointerEvents="none" />
          ) : (
            <T w="600" c={2} style={own.noArt} numberOfLines={4}>
              {card.name}
            </T>
          )}
          <View style={own.badges} pointerEvents="none">
            {card.langs.filter((l) => l !== 'en').map((l) => (
              <T key={l} s="t11" w="600" c={t.c.text} style={own.badge}>
                {l === 'ar' ? 'Arabic' : l}
              </T>
            ))}
            {card.adult ? (
              <T s="t11" w="600" c={t.c.text} style={own.badge}>
                18+
              </T>
            ) : null}
          </View>
        </>
      }
    />
  );
}

/** Which source to read it on, with how many chapters each has. */
function Sources({ card }: { card: Card }) {
  const counts = useQueries({ queries: card.sites.map((s) => ({ queryKey: ['read', 'chapters', s.title.url], staleTime: 10 * 60_000, retry: 0, queryFn: () => getChapters(s.title) })) });
  const [at, setAt] = useState(0);
  const pick = (i: number) => {
    closePopover();
    openTitle(card.sites[i].title);
  };
  useKeyLayer(true, (e) => {
    e.preventDefault();
    if (e.key === 'ArrowDown') setAt((i) => Math.min(i + 1, card.sites.length - 1));
    else if (e.key === 'ArrowUp') setAt((i) => Math.max(i - 1, 0));
    else if (e.key === 'Enter' || e.key === ' ') pick(at);
    else if (e.key === 'Escape' || e.key === 'Tab') closePopover();
  });
  return (
    <View style={own.panel}>
      <T s="t12" w="500" c={2} numberOfLines={1} style={own.panelHead}>
        Read {card.name} on
      </T>
      {card.sites.map((s, i) => (
        <Tap key={s.source} label={siteOf(s.source).name} onPress={() => pick(i)} onHoverIn={() => setAt(i)} hover={null} style={[own.panelRow, i === at && { backgroundColor: desk.sel }]}>
          <T w="500" style={styles.grow} numberOfLines={1}>
            {siteOf(s.source).name}
          </T>
          <T s="t12" c={2}>
            {counts[i].data ? `${counts[i].data.length} chapters` : counts[i].isError ? 'Couldn’t count' : 'Counting…'}
          </T>
        </Tap>
      ))}
    </View>
  );
}

const own = StyleSheet.create({
  sites: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginLeft: -10, marginBottom: 14 },
  site: { height: 30, paddingHorizontal: 10, borderRadius: desk.radius.row, flexDirection: 'row', alignItems: 'center', gap: 6 },
  noArt: { padding: 10, textAlign: 'center', marginTop: 24 },
  badges: { position: 'absolute', left: 6, bottom: 6, flexDirection: 'row', gap: 4 },
  badge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: desk.radius.key, backgroundColor: desk.shade, overflow: 'hidden' },
  panel: { padding: 5 },
  panelHead: { paddingHorizontal: 10, paddingVertical: 7 },
  panelRow: { height: 32, paddingHorizontal: 10, borderRadius: desk.radius.poster, flexDirection: 'row', alignItems: 'center', gap: 10 },
});
