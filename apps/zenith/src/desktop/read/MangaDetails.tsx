import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { queryClient } from '@zenith/api/data/library';
import { useIsOffline } from '@zenith/api/lib/network';
import { chaptersQuery } from '@/read/data';
import { orderChapters } from '@/read/features/reader/chapterNav';
import { siteOf } from '@/read/sources/sites';
import type { ChapterRef } from '@/read/sources/types';
import type { SavedTitle, Shelf } from '@/read/store/library';
import { readCount, useProgress } from '@/read/store/progress';
import { setReadingSettings, useReadingSettings } from '@/read/store/settings';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { KeyHint, styles as pane, useSettled } from '../library/Details';
import { openMenu } from '../menu/store';
import { Button } from '../parts/Button';
import { Empty, Failed } from '../parts/Empty';
import { Icon } from '../parts/Icon';
import { Skeleton, StillLoading } from '../parts/Skeleton';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { Tick } from '../parts/Tick';
import { web } from '../parts/web';
import { setDesktopSettings } from '../settings/store';
import { mangaActions, markPicked, openChapter, pickChapter, pickManga } from './actions';
import { openChapters } from './ChapterPanel';
import { useCover } from './Covers';
import { useLearn, useQuietChapters, useQuietPages, useQuietTitle } from './useManga';
import { about, chapterDay, chapterLabel, chapterMenu, mangaMenu, nextChapter, shelfChoices } from './view';

const ROW = 37;
const HEAD = 262;
/** From this window height the top of the pane stays, and only the chapters scroll. */
const TALL = 700;

/** Beside a manga shelf: the picked title and its chapters, or what can be done to all the picked ones. */
export function MangaDetails({ items }: { items: SavedTitle[] }) {
  const t = useTheme();
  return (
    <View style={[pane.pane, { backgroundColor: t.c.surface1 }]} role="complementary" accessibilityLabel="Details">
      {items.length === 1 ? (
        <Title key={items[0].url} item={items[0]} />
      ) : items.length ? (
        <View style={pane.several}>
          <T s="t22" w="600">
            {items.length} titles
          </T>
          <T c={2} numberOfLines={6}>
            {items.map((i) => i.name).join(', ')}
          </T>
          <MangaBulk items={items} style={pane.wrap} />
        </View>
      ) : (
        <T c={2} style={pane.none}>
          Pick a title to see it here.
        </T>
      )}
      <Tap label="Hide details" onPress={() => setDesktopSettings({ details: false })} style={pane.hide}>
        <Icon name="panel-right" color={desk.text2} />
      </Tap>
    </View>
  );
}

/** What can be done to all the picked titles. */
export function MangaBulk({ items, style }: { items: SavedTitle[]; style?: object }) {
  return (
    <View style={[styles.bulk, style]}>
      <Button label="Move to" menu={() => shelfChoices(items)} onPick={(id) => mangaActions.moveTo(items, id.split(':')[1] as Shelf)} />
      <Button label="Mark all read" icon="check" onPress={() => void mangaActions.readAll(items)} />
      <Button label="Remove" kind="quiet" danger onPress={() => mangaActions.remove(items)} />
    </View>
  );
}

