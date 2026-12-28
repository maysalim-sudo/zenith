import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSearch } from '@zenith/api/data/catalog';
import { useLibrary, useUpNext } from '@zenith/api/data/library';
import { itemKey, poster, STATUS_LABEL } from '@zenith/api/lib/format';
import { useIsOffline } from '@zenith/api/lib/network';
import type { CatalogItem, LibraryItem, UpNextEntry } from '@zenith/api/lib/types';
import { useSession } from '@zenith/api/store/session';
import { isFilmUpNext, upNextRows } from '@/home/upNext';
import { useSiteImage } from '@/read/features/titles/useSiteImage';
import { canShow } from '@/read/sources/safety';
import { DEFAULT_QUERY } from '@/read/sources/filters';
import { enabledSites, siteOf } from '@/read/sources/sites';
import type { TitleRef } from '@/read/sources/types';
import { SHELVES, useLibrary as useMangaLibrary, type SavedTitle } from '@/read/store/library';
import { useProgress } from '@/read/store/progress';
import { useReadingSettings } from '@/read/store/settings';
import { usePendingRemovals } from '@/store/pendingRemoval';
import { useSearchPrefs } from '@/store/searchPrefs';
import { showSnack } from '@/store/snack';
import { UndoBar } from '@/ui/kit/UndoBar';
import { INTER, useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { openTitle } from '@/watch/nav';
import { useKeyLayer } from '../keys/useKeys';
import { pickTitle, titleActions } from '../library/titleActions';
import { cardLine, epName } from '../library/view';
import { addFound, forgetFound } from '../discover/found';
import { HOME, mangaHref, toHref } from '../discover/model';
import { HAS, titleMenu, withoutKeys, type MenuItem } from '../menu/items';
import { openMenu } from '../menu/store';
import { Icon } from '../parts/Icon';
import type { DeskIcon } from '../parts/icons';
import { Key } from '../parts/Key';
import { T } from '../parts/T';
import { element, web } from '../parts/web';
import { getDesktopSettings, setDesktopSettings } from '../settings/store';
import { openSettings, openSignIn, syncNow } from '../shell/account';
import { go } from '../shell/go';
import { PAGES } from '../shell/pages';
import { canPlan } from '../tonight/model';
import { useTonight } from '../tonight/store';
import { commandsFor, nothingTyped, type Command } from './commands';
import { bestFirst, rank } from './rank';
import { closePalette, usePalette, type PaletteMode } from './store';

const WIDTH = 640;
const TOP = 96;
const HEAD = 58;
const FOOT = 42;
const LIST = 506;
const WAIT = 250;

/** One line of the list. */
interface Line {
  id: string;
  label: string;
  line?: string;
  icon?: DeskIcon;
  art?: ReactNode;
  /** At the right: what Enter does, or what already is. */
  right?: string;
  keys?: string;
  /** What Enter does, for the foot. */
  verb: string;
  /** A second thing to click, at the right. */
  extra?: { label: string; run: () => void };
  /** Done: Enter does nothing more. */
  done?: boolean;
  run: () => void;
  /** Tab: everything else that can be done with it. */
  menu?: { items: () => MenuItem[]; pick: (id: string) => void };
}
interface Group {
  title: string;
  lines: Line[];
}

/** Search and commands, over any page. */
export function PaletteHost({ pathname }: { pathname: string }) {
  const mode = usePalette();
  // Going somewhere (the mouse's Back button too) closes it.
  useEffect(() => closePalette, [pathname]);
  return mode ? <Palette key={mode} mode={mode} /> : null;
}

const LEAVES = ['play', 'open'];

function runCommand(id: string) {
  closePalette();
  const [what, ...rest] = id.split(':');
  const value = rest.join(':');
  switch (what) {
    case 'page':
      return go.to(PAGES.find((p) => p.id === value)!.href);
    case 'setting':
      return openSettings(value);
    case 'settings':
      return openSettings();
    case 'sidebar':
      return setDesktopSettings({ sidebar: !getDesktopSettings().sidebar });
    case 'signIn':
      return openSignIn();
    case 'sync':
      return void syncNow();
  }
}

/** The page's own message bar; while this window is open the window shows it, above its shade. */
export function PageUndoBar({ bottomOffset }: { bottomOffset: number }) {
  return usePalette() ? null : <UndoBar bottomOffset={bottomOffset} />;
}

function useLater(value: string, ms: number) {
  const [later, setLater] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setLater(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return later;
}

function Palette({ mode }: { mode: PaletteMode }) {
  const t = useTheme();
  const win = useWindowDimensions();
  const adding = mode === 'add';
  const [query, setQuery] = useState('');
  const words = query.trim();

  const { data: library } = useLibrary();
  const { data: upNext } = useUpNext();
  const planned = useTonight();
  const hidden = usePendingRemovals();
  const manga = useMangaLibrary();
  const progress = useProgress();
  const { sources, adultTitles } = useReadingSettings();
  const { recent, remember } = useSearchPrefs();
  const user = useSession((s) => !!s.user);
  const offline = useIsOffline();
  const later = useLater(words, WAIT).trim();
  const search = useSearch(offline ? '' : later, 'multi');
  /** Added from here: the line stays where it is and says so. */
  const [added, setAdded] = useState<ReadonlyMap<string, 'busy' | LibraryItem>>(new Map());

  const entries = useMemo(() => new Map([...(upNext?.watching ?? []), ...(upNext?.waiting ?? [])].map((e) => [e.show.tmdbId, e])), [upNext]);
  const commands = useMemo(() => commandsFor({ user, privacy: !!process.env.EXPO_PUBLIC_PRIVACY_URL }), [user]);

  // ── Lines ──
  const inPlan = (i: { mediaType: string; tmdbId: number }) => planned.some((p) => p.mediaType === i.mediaType && p.tmdbId === i.tmdbId);

  const titleLine = (item: LibraryItem): Line => {
    const entry = item.mediaType === 'tv' ? entries.get(item.tmdbId) : undefined;
    const next = entry?.next?.aired ? entry.next : null;
    const plays = item.mediaType === 'movie' ? !item.isWatched : !!next;
    const there = adding && inPlan(item);
    const can = canPlan(item);
    const about = next ? `${epName(next)} is next` : cardLine(item, entry);
    return {
      id: itemKey(item.mediaType, item.tmdbId),
      label: item.showName,
      line: `${item.mediaType === 'movie' && item.isWatched ? 'Watched' : STATUS_LABEL[item.status]}${about === STATUS_LABEL[item.status] ? '' : ` · ${about}`}`,
      art: <Art uri={poster(item.posterPath, 'w185')} />,
      right: adding ? (there ? 'In Tonight' : can ? 'Add to Tonight' : 'Nothing new to watch') : plays ? 'Play' : 'Open',
      verb: adding ? 'Add to Tonight' : plays ? 'Play' : 'Open',
      done: adding && (there || !can),
      run: () => {
        if (adding) return void titleActions.tonight([item]);
        closePalette();
        return plays ? void titleActions.play(item) : titleActions.open(item);
      },
      menu: {
        items: () => withoutKeys(titleMenu([item], entry, HAS)),
        pick: (id) => {
          if (LEAVES.includes(id)) closePalette();
          pickTitle(id, [item]);
        },
      },
    };
  };

  const mangaLine = (m: SavedTitle): Line => {
    const at = progress[m.url]?.chapterName.replace(/^chapter\s+/i, 'Ch. ');
    return {
      id: `manga:${m.url}`,
      label: m.name,
      line: [SHELVES.find((s) => s.id === m.shelf)!.label, at].filter(Boolean).join(' · '),
      art: <MangaArt title={m} />,
      right: 'Open',
      verb: 'Open',
      run: () => {
        closePalette();
        router.push({ pathname: '/manga/title/[source]/[url]', params: { source: m.source, url: m.url } });
      },
    };
  };

  const commandLine = (c: Command): Line => ({ id: c.id, label: c.label, line: c.line, icon: c.icon, keys: c.keys, verb: 'Open', run: () => runCommand(c.id) });

  const foundLine = (i: CatalogItem): Line => {
    const id = itemKey(i.mediaType, i.tmdbId);
    const state = added.get(id);
    const own = typeof state === 'object' ? state : null;
    const mark = (v?: 'busy' | LibraryItem) =>
      setAdded((m) => {
        const n = new Map(m);
        if (v) n.set(id, v);
        else n.delete(id);
        return n;
      });
    const add = async (then: (item: LibraryItem, forget?: () => Promise<void>) => void) => {
      if (state) return own ? then(own) : undefined;
      mark('busy');
      const item = await addFound(i, i.mediaType === 'movie' ? 'plan_to_watch' : 'watching');
      mark(item ?? undefined);
      // As in Search: a show goes to Up next, a film to the watchlist.
      if (item) then(item, async () => void ((await forgetFound(item)) && mark()));
    };
    const plan = () => void add((item, forget) => void titleActions.tonight([item], forget));
    const keep = () => void add((item, forget) => showSnack({ message: `Added ${item.showName} to your library`, undo: forget && (() => void forget()) }));
    const there = own !== null && inPlan(i);
    return {
      id,
      label: i.title,
      line: [i.isAnime ? 'Anime' : i.mediaType === 'movie' ? 'Movie' : 'Show', i.year].filter(Boolean).join(' · '),
      art: <Art uri={poster(i.posterPath, 'w185')} />,
      right: state === 'busy' ? 'Adding…' : adding ? (there ? 'In Tonight' : 'Add to Tonight') : own ? 'In your library' : undefined,
      extra: !adding && !state ? { label: 'Add to library', run: keep } : undefined,
      verb: adding ? 'Add to Tonight' : 'Open',
      done: adding && (there || state === 'busy'),
      run: () => {
        if (adding) return plan();
        closePalette();
        openTitle(i.mediaType, i.tmdbId);
      },
      menu: {
        items: () => [
          { id: 'open', label: 'Open', icon: 'rectangle-horizontal' },
          { id: 'library', label: own ? 'In your library' : 'Add to library', icon: own ? 'check' : 'bookmark', disabled: !!state },
          { id: 'tonight', label: 'Add to Tonight', icon: 'plus', disabled: there },
        ],
        pick: (pick) => {
          if (pick === 'library') return keep();
          if (pick === 'tonight') return plan();
          closePalette();
          openTitle(i.mediaType, i.tmdbId);
        },
      },
    };
  };

  // ── Groups ──
  const mine = useMemo(() => (library ?? []).filter((i) => { const k = itemKey(i.mediaType, i.tmdbId); return !hidden.has(k) && !added.has(k); }), [library, hidden, added]);
  const matches = useMemo(() => {
    const titles = mine.map((item) => ({ label: item.showName, item, manga: null as SavedTitle | null }));
    // What's blocked or switched off isn't found here either.
    const read = adding ? [] : manga.filter((m) => canShow(m, adultTitles)).map((m) => ({ label: m.name, item: null as LibraryItem | null, manga: m as SavedTitle | null }));
    return rank(words, [...titles, ...read], adding ? 8 : 5);
  }, [mine, manga, adultTitles, adding, words]);
  const owned = useMemo(() => new Set(mine.map((i) => itemKey(i.mediaType, i.tmdbId))), [mine]);
  const found = useMemo(() => {
    const seen = new Set<string>();
    const results = (search.data?.pages[0]?.results ?? []).filter((r) => {
      const k = itemKey(r.mediaType, r.tmdbId);
      return !owned.has(k) && !seen.has(k) && !!seen.add(k);
    });
    return bestFirst(later, results.map((item) => ({ label: item.title, item }))).map((r) => r.item);
  }, [search.data, owned, later]);

  const groups: Group[] = [];
  const group = (title: string, lines: Line[]) => lines.length && groups.push({ title, lines });
  if (!words) {
    if (adding) {
      const ready = upNextRows(upNext?.watching ?? [], mine.filter(isFilmUpNext), 'all', 'recent', 'tv').filter((r) => !hidden.has(itemKey(r.item.mediaType, r.item.tmdbId)));
      group('Up next', ready.slice(0, 8).map((r) => titleLine(r.item)));
    } else {
      const { recent: last, pages } = nothingTyped(recent);
      group('Last searches', last.map((r) => ({ id: `recent:${r}`, label: r, icon: 'history', verb: 'Search', run: () => type(r) })));
      group('Go to', pages.map(commandLine));
    }
  } else {
    group('In your library', matches.map((m) => (m.item ? titleLine(m.item) : mangaLine(m.manga!))));
    if (!adding) {
      const top = matches[0]?.item;
      const entry = top ? entries.get(top.tmdbId) : undefined;
      const can = top ? titleMenu([top], top.mediaType === 'tv' ? entry : undefined, HAS).filter((i) => i.id === 'watched' || i.id === 'tonight') : [];
      const things = can.reverse().map((i): Line => ({
        id: `do:${i.id}`,
        label: i.id === 'tonight' ? `Add ${top!.showName} to Tonight` : `Mark ${top!.showName}${top!.mediaType === 'tv' && entry?.next?.aired ? ` ${epName(entry.next)}` : ''} watched`,
        icon: i.icon,
        verb: i.id === 'tonight' ? 'Add' : 'Mark watched',
        run: () => {
          closePalette();
          pickTitle(i.id, [top!]);
        },
      }));
      group('Do', [...things, ...rank(words, commands, 4).map(commandLine)]);
    }
    if (!offline) {
      const more = found.slice(0, adding ? 8 : 3).map(foundLine);
      if (!adding) {
        const sites = enabledSites(sources, adultTitles).length;
        const leave = (href: string) => () => {
          remember(words);
          closePalette();
          go.to(href);
        };
        more.push(
          { id: 'manga', label: `Search manga for “${words}”`, icon: 'book-open', right: `${sites} ${sites === 1 ? 'source' : 'sources'}`, verb: 'Search', run: leave(mangaHref({ ...DEFAULT_QUERY, text: words }, DEFAULT_QUERY.sites)) },
          { id: 'all', label: 'See all results', icon: 'search', verb: 'Open', run: leave(toHref({ ...HOME, kind: 'all', words })) }
        );
      }
      group('Everything else', more);
    }
  }
  const lines = groups.flatMap((g) => g.lines);
  const waiting = !!words && !offline && (words !== later || search.isFetching);
  const failed = !!words && !offline && !waiting && search.isError;

  // ── The picked line: the first that isn't done, until the arrows or the mouse pick another; then that one, wherever it goes. ──
  const [picked, setPicked] = useState<string | null>(null);
  const at = lines.findIndex((l) => l.id === picked);
  // The first one Enter does something with.
  const index = at >= 0 ? at : Math.max(0, lines.findIndex((l) => !l.done));
  const line = lines[index] as Line | undefined;
  const type = (text: string) => {
    setQuery(text);
    setPicked(null);
    element(scroller.current)?.scrollTo({ top: 0 });
  };

  // Lines that appear under a resting mouse aren't picked by it: only a mouse that moved picks.
  const mouse = useRef<{ x: number; y: number } | null>(null);
  const moved = (e: MouseEvent) => {
    const last = mouse.current;
    mouse.current = { x: e.screenX, y: e.screenY };
    return last !== null && (last.x !== e.screenX || last.y !== e.screenY);
  };

  const panel = useRef<ComponentRef<typeof View>>(null);
  const scroller = useRef<ComponentRef<typeof View>>(null);
  const reveal = (id: string) => requestAnimationFrame(() => document.getElementById(`palette-${id}`)?.scrollIntoView({ block: 'nearest' }));
  const walk = (to: number) => {
    const next = lines[(to + lines.length) % lines.length];
    if (!next) return;
    setPicked(next.id);
    // The first line's heading comes back into view with it.
    if (next === lines[0]) element(scroller.current)?.scrollTo({ top: 0 });
    else reveal(next.id);
  };
  const run = (l: Line) => {
    if (l.done) return;
    // A search that led somewhere is worth remembering.
    if (words.length > 1 && !l.id.startsWith('recent:') && /^(tv|movie|manga):/.test(l.id)) remember(words);
    // Added to Tonight: this line stays the picked one.
    setPicked(l.id);
    l.run();
  };
  const more = (l: Line) => {
    const r = document.getElementById(`palette-${l.id}`)?.getBoundingClientRect();
    if (l.menu && r) openMenu(l.menu.items(), { x: r.right - 200, y: r.top + 30 }, l.menu.pick);
  };

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    element(panel.current)?.querySelector('input')?.focus({ preventScroll: true });
    return () => before?.isConnected ? before.focus({ preventScroll: true }) : undefined;
  }, []);
  useKeyLayer(true, (e) => {
    // Typing in another alphabet: Enter and the arrows belong to the letters being put together.
    if (e.isComposing) return;
    const took = () => e.preventDefault();
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.code === 'KeyK') return took(), closePalette();
    switch (e.key) {
      case 'Escape':
        return took(), closePalette();
      case 'ArrowDown':
        return took(), walk(index + 1);
      case 'ArrowUp':
        return took(), walk(index - 1);
      case 'PageDown':
        return took(), walk(Math.min(index + 7, lines.length - 1));
      case 'PageUp':
        return took(), walk(Math.max(index - 7, 0));
      case 'Enter':
        took();
        return line && !e.repeat ? run(line) : undefined;
      case 'Tab':
        took();
        return line ? more(line) : undefined;
    }
  });

  const width = Math.min(WIDTH, win.width - 32);
  const top = Math.max(16, Math.min(TOP, win.height * 0.12));
  const note = offline ? 'Offline: showing your library only.' : failed ? 'Couldn’t search beyond your library. Check the connection.' : waiting && !found.length ? 'Searching…' : words && !lines.some((l) => /^(tv|movie|manga):/.test(l.id)) ? 'No titles found.' : null;
  return (
    <View style={styles.over} {...web({ onMouseDown: (e: MouseEvent) => e.target === e.currentTarget && closePalette() })}>
      <View
        ref={panel}
        style={[styles.panel, { width, marginTop: top, maxHeight: win.height - top - 16, backgroundColor: t.c.surface2 }]}
        {...web({
          role: 'dialog',
          'aria-modal': true,
          'aria-label': adding ? 'Add to Tonight' : 'Search and commands',
          // The words keep the keys, wherever you click.
          onMouseDown: (e: MouseEvent) => (e.target as HTMLElement).tagName !== 'INPUT' && e.preventDefault(),
        })}
      >
        <View style={styles.head}>
          <Icon name={adding ? 'plus' : 'search'} size={18} color={t.c.text} />
          <TextInput
            value={query}
            onChangeText={type}
            placeholder={adding ? 'Add a title to Tonight' : 'Search or type a command'}
            placeholderTextColor={desk.text3}
            maxLength={100}
            autoCorrect={false}
            style={[desk.type.t18, styles.input, { color: t.c.text, fontFamily: INTER['500'] }]}
            {...web({ role: 'combobox', 'aria-expanded': true, 'aria-controls': 'palette-list', 'aria-autocomplete': 'list', 'aria-label': adding ? 'Add a title to Tonight' : 'Search or type a command', 'aria-activedescendant': line ? `palette-${line.id}` : undefined, autoComplete: 'off', spellCheck: false })}
          />
          <Key>Esc</Key>
        </View>
        <View ref={scroller} style={styles.list} {...web({ id: 'palette-list', role: 'listbox', 'aria-label': 'Results' })}>
          {groups.map((g) => (
            <View key={g.title} {...web({ role: 'group', 'aria-label': g.title })}>
              <T s="t12" w="600" c={3} style={styles.title}>
                {g.title}
              </T>
              {g.lines.map((l) => (
                <Row key={l.id} l={l} on={l === line} onOver={(e) => moved(e) && l.id !== line?.id && setPicked(l.id)} onRun={() => run(l)} onMore={() => (setPicked(l.id), more(l))} />
              ))}
            </View>
          ))}
          {note ? (
            <T c={2} style={styles.note} accessibilityLiveRegion="polite">
              {note}
            </T>
          ) : null}
        </View>
        <View style={styles.foot}>
          <Hint keys="↑↓" label="Move" />
          {line && !line.done ? <Hint keys="Enter" label={line.verb} /> : null}
          {line?.menu ? <Hint keys="Tab" label="More actions" /> : null}
          {adding && planned.length ? (
            <T s="t12" c={2} style={styles.count}>
              {planned.length} in Tonight
            </T>
          ) : null}
        </View>
      </View>
      <View pointerEvents="box-none" style={styles.messages} {...web({ onMouseDown: (e: MouseEvent) => e.preventDefault() })}>
        <UndoBar />
      </View>
    </View>
  );
}

