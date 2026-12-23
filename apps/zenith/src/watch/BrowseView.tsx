import { useDesktop } from '@/ui/desktop';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type ListName, useCatalogList, useForYou } from '@zenith/api/data/catalog';
import { useBrowse } from '@/watch/data/browse';
import { needsAdult, type BrowseFilter } from '@/watch/lib/browse';
import { useLibrary, useLibraryActions, useUpNext } from '@zenith/api/data/library';
import { useRecentPositions } from '@zenith/api/data/positions';
import { ContinueRail } from '@/watch/features/home/ContinueRail';
import { ContinueHero, HeroSkeleton, PickHero } from '@/watch/features/home/Hero';
import { Rail } from '@/watch/features/home/Rail';
import { itemKey } from '@zenith/api/lib/format';
import { bannerPick, groupByReason, mergeUpNext, planHome, type HomeRow } from '@/watch/lib/home';
import { HOME_ROW_LABELS, rowLabel } from '@/watch/lib/labels';
import type { CatalogItem } from '@zenith/api/lib/types';
import { useWatchSettings } from '@/watch/store/settings';
import { toast } from '@/store/toast';
import { Button, EmptyState, Txt } from '@/ui/kit';
import { useContentBottomInset } from '@/ui/TabBar';
import { useTheme } from '@/ui/theme';

const LISTS: Partial<Record<HomeRow, ListName>> = {
  trending: 'trending',
  airing: 'airing-today',
  popularTv: 'popular-tv',
  popularMovies: 'popular-movies',
  anime: 'anime',
};

/**
 * Watch → Browse (Zenith Streaming's Home), built from the Browse settings: the big poster (a pick,
 * or where you stopped), then the rows in the order you chose. Rows with nothing in them stay
 * hidden. `switcher` is Watch's Library · Upcoming · Browse switch.
 */
