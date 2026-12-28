import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShelfSheet } from '@/read/features/library/ShelfSheet';
import { mangaHref } from '@/desktop/discover/model';
import { ToDiscover } from '@/desktop/discover/ToDiscover';
import { useSiteResults } from '@/read/features/search/useMangaSearch';
import { Cover, COVER_WIDTH } from '@/read/features/titles/Cover';
import { MissingGenre } from '@/read/sources';
import { DEFAULT_QUERY, type Query } from '@/read/sources/filters';
import { SITES, siteOf } from '@/read/sources/sites';
import type { SourceId, TitleRef } from '@/read/sources/types';
import { useDesktop } from '@/ui/desktop';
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
function PhoneBrowse() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ source: string; query: string }>();
  const source: SourceId = isSource(params.source) ? params.source : 'mangaread';
  const query = useMemo(() => readQuery(params.query), [params.query]);
  const [picking, setPicking] = useState<TitleRef | null>(null);

  const { pages, items } = useSiteResults(source, query);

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

/** On the desktop that's Discover asking only this one. */
export default function BrowseScreen() {
  const params = useLocalSearchParams<{ source: string; query: string }>();
  const desktop = useDesktop();
  if (!desktop || !isSource(params.source)) return <PhoneBrowse />;
  return <ToDiscover href={mangaHref({ ...readQuery(params.query), sites: [params.source] }, DEFAULT_QUERY.sites)} />;
}