function Hint({ keys, label }: { keys: string; label: string }) {
  return (
    <View style={styles.hint}>
      <Key>{keys}</Key>
      <T s="t12" c={2}>
        {label}
      </T>
    </View>
  );
}

function Row({ l, on, onOver, onRun, onMore }: { l: Line; on: boolean; onOver: (e: MouseEvent) => void; onRun: () => void; onMore: () => void }) {
  const t = useTheme();
  return (
    <View
      {...web({
        id: `palette-${l.id}`,
        role: 'option',
        'aria-selected': on,
        'aria-label': [l.label, l.line, l.right].filter(Boolean).join(', '),
        onMouseMove: onOver,
        onClick: onRun,
        onContextMenu: (e: MouseEvent) => {
          e.preventDefault();
          onMore();
        },
      })}
      style={[styles.row, on && { backgroundColor: desk.sel }]}
    >
      <View style={styles.lead}>{l.art ?? <Icon name={l.icon!} size={17} color={on ? t.c.text : desk.text2} />}</View>
      <View style={styles.words}>
        <T w="500" numberOfLines={1}>
          {l.label}
        </T>
        {l.line ? (
          <T s="t12" c={2} numberOfLines={1}>
            {l.line}
          </T>
        ) : null}
      </View>
      {l.done ? <Icon name={l.right === 'In Tonight' ? 'check' : 'minus'} size={14} color={desk.text2} /> : null}
      {l.right && (on || l.done || !['Play', 'Open', 'Add to Tonight'].includes(l.right)) ? (
        <T s="t12" c={on && l.right === l.verb && !l.done ? 1 : 2}>
          {l.right}
        </T>
      ) : null}
      {l.keys ? <T s="t12" c={2}>{l.keys}</T> : null}
      {on && !l.done && l.right === l.verb ? <Key>Enter</Key> : null}
      {l.extra ? (
        <View
          {...web({
            role: 'button',
            'aria-label': `${l.extra.label}: ${l.label}`,
            onClick: (e: MouseEvent) => {
              e.stopPropagation();
              l.extra!.run();
            },
          })}
          style={styles.extra}
        >
          <T s="t12" c={2}>
            {l.extra.label}
          </T>
        </View>
      ) : null}
    </View>
  );
}