function Title({ item }: { item: SavedTitle }) {
  const t = useTheme();
  const settled = useSettled(150);
  const entry = useProgress()[item.url];
  const page = useQuietTitle(item, settled);
  const list = useQuietChapters(item, settled);
  useLearn(page.data);
  const { chapterOrder } = useReadingSettings();
  const offline = useIsOffline();
  const chapters = list.data;
  const shown = useMemo(() => orderChapters(chapters ?? [], chapterOrder), [chapters, chapterOrder]);
  const read = useMemo(() => new Set(entry?.readChapters), [entry?.readChapters]);
  const next = nextChapter(entry, chapters);
  // How long the chapter you're in is, if you are in one.
  const inside = !!entry?.chapterUrl && next?.url === entry.chapterUrl && !read.has(entry.chapterUrl);
  const pages = useQuietPages(item.source, entry?.chapterUrl ?? '', settled && inside);
  const place = inside && (entry.page > 0 || pages.data) ? (pages.data ? `Page ${Math.min(entry.page + 1, pages.data.length)} of ${pages.data.length}` : `Page ${entry.page + 1}`) : null;
  const picture = useCover(item.source, item.cover ?? page.data?.cover ?? null);

  const tall = useWindowDimensions().height >= TALL;
  const top = tall ? 0 : HEAD;
  const flat = useRef<FlatList<ChapterRef>>(null);
  const [room, setRoom] = useState(0);
  const [found, setFound] = useState<string | null>(null);
  const reveal = useCallback(
    (url: string | null) => {
      const i = shown.findIndex((c) => c.url === url);
      if (i >= 0) flat.current?.scrollToOffset({ offset: top + Math.max(0, i - Math.max(1, Math.floor((room * 0.45) / ROW))) * ROW, animated: false });
    },
    [shown, top, room]
  );
  // Opens where you are, once; in a low window that would hide the title, so there it stays.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !shown.length || !room) return;
    opened.current = true;
    if (tall) reveal(next?.url ?? null);
  }, [shown, room, tall, reveal, next?.url]);

  const latest = useRef({ all: chapters ?? [] });
  latest.current = { all: chapters ?? [] };
  const on = useMemo<ChapterHandlers>(
    () => ({
      read: (c) => openChapter(item.source, item.url, c.url),
      tick: (c, done) => markPicked(item, [c], done),
      menu: (c, done, at) => openMenu(chapterMenu(c.name, done), at, (id) => pickChapter(id, item, latest.current.all, c), 290),
    }),
    [item]
  );

  const done = chapters ? readCount(entry, chapters) : 0;
  const site = siteOf(item.source).name;
  const head = (
    <View style={{ height: HEAD }}>
      <View style={styles.top}>
        <Tap label={`Open ${item.name}`} hover={null} onPress={() => mangaActions.open(item)} style={[styles.cover, { backgroundColor: t.c.surface2 }]}>
          {picture ? <Image source={picture} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        </Tap>
        <View style={styles.about}>
          <T s="t18" w="600" numberOfLines={2} accessibilityRole="header" style={styles.title}>
            {item.name}
          </T>
          {page.data?.author ? (
            <T s="t12" c={2} numberOfLines={1}>
              {page.data.author}
            </T>
          ) : null}
          <T s="t12" c={2} numberOfLines={1}>
            {about(item.genres)}
          </T>
          <T s="t12" c={2} numberOfLines={1}>
            {[page.data?.status, site].filter(Boolean).join(' · ')}
          </T>
          <View style={styles.space} />
          <View style={styles.buttons}>
            <Button label={next ? `Read ${chapterLabel(next.name)}` : 'Read'} icon="book-open" kind="main" onPress={() => void mangaActions.read(item)} style={styles.main} />
            <Button label="More" iconOnly icon="ellipsis" menu={() => mangaMenu([item], next ? chapterLabel(next.name) : undefined)} menuWidth={262} onPick={(m) => pickManga(m, [item])} />
          </View>
        </View>
      </View>
      <T s="t12" c={2} style={styles.count}>
        {chapters?.length ? (done >= chapters.length ? `All ${chapters.length} read` : `${done} of ${chapters.length} read`) : ''}
      </T>
      <View style={styles.bar}>
        <View style={[styles.done, { width: `${chapters?.length ? (done / chapters.length) * 100 : 0}%`, backgroundColor: t.c.accent }]} />
      </View>
      {shown.length ? (
        <View style={styles.order}>
          <OrderButton />
          <View style={styles.grow} />
          <Button
            label="Go to chapter"
            kind="quiet"
            panel={(at) =>
              openChapters(at, {
                chapters: shown,
                here: next?.url ?? null,
                read: entry?.readChapters ?? [],
                onPick: (c) => {
                  setFound(c.url);
                  reveal(c.url);
                },
              })
            }
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <>
      {tall ? head : null}
      <FlatList
        ref={flat}
        style={styles.list}
        data={shown}
        extraData={[read, place, found]}
        keyExtractor={(c) => c.url}
        ListHeaderComponent={tall ? undefined : head}
        getItemLayout={(_, index) => ({ length: ROW, offset: top + ROW * index, index })}
        initialNumToRender={24}
        windowSize={7}
        onLayout={(e) => setRoom(e.nativeEvent.layout.height)}
        contentContainerStyle={styles.content}
        {...web({ tabIndex: -1 })}
        renderItem={({ item: c }) => <ChapterRow chapter={c} read={read.has(c.url)} here={c.url === next?.url} found={c.url === found} place={c.url === next?.url ? place : null} on={on} />}
        ListEmptyComponent={
          list.isError || (offline && !chapters) ? (
            <Failed what="the chapters" error={list.error} onRetry={() => void queryClient.fetchQuery(chaptersQuery(item.source, item.url)).catch(() => {})} />
          ) : list.data ? (
            <Empty text={`${site} has no chapters of this yet.`} />
          ) : (
            <View style={styles.loading}>
              {Array.from({ length: 10 }, (_, i) => (
                <Skeleton key={i} width="100%" height={ROW - 8} radius="row" />
              ))}
              {settled ? <StillLoading /> : null}
            </View>
          )
        }
      />
      <View style={styles.foot}>
        <KeyHint name="Enter" does="Read" />
        <KeyHint name="W" does="Mark read" />
      </View>
    </>
  );
}

export function OrderButton() {
  const { chapterOrder } = useReadingSettings();
  const orders = { newest: 'Newest first', oldest: 'Oldest first' };
  return (
    <Button
      label={orders[chapterOrder]}
      kind="quiet"
      strong
      menu={() => (['newest', 'oldest'] as const).map((o) => ({ id: o, label: orders[o], checked: o === chapterOrder }))}
      onPick={(o) => setReadingSettings({ chapterOrder: o as 'newest' | 'oldest' })}
    />
  );
}

interface ChapterHandlers {
  read: (c: ChapterRef) => void;
  tick: (c: ChapterRef, done: boolean) => void;
  menu: (c: ChapterRef, done: boolean, at: { x: number; y: number }) => void;
}

const ChapterRow = memo(function ChapterRow({ chapter: c, read, here, found, place, on }: { chapter: ChapterRef; read: boolean; here: boolean; found: boolean; place: string | null; on: ChapterHandlers }) {
  const t = useTheme();
  const [hovered, setHovered] = useState(false);
  return (
    <View
      style={[styles.row, here ? { backgroundColor: desk.sel } : hovered || found ? { backgroundColor: desk.hover } : null]}
      {...web({
        role: 'group',
        'aria-label': c.name,
        'aria-current': here ? 'step' : undefined,
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
        onContextMenu: (e: MouseEvent) => {
          e.preventDefault();
          on.menu(c, read, { x: e.clientX, y: e.clientY });
        },
      })}
    >
      <View style={styles.name} {...web({ role: 'button', 'aria-label': `Read ${c.name}`, onClick: () => on.read(c) })}>
        <T w={here || found ? '600' : '400'} c={read && !here ? 2 : 1} numberOfLines={1}>
          {c.name}
        </T>
      </View>
      <T s="t12" c={place ? t.c.accent : 3} numberOfLines={1}>
        {place ?? chapterDay(c.date, undefined, true)}
      </T>
      <View style={styles.tick}>
        <Tick on={read} label={read ? `Mark ${c.name} unread` : `Mark ${c.name} read`} onToggle={() => on.tick(c, !read)} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  bulk: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  top: { flexDirection: 'row', paddingLeft: 20, paddingTop: 20, minHeight: 164 },
  /** Two lines of name push the buttons down a little instead of touching them. */
  space: { flexGrow: 1, minHeight: 8 },
  cover: { width: 96, height: 144, borderRadius: desk.radius.poster, overflow: 'hidden' },
  about: { flex: 1, minWidth: 0, paddingLeft: 14, paddingRight: 20, paddingTop: 2, gap: 2 },
  title: { marginBottom: 2, paddingRight: 24 },
  grow: { flex: 1 },
  buttons: { flexDirection: 'row', gap: 6, marginBottom: 4 },
  main: { flexShrink: 1, minWidth: 0 },
  count: { height: 16, marginTop: 20, marginHorizontal: 20 },
  bar: { height: 3, marginTop: 6, marginHorizontal: 20, borderRadius: 2, backgroundColor: desk.sel, overflow: 'hidden' },
  done: { height: 3 },
  order: { flexDirection: 'row', alignItems: 'center', marginTop: 17, paddingLeft: 14, paddingRight: 8 },
  list: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: 12 },
  loading: { gap: 8, paddingHorizontal: 20, paddingTop: 4 },
  row: { height: ROW - 2, marginBottom: 2, marginHorizontal: 10, borderRadius: desk.radius.row, flexDirection: 'row', alignItems: 'center', paddingRight: 6 },
  name: { flex: 1, minWidth: 0, height: ROW - 2, justifyContent: 'center', paddingLeft: 12, paddingRight: 10, ...web({ cursor: 'pointer' }) },
  tick: { width: 30, marginLeft: 6 },
  foot: { height: 66, borderTopWidth: 1, borderColor: desk.line, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 14 },
});
