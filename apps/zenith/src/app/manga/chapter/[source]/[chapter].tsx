import * as ScreenOrientation from 'expo-screen-orientation';
import { useDesktop } from '@/ui/desktop';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View, useWindowDimensions, type FlatListProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useChapters, usePages, useTitle } from '@/read/data';
import { neighbours, orderChapters } from '@/read/features/reader/chapterNav';
import { PageSlider } from '@/read/features/reader/PageSlider';
import { PageImage } from '@/read/features/reader/PageImage';
import { SITES, siteOf } from '@/read/sources/sites';
import type { ChapterRef, SourceId } from '@/read/sources/types';
import { getProgress, savePage, saveRead, useProgress } from '@/read/store/progress';
import { useReadingSettings } from '@/read/store/settings';
import { EmptyState, IconButton, Press, Sheet, Txt, Icon } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

// A page counts as on screen once it covers a tenth of the screen, so very tall manhwa pages (often
// 15× taller than wide, never half on screen) still move the page count.
const VIEWABILITY = { viewAreaCoveragePercentThreshold: 10 };

/** Reading may turn sideways, as in Zenith Reader; the rest of Zenith stays upright. */
function useTurnSideways() {
  useEffect(() => {
    ScreenOrientation.unlockAsync().catch(() => {});
    return () => void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {});
  }, []);
}

const isSource = (v: unknown): v is SourceId => SITES.some((s) => s.id === v);

/** A chapter, drawn by the app: the site's page and its ads never load. */
/** How wide a page of the long strip gets on the desktop. */
const STRIP_MAX = 820;