function Art({ uri }: { uri: string | null }) {
  const t = useTheme();
  return <View style={[styles.art, { backgroundColor: t.c.surface4 }]}>{uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={uri} /> : null}</View>;
}

function MangaArt({ title }: { title: TitleRef }) {
  const t = useTheme();
  const site = siteOf(title.source);
  const picture = useSiteImage(title.cover, `${site.base}/`, !!site.imagesViaApp);
  return (
    <View style={[styles.art, { backgroundColor: t.c.surface4 }]}>
      {picture.source ? <Image source={picture.source} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Icon name="book-open" size={14} color={desk.text3} />}
    </View>
  );
}

const styles = StyleSheet.create({
  over: { position: 'fixed' as 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 90, backgroundColor: desk.scrim, alignItems: 'center' },
  panel: { borderRadius: desk.radius.dialog, borderWidth: 1, borderColor: desk.line, boxShadow: desk.shadow, overflow: 'hidden' },
  head: { height: HEAD, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 20, paddingRight: 20, borderBottomWidth: 1, borderColor: desk.line },
  input: { flex: 1, minWidth: 0, height: HEAD - 2, ...web({ outlineStyle: 'none' }) },
  list: { maxHeight: LIST, flexShrink: 1, overflow: 'auto' as 'scroll', paddingHorizontal: 8, paddingBottom: 8 },
  title: { marginTop: 14, marginBottom: 7, marginLeft: 12 },
  row: { height: 46, marginBottom: 2, borderRadius: desk.radius.box, flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 12, ...web({ cursor: 'default', userSelect: 'none' }) },
  lead: { width: 42, height: 46, alignItems: 'flex-start', justifyContent: 'center', paddingLeft: 13 },
  art: { width: 24, height: 36, borderRadius: 3, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, minWidth: 0 },
  extra: { height: 30, marginRight: -8, paddingHorizontal: 8, borderRadius: desk.radius.poster, justifyContent: 'center', ...web({ cursor: 'pointer' }) },
  note: { paddingHorizontal: 12, paddingVertical: 14 },
  foot: { height: FOOT, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, borderTopWidth: 1, borderColor: desk.line },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  messages: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  count: { marginLeft: 'auto' },
});
