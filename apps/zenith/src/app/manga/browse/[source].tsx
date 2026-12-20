import { useInfiniteQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { requestPass } from '@/read/features/cloudflare/passStore';
import { ShelfSheet } from '@/read/features/library/ShelfSheet';
import { Cover, COVER_WIDTH } from '@/read/features/titles/Cover';
import { getTitle, MissingGenre, safeResults, search } from '@/read/sources';
import { DEFAULT_QUERY, type Query } from '@/read/sources/filters';
import { SITES, siteOf } from '@/read/sources/sites';
import type { SourceId, TitleRef } from '@/read/sources/types';
import { withPass } from '@/read/sources/withPass';
import { useReadingSettings } from '@/read/store/settings';
import { EmptyState, IconButton, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

const isSource = (v: unknown): v is SourceId => SITES.some((s) => s.id === v);
function readQuery(raw: unknown): Query {
  try {
    return { ...DEFAULT_QUERY, ...(JSON.parse(String(raw)) as Partial<Query>) };
  } catch {
    return DEFAULT_QUERY;
  }
}

/** All of one site's results for a search or browse, loading the next page as you scroll. */
export default function BrowseScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ source: string; query: string }>();
  const source: SourceId = isSource(params.source) ? params.source : 'mangaread';
  const query = useMemo(() => readQuery(params.query), [params.query]);
  const { adultTitles } = useReadingSettings();
  const [picking, setPicking] = useState<TitleRef | null>(null);

  const pages = useInfiniteQuery({
    queryKey: ['read', 'browse', source, query, adultTitles],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      let raw: TitleRef[];
      try {
        raw = await withPass(source, () => search(source, query, pageParam), requestPass);
      } catch (err) {
        // Past the last page some sites answer "not found": that's the end, not a failure.
        if (pageParam > 1 && err instanceof Error && / 404$/.test(err.message)) return { raw: 0, urls: [] as string[], results: [] };
        throw err;
      }
      return { raw: raw.length, urls: raw.map((r) => r.url), results: await safeResults(raw, adultTitles, getTitle) };
    },
    // A page with nothing on it, or nothing new (some sites repeat their last page), is the end.
    getNextPageParam: (last, all, page) => {
      if (!last.raw) return undefined;
      const before = new Set(all.slice(0, -1).flatMap((p) => p.urls));
      return last.urls.some((u) => !before.has(u)) ? page + 1 : undefined;
    },
  });

  // The same title on two pages shows once.
  const items = useMemo(() => {
    const seen = new Set<string>();
    return (pages.data?.pages ?? []).flatMap((p) => p.results).filter((r) => !seen.has(r.url) && !!seen.add(r.url));
  }, [pages.data]);

  const columns = Math.max(3, Math.floor((width - t.space.lg * 2 + t.space.md) / (COVER_WIDTH + t.space.md)));
  const cell = (width - t.space.lg * 2 - t.space.md * (columns - 1)) / columns;
  const title = query.text ? `"${query.text}" on ${siteOf(source).name}` : siteOf(source).name;

  let empty: React.ReactElement | undefined;
  if (pages.isPending) empty = <ActivityIndicator color={t.c.accent} style={{ marginTop: t.space.xxl }} />;
  else if (pages.error instanceof MissingGenre) empty = <EmptyState icon="search-outline" title={`${siteOf(source).name} doesn't list one of the chosen genres`} />;
  else if (pages.isError) empty = <EmptyState icon="cloud-offline-outline" title={`Couldn't reach ${siteOf(source).name}`} action={{ label: 'Try again', onPress: () => void pages.refetch() }} />;
  else empty = <EmptyState icon="search-outline" title="Nothing found" />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page }} edges={['top']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm, paddingHorizontal: t.space.sm, paddingVertical: t.space.xs }}>
        <IconButton icon="arrow-back" label="Back" onPress={() => router.back()} />
        <Txt variant="rowTitle" numberOfLines={1} style={{ flex: 1 }}>
          {title}
        </Txt>
      </View>
      <FlatList
        key={columns}
        data={items}
        numColumns={columns}
        keyExtractor={(r) => r.url}
        columnWrapperStyle={{ gap: t.space.md }}
        contentContainerStyle={{ gap: t.space.lg, paddingHorizontal: t.space.lg, paddingTop: t.space.sm, paddingBottom: insets.bottom + t.space.xxl }}
        renderItem={({ item }) => <Cover title={item} width={cell} onLongPress={() => setPicking(item)} />}
        onEndReachedThreshold={0.6}
        onEndReached={() => {
          if (pages.hasNextPage && !pages.isFetchingNextPage) void pages.fetchNextPage();
        }}
        ListEmptyComponent={empty}
        ListFooterComponent={
          pages.isFetchingNextPage ? (
            <ActivityIndicator color={t.c.accent} style={{ marginVertical: t.space.lg }} />
          ) : pages.isFetchNextPageError ? (
            <Txt variant="bodySmall" tone="secondary" center onPress={() => void pages.fetchNextPage()}>
              Couldn't load more. Tap to try again.
            </Txt>
          ) : undefined
        }
      />
      <ShelfSheet title={picking} chapters={0} visible={!!picking} onClose={() => setPicking(null)} />
    </SafeAreaView>
  );
}
