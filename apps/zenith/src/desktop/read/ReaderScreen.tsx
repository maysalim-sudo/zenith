import { router, useLocalSearchParams, usePathname } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useIsOffline } from '@zenith/api/lib/network';
import { openLink } from '@/lib/openLink';
import { useChapters, usePages, useTitle } from '@/read/data';
import { neighbours, orderChapters } from '@/read/features/reader/chapterNav';
import { ratioOf } from '@/read/features/reader/pageRatios';
import { isAdult, isBlocked } from '@/read/sources/safety';
import { SITES, siteOf } from '@/read/sources/sites';
import type { ChapterRef, SourceId } from '@/read/sources/types';
import { getLibrary, seenChapters } from '@/read/store/library';
import { getProgress, savePage, saveRead, useProgress } from '@/read/store/progress';
import { setReadingSettings, useReadingSettings } from '@/read/store/settings';
import { showSnack } from '@/store/snack';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { toggleWindowFullscreen } from '@/watch/player/usePlayerKeys';
import { useKeys } from '../keys/useKeys';
import type { MenuItem } from '../menu/items';
import { openMenu } from '../menu/store';
import { Button } from '../parts/Button';
import { Empty, Failed } from '../parts/Empty';
import { Icon } from '../parts/Icon';
import { Segmented } from '../parts/Segmented';
import { StillLoading } from '../parts/Skeleton';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { element, web } from '../parts/web';
import { setDesktopSettings, useDesktopSettings } from '../settings/store';
import { go } from '../shell/go';
import { isBare } from '../shell/pages';
import { TITLEBAR } from '../shell/useShell';
import { useWindowState } from '../shell/windowControls';
import { DRAG, WindowControls } from '../shell/WindowStrip';
import { mangaActions } from './actions';
import { openChapters } from './ChapterPanel';
import { PagePicture, type OnShape } from './PagePicture';
import { fit, held, offsets, pageAt, SEAM, shownLabel, spreadOf, spreads, turn } from './pages';

const COLUMN = 124;
const FOOT = 42;
/** Above the pages. */
const HEADROOM = 18;
/** Each side of the pages: the round button and air. */
const SIDE = 76;
/** How wide a long strip gets: wider, its drawings are blurred and its words too far apart. */
const STRIP_MAX = 820;
/** Below this width the bar's buttons are only icons. */
const TIGHT = 1160;

type Mode = 'strip' | 'one' | 'two';
const isSource = (v: unknown): v is SourceId => SITES.some((s) => s.id === v);

const leaveFullscreen = () => void toggleWindowFullscreen();

/** A chapter with the window to itself. The site's page and its ads never load. */
export function ReaderScreen() {
  const p = useLocalSearchParams<{ source: string; chapter: string; title: string }>();
  const { fullscreen } = useWindowState();
  const full = useRef(fullscreen);
  full.current = fullscreen;
  // Leaving the reader leaves full screen; the next chapter keeps it.
  useEffect(() => () => void setTimeout(() => full.current && !isBare(window.location.pathname) && leaveFullscreen()), []);
  const chapter = String(p.chapter ?? '');
  return <Reader key={chapter} source={isSource(p.source) ? p.source : 'mangaread'} chapterUrl={chapter} titleUrl={String(p.title ?? '')} />;
}