export function BrowseView({ switcher }: { switcher: React.ReactNode }) {
  const t = useTheme();
  const desktop = useDesktop();
  const top = useSafeAreaInsets().top;
  const bottom = useContentBottomInset();
  const { home } = useWatchSettings();
  const library = useLibrary();
  const upNext = useUpNext();
  const recent = useRecentPositions();
  const picks = useForYou(library.data);
  const trending = useCatalogList('trending');
  const { add } = useLibraryActions();

  const owned = useMemo(() => new Set((library.data ?? []).map((i) => itemKey(i.mediaType, i.tmdbId))), [library.data]);
  // Picks never show what's already in your Library (one added a moment ago included).
  const pickList = useMemo(() => (picks.data?.pages ?? []).flatMap((p) => p.results).filter((p) => !owned.has(itemKey(p.mediaType, p.tmdbId))), [picks.data, owned]);
  const noPicks = picks.data?.pages[0]?.empty === true || picks.isError;
  const trendingList = flat(trending.data?.pages);
  const day = Math.floor(Date.now() / 86400000);
  const bannerPickToday = bannerPick(pickList, day);
  const banner: CatalogItem | null = bannerPickToday ?? trendingList[0] ?? null;
  const cards = useMemo(() => mergeUpNext([...(upNext.data?.watching ?? [])], recent.data ?? []), [upNext.data, recent.data]);
  const reasonRows = useMemo(() => groupByReason(pickList), [pickList]);
  const myList = useMemo(() => (library.data ?? []).map((i): CatalogItem => ({ tmdbId: i.tmdbId, mediaType: i.mediaType, title: i.showName, posterPath: i.posterPath, backdropPath: i.backdropPath ?? null, overview: '', year: i.year ?? null, rating: null })), [library.data]);

  const plan = planHome({ ...home, hasContinue: cards.length > 0, hasPick: !!banner, hasList: myList.length > 0 });
  const loading = trending.isPending && !trending.data;

  const addToList = (item: CatalogItem) =>
    add.mutate({ tmdbId: item.tmdbId, mediaType: item.mediaType, status: 'plan_to_watch' }, { onSuccess: () => toast.success(`Added ${item.title} to your Library`) });

  const refreshing = library.isRefetching || upNext.isRefetching;
  const refresh = () => {
    void library.refetch();
    void upNext.refetch();
    void recent.refetch();
    void picks.refetch();
  };

  const row = (id: HomeRow) => {
    switch (id) {
      case 'continue':
        return <ContinueRail key={id} cards={cards} />;
      case 'picks':
        return (
          <View key={id} style={{ gap: t.space.xxxl }}>
            {noPicks ? (
              <Txt variant="bodySmall" tone="secondary" style={{ marginHorizontal: t.space.lg }}>
                Add a few shows to your Library to get picks for you.
              </Txt>
            ) : null}
            {reasonRows.map((r) => (
              <Rail key={`${r.reason.mediaType}:${r.reason.tmdbId}`} title={`Because you watched ${r.reason.name}`} items={r.items} />
            ))}
          </View>
        );
      case 'myList':
        return <Rail key={id} title={HOME_ROW_LABELS.myList} items={myList} />;
      default: {
        const pin = id.startsWith('pin:') ? home.pinned.find((p) => `pin:${p.id}` === id) : undefined;
        if (pin) return <BrowseRail key={id} title={rowLabel(id, home.pinned)} filter={pin.filter} />;
        const list = LISTS[id];
        return list ? <EndlessRail key={id} title={rowLabel(id, home.pinned)} list={list} /> : null;
      }
    }
  };

  const nothing = !plan.hero && plan.rows.length === 0;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.c.page }}
      contentContainerStyle={{ paddingTop: top + t.space.sm, paddingBottom: bottom, gap: t.space.xxxl }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.c.accent} colors={[t.c.accent]} progressBackgroundColor={t.c.surface3} />}
    >
      <View style={{ gap: t.space.md }}>
        {switcher}
        <View style={{ paddingHorizontal: t.space.lg }}>
          <Button variant="secondary" icon="options-outline" label="Browse by genre, country and more" style={desktop ? { alignSelf: 'flex-start' } : undefined} onPress={() => router.push('/browse')} />
        </View>
      </View>
      {loading && home.hero !== 'hidden' ? (
        <HeroSkeleton />
      ) : plan.hero === 'continue' ? (
        <ContinueHero card={cards[0]} />
      ) : plan.hero === 'pick' && banner ? (
        <PickHero
          item={banner}
          label={bannerPickToday ? 'Picked for you' : 'Trending now'}
          reason={bannerPickToday?.reason.name}
          inList={owned.has(itemKey(banner.mediaType, banner.tmdbId))}
          onAdd={() => addToList(banner)}
        />
      ) : (
        <View style={{ height: t.space.huge }} />
      )}
      {nothing ? (
        <EmptyState icon="home-outline" title="Nothing on Browse" message="Every row is switched off. Choose what Browse shows in Settings." action={{ label: 'Choose rows', onPress: () => router.push('/settings') }} />
      ) : (
        plan.rows.map(row)
      )}
    </ScrollView>
  );
}

function BrowseRail({ title, filter }: { title: string; filter: BrowseFilter }) {
  const adult = useWatchSettings().adultTitles;
  // An adult row (like Hentai) stays off Home while adult titles are off.
  const q = useBrowse(filter, adult || !needsAdult(filter));
  if (!adult && needsAdult(filter)) return null;
  const items = flat(q.data?.pages);
  // A pinned filter with nothing in it stays hidden, like the other rows.
  if (!q.isPending && items.length === 0) return null;
  return <Rail title={title} items={items} loading={q.isPending} onEnd={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()} />;
}

function flat<T extends { results: CatalogItem[] }>(pages: T[] | undefined): CatalogItem[] {
  const seen = new Set<string>();
  return (pages ?? []).flatMap((p) => p.results).filter((i) => {
    const k = itemKey(i.mediaType, i.tmdbId);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function EndlessRail({ title, list }: { title: string; list: ListName }) {
  const q = useCatalogList(list);
  return <Rail title={title} items={flat(q.data?.pages)} loading={q.isPending} onEnd={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()} />;
}
