import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { type ListName, useCatalogList, useForYou, useSearch } from '@zenith/api/data/catalog';
import { ToDiscover } from '@/desktop/discover/ToDiscover';
import { useBrowse } from '@/watch/data/browse';
import { BrowsePanel } from '@/watch/features/browse/BrowsePanel';
import { DEFAULT_FILTER, needsAdult, PRESETS, type BrowseFilter } from '@/watch/lib/browse';
import { useWatchSettings } from '@/watch/store/settings';
import { useLibrary } from '@zenith/api/data/library';
import { PosterCard, PosterCardSkeleton } from '@/watch/features/home/PosterCard';
import { useGrid } from '@/watch/features/home/useGrid';
import { itemKey } from '@zenith/api/lib/format';
import type { CatalogItem, Pick } from '@zenith/api/lib/types';
import { useDesktop } from '@/ui/desktop';
import { Chip, EmptyState, IconButton, SearchField, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

type ChipKey = 'best' | 'browse' | 'trending' | 'tv' | 'movie';
const CHIPS: { key: ChipKey; label: string }[] = [
  { key: 'best', label: 'Best match' },
  { key: 'browse', label: 'Browse' },
  { key: 'trending', label: 'Trending' },
  { key: 'tv', label: 'Series' },
  { key: 'movie', label: 'Movies' },
];
const LIST_FOR: Record<Exclude<ChipKey, 'best' | 'browse'>, ListName> = { trending: 'trending', tv: 'trending-tv', movie: 'trending-movies' };

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

/**
 * Browse (from Zenith Streaming's search): quick picks, filters with Pin to Home, endless lists and
 * a search box, as a poster grid. Opens on the filters.
 */
function PhoneBrowse() {
  const t = useTheme();
  const bottom = useSafeAreaInsets().bottom + t.space.xxl;
  const grid = useGrid();
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState<ChipKey>('browse');
  const debounced = useDebounced(query, 300);
  const searching = debounced.trim().length > 0;
  const { data: library } = useLibrary();
  const owned = useMemo(() => new Set((library ?? []).map((i) => itemKey(i.mediaType, i.tmdbId))), [library]);
  const search = useSearch(debounced, chip === 'tv' || chip === 'movie' ? chip : 'multi', useWatchSettings().adultTitles);
  const picks = useForYou(library);
  const noPicks = picks.data?.pages[0]?.empty === true || picks.isError;
  const list = useCatalogList(chip === 'best' || chip === 'browse' ? 'trending' : LIST_FOR[chip]);
  // Browse opens on K-dramas the first time: one tap from a quick pick to anything else.
  const [picked, setFilter] = useState<BrowseFilter>(PRESETS[0]?.filter ?? DEFAULT_FILTER);
  const adult = useWatchSettings().adultTitles;
  // Turning adult titles off while an adult filter is up goes back to the first quick pick.
  const filter = !adult && needsAdult(picked) ? (PRESETS[0]?.filter ?? DEFAULT_FILTER) : picked;
  const browsing = !searching && chip === 'browse';
  const browse = useBrowse(filter, browsing);
  const showingPicks = !searching && chip === 'best' && !noPicks;
  const active = searching ? search : showingPicks ? picks : browsing ? browse : list;

  const results = useMemo(() => {
    const seen = new Set<string>();
    return ((active.data?.pages ?? []) as { results: (CatalogItem | Pick)[] }[])
      .flatMap((p) => p.results)
      .filter((r) => {
        const k = itemKey(r.mediaType, r.tmdbId);
        if (seen.has(k) || (showingPicks && owned.has(k))) return false;
        seen.add(k);
        return true;
      });
  }, [active.data, showingPicks, owned]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page }} edges={['top']}>
      <View style={{ paddingHorizontal: grid.gutter, paddingTop: t.space.sm, gap: t.space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm, marginLeft: -t.space.sm }}>
          <IconButton icon="arrow-back" label="Back" onPress={() => router.back()} />
          <Txt variant="largeTitle" accessibilityRole="header">
            Browse
          </Txt>
        </View>
        <SearchField value={query} onChangeText={setQuery} placeholder="Shows, anime, movies…" accessibilityLabel="Search shows, anime and movies" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: t.space.sm, paddingHorizontal: grid.gutter, paddingVertical: t.space.md }}>
        {CHIPS.map((c) => (
          <Chip key={c.key} label={c.label} selected={chip === c.key} onPress={() => setChip(c.key)} />
        ))}
      </ScrollView>
      {browsing ? <BrowsePanel filter={filter} onChange={setFilter} gutter={grid.gutter} /> : null}
      {chip === 'best' && noPicks && !searching ? (
        <Txt variant="bodySmall" tone="secondary" style={{ marginHorizontal: grid.gutter, marginBottom: t.space.sm }}>
          Add a few shows to your Library to get picks for you. Trending for now.
        </Txt>
      ) : null}
      {active.isLoading ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: grid.gap, paddingHorizontal: grid.gutter }}>
          {Array.from({ length: grid.columns * 2 }, (_, i) => (
            <PosterCardSkeleton key={i} width={grid.card} />
          ))}
        </View>
      ) : active.isError && !results.length ? (
        <EmptyState icon="cloud-offline-outline" title="Couldn't load this" message="Check your connection, then try again." action={{ label: 'Try again', onPress: () => void active.refetch() }} />
      ) : (
        <FlatList
          key={grid.columns}
          data={results}
          numColumns={grid.columns}
          keyExtractor={(r) => itemKey(r.mediaType, r.tmdbId)}
          columnWrapperStyle={{ gap: grid.gap }}
          contentContainerStyle={{ paddingHorizontal: grid.gutter, gap: t.space.xl, paddingBottom: bottom }}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          onEndReachedThreshold={1.5}
          onEndReached={() => active.hasNextPage && !active.isFetchingNextPage && active.fetchNextPage()}
          ListFooterComponent={active.isFetchingNextPage ? <ActivityIndicator color={t.c.accent} style={{ margin: t.space.lg }} /> : undefined}
          ListEmptyComponent={
            searching ? (
              <EmptyState icon="search-outline" title="No matches" message={`Nothing for “${debounced.trim()}”. Try another spelling, or the original title.`} />
            ) : browsing ? (
              <EmptyState icon="search-outline" title="Nothing here yet" message="No titles match all of these. Try another genre, or Anywhere." />
            ) : undefined
          }
          renderItem={({ item }) => (
            <PosterCard item={item} width={grid.card} caption={showingPicks && 'reason' in item ? `Because of ${(item as Pick).reason.name}` : undefined} />
          )}
        />
      )}
    </SafeAreaView>
  );
}

/** On the desktop that's Discover. */
export default function BrowseScreen() {
  return useDesktop() ? <ToDiscover href="/find" /> : <PhoneBrowse />;
}
