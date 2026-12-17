import { useQueries } from '@tanstack/react-query';
import { BookOpen } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Cover, COVER_WIDTH } from '@/features/titles/Cover';
import { getChapters } from '@/sources';
import { canShow } from '@/sources/safety';
import { useSettings } from '@/store/settings';
import { newChapters, useLibrary } from '@/store/library';
import { continueReading, useProgress } from '@/store/progress';
import { EmptyState, Txt } from '@/ui/kit';
import { useContentBottomInset } from '@/ui/TabBar';
import { useTheme } from '@/ui/theme';

/** Continue reading, then your saved titles with how many chapters came out since you last looked. */
export default function LibraryScreen() {
  const t = useTheme();
  const bottom = useContentBottomInset();
  const { width } = useWindowDimensions();
  // With Adult titles off, adult titles saved or started while it was on stay out of sight too.
  const { adultTitles } = useSettings();
  const saved = useLibrary().filter((s) => canShow(s, adultTitles));
  const reading = continueReading(useProgress()).filter((e) => canShow(e.title, adultTitles));
  const [refreshing, setRefreshing] = useState(false);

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
                <View style={{ gap: 2 }}>
                  <Cover title={item.title} />
                  <Txt variant="caption" tone="secondary" numberOfLines={1} style={{ width: COVER_WIDTH }}>
                    {item.chapterName}
                  </Txt>
                </View>
              )}
            />
          </View>
        ) : null}
        {saved.length ? (
          <View style={{ gap: t.space.sm }}>
            <Txt variant="sectionTitle" style={{ paddingHorizontal: t.space.lg }}>
              Saved
            </Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.md, paddingHorizontal: t.space.lg }}>
              {saved.map((s, i) => {
                const fresh = latest[i]?.data ? newChapters(s, latest[i].data.length) : 0;
                return <Cover key={s.url} title={s} width={cell} badge={fresh ? `${fresh} new` : undefined} />;
              })}
            </View>
          </View>
        ) : null}
        {!saved.length && !reading.length ? (
          <EmptyState icon={BookOpen} title="Nothing here yet" message="Save titles from Search to find them here." />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