export default function ChapterScreen() {
  const t = useTheme();
  useTurnSideways();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const desktop = useDesktop();
  const params = useLocalSearchParams<{ source: string; chapter: string; title: string }>();
  const source: SourceId = isSource(params.source) ? params.source : 'mangaread';
  const chapterUrl = String(params.chapter ?? '');
  const titleUrl = String(params.title ?? '');
  const { mangaMode, pagesDirection, chapterOrder } = useReadingSettings();
  const readChapters = useProgress()[titleUrl]?.readChapters ?? [];
  const [listOpen, setListOpen] = useState(false);
  const pages = usePages(source, chapterUrl);
  const chapters = useChapters(source, titleUrl);
  const title = useTitle(source, titleUrl);
  const [bar, setBar] = useState(true);
  const [page, setPage] = useState(0);
  const list = useRef<FlatList<string>>(null);
  const referer = siteOf(source).base + '/';

  const chapter: ChapterRef = useMemo(
    () => chapters.data?.find((c) => c.url === chapterUrl) ?? { url: chapterUrl, name: 'Chapter', date: null },
    [chapters.data, chapterUrl]
  );
  const { prev, next } = neighbours(chapters.data ?? [], chapterUrl);
  const paged = mangaMode === 'pages';

  // Back where you stopped, when it's this chapter.
  const resumeAt = useMemo(() => {
    const p = getProgress()[titleUrl];
    return p && p.chapterUrl === chapterUrl ? p.page : 0;
  }, [titleUrl, chapterUrl]);
  // Only once per opened chapter: a later reload of its pages must never pull you back.
  const resumed = useRef<string | null>(null);
  useEffect(() => {
    if (!pages.data?.length || resumed.current === chapterUrl) return;
    resumed.current = chapterUrl;
    if (resumeAt <= 0) return;
    const index = Math.min(resumeAt, pages.data.length - 1);
    requestAnimationFrame(() => list.current?.scrollToIndex({ index, animated: false }));
  }, [pages.data, resumeAt, chapterUrl]);

  const total = pages.data?.length ?? 0;
  const onViewable = useRef(({ viewableItems }: Parameters<NonNullable<FlatListProps<string>['onViewableItemsChanged']>>[0]) => {
    const first = viewableItems[0]?.index;
    if (typeof first === 'number') setPage(first);
  }).current;

  useEffect(() => {
    if (!total || !titleUrl) return;
    savePage(titleUrl, chapter, page, title.data);
    if (page >= total - 1) saveRead(titleUrl, chapter.url);
  }, [page, total, titleUrl, chapter, title.data]);

  const jump = (index: number) => {
    setPage(index);
    list.current?.scrollToIndex({ index, animated: false });
  };
  const ordered = orderChapters(chapters.data ?? [], chapterOrder);
  const here = Math.max(0, ordered.findIndex((c) => c.url === chapterUrl));
  const ROW = 52;

  const go = (c: ChapterRef | null) => c && router.replace({ pathname: '/manga/chapter/[source]/[chapter]', params: { source, chapter: c.url, title: titleUrl } });

  if (pages.isError)
    return (
      <View style={{ flex: 1, backgroundColor: t.c.page, paddingTop: insets.top }}>
        <IconButton icon="arrow-back" label="Back" onPress={() => router.back()} />
        <EmptyState icon="cloud-offline-outline" title="Couldn't load this chapter" action={{ label: 'Try again', onPress: () => void pages.refetch() }} />
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: '#000' /* raw-ok: pages read on black, as in Reader */ }}>
      {pages.isPending ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={t.c.accent} />
        </View>
      ) : (
        <FlatList
          ref={list}
          data={pages.data}
          keyExtractor={(u) => u}
          horizontal={paged}
          // The desktop's long strip is a readable column in the middle, not the window's width.
          contentContainerStyle={desktop && !paged ? { alignItems: 'center' } : undefined}
          pagingEnabled={paged}
          inverted={paged && pagesDirection === 'rtl'}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          windowSize={7}
          initialNumToRender={3}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={VIEWABILITY}
          getItemLayout={paged ? (_, index) => ({ length: width, offset: width * index, index }) : undefined}
          onScrollToIndexFailed={(info) => list.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false })}
          renderItem={({ item, index }) => (
            <Pressable onPress={() => setBar((b) => !b)} accessibilityRole="button" accessibilityLabel="Show or hide the reading bar">
              <PageImage uri={item} referer={referer} viaApp={!!siteOf(source).imagesViaApp} width={desktop && !paged ? Math.min(width, STRIP_MAX) : width} fixedHeight={paged ? height : undefined} index={index} />
            </Pressable>
          )}
          ListFooterComponent={
            paged ? undefined : (
              <View style={{ paddingVertical: t.space.xxl, paddingBottom: insets.bottom + 140, alignItems: 'center', gap: t.space.md }}>
                <Txt variant="meta" tone="secondary">
                  End of {chapter.name}
                </Txt>
                {next ? (
                  <Pressable onPress={() => go(next)} style={{ padding: t.space.md }} accessibilityRole="button">
                    <Txt variant="rowTitle" color={t.c.accent}>
                      Next: {next.name}
                    </Txt>
                  </Pressable>
                ) : (
                  <Txt variant="bodySmall" tone="tertiary">
                    You're caught up: no newer chapter yet.
                  </Txt>
                )}
              </View>
            )
          }
        />
      )}
      {bar ? (
        <>
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top, paddingHorizontal: t.space.sm, paddingBottom: t.space.sm, backgroundColor: t.c.scrim, flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
            <IconButton icon="arrow-back" label="Back" onPress={() => router.back()} />
            <Txt variant="rowTitle" numberOfLines={1} style={{ flex: 1 }}>
              {chapter.name}
            </Txt>
            <IconButton icon="list" label="All chapters" onPress={() => setListOpen(true)} disabled={!chapters.data?.length} />
          </View>
          <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingBottom: insets.bottom + t.space.sm, paddingTop: t.space.sm, paddingHorizontal: t.space.lg, backgroundColor: t.c.scrim, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <IconButton icon="chevron-back" label={prev ? `Previous: ${prev.name}` : 'No previous chapter'} onPress={() => go(prev)} disabled={!prev} />
            {total > 1 ? (
              <View style={{ flex: 1, paddingHorizontal: t.space.md }}>
                <PageSlider page={Math.min(page, total - 1)} total={total} reversed={paged && pagesDirection === 'rtl'} onChange={jump} />
              </View>
            ) : (
              <Txt variant="meta" tone="secondary">
                {total ? `1 / ${total}` : ''}
              </Txt>
            )}
            <IconButton icon="chevron-forward" label={next ? `Next: ${next.name}` : 'No next chapter'} onPress={() => go(next)} disabled={!next} />
          </View>
        </>
      ) : null}
      <Sheet visible={listOpen} onClose={() => setListOpen(false)} title={`${ordered.length} chapters`}>
        <FlatList
          data={ordered}
          keyExtractor={(c) => c.url}
          style={{ maxHeight: height * 0.65 }}
          initialScrollIndex={Math.max(0, here - 3)}
          getItemLayout={(_, index) => ({ length: ROW, offset: ROW * index, index })}
          renderItem={({ item }) => {
            const current = item.url === chapterUrl;
            const done = readChapters.includes(item.url);
            return (
              <Press
                onPress={() => {
                  setListOpen(false);
                  if (!current) go(item);
                }}
                accessibilityRole="button"
                accessibilityLabel={current ? `${item.name}, reading now` : item.name}
                style={{ height: ROW, flexDirection: 'row', alignItems: 'center', gap: t.space.md, paddingHorizontal: t.space.lg, backgroundColor: current ? t.c.fillSelected : undefined }}
              >
                {done ? <Icon name="checkmark" size={t.size.icon.sm} color={t.c.textTertiary} /> : null}
                <Txt variant="body" tone={done && !current ? 'tertiary' : 'primary'} color={current ? t.c.accent : undefined} numberOfLines={1} style={{ flex: 1 }}>
                  {item.name}
                </Txt>
              </Press>
            );
          }}
        />
      </Sheet>
    </View>
  );
}
