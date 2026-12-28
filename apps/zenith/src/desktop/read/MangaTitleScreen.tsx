import { Image } from 'expo-image';
import { router, useLocalSearchParams, usePathname } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { plural } from '@zenith/api/lib/format';
import { useIsOffline } from '@zenith/api/lib/network';
import { openLink } from '@/lib/openLink';
import { useChapters, useTitle } from '@/read/data';
import { orderChapters } from '@/read/features/reader/chapterNav';
import { isAdult, isBlocked } from '@/read/sources/safety';
import { SITES, siteOf } from '@/read/sources/sites';
import type { ChapterRef, SourceId } from '@/read/sources/types';
import { removeTitle, seenChapters, SHELVES, shelveTitle, useLibrary, type Shelf } from '@/read/store/library';
import { readCount, useProgress } from '@/read/store/progress';
import { useReadingSettings } from '@/read/store/settings';
import { showSnack } from '@/store/snack';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { usePane } from '@/ui/usePane';
import type { Command } from '../keys/keymap';
import { useKeys } from '../keys/useKeys';
import { optionProps } from '../library/Grid';
import { Check, styles as table } from '../library/List';
import { all, click, move, NOTHING, one, type Dir } from '../library/selection';
import { useListBox, usePicking, useReveal } from '../library/useList';
import type { MenuItem } from '../menu/items';
import { openMenu } from '../menu/store';
import { Button } from '../parts/Button';
import { Empty, Failed } from '../parts/Empty';
import { Icon } from '../parts/Icon';
import { Skeleton, StillLoading } from '../parts/Skeleton';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { Tick } from '../parts/Tick';
import { web } from '../parts/web';
import { openSettings } from '../shell/account';
import { mangaActions, markPicked, openChapter, pickChapter } from './actions';
import { openChapters } from './ChapterPanel';
import { useCover } from './Covers';
import { OrderButton } from './MangaDetails';
import { useLearn } from './useManga';
import { chapterDay, chapterLabel, chapterMenu, chapterParts, mangaMenu, nextChapter, shelfChoices } from './view';

const ROW = 38;
const TOP = 6;
const ABOUT = 340;
/** Below this width the facts are narrower. */
const TIGHT = 900;
const isSource = (v: unknown): v is SourceId => SITES.some((s) => s.id === v);

/** A manga's page: what it is on the left, every chapter on the right. */
export function MangaTitleScreen() {
  const p = useLocalSearchParams<{ source: string; url: string }>();
  const url = String(p.url ?? '');
  // Another title: nothing of the last one stays.
  return <Page key={url} source={isSource(p.source) ? p.source : 'mangaread'} url={url} />;
}

