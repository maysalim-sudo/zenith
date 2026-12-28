import { ReadShelfScreen } from '@/desktop/read/ReadShelfScreen';
import { useDesktop } from '@/ui/desktop';
import { useQueries } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShelfSheet } from '@/read/features/library/ShelfSheet';
import { Cover, COVER_WIDTH } from '@/read/features/titles/Cover';
import { getChapters } from '@/read/sources';
import { canShow } from '@/read/sources/safety';
import { useReadingSettings } from '@/read/store/settings';
import { newChapters, onShelf, SHELVES, stillReading, useLibrary, type Shelf } from '@/read/store/library';
import type { TitleRef } from '@/read/sources/types';
import { continueReading, readCount, useProgress } from '@/read/store/progress';
import { Chip, EmptyState, IconButton, Txt } from '@/ui/kit';
import { useContentBottomInset } from '@/ui/TabBar';
import { useTheme } from '@/ui/theme';

/**
 * Read: Zenith Reader's library. Continue reading (without titles you finished or dropped), then your shelves: Reading, Plan to
 * read, On hold, Completed, Dropped. Long-press a cover to move it to another shelf.
 */
function PhoneRead() {
  const t = useTheme();
  const bottom = useContentBottomInset();
  const { width } = useWindowDimensions();
  // With Adult titles off, adult titles saved or started while it was on stay out of sight too.
  const { adultTitles } = useReadingSettings();
  const library = useLibrary();
  const saved = library.filter((s) => canShow(s, adultTitles));
  const progress = useProgress();
  const reading = stillReading(continueReading(progress), library).filter((e) => canShow(e.title, adultTitles));
  const [refreshing, setRefreshing] = useState(false);
  const [shelf, setShelf] = useState<Shelf>('reading');
  const [picking, setPicking] = useState<TitleRef | null>(null);
  const shown = onShelf(saved, shelf);

  const latest = useQueries({
    queries: saved.map((s) => ({ queryKey: ['read', 'chapters', s.url], staleTime: 10 * 60_000, queryFn: () => getChapters(s), retry: 0 })),
  });

  const refresh = async () => {
    setRefreshing(true);
    await Promise.allSettled(latest.map((q) => q.refetch()));
    setRefreshing(false);
  };

  const room = width - t.space.lg * 2;
  const columns = Math.max(3, Math.floor((room + t.space.md) / (COVER_WIDTH + t.space.md)));
  const cell = (room - t.space.md * (columns - 1)) / columns;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ paddingTop: t.space.sm, paddingBottom: bottom, gap: t.space.xxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={t.c.accent} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: t.space.lg }}>
          <Txt variant="largeTitle" accessibilityRole="header">
            Read
          </Txt>
          <IconButton icon="search" label="Search manga" onPress={() => router.push('/manga/search')} />
        </View>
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
          <EmptyState icon="book-outline" title="Nothing here yet" message="Search for manga and manhwa, then save them to find them here." action={{ label: 'Search manga', onPress: () => router.push('/manga/search') }} />
        ) : null}
      </ScrollView>
      <ShelfSheet title={picking} chapters={0} visible={!!picking} onClose={() => setPicking(null)} />
    </SafeAreaView>
  );
}

export default function ReadScreen() {
  return useDesktop() ? <ReadShelfScreen /> : <PhoneRead />;
}
