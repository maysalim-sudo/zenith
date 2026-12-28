# Zenith desktop UX Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the stretched phone layout in the Zenith desktop app with the desktop UX Salim approved on 2026-12-26.

**Architecture:** A new folder `apps/zenith/src/desktop/` holds the shell (title bar, sidebar, rail) and one screen per page. The root layout wraps the router's Stack in the shell when `useDesktop()` is true, and each route file hands over to its desktop screen. Rules live in pure `.ts` files tested with `node --test`; data hooks and stores are the ones the phone uses. Rust gains one shared window builder, used for the main window, title windows and picture in picture.

**Tech Stack:** Expo 58 / React Native Web 0.21 / expo-router 58, Tauri 2.13, zustand 5, react-query 5, reanimated, Ionicons. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-26-desktop-ux-design.md`. Pictures: `.claude/mockups/2026-12-26-desktop-ux/screens/`; exact numbers in its `build/*.mjs`.

## Global Constraints

- All paths below are inside `apps/zenith/` unless they start with `docs/` or `packages/`.
- **Commits: only once Salim has said this plan may be committed.** Until then, skip each "Commit" step and leave the work in the folder. Never push. Commit by path, so his other uncommitted files stay out.
- No new packages, no server change, no deployment. Don't reinstall `node_modules` in this folder (it is Linux's). On Windows, run the app from a separate copy.
- The phone doesn't change: `tests/shell.test.ts` and every existing test stay green, unedited except where a task says so.
- Layout: title bar 44, sidebar 232, rail 56 (below 1100 px, or hidden sidebar, or watching), details 340 (hidden below 1100), smallest window 900 × 560.
- Type 26/22/18/16/14/13/12/11. Corners: rows 7, segments 6–8, menus 10, dialogs 14, posters 6.
- Accent only for now, where you are, progress and the selection ring. Main button white with ink `#0B0D0E`.
- Text at least 4.5:1 in all six themes. No raw colours or sizes in `src/desktop/` (`noRawValues` scans it from Task 1).
- Every hover action is also in the right-click menu. Removing has one Undo and no question.
- Lolicon and shotacon stay blocked in every new place that lists manga.
- Test files import with the `.ts` extension; so do pure files that import each other.

A test written with `…` is fully described by its name and the comment beside it.

**Standard check**, run at the end of every task from `apps/zenith`: `npm test` and `npm run typecheck`, both passing. "See it" steps: `npm run desktop`, with `ZENITH_DEV_PATH=<path>`, compared with the named picture at 1440 × 900; save the screenshot to send Salim.

## Review Focus

1. **Arabic keyboard layout:** T, W, Ctrl K must work when the keys print Arabic letters. (Task 5)
2. **Two windows open:** an episode ticked in one must not be undone when the other saves its older copy. (Task 14)
3. **The page fails to load in a window without a system frame:** the person must still be able to move and close it. (Task 2)
4. **An evening past midnight, titles without a length, very short episodes:** the strip and the finish time stay right. (Task 9)
5. **Bulk action where some titles fail:** say which, and Undo only brings back what changed. (Task 6)

## Files

```
src/ui/desktopRule.ts            when the desktop layout is used (pure)
src/ui/theme/desktop.ts          desktop greys, type sizes, corners
src/desktop/
  settings/  model.ts store.ts               poster size, rows, panes, two pages
  shell/     Shell TitleBar Sidebar Rail Foot; visits.ts pages.ts
  keys/      keymap.ts useKeys.ts
  menu/      items.ts place.ts Menu.tsx store.ts
  parts/     Button Segmented PosterCard Table Row Empty Skeleton (desktop sizes)
  library/   view.ts selection.ts bulk.ts useTitleActions.ts ShelfScreen Grid List BulkBar Details
  tonight/   model.ts store.ts TonightScreen Strip UpNext Aside
  palette/   rank.ts commands.ts Palette.tsx
  title/     TitleScreen Seasons Aside
  watching/  model.ts WatchScreen Dock About
  windows/   sync.ts pip.ts
  calendar/  weeks.ts CalendarScreen
  discover/  model.ts DiscoverScreen MangaDiscover
  stats/     model.ts StatsScreen
  read/      view.ts pages.ts ReadShelfScreen MangaDetails MangaTitleScreen ReaderScreen
  settings/  SettingsDialog
src/features/settings/useSettingRows.tsx     rows shared by phone and desktop (moved out of settings.tsx)
src-tauri/src/windows.rs                     the shared window builder, size and place
```

---

# Stage 1: the window

### Task 1: When it's desktop, and how desktop looks

**Files:**
- Create: `src/ui/desktopRule.ts`, `src/ui/theme/desktop.ts`, `src/desktop/settings/model.ts`, `src/desktop/settings/store.ts`
- Modify: `src/ui/desktop.ts`, `tests/noRawValues.test.ts` (add `'desktop'` to `SCAN`)
- Test: `tests/desktop-look.test.ts`, `tests/desktop-settings.test.ts`

**Interfaces — Produces:**
- `isDesktopLayout(o: { web: boolean; app: boolean; width: number }): boolean`; `useDesktop()` keeps its signature. `app` is `'__TAURI_INTERNALS__' in globalThis`.
- `desk: { text2; text3; line; hover; sel; ink; onInk; type; radius }`
- `DesktopSettings { posterSize: number; rows: 'comfortable' | 'compact'; details: boolean; sidebar: boolean; view: 'grid' | 'list'; twoPages: boolean }`, `mergeDesktopSettings(saved: string | null): DesktopSettings`, `ROW_HEIGHT = { comfortable: 47, compact: 36 }`
- `useDesktopSettings()`, `getDesktopSettings()`, `setDesktopSettings(patch)`, `reloadDesktopSettings(): Promise<void>`; storage key `zenith-desktop:settings`

- [x] **Step 1: Write the failing tests**

```ts
test('the desktop app is always desktop; a browser from 900; a phone never', () => {
  assert.equal(isDesktopLayout({ web: true, app: true, width: 480 }), true);
  assert.equal(isDesktopLayout({ web: true, app: false, width: 899 }), false);
  assert.equal(isDesktopLayout({ web: true, app: false, width: 900 }), true);
  assert.equal(isDesktopLayout({ web: false, app: false, width: 1400 }), false);
});
for (const name of THEME_NAMES) test(`${name}: desktop greys are readable`, () => {
  const p = THEMES[name];
  for (const back of [p.page, p.surface1, p.surface2]) for (const ink of [p.text, desk.text2, desk.text3]) assert.ok(contrast(ink, back) >= 4.5);
  assert.ok(contrast(desk.ink, desk.onInk) >= 4.5);
});
test('saved desktop settings are checked', () => {
  assert.deepEqual(mergeDesktopSettings(null), { posterSize: 122, rows: 'comfortable', details: true, sidebar: true, view: 'grid', twoPages: true });
  assert.equal(mergeDesktopSettings('{"posterSize":900}').posterSize, 200);
  assert.equal(mergeDesktopSettings('{"posterSize":"big","rows":"tiny"}').rows, 'comfortable');
  assert.equal(mergeDesktopSettings('not json').posterSize, 122);
});
```

- [x] **Step 2: Run** `node --test tests/desktop-look.test.ts tests/desktop-settings.test.ts`. Expected: FAIL, modules not found.
- [x] **Step 3: Implement.** `text2 #A3A9AA`, `text3 #95989B`, `line #FFFFFF17`, `hover #FFFFFF0D`, `sel #FFFFFF1C`, `ink #0B0D0E` on `onInk #FFFFFF`. Poster size clamps to 100–200. The store follows `src/watch/store/settings.ts`.
- [x] **Step 4: Run** the standard check. Expected: PASS.
- [ ] **Step 5: Commit** "desktop: when the layout is used, its greys and its settings"

### Task 2: Zenith's own window frame

**Files:**
- Create: `src-tauri/src/windows.rs`
- Modify: `src-tauri/src/lib.rs` (setup uses the builder), `src-tauri/capabilities/default.json`, `public/index.html`
- Test: in `windows.rs`; `tests/desktop-window.test.ts`

**Interfaces — Produces:**
- `pub struct Place { x: f64, y: f64, width: f64, height: f64, maximized: bool }` (serde, logical pixels)
- `pub fn fit(place: Option<Place>, screens: &[Screen]) -> Place` with `Screen { x, y, width, height }`
- `pub fn app_window(app: &AppHandle, label: &str, path: &str, frame_script: &str) -> WebviewWindowBuilder`: everything `lib.rs` sets today (frame script, Linux user agent, `on_new_window` Deny, page-load guard, background) plus `.decorations(false)`. The frame script moves to managed state so later windows get it.

- [x] **Step 1: Write the failing tests**

```rust
#[test] fn the_first_start_is_centred()        // fit(None, [0,0,1920,1040]) → 1440×900 at (240, 70)
#[test] fn a_small_screen_gets_a_smaller_window() // fit(None, [0,0,1280,680]) → width 1280, height 680
#[test] fn a_place_on_a_missing_screen_comes_back() // x 3000 with one 1920 screen → centred, same size
#[test] fn never_smaller_than_the_smallest()   // 200×100 → 900×560
```
```ts
test('the window can be moved and closed before the app has started', () => {
  assert.match(html, /data-tauri-drag-region/);
  assert.match(html, /plugin:window\|close/);
});
test('the page may move, size and close its window', () => {
  for (const p of ['minimize', 'toggle-maximize', 'close', 'start-dragging']) assert.ok(caps.permissions.includes(`core:window:allow-${p}`));
});
```

- [x] **Step 2: Run** `cargo test --manifest-path src-tauri/Cargo.toml windows` and the node test. Expected: FAIL.
- [x] **Step 3: Implement.** Save the place to `app_config_dir()/window.json` on close, not on every move. In `index.html` the loading screen gets a 44 px drag strip and a close button (`window.__TAURI_INTERNALS__?.invoke('plugin:window|close', { label: 'main' })`), hidden in a browser, replaced when React mounts. The app's crash screen (`src/lib/boot.ts`'s user) shows the same strip.
- [x] **Step 4: Run** both. Expected: PASS.
- [x] **Step 5: See it.** Resize from every edge, drag, double-click the strip, close and reopen at the same place. Break the bundle on purpose (throw in `_layout.tsx`): the window still moves and closes. Undo that.
- [ ] **Step 6: Commit** "desktop: Zenith's own window frame, and it remembers its place"

### Task 3: Shell, sidebar, back and forward

**Files:**
- Create: `src/desktop/shell/{visits,pages}.ts`, `src/desktop/shell/{Shell,TitleBar,Sidebar,Rail,Foot}.tsx`
- Modify: `src/app/_layout.tsx` (wrap the Stack), `src/app/(tabs)/_layout.tsx` (no bar and no padding on desktop), `src/ui/TabBar.tsx` (remove `Sidebar`, `SIDEBAR_W`, `useSidebar`), `src/app/(tabs)/{library,read}.tsx` (drop `SIDEBAR_W`)
- Test: `tests/desktop-visits.test.ts`, `tests/desktop-pages.test.ts`

**Interfaces — Produces:**
```ts
interface Visit { href: string; over: boolean }          // over: opened on top of the pages (a title, the player)
interface Visits { list: Visit[]; at: number }
type Move = { how: 'back' } | { how: 'navigate' | 'push'; href: string }
record(v: Visits, visit: Visit): Visits
step(v: Visits, by: -1 | 1): { visits: Visits; move: Move } | null
type PageId = 'tonight' | 'calendar' | 'discover' | 'stats' | `watch:${Status}` | `read:${Shelf}`
PAGES: { id: PageId; group: 'top' | 'watch' | 'read'; label: string; icon: string; href: string }[]
activePage(pathname: string, params: Record<string, string>): PageId | null
watchCounts(items: { status: Status }[]): Record<Status, number>
useGo(): { to(href: string): void; back(): void; forward(): void; canBack: boolean; canForward: boolean }
```
Routes: Tonight `/`, Calendar `/upcoming`, Discover `/browse`, Stats `/profile`, Watch `/library?shelf=<status>`, Read `/read?shelf=<shelf>`. On desktop `/watch` goes to `/library?shelf=watching` and `/find` to `/browse`.

- [x] **Step 1: Write the failing tests**

```ts
test('back from a shelf goes to the shelf before it, on the same route', () => {
  let v = record(empty, page('/library?shelf=watching')); v = record(v, page('/library?shelf=paused'));
  assert.deepEqual(step(v, -1)!.move, { how: 'navigate', href: '/library?shelf=watching' });
});
test('back from a title closes it, so the list keeps its place', () => {
  const v = record(record(empty, page('/')), over('/title/tv/1'));
  assert.deepEqual(step(v, -1)!.move, { how: 'back' });
  assert.deepEqual(step(step(v, -1)!.visits, 1)!.move, { how: 'push', href: '/title/tv/1' });
});
test('a screen that goes back by itself moves back here too', () => {
  const v = record(record(record(empty, page('/')), over('/title/tv/1')), page('/'));
  assert.equal(v.at, 0); assert.equal(v.list.length, 2);
});
test('going somewhere new drops what was ahead; a repeat adds nothing; 100 at most', …)
test('every status and every manga shelf has a page, in the order of the picture', …)
test('a title page keeps no page selected', () => assert.equal(activePage('/title/tv/1', {}), null));
```

- [x] **Step 2: Run** both files. Expected: FAIL.
- [x] **Step 3: Implement the two pure files.** `record`: the same href as now adds nothing; equal to the one before moves `at` back; otherwise cut what's ahead and add.
- [x] **Step 4: Run** them. Expected: PASS.
- [x] **Step 5: Build the shell** from picture 02 (numbers in `build/lib.mjs`). `TitleBar` and its empty space use `dataSet={{ tauriDragRegion: '' }}`; the window buttons show only in the app. `Shell` records every pathname + params change, takes the mouse's side buttons (`mouseup`, buttons 3 and 4, default prevented) and prevents the browser's own right-click menu outside text fields. Dialog routes (`settings`, `auth`, `status`, `sort`, `trakt`) aren't recorded. `Foot`: account name or "On this computer"; "Synced just now" from the library query's time, or "Offline, showing what's saved".
- [x] **Step 6: See it.** Today's screens show inside the new shell with nothing doubled or cut off. Watching → Paused → a title → back → back → forward gives the right page each time, and the list keeps its scroll.
- [ ] **Step 7: Commit** "desktop: title bar, sidebar with shelves and counts, rail, back and forward"

---

## Stage 1 as built (2026-12-26, not committed)

- The window's place is saved in real screen pixels, not logical ones, so two screens with different scaling don't mix it up.
- `app_window(app, label, path)` takes the frame script from managed state (`FrameScript`) instead of a parameter.
- Discover is `/find` on desktop, not `/browse`: it has to be a tab to keep its place. `/find` shows today's Browse there; search is in the title bar. `/browse` still opens on top of it.
- `(tabs)/_layout.tsx`: `href: null` also closes the address in this Expo version, so on desktop Library and Upcoming don't get it.
- `Visits` also keeps `open` (what is really on top of what), so Back only closes a screen when the right one is underneath; `record` takes the number of open screens.
- `hrefOf(segments, params)` builds addresses from the route's parts, because the router's own path loses a manga site's encoding.
- Screens measure `usePane()` (src/ui/usePane.ts), not the window.
- While the sidebar is hidden, Library and Read show their old shelf chips: the title menu of picture 13 comes with stage 2.
- The desktop's Library has no "All" chip: every shelf is its own page, as designed.
- The shortcuts Ctrl K, Ctrl , Ctrl B, Ctrl 1–4, Alt ← → and Esc already work; Ctrl K opens today's search until stage 6.
- Not checked: Linux (the same checks on the Linux side), and the signed-in foot with a real account.

# Stage 2: the shelves

### Task 4: What's on a shelf, in which order

**Files:** Create `src/desktop/library/view.ts`; Test `tests/desktop-view.test.ts`

**Interfaces — Produces:**
```ts
type Kind = 'all' | 'tv' | 'movie' | 'anime'
type SortKey = 'watched' | 'added' | 'title' | 'kind' | 'length' | 'year' | 'rating' | 'genre' | 'left'
interface ShelfView { kind: Kind; genre: string | null; year: number | null; minRating: number | null; sort: SortKey; desc: boolean }
shelfItems(items: LibraryItem[], shelf: Status, view: ShelfView, left: Map<string, number>, hidden: Set<string>): LibraryItem[]
sortBy(view: ShelfView, key: SortKey): ShelfView
cardLine(item: LibraryItem, entry: UpNextEntry | undefined): string
minutesLeft(entry: UpNextEntry): number | null
clock(minutes: number): string
```

- [x] **Step 1: Write the failing tests**

```ts
test('anime is its own kind: not in Shows, in All', …)
test('titles without a value come last, both ways up', …)                  // year null, desc true and false
test('titles sort as people read them', …)                                  // 'Silo 2' < 'Silo 10'; 'élite' next to 'Elite'
test('the same column again turns it round; a new column starts its usual way', () => {
  assert.equal(sortBy({ ...v, sort: 'title', desc: false }, 'title').desc, true);
  assert.equal(sortBy({ ...v, sort: 'title', desc: true }, 'year').desc, true);   // newest first
  assert.equal(sortBy({ ...v, sort: 'year', desc: true }, 'title').desc, false);  // A first
});
test('what a card says', …)  // 'S2 E7 · 4 left' · 'Up to date' · 'Next: Fri' · '2023' for a film
test('clock', () => assert.deepEqual([45, 60, 222].map(clock), ['45 min', '1 h', '3 h 42 min']));
test('a title being removed is already gone from the shelf', …)
```

- [x] **Step 2: Run** it. Expected: FAIL. **Step 3: Implement** with `Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })`. **Step 4: Run** it. Expected: PASS.
- [ ] **Step 5: Commit** "desktop: shelf filters and sorts"

### Task 5: Selecting, and keys

**Files:** Create `src/desktop/library/selection.ts`, `src/desktop/keys/{keymap,useKeys}.ts`; Test `tests/desktop-selection.test.ts`, `tests/desktop-keymap.test.ts`

**Interfaces — Produces:**
```ts
interface Selection { picked: string[]; focus: string | null; anchor: string | null }
click(s: Selection, keys: string[], key: string, mod: { shift: boolean; ctrl: boolean }): Selection
move(s: Selection, keys: string[], dir: 'left' | 'right' | 'up' | 'down' | 'home' | 'end', columns: number, shift: boolean): Selection
all(keys: string[]): Selection
keep(s: Selection, keys: string[]): Selection
type Scope = 'app' | 'shelf' | 'tonight' | 'reader'
type Command = 'palette' | 'settings' | 'sidebar' | 'back' | 'forward' | 'page1' | 'page2' | 'page3' | 'page4' | 'close'
  | 'left' | 'right' | 'up' | 'down' | 'home' | 'end' | 'all' | 'open' | 'openWindow' | 'play' | 'tonight' | 'watched' | 'copy' | 'remove' | 'menu'
  | 'earlier' | 'later' | 'prevChapter' | 'nextChapter' | 'fullscreen'
command(e: KeyLike, scope: Scope): { command: Command; extend: boolean } | null
useKeys(scope: Scope, on: boolean, handle: (c: Command, extend: boolean) => void | false): void
```

- [x] **Step 1: Write the failing tests**

```ts
test('shift picks everything between; ctrl adds or takes one; a plain click picks one', …)
test('down in the last short row goes to the last poster, not nowhere', …)    // 8 items, 6 columns, focus index 4 → 7
test('a title that left the shelf leaves the selection; focus goes to its neighbour', …)
test('keys go by place, so an Arabic layout works', () => {
  assert.equal(command(key({ key: 'ص', code: 'KeyW' }), 'shelf')?.command, 'watched');
  assert.equal(command(key({ key: 'ن', code: 'KeyK', ctrlKey: true }), 'app')?.command, 'palette');
});
test('a layout where the letter moved uses the letter', () =>        // AZERTY: W is where Z is
  assert.equal(command(key({ key: 'w', code: 'KeyZ' }), 'shelf')?.command, 'watched'));
test('nothing while typing, except Ctrl K and Escape', …)
test('AltGr is not Ctrl Alt: it types a character', …)
test('Alt ← is back everywhere; on Tonight, Shift ← moves the block', …)
```

- [x] **Step 2: Run** both. Expected: FAIL.
- [x] **Step 3: Implement.** A letter key uses `e.key` when it's a–z, otherwise `e.code`. `useKeys` keeps a stack: an open menu, dialog or palette is a layer, and layers under it get nothing. In a shelf, Ctrl + arrows is left alone.
- [x] **Step 4: Run** both. Expected: PASS.
- [ ] **Step 5: Commit** "desktop: selection and keyboard rules"

### Task 6: Right-click menu and what it does

**Files:** Create `src/desktop/menu/{items,place,store}.ts`, `src/desktop/menu/Menu.tsx`, `src/desktop/library/{bulk,useTitleActions}.ts`; Test `tests/desktop-menu.test.ts`, `tests/desktop-bulk.test.ts`

**Interfaces — Consumes:** `clock`, `Command`. **Produces:**
```ts
interface MenuItem { id: string; label: string; icon?: string; keys?: string; sub?: MenuItem[]; checked?: boolean; destructive?: boolean; disabled?: boolean; line?: boolean }
place(at: { x: number; y: number }, size: { width: number; height: number }, win: { width: number; height: number }): { x: number; y: number }
titleMenu(items: LibraryItem[], next: UpNextEntry | undefined): MenuItem[]
openMenu(items: MenuItem[], at: { x: number; y: number }, onPick: (id: string) => void): void
interface BulkResult { done: LibraryItem[]; failed: LibraryItem[] }
runAll(items: LibraryItem[], one: (i: LibraryItem) => Promise<void>, atOnce?: number): Promise<BulkResult>
bulkMessage(verb: string, r: BulkResult): string
useTitleActions(): { play(i); tonight(items); open(i); openWindow(i); watched(items); moveTo(items, status); rate(i, value: number | null); copyLink(i); remove(items) }
```
`watched` marks a film watched, and the **next** aired episode of a show. `openWindow` does nothing until Task 14 and is left out of the menu until then; `tonight` arrives in Task 9.

- [x] **Step 1: Write the failing tests**

```ts
test('one show', () => assert.deepEqual(labels(titleMenu([show], next)),
  ['Play S2 E7', 'Add to Tonight', 'Open', 'Mark S2 E7 watched', 'Move to', 'Your rating', 'Copy link', 'Remove from library']));
test('several titles: only what makes sense for all', () => assert.deepEqual(labels(titleMenu([show, film], undefined)),
  ['Add 2 to Tonight', 'Mark watched', 'Move to', 'Remove 2 from library']));
test('Move to ticks where it is now, and Up to date can’t be chosen', …)   // waiting counts as Watching
test('near the edge the menu opens the other way and stays in the window', …)
test('some fail: the others still happen, and it says which', async () => {
  const r = await runAll([a, b, c], async (i) => { if (i === b) throw new Error('x'); });
  assert.deepEqual([r.done, r.failed], [[a, c], [b]]);
  assert.equal(bulkMessage('Marked', r), 'Marked 2 of 3. Andor didn’t save.');
});
test('Undo only touches the ones that changed', …)
```

- [x] **Step 2: Run** both. Expected: FAIL.
- [x] **Step 3: Implement.** 4 requests at once. Removing many uses one `showSnack` holding all of them (a second snack would commit the first). Undo of `watched` sets each one's earlier position back. Copied link is the TMDB address the phone's Share uses.
- [x] **Step 4: Run** both. Expected: PASS.
- [x] **Step 5: Build `Menu.tsx`** (picture 03): 262 wide, arrows, Enter, Esc, type a letter to jump, submenus on hover or →; focus returns to where it was.
- [ ] **Step 6: Commit** "desktop: right-click menu, actions on many titles, one Undo"

### Task 7: The shelf screen, grid and list

**Files:** Create `src/desktop/parts/*`, `src/desktop/library/{ShelfScreen,Grid,List,BulkBar}.tsx`; Modify `src/app/(tabs)/{watch,library}.tsx`; Test: `tests/desktop-view.test.ts` (add)

**Interfaces — Consumes:** Tasks 1, 4–6. **Produces:** `gridColumns(width: number, poster: number): { columns: number; gap: number }`; `<PosterCard>`, `<Table columns rows>`, `<Button kind="main" | "plain" | "quiet">`, `<Segmented>` for later screens.

- [x] **Step 1: Write the failing test:** `gridColumns(820, 122)` is `{ columns: 6, gap: 17.6 }` (as drawn); the gap is never under 16; `gridColumns(300, 200)` has 1 column.
- [x] **Step 2: Run** it. Expected: FAIL. **Step 3: Implement** it. **Step 4: Run** it. Expected: PASS.
- [x] **Step 5: Build the screen** from pictures 02 and 03. `Skeleton` has the size of the real thing and adds "Still loading…" after 5 s; a failed part shows what failed and Try again. Both views use `FlatList` with fixed row heights (208 titles must scroll smoothly). View, sort and filter are kept per shelf for the session; `view` in settings. Ctrl + scroll changes `posterSize` in steps of 10 through a non-passive `wheel` listener. Empty shelves say "Nothing here yet. Add titles from Discover, or press Ctrl K." (Watching, Plan to watch) and "Nothing here." (the others).
- [x] **Step 6: See it** against 02 and 03, also with `rows: compact`, posters at 100 and 200, and offline.
- [ ] **Step 7: Commit** "desktop: Watch shelves as a grid or a list"

### Task 8: Details pane

**Files:** Create `src/desktop/library/Details.tsx`, `src/desktop/library/episodes.ts`; Test `tests/desktop-episodes.test.ts`

**Interfaces — Produces:**
```ts
episodeState(ep: Position, progress: Position | null, lastAired: Position | null): 'watched' | 'next' | 'open' | 'unaired'
tickAction(ep: Position, watched: boolean): ProgressAction
useEpisodeTick(entry: LibraryItem | null, tmdbId: number): (ep: Position, watched: boolean) => void
<EpisodeRow size="pane" | "page" | "dock">
```

- [x] **Step 1: Write the failing tests:** ticking S2 E5 is `{ type: 'set', season: 2, episode: 5 }`; unticking it is `episode: 4`; unticking S2 E1 is `{ season: 2, episode: 0 }`; a special is never tickable; an episode after `lastAired` is `unaired`.
- [x] **Step 2: Run** it. Expected: FAIL. **Step 3: Implement**, with the wording of `src/app/season/[id]/[season].tsx` ("Watched up to S2 E5", Undo). **Step 4: Run** it. Expected: PASS.
- [x] **Step 5: Build the pane** (picture 02). The picked title changes at once; the server is asked 150 ms after the last change, so holding an arrow key doesn't ask for every title. Several picked: "3 titles" and the bulk actions. A title not yet in the library is added when an episode is ticked, as today.
- [x] **Step 6: See it.** Tick, untick, Undo; hold ↓ through 30 titles and watch the network list stay short.
- [ ] **Step 7: Commit** "desktop: details pane"

## Stage 2 as built (2026-12-26, not committed)

- The phone's `LibraryView` is back to its version from before the desktop work; `library.tsx` picks `ShelfScreen` on desktop.
- `titleActions.ts` is plain functions on the query client, not a hook (`useTitleActions` in later tasks means `titleActions` / `pickTitle`).
- `ShelfView.text`, Ctrl F and "Find on this shelf" in the Filter menu keep the old "Filter your library" box.
- "Add to Tonight" (menu, poster, bar) and "Open in a new window" are left out until stages 3 and 4, so no button does nothing. `titleMenu` takes `{ tonight, window }`.
- The kinds shown are the ones on that shelf. Anime films are under Movies and under Anime.
- With several picked, the details pane has the buttons; the bar at the foot shows when there is no pane.
- From 760 px high the top of the details pane stays and only the episodes scroll, opening at the next one. Lower than that, all of it scrolls from the top.
- "Mark watched" on a show marks its next episode; the message says which, or "one episode each".
- Unwatching, Undo and ticks go through `undoPlan`, one after the other. In "Last watched" order an undone title stays first, because the server keeps the new date (as on the phone).
- Back and Forward also work while typing. Enter and Space on a focused button press that button. Held-down W, Delete and Space act once.
- The reader's keys wait for its own stage. The Read shelves are still the old ones until then.
- Not checked: Linux, a signed-in account, a real screen reader.

**Stop here and show Salim stages 1 and 2 running before going on.**

---

# Stage 3: Tonight and Ctrl K

### Task 9: The plan for the evening

**Files:** Create `src/desktop/tonight/{model,store}.ts`; Test `tests/desktop-tonight.test.ts`

**Interfaces — Produces:**
```ts
interface TonightItem { id: string; mediaType: MediaType; tmdbId: number; season?: number; episode?: number; title: string; line: string; art: string | null; minutes: number; about: boolean }
add(list, item) · drop(list, id) · moveTo(list, id, index) · takeWatched(list, library: LibraryItem[]): TonightItem[]
toItem(i: LibraryItem, next: UpNextEntry | undefined): TonightItem
interface Strip { blocks: { id: string; x: number; width: number; from: number }[]; end: number; minutes: number; room: number | null }
strip(list: TonightItem[], width: number): Strip
ticks(s: Strip, list: TonightItem[], now: Date, width: number): { x: number; label: string }[]
dropIndex(s: Strip, x: number): number
summary(list: TonightItem[], now: Date): string
useTonight(): TonightItem[]; tonight: { add; drop; moveTo; clear; reload }
```
Kept per person, key `zenith-desktop:tonight:<guest|userId>`.

- [x] **Step 1: Write the failing tests**

```ts
test('the evening in the picture', () => {                                    // now 20:12; 53, 25, 34, 106 min; strip 1152 wide
  const s = strip(evening, 1152);
  assert.deepEqual(s.blocks.map((b) => Math.round(b.width)), [250, 116, 159, 505]);
  assert.equal(s.room, 22);
  assert.equal(summary(evening, at('20:12')), '4 things, 3 h 38 min. You’d finish at 23:50.');
});
test('past midnight', () => assert.match(summary(evening, at('22:30')), /finish at 02:08\.$/));
test('a 5-minute short is still wide enough to use, and the hour marks stay true', () => {
  const s = strip([short5, film60], 1152);
  assert.equal(s.blocks[0].width, 96);
  // 21:00, 55 minutes into the film that starts at 20:05
  assert.equal(ticks(s, [short5, film60], at('20:00'), 1152).find((t) => t.label === '21:00')!.x, s.blocks[1].x + 55 * 4.8);
});
test('no known length: 45 or 110, and it says about', …)                      // '2 things, about 2 h 35 min.'
test('the same episode twice stays once; a later episode of the show may follow', …)
test('watched ones leave: an episode at or before where you are, a film that’s watched', …)
test('no room shown under 15 minutes, or when the evening is wider than the strip', …)
```

- [x] **Step 2: Run** it. Expected: FAIL.
- [x] **Step 3: Implement.** 4.8 px a minute; a block takes `max(minutes × 4.8, 100)` and is drawn 4 px narrower. `room` = whole minutes from the last block to `width`. Marks each half hour, placed along the blocks.
- [x] **Step 4: Run** it. Expected: PASS. Turn on `tonight` in `titleMenu` and `useTitleActions`.
- [ ] **Step 5: Commit** "desktop: Tonight, the rules"

### Task 10: Tonight screen

**Files:** Create `src/desktop/tonight/{TonightScreen,Strip,UpNext,Aside}.tsx`; Modify `src/app/(tabs)/index.tsx`

**Interfaces — Consumes:** Task 9, `useUpNext`, `thisWeek`, `continueReading`, `UP_NEXT_SORTS`.

- [x] **Step 1: Build it** from picture 01. Dragging uses pointer events and `dropIndex`; the block follows the pointer and the others move aside (150 ms, none with Reduce motion); Esc while dragging puts it back. The clock moves every minute, and at once when the window is shown again. "Add" opens the palette set to add. New this week shows a day, not an hour.
- [x] **Step 2: See it:** empty plan, one block, ten blocks (scrolls), drag first to last, Shift ← →, a new person with nothing in the library ("Find something to watch" to Discover).
- [x] **Step 3: Run** the standard check. Expected: PASS.
- [ ] **Step 4: Commit** "desktop: Tonight"

### Task 11: Ctrl K

**Files:** Create `src/desktop/palette/{rank,commands}.ts`, `src/desktop/palette/Palette.tsx`; Test `tests/desktop-palette.test.ts`

**Interfaces — Produces:**
```ts
fold(s: string): string
rank<T extends { label: string; words?: string }>(query: string, list: T[], max: number): T[]
COMMANDS: { id: string; label: string; words: string; keys?: string }[]
openPalette(mode?: 'all' | 'add'): void
```

- [x] **Step 1: Write the failing tests**

```ts
test('the start of the title beats the start of a word, which beats the middle', …)   // 'bear': 'Bear Hunt', 'The Bear', 'Forbearance'
test('accents, case and punctuation don’t matter', …)                                 // 'shogun' → 'Shōgun'; 'dandadan' → 'Dan Da Dan'
test('letters in Arabic match with or without marks', …)
test('every page, every setting and every whole-app action can be found', …)          // PAGES + SETTINGS_INDEX + sync, sign in/out
test('nothing typed: pages and the last eight searches', …)
```

- [x] **Step 2: Run** it. Expected: FAIL. **Step 3: Implement** the pure files. **Step 4: Run** it. Expected: PASS.
- [x] **Step 5: Build `Palette.tsx`** (picture 09). Library and commands answer at once; the server is asked 250 ms after typing stops, and its lines are added underneath without moving the picked line. Manga goes through the sources' safety filter. Tab opens `titleMenu` for the line; Enter in `add` mode adds to Tonight and stays open. The last line, "See all results", opens `/browse?q=<words>` (`/search?q=<words>` until Task 17). Offline: "Offline: showing your library only."
- [x] **Step 6: See it** against 09. Open it over the player and the reader too.
- [ ] **Step 7: Commit** "desktop: search and commands with Ctrl K"

## Stage 3 as built (2026-12-26, not committed)

- The phone's Home is back to its version from before the desktop work; `index.tsx` picks `TonightScreen` on desktop. Pictures against the last commit: 0.000% different.
- `canPlan`: any film; a show only while it has an episode to watch. A film already seen when it was planned stays until taken off (`again`). Anything watched after that leaves by itself, and Undo brings it back.
- Up next, "All": shows, then films (Settings, "Show first", turns it round; by name they mix). It waits for the shows before listing films. Up to date shows are only on their shelf.
- The hovered block also has an x and Play; right-click has Play, Open, Move earlier, Move later, Take off. Double-click plays.
- New this week shows a day, not an hour, and is hidden when nothing you follow airs in the next seven days. The right column is 268 px wide in a pane under 1000 px.
- `palette/`: `rank.ts`, `commands.ts`, `store.ts` (`openPalette('all' | 'add')`), `Palette.tsx`. `openSearch` is gone. Every setting can be found; Enter opens `/settings?q=<title>`. `/search?q=` now reads `q`.
- "Everything else" shows three titles, the best matches by name first; Enter opens, "Add to library" is a click or in the Tab menu. The window is as tall as its results, up to 606 px (532 in the drawing).
- Add mode: a title not in the library goes there too; the message says both and Undo takes back both. While the window is open it shows the messages itself (`PageUndoBar`).
- `useKeys.ts`: an open layer (menu, dragging, Ctrl K) hears keys before the player and the reader.
- `packages/api/src/lib/network.ts` also listens to the window's `online` / `offline`: in the preview NetInfo alone missed it.
- Menus opened on Tonight and in Ctrl K leave out the shelf's keys, which don't work there.
- Not checked: Linux, a signed-in account, a real screen reader, keys while the video itself has the focus (stage 4).

---

# Stage 4: titles, watching, more windows

### Task 12: Title page

**Files:** Create `src/desktop/title/{TitleScreen,Seasons,Aside}.tsx`; Modify `src/app/title/[type]/[id].tsx`, `src/app/season/[id]/[season].tsx`, `src/app/episode/[id]/[season]/[episode].tsx`; Test: `tests/desktop-episodes.test.ts` (add)

**Interfaces — Consumes:** `EpisodeRow`, `useEpisodeTick`, `useTitleActions`. **Produces:** `openingSeason(seasons: { seasonNumber: number }[], progress: Position | null, asked: number | null): number`; route param `season` on `/title/[type]/[id]`.

- [x] **Step 1: Write the failing test:** the asked season wins if it exists; else the season of the next episode; else the first real season (never Specials unless it's the only one).
- [x] **Step 2: Run** it. Expected: FAIL. **Step 3: Implement** it. **Step 4: Run** it. Expected: PASS.
- [x] **Step 5: Build the page** (picture 04) with everything the phone's page has: share as Copy link, rating, trailer, next airing, specials, cast, recommendations, poster colour when that setting is on. Old season and episode links redirect to `/title/tv/<id>?season=<n>`.
- [x] **Step 6: See it:** a show, a film, one not in the library, one with 20 seasons (tabs become a menu past what fits), one without art.
- [ ] **Step 7: Commit** "desktop: title page"

### Task 13: Watching

**Files:** Create `src/desktop/watching/model.ts`, `src/desktop/watching/{WatchScreen,Dock,About}.tsx`; Modify `src/app/play/[type]/[id].tsx`, `src/watch/player/controls.ts`, `src/watch/player/PlayerView.tsx`, `src/watch/WatchSession.tsx`; Test `tests/desktop-watching.test.ts`, `tests/watch-controls.test.ts` (add)

**Interfaces — Consumes:** Tonight's list, `EpisodeRow`, `SERVERS`. **Produces:**
```ts
type KeyAction = …today's | 'intro' | 'lights' | 'pip' | 'theater' | 'watched'      // s, l, p, t, w
whatsNext(o: { tonight: TonightItem[]; current: string; nextEpisode: EpisodeRef | null; fromTonight: boolean }): { kind: 'tonight'; item: TonightItem } | { kind: 'episode'; episode: EpisodeRef } | null
endsLine(o: { now: Date; left: number; after: number }): string
```
`PlayerViewProps` gains `onKey?: (a: KeyAction) => boolean` (true: handled); `WatchSession` gains `next?: { label: string; go(): void } | null`, used instead of its own next episode when given.

- [x] **Step 1: Write the failing tests**

```ts
test('from Tonight, the next thing on Tonight comes next, not the next episode', …)
test('opened from anywhere else, the next episode comes next', …)
test('ends', () => {
  assert.equal(endsLine({ now: at('20:34'), left: 31, after: 165 }), 'Ends at 23:50, or 21:05 if you stop here');
  assert.equal(endsLine({ now: at('20:34'), left: 31, after: 0 }), 'Ends at 21:05');
});
test('the new player keys; the old ones unchanged', …)
```

- [x] **Step 2: Run** both. Expected: FAIL. **Step 3: Implement.** If `tests/watch-frame-commands.test.ts` covers the keys, carry the new ones in the frame script too. **Step 4: Run** both. Expected: PASS.
- [x] **Step 5: Build the page** (picture 05). The player is one mounted element for the whole visit: theater, full screen, hiding the dock and changing episode never remount it (a remount restarts the video). Theater hides the dock and fills the width; the video keeps 16:9 and stays in place while what's under it scrolls. Everything from `TitlePlayer` is here: server menu, server's own controls, reload, lights off. Play anywhere on desktop goes to `/play/...`.
- [x] **Step 6: See it** with a real video: resume, next episode by itself, from Tonight, each new key, every server, theater and back **without a restart**, leaving mid-episode saves the place.
- [ ] **Step 7: Commit** "desktop: watching, with episodes and Tonight beside the video"

### Task 14: More than one window

**Files:** Create `src/desktop/windows/sync.ts`; Modify `src-tauri/src/{windows,lib}.rs`, `src-tauri/build.rs`, `src-tauri/capabilities/default.json` (windows `main`, `title-*`, `player`), `src/app/_layout.tsx`, the stores in `src/store/`, `src/read/store/`, `src/watch/store/`, `packages/api/src/store/{guest,session}.ts`; Test `tests/desktop-sync.test.ts`, `windows.rs`

**Interfaces — Produces:**
- Rust `open_window(path: String) -> Result<(), String>` (async: a window made in a plain command hangs on Windows); `pub fn allowed(path: &str) -> bool`
- `isMainWindow(): boolean`; `onStored(key: string): 'guest' | 'session' | 'library' | 'progress' | 'outbox' | 'settings' | 'tonight' | null`; `startSync(): () => void`; each store gets `reload(): Promise<void>`

- [x] **Step 1: Write the failing tests**

```ts
test('every saved key another window can change has a store that reloads', …)   // list the keys found in src and packages; only zenith-query-cache maps to null
test('an older copy never wins: a reload comes before the next save', async () => {
  // two scoped stores on one fake storage; A adds x; B is told; B adds y → storage has x and y
});
```
```rust
#[test] fn only_title_pages_open_in_a_window() // '/title/tv/1', '/manga/title/a/b' yes; '/', 'https://x', '//x', '/title/../settings' no
```

- [x] **Step 2: Run** them. Expected: FAIL.
- [x] **Step 3: Implement.** One wrapper round `localStorage.setItem` in the desktop app also emits the Tauri event `zenith:stored { key, from }`; other windows run the matching `reload()` and refetch the library queries. Extra windows don't save the query cache, don't run the manga outbox, sync or Trakt: they queue, and the main window sends. Closing the main window exits the app.
- [x] **Step 4: Run** them. Expected: PASS. Turn on "Open in a new window" (Ctrl Enter) in the menu.
- [x] **Step 5: See it,** signed out and signed in: tick in the title window, see it on the shelf; change the theme in one, see it in both; close the main window.
- [ ] **Step 6: Commit** "desktop: open a title in its own window, and windows stay in step"

### Task 15: Picture in picture

**Files:** Create `src/desktop/windows/pip.ts`, `src/desktop/watching/PipScreen.tsx`; Modify `src-tauri/src/{windows,lib}.rs`, `src/desktop/watching/WatchScreen.tsx`, `src/app/play/[type]/[id].tsx`; Test `tests/desktop-pip.test.ts`

**Interfaces — Consumes:** `app_window`, `allowed`. **Produces:** Rust `open_player(path: String)`, `close_player()`; `pipPath(o: { type; id; season?; episode?; seconds: number }): string` → `/play/tv/95396?season=2&episode=7&at=1334&pip=1`; event `zenith:pip { state: 'open' | 'back' | 'closed'; path: string; seconds: number }`.

- [x] **Step 1: Write the failing tests:** `pipPath` as above; a film has no season; `at` beats the saved place and the "Ask me" question; seconds are whole and never negative; a second title replaces the first (one player window).
- [x] **Step 2: Run** it. Expected: FAIL.
- [x] **Step 3: Implement.** 480 × 270, smallest 320 × 180, always on top, bottom right of the main window's screen. The main window stops its player before the small one starts, shows "Playing in a small window" with **Bring it back**, and can go anywhere. × ends it and saves the place. The small window counts episodes watched as usual.
- [x] **Step 4: Run** it. Expected: PASS.
- [x] **Step 5: See it** on Windows and Linux: never two sounds at once; back at the same second ± 5; closing the main window closes it; next episode by itself. If the Linux desktop ignores "on top", note it in the design doc.
- [ ] **Step 6: Commit** "desktop: picture in picture"

## Stage 4 as built (2026-12-26, not committed)

- Title page: `title/{model.ts,TitleScreen,Seasons,Aside}`, tests in `tests/desktop-title.test.ts`. Also has "x of y watched", rating stars, Specials, and length, genres and network. A season opens three episodes before the next one, with "Show episodes 1 to n". No language line: the server doesn't give one. Trailer, Privacy and Trakt open in the browser (`src/lib/openLink.ts`, Rust `open_link`).
- Watching: `watching/{model.ts,useWatching.ts,lights.ts,WatchScreen,Controls,Dock,About,Dark}`. A gear button beside the subtitles; no screen lock (it's against touches). A key works by its place too, for an Arabic keyboard. Next plays by itself after 8 s; the countdown used to miss its own end when the clock looked every 250 ms, on the phone too.
- Starting by itself: `toPress` in `controls.ts`. The server's play button is also found one frame deeper; links to elsewhere and what nobody can see (ads laid over the button) are never pressed.
- Place: `autoplay.ts` (`startAt`, `slipped`). Your place beats the one a server remembers, and vidlink, which goes back to 0 once, is told again. Changing the server or loading again goes on where you are. `wrapper.html` ignores the page before until the new one says hello.
- On Windows a page that sends the main page elsewhere (2embed's ads) is refused before it goes. Linux still returns after the fact.
- Windows: Rust `windows.rs` (`allowed`, `open_title`, `open_player`, `corner`). Ruling: the browser's own `storage` event instead of a wrapper round `localStorage.setItem`; it arrives once the new value is there. `src/lib/reloads.ts`: a change made while reading isn't overwritten. Signed-in library changes go over the Tauri event `zenith:library`. Only the main window saves the query cache, refreshes the session and sends manga changes. Extra windows always have the rail.
- Small player: `windows/{pip,pipPath}.ts`, `watching/PipScreen.tsx`. Back 10 s where the drawing has "previous"; dragging anywhere moves it; P or F brings it back. Playing something in another window closes it.
- The phone gets the same player fixes (countdown, starting, place); its screens didn't change.
- Checked in the real Windows app with real video: vidsrc.me, vidcore, 2embed, vidlink; same second in both windows; end of an episode to the next thing on Tonight; closing the main window closes all. videasy said it can't play the test episode and the app moved on to vidlink.
- vidsrc.me showed a "prove you're human" puzzle after many loads in an hour. The app leaves it to the person.
- Not checked: Linux (also "on top" there), a signed-in account (saved places, windows in step), a real screen reader, `open_link` clicked in the real app, sound on vidlink (it starts muted).

---

# Stage 5: Calendar, Discover, Stats

### Task 16: Calendar

**Files:** Create `src/desktop/calendar/weeks.ts`, `src/desktop/calendar/CalendarScreen.tsx`; Modify `src/app/(tabs)/upcoming.tsx`; Test `tests/desktop-weeks.test.ts`

**Interfaces — Produces:** days are `'YYYY-MM-DD'` in local time.
```ts
addDays(day: string, n: number): string
weekOf(day: string, first: 0 | 1 | 6): string[]        // 7 days
monthOf(day: string, first: 0 | 1 | 6): string[]       // whole weeks
remember(saved: CalendarEpisode[], fresh: CalendarEpisode[], today: string): CalendarEpisode[]
dayRows(day: string, episodes: CalendarEpisode[], films: { tmdbId: number; title: string; posterPath: string | null; releaseDate: string }[], library: LibraryItem[]): { key: string; title: string; line: string; watched: boolean }[]
```

- [x] **Step 1: Write the failing tests:** a week across New Year and across a clock change has 7 different days; the first day follows the system's language (`Intl.Locale(...).getWeekInfo()`, Monday if missing); `remember` keeps past days up to 60 days back, replaces today and later with the fresh answer, and keeps the past when the answer is empty; three episodes of one show on a day become "S1 E1–3"; watched when progress is at or past it.
- [x] **Step 2: Run** it. Expected: FAIL. **Step 3: Implement**; remembered days in `zenith-desktop:calendar:<scope>`. **Step 4: Run** it. Expected: PASS.
- [x] **Step 5: Build it** (picture 06): Week, Month, List; All / Shows / Movies. Films: `useMovie` for Plan-to-watch films with no year or a year from this one on. Below 1100 px the week scrolls sideways.
- [x] **Step 6: See it** against 06; offline shows the saved days.
- [ ] **Step 7: Commit** "desktop: calendar"

### Task 17: Discover

**Files:** Create `src/desktop/discover/model.ts`, `src/desktop/discover/{DiscoverScreen,MangaDiscover}.tsx`; Modify `src/app/browse.tsx`, `src/app/(tabs)/find.tsx`, `src/app/manga/search.tsx`, `src/app/manga/browse/[source].tsx`; Test `tests/desktop-discover.test.ts`

**Interfaces — Consumes:** `SearchFilters`, `browseUrl`, `narrow`, `BrowseFilter`, `PRESETS`, `groupByReason`, `planHome`. **Produces:**
```ts
interface DiscoverView { kind: 'tv' | 'movie' | 'manga'; words: string; filters: SearchFilters; tag: BrowseTag | null }
mode(v: DiscoverView): 'home' | 'filtered' | 'words'
toPin(v: DiscoverView): BrowseFilter | null            // null: has a filter a pin can't hold (year, rating, language, status)
fromPin(f: BrowseFilter): DiscoverView
```

- [x] **Step 1: Write the failing tests:** `toPin(fromPin(p))` equals `p` for every preset; a year makes `toPin` null; changing kind keeps country, year, rating and drops a genre that kind doesn't have; adult tags and presets are gone while adult titles are off.
- [x] **Step 2: Run** it. Expected: FAIL. **Step 3: Implement** it. **Step 4: Run** it. Expected: PASS.
- [x] **Step 5: Build it** (picture 07). Filters are kept in the address, so Back restores them. Pin this, when it can't: greyed, "Pins hold type, genre, country and sort". Manga keeps the search code of `src/app/manga/search.tsx`: move it to `src/read/features/search/useMangaSearch.ts`, used by both, with per-site state, Retry and the check window. Right-click works on titles you don't have (Add to…).
- [x] **Step 6: See it** against 07; also manga with a blocked site.
- [ ] **Step 7: Commit** "desktop: Discover"

### Task 18: Stats

**Files:** Create `src/desktop/stats/model.ts`, `src/desktop/stats/StatsScreen.tsx`; Modify `src/app/(tabs)/profile.tsx`; Test `tests/desktop-stats.test.ts`

**Interfaces — Produces:** `months(monthly: { month: string; minutes: number }[], today: string): { month: string; label: string; minutes: number }[]` (12, oldest first, missing ones 0); `axis(maxMinutes: number): number[]` (hours from 0, in steps of 1, 2, 5, 10, 20, 50 or 100: the smallest step that needs at most 5).

- [x] **Step 1: Write the failing tests:** January has the right eleven months before it; `axis(0)` is `[0, 1]`; `axis(2520)` is `[0, 10, 20, 30, 40, 50]`.
- [x] **Step 2: Run** it. Expected: FAIL. **Step 3: Implement** it. **Step 4: Run** it. Expected: PASS.
- [x] **Step 5: Build it** (picture 12) plus Top shows. Bars at most 24 wide, 4 px rounded tops, one colour, hour marks at the side; pointing or arrow keys show "March: 42 h 10 min"; screen readers get the list. No watching yet: "Your numbers appear once you've watched something."
- [x] **Step 6: See it** against 12.
- [ ] **Step 7: Commit** "desktop: Stats"

## Stage 5 as built (2026-12-26, not committed)

- Calendar: `calendar/{weeks.ts,store.ts,CalendarScreen}`, tests in `tests/desktop-weeks.test.ts`. The server only gives days to come, so today's episodes are kept on the computer (`zenith-desktop:calendar:<person>`) and past weeks fill in from now on. "Out today" where the drawing has "Out now": only the day is known. Films on Plan to watch stand on their release day. No "Season finale" for shows past episode 60 of a season. The week starts and its dates read as the computer's language has it.
- Discover: `discover/{model.ts,found.ts,FoundTile,Tile,DiscoverScreen,MangaDiscover,PickPanel,WordsBox,ToDiscover}`, `menu/Popover`, tests in `tests/desktop-discover.test.ts`. What's chosen stands in the address (`/find?kind=movie&genre=18`), so Back undoes it. Filter names are short ("Genre", not "Any genre") so Quick picks fits.
- `/search`, `/browse`, `/manga/search` and `/manga/browse/<source>` go to Discover on the desktop; so do both "see all" lines in Ctrl K. The phone's pages lost their desktop halves.
- Ruling: on the desktop the picks start from titles of the kind that's shown. The server takes twenty titles to start from, and in a library with many films those were all films, so Shows had no "Because you're watching". The phone still mixes them.
- Country, status and tag are hidden while words are typed: search results don't say them. Year, rating, genre and language narrow the results here, up to six pages further.
- Pins hold type, genre, country and sort (the phone's own shape); with another filter on, Pin is off and says so.
- Manga: all sources at once, or one to its end. The search code is shared with the phone (`read/features/search/useMangaSearch.ts`). A source that wants a check says so; the check is the person's to pass.
- Stats: `stats/{model.ts,StatsScreen}`, tests in `tests/desktop-stats.test.ts`. Months show hours only (the server has no episodes per month). The axis goes on past 100 (1, 2, 5 times ten). "Shows in library", because that number doesn't follow the time chosen. "Most watched" below, from the phone.
- `parts/Tap.tsx`: Enter now presses links; React Native Web left that to the browser, so it did nothing in the sidebar, Calendar and Discover.
- Checked: 512 tests, types, Android export, accent text at least 7.6:1 in all six themes, 1440×900 in the real Windows app, 900×560, offline, an empty library, the phone's four pages at 390 px.
- Not checked: Linux, a signed-in account, a real screen reader, passing a manga source's check.

---

# Stage 6: Reading

### Task 19: Read shelf, details and manga title page

**Files:** Create `src/desktop/read/view.ts`, `src/desktop/read/{ReadShelfScreen,MangaDetails,MangaTitleScreen}.tsx`; Modify `src/app/(tabs)/read.tsx`, `src/app/manga/title/[source]/[url].tsx`; Test `tests/desktop-read-view.test.ts`

**Interfaces — Consumes:** `SavedTitle`, `Progress`, `newChapters`, `readCount`, `SHELVES`, selection and menu from Stage 2. **Produces:**
```ts
readShelf(list: SavedTitle[], progress: Progress, shelf: Shelf, view: { type: 'all' | 'manga' | 'manhwa'; sort: 'read' | 'added' | 'title' }): SavedTitle[]
mangaMenu(items: SavedTitle[]): MenuItem[]
```

- [x] **Step 1: Write the failing tests:** Manhwa includes Manhua and Webtoon; an unknown kind shows only in All; the kind is also read from genres; never-read titles sort after read ones; the menu for one title is Read Ch. n, Open, Open in a new window, Move to, Mark all read, Copy link, Remove.
- [x] **Step 2: Run** it. Expected: FAIL. **Step 3: Implement** it. **Step 4: Run** it. Expected: PASS.
- [x] **Step 5: Build** the shelf and pane (picture 10) and the title page: chapters in a table (number, name, date, read) with Shift selection, Mark read, Mark unread, Read up to here, Go to chapter, order, Open on the site, shelf menu. 700 chapters must scroll smoothly. Removing a title has Undo.
- [x] **Step 6: See it** against 10.
- [ ] **Step 7: Commit** "desktop: Read shelves and manga pages"

### Task 20: Reader

**Files:** Create `src/desktop/read/pages.ts`, `src/desktop/read/ReaderScreen.tsx`; Modify `src/app/manga/chapter/[source]/[chapter].tsx`; Test `tests/desktop-pages-reader.test.ts`

**Interfaces — Consumes:** `ratioOf` (height ÷ width), `neighbours`, `savePage`, `saveRead`. **Produces:**
```ts
spreads(ratios: (number | undefined)[], two: boolean): number[][]     // page indexes, reading order
spreadOf(list: number[][], page: number): number
turn(key: 'left' | 'right', direction: 'rtl' | 'ltr'): 1 | -1
```

- [x] **Step 1: Write the failing tests**

```ts
test('the first page alone, then pairs', () => assert.deepEqual(spreads([1.4, 1.4, 1.4, 1.4, 1.4], true), [[0], [1, 2], [3, 4]]));
test('a wide picture stands alone and pairs go on after it', () => assert.deepEqual(spreads([1.4, 1.4, 0.7, 1.4, 1.4], true), [[0], [1], [2], [3, 4]]));
test('learning a page is wide keeps you on your page', …)              // spreadOf(after, page) still holds page
test('right to left: the left arrow goes on', () => assert.equal(turn('left', 'rtl'), 1));
test('one page chapters, and none', …)                                  // [[0]] and []
```

- [x] **Step 2: Run** it. Expected: FAIL. **Step 3: Implement** it; unknown sizes count as tall. **Step 4: Run** it. Expected: PASS.
- [x] **Step 5: Build it** (picture 11): strip, one, two; direction menu; chapter menu; page pictures at the side (loaded only when near view); next chapter at the end; full screen; resume and saving as today. In a spread right to left, the earlier page is on the right. A chapter page saved is the first of the spread; the chapter counts as read when the last page is on screen.
- [x] **Step 6: See it** with a manga (two pages), a manhwa (strip), an Arabic source.
- [ ] **Step 7: Commit** "desktop: reader with one page, two pages or a strip"

## Stage 6 as built (2026-12-26, not committed)

- Shelf: `read/{view.ts,actions.ts,useManga.ts,Covers,MangaDetails,ChapterPanel,ReadShelfScreen}`, tests in `tests/desktop-read-view.test.ts` and `tests/read-facts.test.ts`. It shares picking, moving with the keys and the cards with the Watching shelf (`library/useList.ts`, `library/Grid.tsx`).
- Title page: `read/MangaTitleScreen`. It has no drawing: cover and facts in a column on the left, the chapters in a table on the right.
- Reader: `read/{pages.ts,PagePicture,ReaderScreen}`, tests in `tests/desktop-pages-reader.test.ts`. Its own bar takes the title bar's place, with no sidebar. Keys are the `reader` scope in `keys/keymap.ts`.
- Pictures: on the desktop `useSiteImage` fetches each picture once and shares it (`read/features/titles/pictureStore.ts`, tests in `tests/picture-store.test.ts`; 300 MB of recent ones stay). The image viewer fetched them again for every place and every redraw, and a 10 MB cover never showed. This serves Discover, Tonight and Ctrl K too. The phone keeps its own way.
- Ruling: the foot says "Pages 12 and 13 of 21" for two pages; the drawing names one of them. The place saved is the first of the two.
- Ruling: strip, one page or two pages, and the direction, are one choice for every title, as on the phone.
- Ruling: double-click opens the title page, Enter and Space read. W marks the next chapter read.
- Ruling: the shelf and pane never bring up a site's check by themselves; Try again does.
- Author, status and kind are read from the sites. A title saved without genres learns them, so a blocked or adult one is hidden then as well.
- "3 new" shows only when the number of chapters was known before.
- Dates with dots (20.12.2026) are read day first.
- Checked: 549 tests, types, Android export, 1440×900 in the real Windows app with a manga, a manhwa and an Arabic source, full screen, 900×560, offline, 1210 chapters (development build: most frames 7 ms at a normal pace, the slowest 42 ms), the phone's Read and title pages at 390 px.
- Not checked: Linux, a signed-in account, a real screen reader, passing a manga source's check, a release build's speed.

---

# Stage 7: Settings and the last check

### Task 21: Settings dialog and account

**Files:** Create `src/features/settings/useSettingRows.tsx`, `src/desktop/settings/SettingsDialog.tsx`; Modify `src/app/settings.tsx`, `src/lib/settingsIndex.ts`, `src/app/_layout.tsx`, `src/desktop/shell/Foot.tsx`, `src/components/DesktopDialog.tsx`; Test `tests/settingsIndex.test.ts` (add)

**Interfaces — Produces:** `DESKTOP_SETTINGS: SettingEntry[]` (`posterSize`, `rowHeight`, `detailsPane` in Look and Library; `twoPages` in Reading); `desktopIndex(): SettingEntry[]` (phone rows without `hero` and `gestures`, plus the new ones); `useSettingRows(): Record<SettingId, ReactNode>`.

- [x] **Step 1: Write the failing tests:** the phone's index and groups are unchanged (today's tests, untouched); `desktopIndex()` finds "poster size", "compact", "two pages"; it has no "big poster"; every id in it has a row.
- [x] **Step 2: Run** it. Expected: FAIL. **Step 3: Implement**: move the rows out of `settings.tsx` as they are. **Step 4: Run** it. Expected: PASS.
- [x] **Step 5: Build the dialog** (picture 13): 940 × 680 or the window less 48; "Browse" reads "Discover"; "phone" reads "computer". Focus stays inside, Esc and a click outside close it. Foot menu: account, Sync now, Trakt, Settings, Sign in or out. Sign-in, status, sort and Trakt keep `DesktopDialog` with the new corners and buttons.
- [x] **Step 6: See it** against 13: every setting changes something at once.
- [ ] **Step 7: Commit** "desktop: settings dialog and account menu"

### Task 22: Remove the stretched layout, check everything

**Files:** Modify every file still calling `useDesktop()` for the old wide layout; `docs/superpowers/specs/2026-12-26-desktop-ux-design.md` (what turned out different); Test `tests/desktop-handover.test.ts`

- [x] **Step 1: Write the failing test:** outside `src/desktop`, `src/app` and `src/ui/desktop.ts`, only an allowlist of shared parts may use `useDesktop` (`DesktopDialog`, `PlayerView`, `PlayerSettings`), and every route in `src/app` has a desktop screen or is a listed dialog.
- [x] **Step 2: Run** it. Expected: FAIL, listing the leftovers. **Step 3: Remove them. Step 4: Run** the standard check, `cargo test`, and `npx expo export --platform android` to a temporary folder. Expected: PASS.
- [x] **Step 5: Check the phone** in the browser at 390 × 844: Home, Watch, Read, Search, You, a title, Settings look as before (compare with screenshots taken before Task 1).
- [x] **Step 6: Go through the design's feature table** row by row in the running app and tick each.
- [ ] **Step 7: The matrix:** all pages at 1440 × 900 and 900 × 560; six themes on Tonight, a shelf and Settings; 125 % and 150 % screen scale; Reduce motion; a whole evening by keyboard only (plan, play, tick, read a chapter, change a setting); signed out, signed in, offline; Windows and Linux. (Done but for: signed in, Linux.)
- [x] **Step 8:** Fix what that finds, send Salim the screenshots beside the pictures.
- [ ] **Step 9: Commit** "desktop: the stretched phone layout is gone"

## Stage 7 as built (2026-12-27, not committed)

- Settings: `desktop/settings/{SettingsDialog,DiscoverRows,Sources}.tsx`, `rows.ts`. `features/settings/useSettingRows.ts` holds what every setting says and does; the phone draws it in `SettingRow.tsx`, the desktop in the dialog. `/settings?at=<setting>` opens at that setting; Ctrl K uses it, also while Settings is open. `/manga/sources` leads there too.
- Account menu, sign-in and the small dialogs stand on `desktop/parts/Dialog.tsx`; yes-or-no questions on `parts/ask.tsx`.
- The stretched layout is gone. `tests/desktop-handover.test.ts` keeps it gone.
- Ruling: groups are named "Up next" and "Discover", as in the sidebar.
- Ruling: Discover's rows move with arrow buttons, not by dragging, and only rows Discover can show are listed.
- Ruling: Glass style is for buttons over pictures (hover buttons, the details pane, Skip intro, Tonight's strip).
- Ruling: the TMDB notice stands at the foot of every group.
- Ruling: opening Settings, or any page's dialog, over a video pauses it, as before; it stays paused until Play.
- Found by the last check, and fixed:
  - Trakt could not be connected or synced on the desktop: a request without content didn't say it was empty and the server refused it (411), and Rust gave up after 30 s where the first sync has 120 (`src-tauri/src/net.rs`, tests there).
  - Keys pressed in a dialog also reached the player behind it. A dialog now lets only the whole app's keys through.
  - The reader followed the computer's Reduce motion, not Zenith's setting.
  - "Season 2, episode 7" broke onto two lines under the video at 1280 wide; an empty group could show in Settings; the lost page said "Up Next" for Tonight.
- Checked: 563 tests, types, 24 Rust tests, Android export. All 14 addresses at 1440x900 and 900x560, the main ones at 1536x864 and 1280x720 (125 % and 150 %), six themes, offline, Reduce motion, the settings one by one, and by keyboard: play, tick, Ctrl K, read a chapter, change a setting. In the real Windows app: Tonight, a video, the player's menu and settings, Settings over a video and over a chapter, a manga shelf, title page and chapter. The phone at 390x844 against pictures from before the clean-up.
- Not checked: Linux, a signed-in account (so Trakt itself and Include specials on an account), a real screen reader, passing a manga source's check, a release build's speed.
