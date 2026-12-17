import { useQueries } from '@tanstack/react-query';
import { BookOpen } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShelfSheet } from '@/features/library/ShelfSheet';
import { Cover, COVER_WIDTH } from '@/features/titles/Cover';
import { getChapters } from '@/sources';
import { canShow } from '@/sources/safety';
import { useSettings } from '@/store/settings';
import { newChapters, onShelf, SHELVES, stillReading, useLibrary, type Shelf } from '@/store/library';
import type { TitleRef } from '@/sources/types';
import { continueReading, readCount, useProgress } from '@/store/progress';
import { Chip, EmptyState, Txt } from '@/ui/kit';
import { useContentBottomInset } from '@/ui/TabBar';
import { useTheme } from '@/ui/theme';

/**
 * Continue reading (without titles you finished or dropped), then your shelves: Reading, Plan to
 * read, On hold, Completed, Dropped. Long-press a cover to move it to another shelf.
 */
export default function LibraryScreen() {
  const t = useTheme();
  const bottom = useContentBottomInset();
  const { width } = useWindowDimensions();
  // With Adult titles off, adult titles saved or started while it was on stay out of sight too.
  const { adultTitles } = useSettings();
  const library = useLibrary();
  const saved = library.filter((s) => canShow(s, adultTitles));
  const progress = useProgress();
  const reading = stillReading(continueReading(progress), library).filter((e) => canShow(e.title, adultTitles));
  const [refreshing, setRefreshing] = useState(false);
  const [shelf, setShelf] = useState<Shelf>('reading');
  const [picking, setPicking] = useState<TitleRef | null>(null);
  const shown = onShelf(saved, shelf);

  const latest = useQueries({
    queries: saved.map((s) => ({ queryKey: ['chapters', s.url], staleTime: 10 * 60_000, queryFn: () => getChapters(s), retry: 0 })),
  });

  const refresh = async () => {
    setRefreshing(true);
    await Promise.allSettled(latest.map((q) => q.refetch()));
    setRefreshing(false);
  };

  const columns = Math.max(3, Math.floor((width - t.space.lg * 2 + t.space.md) / (COVER_WIDTH + t.space.md)));
  const cell = (width - t.space.lg * 2 - t.space.md * (columns - 1)) / columns;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ paddingTop: t.space.sm, paddingBottom: bottom, gap: t.space.xxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.c.accent} />}
      >
        <Txt variant="largeTitle" accessibilityRole="header" style={{ paddingHorizontal: t.space.lg }}>
          Library
        </Txt>
        {reading.length ? (
          <View style={{ gap: t.space.sm }}>
            <Txt variant="sectionTitle" style={{ paddingHorizontal: t.space.lg }}>
              Continue reading
            </Txt>
            <FlatList
              horizontal
              data={reading}
              keyExtractor={(e) => e.title.url}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: t.space.md, paddingHorizontal: t.space.lg }}
              renderItem={({ item }) => (
                <Cover title={item.title} caption={item.chapterName} onLongPress={() => setPicking(item.title)} />
              )}
            />
          </View>
        ) : null}
        {saved.length ? (
          <View style={{ gap: t.space.md }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.space.sm, paddingHorizontal: t.space.lg }}>
              {SHELVES.map((s) => {
                const count = onShelf(saved, s.id).length;
                return <Chip key={s.id} label={count ? `${s.label} ${count}` : s.label} selected={shelf === s.id} onPress={() => setShelf(s.id)} />;
              })}
            </ScrollView>
            {shown.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.md, paddingHorizontal: t.space.lg }}>
                {shown.map((s) => {
                  const i = saved.indexOf(s);
                  const list = latest[i]?.data;
                  const fresh = list ? newChapters(s, list.length) : 0;
                  // How far you are: chapters read out of all, once the list has loaded.
                  const caption = list?.length ? `${readCount(progress[s.url], list)} / ${list.length} read` : undefined;
                  return <Cover key={s.url} title={s} width={cell} badge={fresh ? `${fresh} new` : undefined} caption={caption} onLongPress={() => setPicking(s)} />;
                })}
              </View>
            ) : (
              <Txt variant="bodySmall" tone="secondary" style={{ paddingHorizontal: t.space.lg }}>
                Nothing on {SHELVES.find((s) => s.id === shelf)?.label} yet. Long-press a cover to move it here.
              </Txt>
            )}
          </View>
        ) : null}
        {!saved.length && !reading.length ? (
          <EmptyState icon={BookOpen} title="Nothing here yet" message="Save titles from Search to find them here." />
        ) : null}
      </ScrollView>
      <ShelfSheet title={picking} chapters={0} visible={!!picking} onClose={() => setPicking(null)} />
    </SafeAreaView>
  );
}
