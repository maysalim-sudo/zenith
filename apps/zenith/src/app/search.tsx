import Ionicons from '@expo/vector-icons/Ionicons';
import { useInfiniteQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { FilterColumn, FilterSheet } from '@/features/search/FilterSheet';
import { activeCount, browseTypes, browseUrl, CATEGORIES, LANGUAGES, narrow, SEARCH_GENRES, sortResults, type SearchFilters, type SearchKind } from '@/lib/searchFilters';
import { useSearchPrefs } from '@/store/searchPrefs';
import { COUNTRIES } from '@/watch/lib/browse';
import { api } from '@zenith/api/lib/api';
import { SearchField } from '@/components/Headers';
import { Poster } from '@/components/Poster';
import { openTitle } from '@/components/PosterCard';
import { PressableScale } from '@/components/PressableScale';
import { EmptyState, ErrorState, Loading } from '@/components/States';
import { Text } from '@/components/Text';
import { MangaResults } from '@/home/MangaResults';
import { ZenithLoader } from '@/components/ZenithLoader';
import { type ListName, useCatalogList, useForYou, useSearch } from '@zenith/api/data/catalog';
import { useLibrary, useLibraryActions } from '@zenith/api/data/library';
import { itemKey } from '@zenith/api/lib/format';
import type { CatalogItem, CatalogPage, Pick } from '@zenith/api/lib/types';
import { toast } from '@/store/toast';
import { useDesktop } from '@/ui/desktop';
import { font, makeStyles, useTheme } from '@/ui/theme';

const TABS: [SearchKind, string][] = [['all', 'All'], ['tv', 'Shows'], ['movie', 'Movies'], ['anime', 'Anime'], ['manga', 'Manga']];
/** What shows before anything is typed or filtered. */
const LIST_FOR: Record<Exclude<SearchKind, 'manga'>, ListName> = { all: 'trending', tv: 'trending-tv', movie: 'trending-movies', anime: 'anime' };

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Filtered browsing with nothing typed: both kinds, a page of each at a time. */
function useFiltered(kind: SearchKind, filters: SearchFilters, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['search', 'browse', kind, filters],
    enabled,
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const pages = await Promise.all(browseTypes(kind, filters).map((t) => api<CatalogPage>(browseUrl(t, kind, filters, pageParam), { auth: false, signal })));
      const results: CatalogItem[] = [];
      for (let i = 0; i < 20; i++) for (const p of pages) if (p.results[i]) results.push(p.results[i]);
      return { page: pageParam, totalPages: Math.max(0, ...pages.map((p) => p.totalPages)), results };
    },
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

/** Search and add. Opens from the + button on every tab. */
/** Search. As a tab (`asTab`) it has no Cancel and doesn't open the keyboard by itself. */
export function SearchView({ asTab = false }: { asTab?: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  const desktop = useDesktop();
  const { width } = useWindowDimensions();
  // The desktop: filters in a column, results in two or three.
  const columns = desktop ? (width >= 1500 ? 3 : 2) : 1;
  const [query, setQuery] = useState('');
  const [sheet, setSheet] = useState(false);
  const { kind, filters, recent, setKind, setFilters, resetFilters, remember, clearRecent } = useSearchPrefs();
  const debounced = useDebounced(query, 300).trim();
  const { data: library } = useLibrary();
  const owned = useMemo(() => new Set((library ?? []).map((i) => itemKey(i.mediaType, i.tmdbId))), [library]);

  const manga = kind === 'manga';
  const searching = debounced.length > 0;
  const filtered = activeCount(filters) > 0 || filters.sort !== 'best';
  const search = useSearch(manga ? '' : debounced, kind === 'movie' ? 'movie' : kind === 'tv' || kind === 'anime' ? 'tv' : 'multi');
  const browse = useFiltered(kind, filters, !manga && !searching && filtered);
  const picks = useForYou(library);
  const list = useCatalogList(manga ? 'trending' : LIST_FOR[kind]);
  // All, untouched: your picks, or trending until the library has something to go on.
  const showingPicks = !searching && !filtered && kind === 'all' && !picks.isError && picks.data?.pages[0]?.empty !== true;
  const active = searching ? search : filtered ? browse : showingPicks ? picks : list;

  const results = useMemo(() => {
    if (manga) return [];
    const seen = new Set<string>();
    const all = ((active.data?.pages ?? []) as { results: (CatalogItem | Pick)[] }[])
      .flatMap((p) => p.results)
      .filter((r) => {
        const k = itemKey(r.mediaType, r.tmdbId);
        // Picks never show what's already in the library (one added a moment ago included).
        if (seen.has(k) || (showingPicks && owned.has(k))) return false;
        seen.add(k);
        return true;
      });
    return searching ? sortResults(narrow(all, kind, filters), filters.sort) : all;
  }, [active.data, showingPicks, owned, searching, kind, filters, manga]);

  const loadMore = () => !manga && active.hasNextPage && !active.isFetchingNextPage && active.fetchNextPage();
  const chips = [
    filters.genre && { key: 'genre', label: SEARCH_GENRES[filters.genre].label },
    filters.language && { key: 'language', label: LANGUAGES.find((l) => l.code === filters.language)?.label ?? filters.language },
    filters.year && { key: 'year', label: String(filters.year) },
    filters.rating && { key: 'rating', label: `★ ${filters.rating}+` },
    filters.country && { key: 'country', label: COUNTRIES.find((c) => c.code === filters.country)?.label ?? filters.country },
    filters.status && { key: 'status', label: filters.status === 'airing' ? 'Still airing' : 'Ended' },
  ].filter((c): c is { key: keyof SearchFilters; label: string } => !!c);

  const header = (
    <View style={{ gap: t.space.md, marginBottom: t.space.md }}>
      {!searching && recent.length ? (
        <View style={styles.wrap}>
          {recent.map((r) => (
            <Chip key={r} label={r} onPress={() => setQuery(r)} />
          ))}
          <Chip label="Clear" onPress={clearRecent} />
        </View>
      ) : null}
      {!searching && !filtered && !manga ? (
        <View style={styles.wrap}>
          {CATEGORIES.map((c) => (
            <PressableScale
              key={c.id}
              onPress={() => {
                setKind(c.kind);
                resetFilters();
                setFilters({ sort: 'popular', ...c.filters });
              }}
              accessibilityRole="button"
              style={[styles.tile, desktop && { flexGrow: 0, width: 180 }]}
            >
              <Text variant="bodyStrong">{c.label}</Text>
            </PressableScale>
          ))}
        </View>
      ) : null}
      {manga ? (
        <View style={{ gap: t.space.md }}>
          {searching ? <MangaResults text={debounced} alone /> : null}
          <Button label="Browse manga by site and genre" variant="secondary" onPress={() => router.push({ pathname: '/manga/search', params: { q: debounced } })} />
        </View>
      ) : (
        <>
          {searching && kind === 'all' ? <MangaResults text={debounced} /> : null}
          {!searching ? (
            <Text variant="heading" tone="muted">
              {filtered ? 'Results' : showingPicks ? 'Picked for you' : 'Trending now'}
            </Text>
          ) : null}
        </>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={asTab ? ['top'] : ['top', 'bottom']}>
      <View style={[styles.frame, desktop && styles.frameWide]}>
        <View style={styles.header}>
          <View style={desktop ? { width: 560 } : { flex: 1 }}>
            <SearchField value={query} onChangeText={setQuery} placeholder="Search shows, movies, manga…" autoFocus={!asTab} />
          </View>
          {!asTab && (
            <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
              <Text variant="bodyStrong" tone="teal">
                Cancel
              </Text>
            </Pressable>
          )}
        </View>
        {/* flexShrink: 0 — otherwise the results list below squeezes this row to nothing. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={styles.chips}>
          {TABS.map(([k, label]) => (
            <Chip key={k} label={label} active={kind === k} onPress={() => setKind(k)} />
          ))}
          {!manga && !desktop && <Chip label={activeCount(filters) ? `Filters · ${activeCount(filters)}` : 'Filters'} active={filtered} onPress={() => setSheet(true)} />}
        </ScrollView>
        {chips.length && !manga ? (
          <View style={[styles.wrap, styles.applied]}>
            {chips.map((c) => (
              <Chip key={c.key} label={`${c.label}  ×`} onPress={() => setFilters({ [c.key]: null })} />
            ))}
          </View>
        ) : null}

        <View style={{ flex: 1, flexDirection: 'row' }}>
        {desktop && !manga ? <FilterColumn filters={filters} onChange={setFilters} onReset={resetFilters} /> : null}
        <View style={{ flex: 1 }}>
        {!manga && active.isError ? (
          <ErrorState message={(active.error as Error).message} onRetry={() => active.refetch()} />
        ) : !manga && active.isLoading ? (
          <Loading />
        ) : (
          <FlatList
            key={columns}
            numColumns={columns}
            columnWrapperStyle={columns > 1 ? { gap: t.space.lg } : undefined}
            data={results}
            keyExtractor={(r) => itemKey(r.mediaType, r.tmdbId)}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            ListHeaderComponent={header}
            // About five rows ahead, so the next page is there before you reach the end.
            onEndReachedThreshold={1.5}
            onEndReached={loadMore}
            ListFooterComponent={!manga && active.isFetchingNextPage ? <View style={{ alignItems: 'center', margin: t.space.lg }}><ZenithLoader size={32} /></View> : undefined}
            ListEmptyComponent={
              !manga && (searching || filtered) ? (
                <EmptyState icon="search" title={searching ? `Nothing for "${debounced}"` : 'Nothing matches'} body={activeCount(filters) ? 'Try removing a filter.' : 'Check the spelling or try the original title.'} />
              ) : undefined
            }
            renderItem={({ item }) => (
              <View style={columns > 1 ? { flex: 1, maxWidth: `${100 / columns}%` } : undefined}>
              <ResultRow
                item={item}
                reason={showingPicks && 'reason' in item ? item.reason.name : undefined}
                owned={owned.has(itemKey(item.mediaType, item.tmdbId))}
                onOpen={() => searching && remember(debounced)}
              />
              </View>
            )}
          />
        )}
        </View>
        </View>
      </View>
      <FilterSheet visible={sheet} onClose={() => setSheet(false)} filters={filters} onChange={setFilters} onReset={resetFilters} />
    </SafeAreaView>
  );
}

function ResultRow({ item, owned, reason, onOpen }: { item: CatalogItem; owned: boolean; reason?: string; onOpen: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  const { add } = useLibraryActions();
  const [adding, setAdding] = useState(false);
  const isMovie = item.mediaType === 'movie';
  const open = () => {
    onOpen();
    openTitle(item.mediaType, item.tmdbId);
  };

  const addIt = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setAdding(true);
    try {
      // Shows go straight to Up Next; movies to the movie watchlist.
      await add.mutateAsync({ tmdbId: item.tmdbId, mediaType: item.mediaType, status: isMovie ? 'plan_to_watch' : 'watching' });
      toast.success(`Added ${item.title}`);
    } catch {
      // the mutation already showed the error
    } finally {
      setAdding(false);
    }
  };

  return (
    <View style={styles.row}>
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`Open ${item.title}`}>
        <Poster path={item.posterPath} title={item.title} width={84} size="w185" rounded={t.radius.card} />
      </Pressable>
      <View style={styles.rowInfo}>
        <Pressable onPress={open} style={styles.titleRow}>
          <Ionicons name={isMovie ? 'film-outline' : 'tv-outline'} size={20} color={t.c.textSecondary} style={{ marginTop: 2 }} />
          <Text variant="heading" numberOfLines={2} style={{ flex: 1 }}>
            {item.title}
          </Text>
        </Pressable>
        {reason ? (
          <Text variant="caption" tone="teal" numberOfLines={1}>
            Because you watched {reason}
          </Text>
        ) : null}
        <View style={styles.pills}>
          {item.isAnime && <Pill label="Anime" />}
          {item.year && <Pill label={String(item.year)} />}
          {item.rating ? <Pill label={`★ ${item.rating}`} /> : null}
        </View>
        {owned ? (
          <View style={styles.owned}>
            <Ionicons name="checkmark-circle" size={18} color={t.c.accent} />
            <Text variant="caption" tone="teal" style={{ fontFamily: font('700') }}>
              In your library
            </Text>
          </View>
        ) : (
          <PressableScale onPress={addIt} disabled={adding} accessibilityRole="button" style={styles.addButton}>
            {adding ? (
              <ActivityIndicator size="small" color={t.c.accent} />
            ) : (
              <Text variant="bodyStrong">{isMovie ? 'Add Movie' : 'Add Show'}</Text>
            )}
          </PressableScale>
        )}
      </View>
    </View>
  );
}

function Pill({ label }: { label: string }) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.pill}>
      <Text variant="caption" tone="muted" style={{ fontFamily: font('600') }}>
        {label}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.c.page },
  frame: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: t.space.md, paddingHorizontal: t.space.lg, paddingTop: t.space.md },
  chips: { gap: t.space.sm, paddingHorizontal: t.space.lg, paddingVertical: t.space.lg },
  frameWide: { maxWidth: 1600, alignSelf: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
  applied: { paddingHorizontal: t.space.lg, paddingBottom: t.space.sm },
  tile: { flexGrow: 1, minWidth: 140, paddingVertical: t.space.lg, paddingHorizontal: t.space.md, borderRadius: t.radius.card, backgroundColor: t.c.surface2 },
  list: { paddingHorizontal: t.space.lg, paddingBottom: t.space.xxxl * 2 },
  row: { flexDirection: 'row', gap: t.space.lg, marginBottom: t.space.lg },
  rowInfo: { flex: 1, gap: t.space.sm },
  titleRow: { flexDirection: 'row', gap: t.space.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: t.radius.pill, backgroundColor: t.c.surface3 },
  addButton: {
    alignSelf: 'flex-start',
    minHeight: 40,
    minWidth: 120,
    paddingHorizontal: t.space.lg,
    borderRadius: t.radius.art,
    backgroundColor: t.c.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  owned: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 },
})
);

export default function SearchScreen() {
  return <SearchView />;
}
