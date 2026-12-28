import { useLocalSearchParams, usePathname } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, useWindowDimensions, View } from 'react-native';
import { canShow } from '@/read/sources/safety';
import { siteOf } from '@/read/sources/sites';
import type { SourceId } from '@/read/sources/types';
import { SHELVES, useLibrary, type SavedTitle, type Shelf } from '@/read/store/library';
import { useProgress } from '@/read/store/progress';
import { useReadingSettings } from '@/read/store/settings';
import { useSnack } from '@/store/snack';
import { useTheme } from '@/ui/theme';
import { usePane } from '@/ui/usePane';
import type { Command } from '../keys/keymap';
import { useKeys } from '../keys/useKeys';
import { styles as bulk } from '../library/BulkBar';
import { DETAILS_WIDTH } from '../library/Details';
import { gridRow } from '../library/Grid';
import { all, click, move, NOTHING, one, type Dir, type Selection } from '../library/selection';
import { EDGE, FindBox, GRID_TOP, LIST_TOP, ShelfMenu, styles, TIGHT } from '../library/ShelfScreen';
import { useListBox, usePicking, useReveal } from '../library/useList';
import { gridColumns } from '../library/view';
import type { MenuItem } from '../menu/items';
import { openMenu } from '../menu/store';
import { Button } from '../parts/Button';
import { Empty } from '../parts/Empty';
import { Segmented } from '../parts/Segmented';
import { T } from '../parts/T';
import { web } from '../parts/web';
import { ROW_HEIGHT, setDesktopSettings, useDesktopSettings } from '../settings/store';
import { go } from '../shell/go';
import { PAGES } from '../shell/pages';
import { useCounts } from '../shell/useCounts';
import { NARROW, useShell } from '../shell/useShell';
import { mangaActions, pickManga } from './actions';
import { MangaCard, MangaListHead, MangaRow, type MangaHandlers } from './Covers';
import { MangaBulk, MangaDetails } from './MangaDetails';
import { useShelfChapters } from './useManga';
import { chapterLabel, genresOf, MANGA_SORTS, mangaMenu, nextChapter, readShelf, sourcesOf, type MangaKind, type MangaSort, type MangaView } from './view';

/** Covers are a little bigger than posters (148 beside 122 as the app comes): their names are drawn on them. */
const COVER = 148 / 122;
const FIRST: MangaView = { type: 'all', sort: 'read', text: '' };
const KINDS: { value: MangaKind; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'manga', label: 'Manga' },
  { value: 'manhwa', label: 'Manhwa' },
];
const EVERYTHING = { type: 'all', genre: null, source: null } as const;

/** Each shelf as it was left, until the app closes. */
const kept = new Map<Shelf, { view: MangaView; sel: Selection; y: number }>();

export function ReadShelfScreen() {
  const params = useLocalSearchParams<{ shelf?: string }>();
  const shelf = SHELVES.find((s) => s.id === params.shelf)?.id ?? 'reading';
  return <Manga key={shelf} shelf={shelf} />;
}

