import { useLocalSearchParams, usePathname } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useLibrary, useUpNext } from '@zenith/api/data/library';
import { itemKey, STATUS_LABEL } from '@zenith/api/lib/format';
import type { LibraryItem, Status } from '@zenith/api/lib/types';
import { usePendingRemovals } from '@/store/pendingRemoval';
import { getSettings } from '@/store/settings';
import { INTER, useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { usePane } from '@/ui/usePane';
import { useKeys } from '../keys/useKeys';
import type { Command } from '../keys/keymap';
import { HAS, titleMenu, type MenuItem } from '../menu/items';
import { openMenu } from '../menu/store';
import { Button } from '../parts/Button';
import { Empty, Failed } from '../parts/Empty';
import { Segmented } from '../parts/Segmented';
import { Skeleton, StillLoading } from '../parts/Skeleton';
import { T } from '../parts/T';
import { web } from '../parts/web';
import { ROW_HEIGHT, setDesktopSettings, useDesktopSettings } from '../settings/store';
import { go } from '../shell/go';
import { PAGES } from '../shell/pages';
import { useCounts } from '../shell/useCounts';
import { NARROW, useShell } from '../shell/useShell';
import { BulkBar } from './BulkBar';
import { Details, DETAILS_WIDTH } from './Details';
import { CARD_WORDS, gridRow, PosterCard, type TitleHandlers } from './Grid';
import { ListHead, ListRow } from './List';
import { all, click, move, NOTHING, one, type Dir, type Selection } from './selection';
import { pickTitle, titleActions } from './titleActions';
import { useListBox, usePicking, useReveal } from './useList';
import { FIRST_VIEW, genresOn, gridColumns, KIND_LABEL, kindsOn, shelfItems, sortBy, SORTS, yearsOn, type Kind, type ShelfView, type SortKey } from './view';

export const EDGE = 24;
export const GRID_TOP = 21;
export const LIST_TOP = 8;
/** Below this the toolbar keeps only its icons. */
export const TIGHT = 860;

/** Each shelf as it was left, until the app closes. */
const kept = new Map<Status, { view: ShelfView; sel: Selection; y: number }>();
/** A shelf opens in the order Settings asks for. */
const firstView = (): ShelfView => {
  const { librarySort } = getSettings();
  return librarySort === 'recent' ? FIRST_VIEW : sortBy(FIRST_VIEW, librarySort);
};

const keyOf = (i: LibraryItem) => itemKey(i.mediaType, i.tmdbId);

export function ShelfScreen() {
  const { shelf } = useLocalSearchParams<{ shelf?: string }>();
  const status = shelf && shelf in STATUS_LABEL ? (shelf as Status) : 'watching';
  return <Shelf key={status} status={status} />;
}

function Shelf({ status }: { status: Status }) {
  const t = useTheme();
  const library = useLibrary();
  const upNext = useUpNext();
  const hidden = usePendingRemovals();
  const { view: layout, posterSize, rows, details } = useDesktopSettings();
  const win = useWindowDimensions();
  const pane = usePane();
  const showsDetails = layout === 'grid' && details && win.width >= NARROW;
  // The pane's own line on the left is one pixel of it.
  const width = pane.width - 1 - (showsDetails ? DETAILS_WIDTH : 0);

  const was = kept.get(status);
  const [asked, setView] = useState<ShelfView>(() => was?.view ?? firstView());
  const [finding, setFinding] = useState(Boolean(was?.view.text));

  const onShelf = useMemo(() => (library.data ?? []).filter((i) => i.status === status && !hidden.has(keyOf(i))), [library.data, status, hidden]);
  const kinds = kindsOn(onShelf);
  // What was asked for may have left the shelf.
  const view = kinds.includes(asked.kind) ? asked : { ...asked, kind: 'all' as Kind };
  const entries = useMemo(() => new Map([...(upNext.data?.watching ?? []), ...(upNext.data?.waiting ?? [])].map((e) => [itemKey('tv', e.show.tmdbId), e])), [upNext.data]);
  const left = useMemo(() => new Map([...entries].map(([k, e]) => [k, e.remaining])), [entries]);
  const items = useMemo(() => shelfItems(onShelf, status, view, left, hidden), [onShelf, status, asked, view.kind, left, hidden]);
  const keys = useMemo(() => items.map(keyOf), [items]);
  const byKey = useMemo(() => new Map(items.map((i) => [keyOf(i), i])), [items]);

  const { sel, setSel } = usePicking(keys, showsDetails, was?.sel);
  const picked = sel.picked.flatMap((k) => byKey.get(k) ?? []);
  const pickedSet = useMemo(() => new Set(sel.picked), [sel.picked]);

  // With the pane there, it has the buttons for several titles.
  const bar = picked.length > 1 && !showsDetails;

  const grid = gridColumns(width - EDGE * 2, posterSize);
  const isGrid = layout === 'grid';
  const columns = isGrid ? grid.columns : 1;
  const rowHeight = isGrid ? gridRow(grid.poster) : ROW_HEIGHT[rows];
  const lines = useMemo(() => (isGrid ? Array.from({ length: Math.ceil(items.length / columns) }, (_, i) => items.slice(i * columns, (i + 1) * columns)) : items.map((i) => [i])), [items, columns, isGrid]);

  const top = isGrid ? GRID_TOP : LIST_TOP;
  const { list, y, reveal, onScroll, onLayout } = useReveal<LibraryItem[]>(keys, { columns, rowHeight, top, from: was?.y });
  const leave = useRef({ view: asked, sel });
  leave.current = { view: asked, sel };
  useEffect(() => () => void kept.set(status, { ...leave.current, y: y.current }), [status]);

  const { box, take } = useListBox(true);

  // ── What a title can be asked ──
  const now = useRef({ byKey, entries, sel, keys });
  now.current = { byKey, entries, sel, keys };
  const on = useMemo<TitleHandlers>(() => {
    const get = (k: string) => now.current.byKey.get(k)!;
    return {
      click: (k, e) => {
        const mod = { shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey };
        if (e.detail === 2 && !mod.shift && !mod.ctrl) return titleActions.open(get(k));
        setSel((s, all) => click(s, all, k, mod));
      },
      menu: (k, at) => {
        // On a picked title the menu is for all that's picked; on another, for that one.
        const mine = now.current.sel.picked.includes(k) ? now.current.sel.picked : [k];
        if (mine[0] === k && mine.length === 1) setSel(() => one(k));
        const titles = mine.map(get);
        openMenu(titleMenu(titles, now.current.entries.get(k), HAS), at, (id) => pickTitle(id, titles));
      },
      play: (k) => void titleActions.play(get(k)),
      watched: (k) => void titleActions.watched([get(k)]),
      tonight: (k) => void titleActions.tonight([get(k)]),
    };
  }, [setSel]);
  const check = useCallback((k: string) => setSel((s, all) => click(s, all, k, { shift: false, ctrl: true })), [setSel]);

  const here = usePathname() === '/library';
  useKeys('shelf', here, (c: Command, extend) => {
    const focused = sel.focus ? byKey.get(sel.focus) : undefined;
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
        return focused && picked.length <= 1 ? titleActions.open(focused) : false;
      case 'openWindow':
        return focused && picked.length <= 1 ? titleActions.window(focused) : false;
      case 'play':
        return focused && picked.length <= 1 ? void titleActions.play(focused) : undefined;
      case 'tonight':
        return picked.length ? void titleActions.tonight(picked) : false;
      case 'watched':
        return picked.length ? void titleActions.watched(picked) : false;
      case 'remove':
        return picked.length ? titleActions.remove(picked) : false;
      case 'copy':
        // Words picked on the page are copied as anywhere else.
        return picked.length && !window.getSelection()?.toString() ? void titleActions.copyLink(picked) : false;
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
  const stopFinding = () => {
    setFinding(false);
    setView((v) => ({ ...v, text: '' }));
    take();
  };

  const loading = !library.data && library.isLoading;
  const listLabel = `${STATUS_LABEL[status]}, ${items.length}`;
  return (
    <View style={[styles.screen, { backgroundColor: t.c.surface1 }]}>
      <View style={styles.main}>
        <Toolbar status={status} count={onShelf.length} view={view} setView={setView} kinds={kinds} onShelf={onShelf} width={width} finding={finding} setFinding={setFinding} stopFinding={stopFinding} toShelf={take} canShowDetails={isGrid && !details && win.width >= NARROW} />
        {!isGrid && items.length ? (
          <ListHead width={width} view={view} all={picked.length === items.length} some={picked.length > 1} onSort={(k) => setView((v) => sortBy(v, k))} onAll={() => setSel((s, k) => (s.picked.length === k.length ? NOTHING : all(k)))} />
        ) : null}
        <View
          ref={box}
          style={styles.list}
          onLayout={onLayout}
          {...web({ role: 'listbox', tabIndex: 0, 'aria-label': listLabel, 'aria-multiselectable': true, 'aria-activedescendant': sel.focus ? `title-${sel.focus}` : undefined, 'aria-busy': loading })}
        >
          {loading ? (
            <Loading grid={isGrid ? grid : null} rowHeight={rowHeight} />
          ) : !library.data && library.isError ? (
            <Failed what="your library" error={library.error} onRetry={() => void library.refetch()} />
          ) : !items.length ? (
            <Nothing status={status} filtered={onShelf.length > 0} onClear={() => setView((v) => ({ ...v, kind: 'all', genre: null, year: null, minRating: null, text: '' }))} />
          ) : (
            <FlatList
              ref={list}
              key={isGrid ? 'grid' : 'list'}
              data={lines}
              keyExtractor={(l) => keyOf(l[0])}
              getItemLayout={(_, index) => ({ length: rowHeight, offset: top + rowHeight * index, index })}
              onScroll={onScroll}
              scrollEventThrottle={16}
              initialNumToRender={Math.ceil((win.height + y.current) / rowHeight) + 1}
              windowSize={5}
              contentContainerStyle={{ paddingTop: top, paddingBottom: isGrid && !bar ? 0 : 80 }}
              extraData={pickedSet}
              // Not a stop for Tab of its own: the shelf around it is.
              {...web({ tabIndex: -1 })}
              renderItem={({ item: line }) =>
                isGrid ? (
                  <View style={[styles.row, { gap: grid.gap, height: rowHeight }]}>
                    {line.map((i) => (
                      <PosterCard key={keyOf(i)} id={keyOf(i)} item={i} entry={entries.get(keyOf(i))} picked={pickedSet.has(keyOf(i))} on={on} width={grid.poster} />
                    ))}
                  </View>
                ) : (
                  <ListRow id={keyOf(line[0])} item={line[0]} entry={entries.get(keyOf(line[0]))} picked={pickedSet.has(keyOf(line[0]))} on={on} onCheck={check} width={width} height={rowHeight} />
                )
              }
            />
          )}
        </View>
        {bar ? <BulkBar items={picked} onClear={() => setSel(() => NOTHING)} /> : null}
      </View>
      {showsDetails ? <Details items={picked} entry={picked.length === 1 ? entries.get(keyOf(picked[0])) : undefined} /> : null}
    </View>
  );
}

interface ToolbarProps {
  status: Status;
  count: number;
  view: ShelfView;
  setView: (to: (v: ShelfView) => ShelfView) => void;
  kinds: Kind[];
  onShelf: LibraryItem[];
  width: number;
  finding: boolean;
  setFinding: (on: boolean) => void;
  stopFinding: () => void;
  toShelf: () => void;
  canShowDetails: boolean;
}

function Toolbar({ status, count, view, setView, kinds, onShelf, width, finding, setFinding, stopFinding, toShelf, canShowDetails }: ToolbarProps) {
  const { view: layout } = useDesktopSettings();
  const inSidebar = useShell().side === 'sidebar';
  const counts = useCounts();
  const tight = width < TIGHT;
  const showKinds = kinds.length > 2 && !tight && !finding;
  const filters = [view.genre, view.year, view.minRating, !showKinds && view.kind !== 'all' ? view.kind : null].filter(Boolean).length;

  const filterMenu = (): MenuItem[] => {
    const pick = (what: string, now: string | number | null, options: { value: string | number; label: string }[]): MenuItem[] => [
      { id: `${what}:`, label: 'Any', checked: now === null },
      ...options.map((o) => ({ id: `${what}:${o.value}`, label: o.label, checked: now === o.value })),
    ];
    const line = (what: string, label: string, now: string | null, sub: MenuItem[]): MenuItem => ({ id: what, label: now ? `${label}: ${now}` : label, sub });
    const menu: MenuItem[] = [
      line('genre', 'Genre', view.genre, pick('genre', view.genre, genresOn(onShelf).map((g) => ({ value: g, label: g })))),
      line('year', 'Year', view.year ? String(view.year) : null, pick('year', view.year, yearsOn(onShelf).map((y) => ({ value: y, label: String(y) })))),
      line('rating', 'Your rating', view.minRating ? `${view.minRating / 2} and up` : null, pick('rating', view.minRating, [10, 8, 6, 4, 2].map((r) => ({ value: r, label: r === 10 ? '5 stars' : `${r / 2} and up` })))),
      { id: 'find', label: 'Find on this shelf', icon: 'search', keys: 'Ctrl F', line: true },
    ];
    if (!showKinds && kinds.length > 2) menu.unshift(line('kind', 'Kind', view.kind === 'all' ? null : KIND_LABEL[view.kind], kinds.map((k) => ({ id: `kind:${k}`, label: KIND_LABEL[k], checked: view.kind === k }))));
    if (filters) menu.push({ id: 'clear', label: 'Show everything', icon: 'x', line: true });
    return menu;
  };
  const pickFilter = (id: string) => {
    if (id === 'find') return setFinding(true);
    if (id === 'clear') return setView((v) => ({ ...v, kind: 'all', genre: null, year: null, minRating: null }));
    const what = id.slice(0, id.indexOf(':'));
    const value = id.slice(id.indexOf(':') + 1);
    setView((v) => (what === 'kind' ? { ...v, kind: value as Kind } : what === 'genre' ? { ...v, genre: value || null } : what === 'year' ? { ...v, year: Number(value) || null } : { ...v, minRating: Number(value) || null }));
  };

  // Only shows being watched have a known number left.
  const sorts = SORTS.filter((s) => s.key !== 'left' || status === 'watching');
  const sortMenu = (): MenuItem[] => [...sorts.map((s) => ({ id: s.key as string, label: s.label, checked: view.sort === s.key })), { id: 'turn', label: 'The other way round', line: true, icon: 'arrow-up-down' }];
  const pickSort = (id: string) => setView((v) => (id === 'turn' ? { ...v, desc: !v.desc } : v.sort === id ? v : sortBy(v, id as SortKey)));
  const sortName = SORTS.find((s) => s.key === view.sort)!.label;

  const shelves = PAGES.filter((p) => p.group === 'watch');
  return (
    <View style={styles.toolbar}>
      {inSidebar ? (
        <T s="t18" w="600" accessibilityRole="header" numberOfLines={1}>
          {STATUS_LABEL[status]}
        </T>
      ) : (
        // No sidebar: the title leads to the other shelves.
        <ShelfMenu label={STATUS_LABEL[status]} items={() => shelves.map((p) => ({ id: p.href, label: p.label, icon: p.icon, keys: counts[p.id] ? String(counts[p.id]) : '', checked: p.id === `watch:${status}` }))} />
      )}
      <T c={3} style={styles.count}>
        {count || ''}
      </T>
      <View style={styles.grow} />
      {finding ? (
        <FindBox value={view.text} onChange={(text) => setView((v) => ({ ...v, text }))} onStop={stopFinding} onDone={toShelf} />
      ) : null}
      {showKinds ? <Segmented label="Kind" value={view.kind} options={kinds.map((k) => ({ value: k, label: KIND_LABEL[k] }))} onChange={(kind) => setView((v) => ({ ...v, kind }))} /> : null}
      <Button label={filters ? `Filter, ${filters} on` : 'Filter'} iconOnly={tight} icon="sliders-horizontal" kind="quiet" on={filters > 0} menu={filterMenu} menuWidth={230} onPick={pickFilter} />
      <Button label={sortName} iconOnly={tight} icon={tight ? 'arrow-up-down' : undefined} kind="quiet" menu={sortMenu} onPick={pickSort} />
      <Segmented
        label="Show as"
        value={layout}
        options={[
          { value: 'grid', label: 'Posters', icon: 'layout-grid' },
          { value: 'list', label: 'List', icon: 'list' },
        ]}
        onChange={(v) => setDesktopSettings({ view: v })}
      />
      {canShowDetails ? <Button label="Show details" iconOnly icon="panel-right" kind="quiet" onPress={() => setDesktopSettings({ details: true })} /> : null}
    </View>
  );
}

export function FindBox({ value, onChange, onStop, onDone }: { value: string; onChange: (text: string) => void; onStop: () => void; onDone: () => void }) {
  const t = useTheme();
  return (
    <View style={[styles.find, { backgroundColor: t.c.surface2 }]}>
      <TextInput
        autoFocus
        value={value}
        onChangeText={onChange}
        placeholder="Find on this shelf"
        placeholderTextColor={desk.text3}
        accessibilityLabel="Find on this shelf"
        style={[desk.type.t13, styles.input, { color: t.c.text, fontFamily: INTER['400'] }]}
        onKeyPress={(e) => e.nativeEvent.key === 'Escape' && onStop()}
        onSubmitEditing={onDone}
      />
      <Button label="Stop finding" iconOnly icon="x" kind="quiet" onPress={onStop} />
    </View>
  );
}

export function ShelfMenu({ label, items }: { label: string; items: () => MenuItem[] }) {
  return <Button label={label} kind="title" menu={items} menuWidth={220} onPick={go.to} style={styles.shelfMenu} />;
}

function Nothing({ status, filtered, onClear }: { status: Status; filtered: boolean; onClear: () => void }) {
  if (filtered) return <Empty text="Nothing on this shelf matches." action={{ label: 'Show everything', onPress: onClear }} />;
  if (status === 'watching' || status === 'plan_to_watch') return <Empty text="Nothing here yet. Add titles from Discover, or press Ctrl K." action={{ label: 'Open Discover', onPress: () => go.to('/find') }} />;
  return <Empty text="Nothing here." />;
}

function Loading({ grid, rowHeight }: { grid: { columns: number; gap: number; poster: number } | null; rowHeight: number }) {
  return (
    <View style={grid ? styles.loadingGrid : styles.loadingList}>
      {Array.from({ length: grid ? 3 : 10 }, (_, r) =>
        grid ? (
          <View key={r} style={[styles.loadingRow, { gap: grid.gap, height: rowHeight }]}>
            {Array.from({ length: grid.columns }, (_, c) => (
              <View key={c} style={styles.loadingCard}>
                <Skeleton width={grid.poster} height={rowHeight - CARD_WORDS - 23} />
                <Skeleton width={grid.poster * 0.8} height={12} radius="key" />
              </View>
            ))}
          </View>
        ) : (
          <Skeleton key={r} width="100%" height={rowHeight - 8} radius="row" />
        )
      )}
      <View style={styles.slow}>
        <StillLoading />
      </View>
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, flexDirection: 'row' },
  main: { flex: 1, minWidth: 0 },
  toolbar: { height: 54, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: EDGE, paddingRight: EDGE, borderBottomWidth: 1, borderColor: desk.line },
  count: { marginLeft: 4, marginTop: 3 },
  grow: { flex: 1 },
  shelfMenu: { marginLeft: -12 },
  find: { height: 30, width: 220, flexDirection: 'row', alignItems: 'center', borderRadius: desk.radius.box, borderWidth: 1, borderColor: desk.line, paddingLeft: 10 },
  input: { flex: 1, minWidth: 0, height: 28, ...web({ outlineStyle: 'none' }) },
  list: { flex: 1, ...web({ outlineStyle: 'none' }) },
  row: { flexDirection: 'row', paddingLeft: EDGE },
  loadingGrid: { paddingTop: GRID_TOP, paddingLeft: EDGE, overflow: 'hidden' },
  loadingList: { paddingTop: LIST_TOP, paddingHorizontal: 12, gap: 8, overflow: 'hidden' },
  loadingRow: { flexDirection: 'row' },
  loadingCard: { gap: 10 },
  slow: { position: 'absolute', left: EDGE, bottom: 16 },
});