function Page({ source, url }: { source: SourceId; url: string }) {
  const t = useTheme();
  const { adultTitles } = useReadingSettings();
  const saved = useLibrary().find((s) => s.url === url) ?? null;
  const entry = useProgress()[url];
  const title = useTitle(source, url);
  const offline = useIsOffline();
  const page = title.data;
  const blocked = !!page && isBlocked(page.genres);
  const hidden = !!page && !adultTitles && isAdult(page.genres, source);
  const chapters = useChapters(source, url, !!page && !blocked && !hidden);
  useLearn(page);
  // Looking at a saved title's chapters means they're no longer "new".
  useEffect(() => {
    if (saved && chapters.data) seenChapters(url, chapters.data.length);
  }, [saved, chapters.data, url]);
  const picture = useCover(source, page?.cover ?? saved?.cover ?? null);
  const narrow = usePane().width < TIGHT;
  const site = siteOf(source);

  if ((title.isError || offline) && !page)
    return (
      <View style={[styles.fill, { backgroundColor: t.c.surface1 }]}>
        <Failed what={`this from ${site.name}`} error={title.error} onRetry={() => void title.refetch()} />
      </View>
    );
  if (blocked || hidden)
    return (
      <View style={[styles.fill, { backgroundColor: t.c.surface1 }]}>
        {blocked ? <Empty text="This title can’t be shown." /> : <Empty text="Adult titles are off. Turn them on in Settings to read this one." action={{ label: 'Open Settings', onPress: () => openSettings('adultTitles') }} />}
      </View>
    );

  const list = chapters.data;
  const next = nextChapter(entry, list);
  const count = list?.length ?? saved?.knownChapters ?? 0;
  const shelfItems = () => shelfChoices(saved ? [saved] : []);
  const shelve = (id: string) => {
    const shelf = id.split(':')[1] as Shelf;
    if (saved) return mangaActions.moveTo([saved], shelf);
    if (!page) return;
    shelveTitle(page, shelf, count);
    showSnack({ message: `Added ${page.name} to ${SHELVES.find((s) => s.id === shelf)!.label}`, undo: () => removeTitle(url) });
  };
  const more = (): MenuItem[] => {
    // What this page has a button for, and what only a saved title can do, isn't here.
    const mine = mangaMenu([saved ?? { ...page!, shelf: 'reading', savedAt: 0, knownChapters: 0 }], next ? chapterLabel(next.name) : undefined).filter((i) => !['read', 'open', 'move', ...(saved ? [] : ['remove'])].includes(i.id));
    return [...mine.slice(0, 1), { id: 'site', label: `Open on ${site.name}`, icon: 'globe' }, ...mine.slice(1)];
  };
  const pick = (id: string) => {
    if (!page) return;
    if (id === 'site') return openLink(url);
    if (id === 'window') return mangaActions.window(page);
    if (id === 'readNext') return void mangaActions.readNext(page);
    if (id === 'readAll') return void mangaActions.readAll([page]);
    if (id === 'copy') return void mangaActions.copyLink([page]);
    if (id === 'remove' && saved) return mangaActions.remove([saved]);
  };

  return (
    <View style={[styles.page, { backgroundColor: t.c.surface1 }]}>
      <ScrollView style={[styles.about, narrow && styles.slim]} contentContainerStyle={styles.facts}>
        <View style={[styles.cover, narrow && styles.smallCover, { backgroundColor: t.c.surface2 }]}>{picture ? <Image source={picture} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel={`Cover of ${page?.name ?? ''}`} /> : null}</View>
        {page ? (
          <>
            <T s="t22" w="600" accessibilityRole="header" selectable style={styles.name}>
              {page.name}
            </T>
            {page.author ? (
              <T c={2} selectable>
                {page.author}
              </T>
            ) : null}
            <T c={2}>{[page.type, page.status, site.name].filter(Boolean).join(' · ')}</T>
            <View style={styles.buttons}>
              {next ? <Button tall kind="main" icon="book-open" label={entry?.chapterUrl || entry?.readChapters.length ? `Read ${chapterLabel(next.name)}` : 'Start reading'} onPress={() => openChapter(source, url, next.url)} /> : null}
              <Button tall label={saved ? SHELVES.find((s) => s.id === saved.shelf)!.label : 'Add to library'} menu={shelfItems} onPick={shelve} />
              <Button tall iconOnly icon="ellipsis" label="More" menu={more} menuWidth={262} onPick={pick} />
            </View>
            {page.description ? <About text={page.description} /> : null}
            {page.genres.length ? (
              <View style={styles.genres}>
                <T s="t12" c={3}>
                  Genres
                </T>
                <T c={2} style={styles.text}>
                  {page.genres.join(', ')}
                </T>
              </View>
            ) : null}
          </>
        ) : (
          <View style={styles.wait}>
            <Skeleton width="80%" height={24} radius="box" />
            <Skeleton width="55%" height={13} radius="key" />
            <Skeleton width="70%" height={34} radius="row" />
            <Skeleton width="100%" height={90} radius="box" />
            <StillLoading />
          </View>
        )}
      </ScrollView>
      {list?.length && page ? (
        <Chapters title={page} chapters={list} next={next} />
      ) : (
        <View style={styles.fill}>
          {chapters.isError || (offline && !chapters.data) ? (
            <Failed what="the chapters" error={chapters.error} onRetry={() => void chapters.refetch()} />
          ) : list ? (
            <Empty text={`${site.name} has no chapters of this yet.`} />
          ) : (
            <View style={styles.rows}>
              {Array.from({ length: 12 }, (_, i) => (
                <Skeleton key={i} width="100%" height={ROW - 8} radius="row" />
              ))}
              {page ? <StillLoading /> : null}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function About({ text }: { text: string }) {
  const [whole, setWhole] = useState(false);
  const long = text.length > 260;
  return (
    <Tap label={whole ? 'Show less of what it’s about' : 'Show all of what it’s about'} hover={null} disabled={!long} onPress={() => setWhole(!whole)} style={styles.description}>
      <T numberOfLines={whole ? undefined : 7} style={styles.text}>
        {text}
      </T>
    </Tap>
  );
}

function Chapters({ title, chapters, next }: { title: { source: SourceId; url: string; name: string; cover: string | null; genres: string[] }; chapters: ChapterRef[]; next: ChapterRef | null }) {
  const t = useTheme();
  const { source, url } = title;
  const { chapterOrder } = useReadingSettings();
  const entry = useProgress()[url];
  const read = useMemo(() => new Set(entry?.readChapters), [entry?.readChapters]);
  const shown = useMemo(() => orderChapters(chapters, chapterOrder), [chapters, chapterOrder]);
  const keys = useMemo(() => shown.map((c) => c.url), [shown]);
  const byKey = useMemo(() => new Map(shown.map((c) => [c.url, c])), [shown]);
  const { sel, setSel } = usePicking(keys, false);
  const pickedSet = useMemo(() => new Set(sel.picked), [sel.picked]);
  const picked = sel.picked.flatMap((k) => byKey.get(k) ?? []);
  const { list, reveal, onScroll, onLayout } = useReveal<ChapterRef>(keys, { columns: 1, rowHeight: ROW, top: TOP });
  const { box, take } = useListBox();
  // Room for the list itself, so the first look is where you are.
  const start = useRef(Math.max(0, keys.indexOf(next?.url ?? '') - 5));

  const now = useRef({ byKey, sel, read, chapters });
  now.current = { byKey, sel, read, chapters };
  const on = useMemo(() => {
    const get = (k: string) => now.current.byKey.get(k)!;
    return {
      click: (k: string, e: MouseEvent) => {
        const mod = { shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey };
        if (e.detail === 2 && !mod.shift && !mod.ctrl) return openChapter(source, url, k);
        setSel((s, every) => click(s, every, k, mod));
      },
      menu: (k: string, at: { x: number; y: number }) => {
        const mine = now.current.sel.picked;
        if (mine.length > 1 && mine.includes(k)) {
          const several = mine.map(get);
          return openMenu(
            [
              { id: 'mark', label: `Mark ${plural(mine.length, 'chapter')} read`, icon: 'check' },
              { id: 'unmark', label: `Mark ${plural(mine.length, 'chapter')} unread`, icon: 'rotate-cw' },
            ],
            at,
            (id) => markPicked(title, several, id === 'mark'),
            262
          );
        }
        setSel(() => one(k));
        openMenu(chapterMenu(get(k).name, now.current.read.has(k)), at, (id) => pickChapter(id, title, now.current.chapters, get(k)), 290);
      },
      read: (k: string) => openChapter(source, url, k),
      tick: (k: string, done: boolean) => markPicked(title, [get(k)], done),
    };
  }, [source, url, title, setSel]);
  const check = useCallback((k: string) => setSel((s, every) => click(s, every, k, { shift: false, ctrl: true })), [setSel]);

  const mark = () => picked.length > 0 && markPicked(title, picked, !picked.every((c) => read.has(c.url)));
  useKeys('shelf', usePathname().startsWith('/manga/title/'), (c: Command, extend) => {
    switch (c) {
      case 'up':
      case 'down':
      case 'home':
      case 'end': {
        const to = sel.focus || !next ? move(sel, keys, c as Dir, 1, extend) : one(next.url);
        setSel(() => to);
        return reveal(to.focus);
      }
      case 'all':
        return setSel((_, k) => all(k));
      case 'open':
      case 'play': {
        const c1 = picked.length === 1 ? picked[0] : picked.length ? null : next;
        return c1 ? openChapter(source, url, c1.url) : false;
      }
      case 'watched':
        return mark() === false ? false : undefined;
      case 'menu': {
        const r = sel.focus ? document.getElementById(`title-${sel.focus}`)?.getBoundingClientRect() : null;
        return r ? on.menu(sel.focus!, { x: r.left + 60, y: r.bottom - 4 }) : false;
      }
      case 'close':
        return sel.picked.length ? setSel(() => NOTHING) : false;
      default:
        return false;
    }
  });

  const done = readCount(entry, chapters);
  const several = picked.length > 1;
  return (
    <View style={styles.chapters}>
      <View style={styles.bar}>
        <T s="t16" w="600" accessibilityRole="header" numberOfLines={1}>
          {several ? `${picked.length} selected` : plural(chapters.length, 'chapter')}
        </T>
        {several ? (
          <>
            <View style={styles.grow} />
            <Button label="Mark read" icon="check" onPress={() => markPicked(title, picked, true)} />
            <Button label="Mark unread" onPress={() => markPicked(title, picked, false)} />
            <Button label="Pick none" iconOnly icon="x" kind="quiet" onPress={() => setSel(() => NOTHING)} />
          </>
        ) : (
          <>
            <T c={3} numberOfLines={1} style={styles.count}>
              {done ? `${done} read` : ''}
            </T>
            <View style={styles.grow} />
            <OrderButton />
            <Button
              label="Go to chapter"
              kind="quiet"
              panel={(at) =>
                openChapters(at, {
                  chapters: shown,
                  here: next?.url ?? null,
                  read: entry?.readChapters ?? [],
                  onPick: (c) => {
                    setSel(() => one(c.url));
                    reveal(c.url, true);
                    take();
                  },
                })
              }
            />
          </>
        )}
      </View>
      <View style={styles.heads}>
        <Check on={picked.length === keys.length} some={picked.length > 0} label={picked.length === keys.length ? 'Pick none' : 'Pick all'} onPress={() => setSel((s, k) => (s.picked.length === k.length ? NOTHING : all(k)))} />
        <T s="t12" w="500" c={2} style={styles.numberHead}>
          No.
        </T>
        <T s="t12" w="500" c={2} style={styles.title}>
          Name
        </T>
        <T s="t12" w="500" c={2} style={styles.date}>
          Added
        </T>
        <T s="t12" w="500" c={2} style={styles.readHead}>
          Read
        </T>
      </View>
      <View
        ref={box}
        style={styles.list}
        onLayout={onLayout}
        {...web({ role: 'listbox', tabIndex: 0, 'aria-label': `Chapters, ${keys.length}`, 'aria-multiselectable': true, 'aria-activedescendant': sel.focus ? `title-${sel.focus}` : undefined })}
      >
        <FlatList
          ref={list}
          data={shown}
          extraData={[pickedSet, read, next?.url]}
          keyExtractor={(c) => c.url}
          getItemLayout={(_, index) => ({ length: ROW, offset: TOP + ROW * index, index })}
          initialScrollIndex={start.current}
          initialNumToRender={30}
          windowSize={7}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={styles.rowsIn}
          {...web({ tabIndex: -1 })}
          renderItem={({ item: c }) => (
            <ChapterLine chapter={c} picked={pickedSet.has(c.url)} read={read.has(c.url)} here={c.url === next?.url} place={c.url === entry?.chapterUrl && entry.page > 0 && !read.has(c.url) ? `Page ${entry.page + 1}` : null} on={on} onCheck={check} accent={t.c.accent} ink={t.c.text} />
          )}
        />
      </View>
    </View>
  );
}

interface LineProps {
  chapter: ChapterRef;
  picked: boolean;
  read: boolean;
  here: boolean;
  place: string | null;
  on: { click: (k: string, e: MouseEvent) => void; menu: (k: string, at: { x: number; y: number }) => void; read: (k: string) => void; tick: (k: string, done: boolean) => void };
  onCheck: (k: string) => void;
  accent: string;
  ink: string;
}

/** One chapter. Its number is a button to read it while the mouse is on the row. */
const ChapterLine = memo(function ChapterLine({ chapter: c, picked, read, here, place, on, onCheck, accent, ink }: LineProps) {
  const [hovered, setHovered] = useState(false);
  const { number, title } = chapterParts(c.name);
  const facts = [c.name, here ? 'next to read' : null, read ? 'read' : null, place].filter(Boolean).join(', ');
  return (
    <View
      {...optionProps({ id: c.url, picked, on }, facts)}
      {...web({ onMouseEnter: () => setHovered(true), onMouseLeave: () => setHovered(false) })}
      style={[styles.row, picked ? { backgroundColor: desk.selHover } : here ? { backgroundColor: desk.sel } : hovered ? { backgroundColor: desk.hover } : null]}
    >
      <Check on={picked} onPress={() => onCheck(c.url)} />
      <View
        style={styles.number}
        {...web({
          role: 'button',
          'aria-label': `Read ${c.name}`,
          onClick: (e: MouseEvent) => {
            if (e.shiftKey || e.ctrlKey) return;
            e.stopPropagation();
            on.read(c.url);
          },
        })}
      >
        {hovered ? (
          <Icon name="book-open" size={15} color={ink} />
        ) : (
          <T w={here ? '600' : '400'} c={read ? 2 : 1} numberOfLines={1}>
            {number}
          </T>
        )}
      </View>
      <T w={here ? '600' : '400'} c={read ? 2 : 1} numberOfLines={1} style={styles.title}>
        {title ?? c.name}
      </T>
      <T s="t12" c={place ? accent : 3} numberOfLines={1} style={styles.date}>
        {place ?? chapterDay(c.date)}
      </T>
      <View style={styles.tick}>
        <Tick on={read} label={read ? `Mark ${c.name} unread` : `Mark ${c.name} read`} onToggle={() => on.tick(c.url, !read)} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flex: 1, flexDirection: 'row' },
  about: { width: ABOUT, flexGrow: 0, flexShrink: 0, borderRightWidth: 1, borderColor: desk.line },
  slim: { width: 270 },
  facts: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 32, gap: 4 },
  cover: { width: 192, height: 288, borderRadius: desk.radius.menu, overflow: 'hidden', marginBottom: 14 },
  smallCover: { width: 128, height: 192 },
  name: { marginBottom: 4 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  description: { marginTop: 18 },
  text: { lineHeight: 20 },
  genres: { marginTop: 16, gap: 4 },
  wait: { gap: 14 },
  chapters: { flex: 1, minWidth: 0 },
  bar: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 24, paddingRight: 24, borderBottomWidth: 1, borderColor: desk.line },
  count: { marginLeft: 4, marginTop: 2, flexShrink: 1 },
  grow: { flex: 1 },
  heads: { ...StyleSheet.flatten(table.heads), paddingRight: 24 },
  list: { flex: 1, ...web({ outlineStyle: 'none' }) },
  rowsIn: { paddingTop: TOP, paddingBottom: 24 },
  rows: { padding: 24, paddingTop: 60, gap: 8 },
  row: { height: ROW - 2, marginHorizontal: 12, marginBottom: 2, borderRadius: desk.radius.row, flexDirection: 'row', alignItems: 'center', paddingRight: 12, ...web({ userSelect: 'none', cursor: 'default' }) },
  numberHead: { width: 60, paddingLeft: 4 },
  number: { width: 60, height: ROW - 2, justifyContent: 'center', paddingLeft: 4 },
  title: { flex: 1, minWidth: 0, paddingRight: 16 },
  date: { width: 120 },
  readHead: { width: 40, textAlign: 'center' },
  tick: { width: 40, alignItems: 'center' },
});