function Manga({ shelf }: { shelf: Shelf }) {
  const t = useTheme();
  const library = useLibrary();
  const progress = useProgress();
  // With Adult titles off, adult titles saved while it was on stay out of sight too.
  const { adultTitles } = useReadingSettings();
  const { view: layout, posterSize, rows, details } = useDesktopSettings();
  const win = useWindowDimensions();
  const pane = usePane();
  const isGrid = layout === 'grid';
  const showsDetails = isGrid && details && win.width >= NARROW;
  const width = pane.width - 1 - (showsDetails ? DETAILS_WIDTH : 0);

  const was = kept.get(shelf);
  const [view, setView] = useState<MangaView>(() => was?.view ?? FIRST);
  const [finding, setFinding] = useState(Boolean(was?.view.text));

  const onShelf = useMemo(() => library.filter((s) => s.shelf === shelf && canShow(s, adultTitles)), [library, shelf, adultTitles]);
  const items = useMemo(() => readShelf(onShelf, progress, shelf, view), [onShelf, progress, shelf, view]);
  // The same list while the titles are the same: then nothing that was picked is looked at again.
  const joined = items.map((i) => i.url).join('\n');
  const keys = useMemo(() => (joined ? joined.split('\n') : []), [joined]);
  const byKey = useMemo(() => new Map(items.map((i) => [i.url, i])), [items]);
  const chapters = useShelfChapters(onShelf);

  const { sel, setSel } = usePicking(keys, showsDetails, was?.sel);
  const picked = sel.picked.flatMap((k) => byKey.get(k) ?? []);
  const pickedSet = useMemo(() => new Set(sel.picked), [sel.picked]);
  const bar = picked.length > 1 && !showsDetails;

  const grid = gridColumns(width - EDGE * 2, Math.round(posterSize * COVER));
  const columns = isGrid ? grid.columns : 1;
  const rowHeight = isGrid ? gridRow(grid.poster) + 9 : ROW_HEIGHT[rows];
  const lines = useMemo(() => Array.from({ length: Math.ceil(items.length / columns) }, (_, i) => items.slice(i * columns, (i + 1) * columns)), [items, columns]);
  const top = isGrid ? GRID_TOP : LIST_TOP;
  const { list, y, reveal, onScroll, onLayout } = useReveal<SavedTitle[]>(keys, { columns, rowHeight, top, from: was?.y });
  const leave = useRef({ view, sel });
  leave.current = { view, sel };
  useEffect(() => () => void kept.set(shelf, { ...leave.current, y: y.current }), [shelf]);
  const { box, take } = useListBox(true);

  const now = useRef({ byKey, sel, progress, chapters });
  now.current = { byKey, sel, progress, chapters };
  const on = useMemo<MangaHandlers>(() => {
    const get = (k: string) => now.current.byKey.get(k)!;
    return {
      click: (k, e) => {
        const mod = { shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey };
        if (e.detail === 2 && !mod.shift && !mod.ctrl) return mangaActions.open(get(k));
        setSel((s, every) => click(s, every, k, mod));
      },
      menu: (k, at) => {
        // On a picked title the menu is for all that's picked; on another, for that one.
        const mine = now.current.sel.picked.includes(k) ? now.current.sel.picked : [k];
        if (mine.length === 1) setSel(() => one(k));
        const titles = mine.map(get);
        const next = nextChapter(now.current.progress[k], now.current.chapters.get(k));
        openMenu(mangaMenu(titles, next ? chapterLabel(next.name) : undefined), at, (id) => pickManga(id, titles));
      },
      read: (k) => void mangaActions.read(get(k)),
      next: (k) => void mangaActions.readNext(get(k)),
    };
  }, [setSel]);
  const check = useCallback((k: string) => setSel((s, every) => click(s, every, k, { shift: false, ctrl: true })), [setSel]);
  const stopFinding = () => {
    setFinding(false);
    setView((v) => ({ ...v, text: '' }));
    take();
  };

  useKeys('shelf', usePathname() === '/read', (c: Command, extend) => {
    const only = picked.length === 1 ? picked[0] : null;
    switch (c) {
      case 'left':
      case 'right':
        if (!isGrid) return false;
      // falls through
      case 'up':
      case 'down':
      case 'home':
      case 'end': {
        const next = move(sel, keys, c as Dir, columns, extend);
        setSel(() => next);
        return reveal(next.focus);
      }
      case 'all':
        return setSel((_, k) => all(k));
      case 'open':
      case 'play':
        return only ? void mangaActions.read(only) : false;
      case 'openWindow':
        return only ? mangaActions.window(only) : false;
      case 'watched':
        return only ? void mangaActions.readNext(only) : false;
      case 'remove':
        return picked.length ? mangaActions.remove(picked) : false;
      case 'copy':
        // Words picked on the page are copied as anywhere else.
        return picked.length && !window.getSelection()?.toString() ? void mangaActions.copyLink(picked) : false;
      case 'menu': {
        const r = sel.focus ? document.getElementById(`title-${sel.focus}`)?.getBoundingClientRect() : null;
        return r ? on.menu(sel.focus!, { x: r.left + 24, y: r.top + Math.min(48, r.height - 4) }) : false;
      }
      case 'find':
        return setFinding(true);
      case 'close':
        if (finding) return stopFinding();
        return picked.length > 1 ? setSel((s) => (s.focus ? one(s.focus) : NOTHING)) : false;
      default:
        return false;
    }
  });

  const label = SHELVES.find((s) => s.id === shelf)!.label;
  return (
    <View style={[styles.screen, { backgroundColor: t.c.surface1 }]}>
      <View style={styles.main}>
        <Toolbar shelf={shelf} label={label} view={view} setView={setView} onShelf={onShelf} width={width} finding={finding} setFinding={setFinding} stopFinding={stopFinding} toShelf={take} canShowDetails={isGrid && !details && win.width >= NARROW} />
        {!isGrid && items.length ? (
          <MangaListHead width={width} view={view} all={picked.length === items.length} some={picked.length > 1} onSort={(k) => setView((v) => sorted(v, k))} onAll={() => setSel((s, k) => (s.picked.length === k.length ? NOTHING : all(k)))} />
        ) : null}
        <View
          ref={box}
          style={styles.list}
          onLayout={onLayout}
          {...web({ role: 'listbox', tabIndex: 0, 'aria-label': `${label}, ${items.length}`, 'aria-multiselectable': true, 'aria-activedescendant': sel.focus ? `title-${sel.focus}` : undefined })}
        >
          {!items.length ? (
            onShelf.length ? (
              <Empty text="Nothing on this shelf matches." action={{ label: 'Show everything', onPress: () => setView((v) => ({ ...v, ...EVERYTHING, text: '' })) }} />
            ) : shelf === 'reading' || shelf === 'planned' ? (
              <Empty icon="book-open" text="Nothing here yet. Find manga and manhwa in Discover and add them to a shelf." action={{ label: 'Open Discover', onPress: () => go.to('/find?kind=manga') }} />
            ) : (
              <Empty text="Nothing here." />
            )
          ) : (
            <FlatList
              ref={list}
              key={isGrid ? 'grid' : 'list'}
              data={lines}
              keyExtractor={(l) => l[0].url}
              getItemLayout={(_, index) => ({ length: rowHeight, offset: top + rowHeight * index, index })}
              onScroll={onScroll}
              scrollEventThrottle={16}
              initialNumToRender={Math.ceil((win.height + y.current) / rowHeight) + 1}
              windowSize={5}
              contentContainerStyle={{ paddingTop: top, paddingBottom: isGrid && !bar ? 0 : 80 }}
              extraData={[pickedSet, progress, chapters]}
              {...web({ tabIndex: -1 })}
              renderItem={({ item: line }) =>
                isGrid ? (
                  <View style={[styles.row, { gap: grid.gap, height: rowHeight }]}>
                    {line.map((i) => (
                      <MangaCard key={i.url} item={i} entry={progress[i.url]} chapters={chapters.get(i.url)} picked={pickedSet.has(i.url)} on={on} width={grid.poster} />
                    ))}
                  </View>
                ) : (
                  <MangaRow item={line[0]} entry={progress[line[0].url]} chapters={chapters.get(line[0].url)} picked={pickedSet.has(line[0].url)} on={on} onCheck={check} width={width} height={rowHeight} />
                )
              }
            />
          )}
        </View>
        {bar ? <Bar items={picked} onClear={() => setSel(() => NOTHING)} /> : null}
      </View>
      {showsDetails ? <MangaDetails items={picked} /> : null}
    </View>
  );
}