function Reader({ source, chapterUrl, titleUrl }: { source: SourceId; chapterUrl: string; titleUrl: string }) {
  const t = useTheme();
  const win = useWindowDimensions();
  const { fullscreen } = useWindowState();
  const { mangaMode, pagesDirection, chapterOrder, adultTitles } = useReadingSettings();
  const { twoPages } = useDesktopSettings();
  const mode: Mode = mangaMode === 'strip' ? 'strip' : twoPages ? 'two' : 'one';
  const pages = usePages(source, chapterUrl);
  const chapters = useChapters(source, titleUrl, !!titleUrl);
  const title = useTitle(source, titleUrl);
  const readChapters = useProgress()[titleUrl]?.readChapters;
  const offline = useIsOffline();
  const uris = useMemo(() => pages.data ?? [], [pages.data]);
  const total = uris.length;

  // Back where you stopped, when it's this chapter.
  const [asked, setPage] = useState(() => {
    const was = getProgress()[titleUrl];
    return was?.chapterUrl === chapterUrl ? was.page : 0;
  });
  const page = Math.max(0, Math.min(asked, total - 1));

  // Each page's real shape, as its picture arrives.
  const [shapes, setShapes] = useState<Record<string, number>>({});
  const onShape = useCallback((uri: string, ratio: number) => setShapes((s) => (s[uri] === ratio ? s : { ...s, [uri]: ratio })), []);
  const ratios = useMemo(() => uris.map((u) => shapes[u] ?? ratioOf(u)), [uris, shapes]);
  const list = useMemo(() => spreads(ratios, mode === 'two'), [ratios, mode]);
  const shown = useMemo(() => (mode === 'strip' ? [page] : (list[spreadOf(list, page)] ?? [])), [mode, list, page]);

  const chapter: ChapterRef = useMemo(() => {
    const was = getProgress()[titleUrl];
    return chapters.data?.find((c) => c.url === chapterUrl) ?? { url: chapterUrl, name: was?.chapterUrl === chapterUrl ? was.chapterName : 'Chapter', date: null };
  }, [chapters.data, chapterUrl, titleUrl]);
  const { prev, next } = neighbours(chapters.data ?? [], chapterUrl);
  const ordered = useMemo(() => orderChapters(chapters.data ?? [], chapterOrder), [chapters.data, chapterOrder]);

  // The place saved is the first page on screen; the chapter is read once its last one is.
  const [first, last] = [shown[0] ?? 0, shown[shown.length - 1] ?? 0];
  useEffect(() => {
    if (!total || !titleUrl) return;
    savePage(titleUrl, chapter, first, title.data);
    if (last >= total - 1) saveRead(titleUrl, chapter.url);
  }, [first, last, total, titleUrl, chapter, title.data]);
  useEffect(() => {
    if (chapters.data && getLibrary().some((s) => s.url === titleUrl)) seenChapters(titleUrl, chapters.data.length);
  }, [chapters.data, titleUrl]);

  const strip = useRef<StripHandle>(null);
  const open = (c: ChapterRef | null): void => void (c && router.replace({ pathname: '/manga/chapter/[source]/[chapter]', params: { source, chapter: c.url, title: titleUrl } }));
  const jump = (n: number) => {
    setPage(n);
    strip.current?.to(n);
  };
  const end = () => (next ? open(next) : chapters.data ? showSnack({ message: 'You’re up to date: there’s no newer chapter yet.' }) : undefined);
  /** One spread on or back; past the last one comes the next chapter. */
  const step = (by: 1 | -1) => {
    if (!total) return;
    if (mode === 'strip') return by > 0 && page >= total - 1 ? end() : jump(Math.max(0, page + by));
    const to = list[spreadOf(list, page) + by];
    if (to) setPage(to[0]);
    else if (by > 0) end();
  };

  const setMode = (m: Mode) => {
    setReadingSettings({ mangaMode: m === 'strip' ? 'strip' : 'pages' });
    if (m !== 'strip') setDesktopSettings({ twoPages: m === 'two' });
  };
  const site = siteOf(source);
  const menu = (): MenuItem[] => [
    { id: 'next', label: next ? `Next: ${next.name}` : 'No newer chapter', icon: 'skip-forward', keys: ']', disabled: !next },
    { id: 'prev', label: prev ? `Previous: ${prev.name}` : 'No earlier chapter', icon: 'skip-back', keys: '[', disabled: !prev },
    { id: 'full', label: fullscreen ? 'Leave full screen' : 'Full screen', icon: 'maximize', keys: 'F', line: true },
    { id: 'site', label: `Open on ${site.name}`, icon: 'globe', line: true },
    ...(title.data ? [{ id: 'about', label: `About ${title.data.name}`, icon: 'book-open' as const }] : []),
  ];
  const pick = (id: string) => {
    if (id === 'next') return open(next);
    if (id === 'prev') return open(prev);
    if (id === 'full') return void toggleWindowFullscreen();
    if (id === 'site') return openLink(chapterUrl);
    if (title.data) mangaActions.open(title.data);
  };

  useKeys('reader', isBare(usePathname()), (c) => {
    switch (c) {
      case 'left':
      case 'right':
        // A strip only goes down.
        return mode === 'strip' ? step(c === 'right' ? 1 : -1) : step(turn(c, pagesDirection));
      case 'onward':
      case 'backward':
        if (mode !== 'strip') return step(c === 'onward' ? 1 : -1);
        return strip.current?.move(c === 'onward' ? 0.85 : -0.85) === false && c === 'onward' ? end() : undefined;
      case 'up':
      case 'down':
        if (mode !== 'strip') return step(c === 'down' ? 1 : -1);
        return void strip.current?.move(c === 'down' ? 0.12 : -0.12);
      case 'home':
        return jump(0);
      case 'end':
        return jump(Math.max(0, total - 1));
      case 'chapterBack':
        return open(prev);
      case 'chapterOn':
        return open(next);
      case 'full':
        return void toggleWindowFullscreen();
      case 'close':
        return fullscreen ? leaveFullscreen() : go.back();
      default:
        return false;
    }
  });

  // In full screen the pages have it all; the bar comes with the mouse to the top.
  const [atTop, setAtTop] = useState(false);
  useEffect(() => {
    if (!fullscreen) return setAtTop(false);
    const mouse = (e: MouseEvent) => setAtTop((was) => e.clientY < (was ? 90 : 12));
    window.addEventListener('mousemove', mouse);
    return () => window.removeEventListener('mousemove', mouse);
  }, [fullscreen]);

  const genres = title.data?.genres ?? [];
  const barred = isBlocked(genres) ? 'This title can’t be shown.' : !adultTitles && isAdult(genres, source) ? 'Adult titles are off. Turn them on in Settings to read this one.' : null;
  const width = win.width - (fullscreen ? 0 : COLUMN);
  const height = win.height - (fullscreen ? 0 : TITLEBAR);
  const foot = fullscreen ? 0 : FOOT;

  const paged = mode !== 'strip';
  const sizes = fit(shown.map((i) => ratios[i]), Math.max(200, width - SIDE * 2), Math.max(200, height - foot - (fullscreen ? 0 : HEADROOM)));
  const across = paged ? sizes.reduce((s, p) => s + p.width, SEAM * (sizes.length - 1)) : Math.min(STRIP_MAX, width);
  const edge = Math.max(16, (width - Math.max(across, 260)) / 2);

  const bar = (
    <View {...DRAG} style={[styles.bar, { backgroundColor: t.c.page }, fullscreen && styles.overBar]}>
      <Tap label="Back" onPress={() => go.back()} style={styles.back}>
        <Icon name="arrow-left" size={16} color={t.c.text} />
      </Tap>
      <T w="600" numberOfLines={1} style={{ maxWidth: Math.max(80, win.width / 2 - 160) }}>
        {title.data?.name ?? ''}
      </T>
      <View style={styles.middle} pointerEvents="box-none">
        <Button label={prev ? `Previous: ${prev.name}` : 'No earlier chapter'} iconOnly icon="chevron-left" kind="quiet" disabled={!prev} onPress={() => open(prev)} />
        <Button
          label={chapter.name.length > 28 ? `${chapter.name.slice(0, 27)}…` : chapter.name}
          disabled={!chapters.data?.length}
          panel={(at) => openChapters(at, { chapters: ordered, here: chapterUrl, read: readChapters ?? [], onPick: (c) => c.url !== chapterUrl && open(c) })}
        />
        <Button label={next ? `Next: ${next.name}` : 'No newer chapter'} iconOnly icon="chevron-right" kind="quiet" disabled={!next} onPress={() => open(next)} />
      </View>
      <View style={styles.grow} />
      <Segmented
        label="Pages"
        value={mode}
        options={
          win.width < TIGHT
            ? [
                { value: 'strip', label: 'Strip', icon: 'gallery-vertical' },
                { value: 'one', label: 'One page', icon: 'rectangle-horizontal' },
                { value: 'two', label: 'Two pages', icon: 'columns-2' },
              ]
            : [
                { value: 'strip', label: 'Strip' },
                { value: 'one', label: 'One page' },
                { value: 'two', label: 'Two pages' },
              ]
        }
        onChange={setMode}
      />
      {paged ? (
        <Button
          label={pagesDirection === 'rtl' ? 'Right to left' : 'Left to right'}
          iconOnly={win.width < TIGHT}
          icon={win.width < TIGHT ? (pagesDirection === 'rtl' ? 'arrow-left' : 'arrow-right') : undefined}
          kind="quiet"
          menu={() => [
            { id: 'rtl', label: 'Right to left', checked: pagesDirection === 'rtl' },
            { id: 'ltr', label: 'Left to right', checked: pagesDirection === 'ltr' },
          ]}
          onPick={(d) => setReadingSettings({ pagesDirection: d as 'rtl' | 'ltr' })}
        />
      ) : null}
      <WindowControls />
    </View>
  );

  return (
    <View style={[styles.fill, { backgroundColor: t.c.page }]}>
      {fullscreen ? null : bar}
      <View style={styles.body}>
        {fullscreen ? null : <Column uris={uris} source={source} shown={shown} onShape={onShape} onPick={jump} />}
        <View
          style={styles.fill}
          {...web({
            onContextMenu: (e: MouseEvent) => {
              e.preventDefault();
              openMenu(menu(), { x: e.clientX, y: e.clientY }, pick, 290);
            },
          })}
        >
          {barred ? (
            <Empty text={barred} />
          ) : pages.isError || (offline && !pages.data) ? (
            <Failed what="this chapter" error={pages.error} onRetry={() => void pages.refetch()} />
          ) : !pages.data ? (
            <View style={styles.wait}>
              <StillLoading />
            </View>
          ) : !total ? (
            <Empty text={`${site.name} has no pages for this chapter.`} action={{ label: `Open on ${site.name}`, onPress: () => openLink(chapterUrl) }} />
          ) : paged ? (
            <Spread uris={uris} source={source} list={list} at={spreadOf(list, page)} sizes={sizes} rtl={pagesDirection === 'rtl'} top={fullscreen ? 0 : HEADROOM} room={height - foot - (fullscreen ? 0 : HEADROOM)} onShape={onShape} onStep={step} />
          ) : (
            <Strip key={chapterUrl} handle={strip} uris={uris} source={source} ratios={ratios} width={Math.min(STRIP_MAX, width)} start={page} onPage={setPage} onShape={onShape} chapter={chapter} next={next} caughtUp={!!chapters.data && !next} onNext={() => open(next)} />
          )}
          {!fullscreen && total && !barred ? (
            <View style={[styles.foot, { paddingLeft: edge, paddingRight: edge }]}>
              <T s="t12" c={2} accessibilityLiveRegion="polite">
                {shownLabel(shown, total)}
              </T>
              {next ? (
                <Tap label={`Next: ${next.name}`} hover={null} onPress={() => open(next)}>
                  {({ hovered }) => (
                    <T s="t12" c={hovered ? 1 : 2} numberOfLines={1}>
                      Next: {next.name}
                    </T>
                  )}
                </Tap>
              ) : null}
            </View>
          ) : null}
          {total ? (
            <View style={[styles.line, { backgroundColor: desk.sel }]}>
              <View style={[styles.done, { width: `${((last + 1) / total) * 100}%`, backgroundColor: t.c.accent }]} />
            </View>
          ) : null}
        </View>
      </View>
      {fullscreen && atTop ? bar : null}
    </View>
  );
}