/** Another order starts its usual way round; the same one turns. */
const sorted = (v: MangaView, sort: MangaSort): MangaView => ({ ...v, sort, turned: v.sort === sort ? !v.turned : false });

function Bar({ items, onClear }: { items: SavedTitle[]; onClear: () => void }) {
  const t = useTheme();
  const message = useSnack() !== null;
  return (
    <View style={[bulk.over, message && bulk.above]} pointerEvents="box-none">
      <View style={[bulk.bar, { backgroundColor: t.c.surface2 }]}>
        <T w="600">{items.length} selected</T>
        <MangaBulk items={items} />
        <Button label="Pick none" iconOnly icon="x" kind="quiet" onPress={onClear} />
      </View>
    </View>
  );
}

interface ToolbarProps {
  shelf: Shelf;
  label: string;
  view: MangaView;
  setView: (to: (v: MangaView) => MangaView) => void;
  onShelf: SavedTitle[];
  width: number;
  finding: boolean;
  setFinding: (on: boolean) => void;
  stopFinding: () => void;
  toShelf: () => void;
  canShowDetails: boolean;
}

function Toolbar({ shelf, label, view, setView, onShelf, width, finding, setFinding, stopFinding, toShelf, canShowDetails }: ToolbarProps) {
  const { view: layout } = useDesktopSettings();
  const inSidebar = useShell().side === 'sidebar';
  const counts = useCounts();
  const tight = width < TIGHT - 60;
  const showKinds = !tight && !finding && onShelf.length > 0;
  const filters = [view.genre, view.source, !showKinds && view.type !== 'all'].filter(Boolean).length;

  const filterMenu = (): MenuItem[] => {
    const pick = (what: string, now: string | null | undefined, options: { value: string; label: string }[]): MenuItem[] => [
      { id: `${what}:`, label: 'Any', checked: !now },
      ...options.map((o) => ({ id: `${what}:${o.value}`, label: o.label, checked: now === o.value })),
    ];
    const menu: MenuItem[] = [
      { id: 'genre', label: view.genre ? `Genre: ${view.genre}` : 'Genre', sub: pick('genre', view.genre, genresOf(onShelf).map((g) => ({ value: g, label: g }))) },
      { id: 'source', label: view.source ? `Source: ${siteOf(view.source).name}` : 'Source', sub: pick('source', view.source, sourcesOf(onShelf).map((s) => ({ value: s, label: siteOf(s).name }))) },
      { id: 'find', label: 'Find on this shelf', icon: 'search', keys: 'Ctrl F', line: true },
    ];
    if (!showKinds) menu.unshift({ id: 'type', label: view.type === 'all' ? 'Kind' : `Kind: ${KINDS.find((k) => k.value === view.type)!.label}`, sub: KINDS.map((k) => ({ id: `type:${k.value}`, label: k.label, checked: view.type === k.value })) });
    if (filters) menu.push({ id: 'clear', label: 'Show everything', icon: 'x', line: true });
    return menu;
  };
  const pickFilter = (id: string) => {
    if (id === 'find') return setFinding(true);
    if (id === 'clear') return setView((v) => ({ ...v, ...EVERYTHING }));
    const [what, value] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
    setView((v) => (what === 'type' ? { ...v, type: value as MangaKind } : what === 'genre' ? { ...v, genre: value || null } : { ...v, source: (value as SourceId) || null }));
  };
  const sortMenu = (): MenuItem[] => [...MANGA_SORTS.map((s) => ({ id: s.key as string, label: s.label, checked: view.sort === s.key })), { id: 'turn', label: 'The other way round', line: true, icon: 'arrow-up-down' }];
  const pickSort = (id: string) => setView((v) => (id === 'turn' ? { ...v, turned: !v.turned } : v.sort === id ? v : sorted(v, id as MangaSort)));

  return (
    <View style={styles.toolbar}>
      {inSidebar ? (
        <T s="t18" w="600" accessibilityRole="header" numberOfLines={1}>
          {label}
        </T>
      ) : (
        // No sidebar: the title leads to the other shelves.
        <ShelfMenu label={label} items={() => PAGES.filter((p) => p.group === 'read').map((p) => ({ id: p.href, label: p.label, icon: p.icon, keys: counts[p.id] ? String(counts[p.id]) : '', checked: p.id === `read:${shelf}` }))} />
      )}
      <T c={3} style={styles.count}>
        {onShelf.length || ''}
      </T>
      <View style={styles.grow} />
      {finding ? <FindBox value={view.text ?? ''} onChange={(text) => setView((v) => ({ ...v, text }))} onStop={stopFinding} onDone={toShelf} /> : null}
      {showKinds ? <Segmented label="Kind" value={view.type} options={KINDS} onChange={(type) => setView((v) => ({ ...v, type }))} /> : null}
      <Button label={filters ? `Filter, ${filters} on` : 'Filter'} iconOnly={tight} icon="sliders-horizontal" kind="quiet" on={filters > 0} menu={filterMenu} menuWidth={230} onPick={pickFilter} />
      <Button label={MANGA_SORTS.find((s) => s.key === view.sort)!.label} iconOnly={tight} icon={tight ? 'arrow-up-down' : undefined} kind="quiet" menu={sortMenu} onPick={pickSort} />
      <Segmented
        label="Show as"
        value={layout}
        options={[
          { value: 'grid', label: 'Covers', icon: 'layout-grid' },
          { value: 'list', label: 'List', icon: 'list' },
        ]}
        onChange={(v) => setDesktopSettings({ view: v })}
      />
      {canShowDetails ? <Button label="Show details" iconOnly icon="panel-right" kind="quiet" onPress={() => setDesktopSettings({ details: true })} /> : null}
    </View>
  );
}