// ---- Pages at the side

const THUMB = { width: 80, height: 114 };
const PITCH = 139;

/** Small pages: only those near what's in view are fetched. */
function Column({ uris, source, shown, onShape, onPick }: { uris: string[]; source: SourceId; shown: number[]; onShape: OnShape; onPick: (n: number) => void }) {
  const t = useTheme();
  const list = useRef<FlatList<string>>(null);
  const y = useRef(0);
  const [room, setRoom] = useState(0);
  const [from, to] = [shown[0] ?? 0, shown[shown.length - 1] ?? 0];
  useEffect(() => {
    if (!room) return;
    const [top, bottom] = [14 + from * PITCH, 14 + (to + 1) * PITCH];
    if (top >= y.current && bottom <= y.current + room) return;
    list.current?.scrollToOffset({ offset: Math.max(0, (top + bottom - room) / 2), animated: false });
  }, [from, to, room]);
  return (
    <View style={styles.column}>
      <FlatList
        ref={list}
        data={uris}
        extraData={shown}
        keyExtractor={(u, i) => `${i}:${u}`}
        getItemLayout={(_, index) => ({ length: PITCH, offset: 14 + PITCH * index, index })}
        initialNumToRender={1}
        windowSize={2}
        contentContainerStyle={styles.thumbs}
        showsVerticalScrollIndicator={false}
        onLayout={(e) => setRoom(e.nativeEvent.layout.height)}
        onScroll={(e) => void (y.current = e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        {...web({ tabIndex: -1 })}
        renderItem={({ item, index }) => {
          const on = shown.includes(index);
          return (
            <Tap label={`Page ${index + 1}`} {...web({ 'aria-current': on ? 'page' : undefined })} hover={null} focusable={false} onPress={() => onPick(index)} style={styles.thumb}>
              <PagePicture uri={item} source={source} index={index} width={THUMB.width} height={THUMB.height} small onShape={onShape} />
              {on ? <View pointerEvents="none" style={[styles.ring, { borderColor: t.c.accent }]} /> : null}
              <T s="t11" c={on ? 1 : 3} style={styles.thumbNumber}>
                {index + 1}
              </T>
            </Tap>
          );
        }}
      />
    </View>
  );
}

// ---- One or two pages

interface SpreadProps {
  uris: string[];
  source: SourceId;
  list: number[][];
  at: number;
  /** Of the pages shown. */
  sizes: { width: number; height: number }[];
  rtl: boolean;
  top: number;
  room: number;
  onShape: OnShape;
  onStep: (by: 1 | -1) => void;
}

/** The pages before and after are there already, unseen: turning shows them at once. */
function Spread({ uris, source, list, at, sizes, rtl, top, room, onShape, onStep }: SpreadProps) {
  const t = useTheme();
  const on = (side: 'left' | 'right') => onStep(turn(side, rtl ? 'rtl' : 'ltr'));
  // The wheel turns one page for each push, however long a trackpad goes on.
  const wheel = useRef({ sum: 0, at: 0 });
  const near = [at, at + 1, at + 2, at - 1].filter((i) => list[i]);
  const side = (s: 'left' | 'right', label: string) => (
    <Tap label={label} onPress={() => on(s)} hover={t.c.surface4} style={[styles.round, { backgroundColor: t.c.surface3 }, s === 'left' ? styles.onLeft : styles.onRight]}>
      <Icon name={s === 'left' ? 'chevron-left' : 'chevron-right'} size={16} color={t.c.text} />
    </Tap>
  );
  return (
    <View
      style={styles.fill}
      {...web({
        onWheel: (e: WheelEvent) => {
          if (e.ctrlKey) return;
          const w = wheel.current;
          if (e.timeStamp - w.at > 200) w.sum = 0;
          const quiet = e.timeStamp - w.at < 200 && w.sum === Infinity;
          w.at = e.timeStamp;
          if (quiet) return;
          w.sum += e.deltaY || e.deltaX;
          if (Math.abs(w.sum) < 60) return;
          onStep(w.sum > 0 ? 1 : -1);
          w.sum = Infinity;
        },
        onClick: (e: MouseEvent) => {
          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
          on(e.clientX < r.left + r.width / 2 ? 'left' : 'right');
        },
      })}
    >
      {near.map((i) => {
        const now = i === at;
        return (
          <View key={list[i].join()} style={[styles.spread, { top, height: room, flexDirection: rtl ? 'row-reverse' : 'row' }, !now && styles.unseen]}>
            {list[i].map((n, k) => (
              <PagePicture key={uris[n]} uri={uris[n]} source={source} index={n} width={now ? sizes[k].width : 100} height={now ? sizes[k].height : 140} onShape={onShape} />
            ))}
          </View>
        );
      })}
      <View style={[styles.sides, { top: top + room / 2 }]} pointerEvents="box-none" {...web({ onClick: (e: MouseEvent) => e.stopPropagation() })}>
        {side('left', rtl ? 'Next page' : 'Previous page')}
        {side('right', rtl ? 'Previous page' : 'Next page')}
      </View>
    </View>
  );
}

// ---- One long strip

interface StripHandle {
  to: (page: number) => void;
  /** By part of the window. False: it was at its end already. */
  move: (part: number) => boolean;
}

interface StripProps {
  handle: { current: StripHandle | null };
  uris: string[];
  source: SourceId;
  ratios: (number | undefined)[];
  width: number;
  start: number;
  onPage: (n: number) => void;
  onShape: OnShape;
  chapter: ChapterRef;
  next: ChapterRef | null;
  caughtUp: boolean;
  onNext: () => void;
}

/** Pages under each other. Those near the window are drawn, and what you're looking at never jumps. */
function Strip({ handle, uris, source, ratios, width, start, onPage, onShape, chapter, next, caughtUp, onNext }: StripProps) {
  const still = useTheme().reduceMotion;
  const at = useMemo(() => offsets(ratios, width), [ratios, width]);
  const box = useRef<ComponentRef<typeof View>>(null);
  const [y, setY] = useState(at[start] ?? 0);
  const [room, setRoom] = useState(800);
  const last = useRef({ at, y });

  // The page's own shape came, or the window changed: the same thing stays at the top.
  useLayoutEffect(() => {
    const el = element(box.current)!;
    const before = last.current;
    const to = before.at === at ? before.y : held(before.at, at, before.y);
    last.current = { at, y: to };
    if (Math.abs(el.scrollTop - to) < 1) return;
    el.scrollTop = to;
    setY(to);
  }, [at]);

  const told = useRef(onPage);
  told.current = onPage;
  const page = pageAt(at, y, room);
  const said = useRef(start);
  useEffect(() => {
    if (page !== said.current) told.current((said.current = page));
  }, [page]);

  handle.current = {
    to: (n) => {
      said.current = n;
      element(box.current)?.scrollTo({ top: at[n] ?? 0 });
    },
    move: (part) => {
      const el = element(box.current)!;
      if (part > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 2) return false;
      el.scrollBy({ top: el.clientHeight * part, behavior: still ? 'auto' : 'smooth' });
      return true;
    },
  };

  const near = room * 1.5;
  return (
    <View
      ref={box}
      style={styles.strip}
      onLayout={(e) => setRoom(e.nativeEvent.layout.height)}
      {...web({
        tabIndex: -1,
        onScroll: (e: Event) => {
          const top = (e.currentTarget as HTMLElement).scrollTop;
          last.current.y = top;
          setY(top);
        },
      })}
    >
      <View style={{ width, height: at[at.length - 1] }}>
        {uris.map((u, i) =>
          at[i + 1] > y - near && at[i] < y + room + near ? (
            <View key={`${i}:${u}`} style={[styles.inStrip, { top: at[i] }]}>
              <PagePicture uri={u} source={source} index={i} width={width} height={at[i + 1] - at[i]} onShape={onShape} />
            </View>
          ) : null
        )}
      </View>
      <View style={styles.end}>
        <T c={2}>End of {chapter.name}</T>
        {next ? <Button label={`Next: ${next.name}`} kind="main" icon="book-open" onPress={onNext} /> : caughtUp ? <T c={3}>You’re up to date: there’s no newer chapter yet.</T> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  body: { flex: 1, flexDirection: 'row' },
  bar: { height: TITLEBAR, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 9 },
  overBar: { position: 'absolute', left: 0, right: 0, top: 0, borderBottomWidth: 1, borderColor: desk.line },
  back: { width: 30, height: 30, borderRadius: desk.radius.row, alignItems: 'center', justifyContent: 'center' },
  middle: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  grow: { flex: 1 },
  column: { width: COLUMN, borderRightWidth: 1, borderTopWidth: 1, borderColor: desk.line },
  thumbs: { paddingTop: 14 },
  thumb: { height: PITCH, paddingLeft: 22 },
  ring: { position: 'absolute', left: 18, top: -4, width: 88, height: 122, borderRadius: desk.radius.key, borderWidth: 2 },
  thumbNumber: { width: 80, marginTop: 5, textAlign: 'center' },
  wait: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  spread: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center', gap: SEAM },
  unseen: { display: 'none' },
  round: { position: 'absolute', top: -20, width: 40, height: 40, borderRadius: desk.radius.round, alignItems: 'center', justifyContent: 'center' },
  sides: { position: 'absolute', left: 0, right: 0, height: 0 },
  onLeft: { left: 22 },
  onRight: { right: 14 },
  strip: { flex: 1, alignItems: 'center', ...web({ overflowX: 'hidden', overflowY: 'auto', overflowAnchor: 'none', scrollbarGutter: 'stable both-edges', outlineStyle: 'none' }) },
  inStrip: { position: 'absolute', left: 0 },
  end: { height: 160, flexShrink: 0, alignItems: 'center', justifyContent: 'center', gap: 12 },
  foot: { height: FOOT, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingBottom: 3 },
  line: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4 },
  done: { height: 4 },
});
