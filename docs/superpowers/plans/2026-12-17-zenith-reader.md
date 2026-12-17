# Zenith Reader (version 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (Salim's rule: no subagents). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An Android app, `apps/reader`, that searches Salim's five manga/manhwa sites from the phone, shows a title's chapters, and reads them with the app drawing the pages (no site ads), with a library, reading progress and the Adult titles switch.

**Architecture:** Each site is a *source*. Four use the WordPress "Madara" template, so one pure parser (HTML string → data) plus a settings entry per site covers them. A thin fetch layer calls the sites from the phone, detects Cloudflare checks (passed once in an in-app WebView), and runs a search on all sources at once with a status per site. Screens use React Query over the sources; the library, progress and settings live on the phone in zustand stores.

**Tech Stack:** Expo SDK 58 (as `apps/streaming`), Expo Router, React Query 5, zustand 5 + AsyncStorage, `node-html-parser` (pure JS, runs in the app and in `node --test`), `expo-image`, `react-native-webview` (Cloudflare pass only), TypeScript 6, `node --test` for pure modules.

**Spec:** `docs/superpowers/specs/2026-12-17-zenith-reader-design.md`

## Global Constraints
- Kotatsu is inspiration only: **no Kotatsu code is copied**, not even parser regexes.
- Android first; package `com.salimmay.zenith.reader`; app name "Zenith Reader"; scheme `zenithreader`.
- Expo ~58.1.0, React 19.3.0, React Native 0.88.1: the same versions as `apps/streaming` (copy its versions, don't pick new ones).
- `@zenith/api` is a `file:../../packages/api` dependency, set up as in `apps/streaming` (metro.config.js, `preserveSymlinks`, `src/host.ts` with `toast` and `SESSION_STORE = 'zenith-reader-session'`). Version 1 doesn't sign in yet, but the wiring is ready.
- Sites (from the spec): KissManga `https://kissmanga.in`, MangaGG `https://mangagg.com`, ManhwaTop `https://manhwatop.com`, MangaRead `https://www.mangaread.org`, Ravenscans `https://ravenscans.org`.
- **Always blocked, on every site whatever the switch says: `lolicon`, `shotacon`** (matched in genre names and slugs, any case).
- Adult titles switch: off by default, per phone, asks "18 or older?" before turning on (same wording style as Streaming's).
- Pages are drawn by the app (`expo-image`); no site page or ad is ever shown, except the Cloudflare check page.
- No copy in the UI claims sign-in or sync (version 2).
- Gradle only via `systemd-run --user --scope -p MemoryMax=12G -p MemorySwapMax=0 …`; emulator builds `-PreactNativeArchitectures=x86_64 --max-workers=2`.

## What the sites do (checked 2026-12-17; the parser follows this)
- Search: `GET {base}/?s={query}&post_type=wp-manga`. Each result is in `.c-tabs-item__content`; its link is `.post-title a` (MangaRead/KissManga use `h3.h4`, ManhwaTop `h2.h5`); its cover is `.tab-thumb img`; genres, when shown, are in `.mg_genres .summary-content a`.
- Title page (the result link): genres in `.genres-content a`, description in `.summary__content`, cover in `.summary_image img`.
- Chapters: `POST {titleUrl}ajax/chapters/` (empty body, Referer = the title URL) returns `li.wp-manga-chapter`, each with `a[href]` (the chapter) and `.chapter-release-date`; newest first. Fall back to `li.wp-manga-chapter` on the title page itself when the POST returns none.
- Chapter page: images are `.reading-content img.wp-manga-chapter-img`. Their address is in `data-src` / `data-lazy-src` / `srcset` on lazy-loading sites (ManhwaTop's `src` is a `loading6.svg` placeholder), else in `src`. Values are padded with whitespace and newlines: trim them.
- Images load without a Referer on all four; send `Referer: {base}/` anyway.
- Ravenscans answers `403` with header `cf-mitigated: challenge`, so its template is unknown until passed in the app (Task 5).

## Review Focus
1. A site is down, slow or behind a check: search still shows the other sites' results, and that site says "Couldn't reach {name}" (Task 4 test `one failing source doesn't hide the others`).
2. Lazy-loaded pages: the reader shows the real image, never the loading placeholder (Task 2 test `prefers data-src over a placeholder src`).
3. A blocked genre is visible only on the title page, not in search: opening it shows no chapters and can't be read (Task 3 test `blocked title has no chapters`; Task 8 check).
4. An adult title opened with the switch off: the title page says Adult titles are off and offers no chapters (Task 3 test `adult gate`; Task 8 check).
5. Relative or padded addresses in a site's HTML: every address the parser returns is absolute and trimmed (Task 2 test `addresses are absolute and trimmed`).

---

### Task 1: The app shell

**Files:**
- Create: `apps/reader/{package.json,app.json,tsconfig.json,metro.config.js,babel.config.js if Streaming has one,.gitignore}`, `apps/reader/src/host.ts`, `apps/reader/src/app/_layout.tsx`, `apps/reader/src/app/(tabs)/{_layout,index,search,settings}.tsx` (placeholders), `apps/reader/tests/smoke.test.ts`
- Copy from `apps/streaming` and keep as the reader's own: `src/ui/{kit,theme,TabBar.tsx,ZenithMark.tsx}`, `src/store/{snack,snackQueue,toast}.ts` (only what the kit needs; drop player- and TV-specific parts)

**Interfaces:**
- Produces: a running Expo app with tabs **Library** (`index`), **Search**, **Settings**; `@/` alias for `src/`; `npm test` runs `node --test tests/*.test.ts`; `npm run typecheck`.

- [ ] **Step 1:** Write `package.json` with Streaming's versions for: expo, expo-router, react, react-native, react-query, zustand, async-storage, expo-image, expo-font + Inter, expo-haptics, expo-constants, expo-linking, expo-splash-screen, expo-status-bar, expo-system-ui, lucide-react-native, gesture-handler, reanimated, worklets, safe-area-context, screens, svg, react-native-webview, netinfo, plus `node-html-parser` (latest) and `@zenith/api` (`file:../../packages/api`). Scripts: `start`, `android`, `typecheck`, `test`.
- [ ] **Step 2:** `npm install` in `apps/reader`. Expected: no peer errors about react / react-native.
- [ ] **Step 3:** Copy the kit and theme; app.json with the Global Constraints' package, name and scheme; tab placeholders.
- [ ] **Step 4:** `tests/smoke.test.ts`: `assert.equal(1 + 1, 2)` (proves the runner); run `npm test` and `npm run typecheck`. Expected: PASS, no type errors.
- [ ] **Step 5:** Prebuild and build for the emulator; install; it opens on Library. Expected: three tabs, Zenith theme.
- [ ] **Step 6:** Commit `reader: app shell`.

### Task 2: The Madara parser (pure)

**Files:**
- Create: `apps/reader/src/sources/types.ts`, `apps/reader/src/sources/madara.ts`, `apps/reader/tests/madara.test.ts`, `apps/reader/tests/fixtures/{mangaread,kissmanga,manhwatop,mangagg}-{search,title,chapters,chapter}.html`

**Interfaces:**
- Produces (types.ts):
  - `SourceId = 'kissmanga' | 'mangagg' | 'manhwatop' | 'mangaread' | 'ravenscans'`
  - `TitleRef { source: SourceId; url: string; name: string; cover: string | null; genres: string[] }`
  - `TitleDetails extends TitleRef { description: string }`
  - `ChapterRef { url: string; name: string; date: string | null }`
- Produces (madara.ts): `parseSearch(html: string, base: string, source: SourceId): TitleRef[]`, `parseTitle(html: string, url: string, source: SourceId): TitleDetails`, `parseChapters(html: string, base: string): ChapterRef[]`, `parseChapterImages(html: string, base: string): string[]`.

- [ ] **Step 1:** Save fixtures from each site with the probe in the plan's "What the sites do" (one search for "solo leveling", its first title, its `ajax/chapters/` reply, its newest chapter). Trim each to the `body` part the parser needs.
- [ ] **Step 2:** Write the failing tests:
  - `search finds titles on every Madara site`: for each fixture, `parseSearch(...).length > 0`; the first result has a `name`, a `url` starting with the site's base, and `source` set.
  - `title has genres and a description`: MangaRead's Solo Leveling → `genres` includes `'Action'`; `description` starts with `'A brief description'`.
  - `chapters come newest first`: MangaRead → first `url` ends `chapter-200/`, `length === 200`.
  - `prefers data-src over a placeholder src`: ManhwaTop chapter → no result ends with `.svg`; `length > 0`.
  - `addresses are absolute and trimmed`: every image and link from every fixture matches `/^https:\/\/\S+$/`.
- [ ] **Step 3:** Run `npm test`. Expected: FAIL (module not found).
- [ ] **Step 4:** Implement with `node-html-parser`, using the selectors in "What the sites do". Image address order: `data-src`, `data-lazy-src`, the first `srcset` entry, `src`, skipping `loading*.svg` and `data:` values. Resolve with `new URL(value.trim(), base)`.
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** Commit `reader: Madara parser with saved pages from four sites`.

### Task 3: Sites and the adult and blocked rules (pure)

**Files:**
- Create: `apps/reader/src/sources/sites.ts`, `apps/reader/src/sources/safety.ts`, `apps/reader/tests/safety.test.ts`

**Interfaces:**
- Produces: `SITES: { id: SourceId; name: string; base: string; template: 'madara' | 'unknown'; adultGenres: string[] }[]` (the five, in Salim's order: Ravenscans, KissManga, MangaGG, ManhwaTop, MangaRead; Ravenscans `template: 'unknown'` until Task 5); `isBlocked(genres: string[]): boolean`; `isAdult(genres: string[], source: SourceId): boolean`; `canShow(t: { genres: string[]; source: SourceId }, adultOn: boolean): boolean`.

- [ ] **Step 1:** Failing tests:
  - `blocked genres are blocked on every site`: `isBlocked(['Action','Lolicon']) === true`; `isBlocked(['shotacon-genre']) === true`; `isBlocked(['Action']) === false`.
  - `adult gate`: `isAdult(['Smut'], 'mangaread') === true`; `isAdult(['Ecchi'], 'manhwatop') === true`; `canShow({genres:['Smut'],source:'mangagg'}, false) === false`; `… , true) === true`.
  - `blocked title has no chapters`: `canShow({genres:['Lolicon'],source:'mangagg'}, true) === false`.
  - `the switch never unblocks`: same as above with `adultOn` true, for all five sources.
- [ ] **Step 2:** Run; expect FAIL. Implement: `adultGenres` per site from the checked lists (ecchi, smut, doujinshi, yaoi, plus mature, adult, hentai). Match lower-cased, with `-genre`, `-manga-genre`, `-genre-new` and `-hot` suffixes stripped from slugs.
- [ ] **Step 3:** Run; expect PASS. Commit `reader: sites, adult and blocked rules`.

### Task 4: Fetching from the sites, and search on all at once

**Files:**
- Create: `apps/reader/src/sources/http.ts`, `apps/reader/src/sources/index.ts`, `apps/reader/tests/searchAll.test.ts`

**Interfaces:**
- Consumes: Task 2 parser, Task 3 `SITES`/`canShow`.
- Produces:
  - `class SiteBlocked extends Error { site: SourceId }` (a Cloudflare check: status 403/503 with `cf-mitigated: challenge`, or a body containing `Just a moment`)
  - `fetchText(url: string, opts?: { method?: 'GET'|'POST'; referer?: string; signal?: AbortSignal }): Promise<string>`, with a 20 s timeout and the same mobile Chrome User-Agent the WebView uses
  - `search(source: SourceId, q: string): Promise<TitleRef[]>`, `getTitle(ref)`, `getChapters(ref)`, `getPages(source, chapterUrl)`
  - `searchAll(q: string, adultOn: boolean, fetcher = search): AsyncIterable<{ source: SourceId; status: 'ok' | 'blocked' | 'failed'; results: TitleRef[] }>`, yielding each site as it finishes, with results filtered by `canShow`.

- [ ] **Step 1:** Failing tests with a fake `fetcher`:
  - `one failing source doesn't hide the others`: one source throws `Error`, one throws `SiteBlocked`, the rest return one result each → 5 yields: three `ok`, one `failed`, one `blocked`.
  - `results arrive as each site finishes`: delays 50/10 ms → the 10 ms one is yielded first.
  - `adult results are hidden when the switch is off`: a fake result with `genres:['Smut']` is absent with `adultOn=false`, present with `true`.
- [ ] **Step 2:** Run; FAIL. Implement. `getChapters`: the POST first, the title page's list when it's empty.
- [ ] **Step 3:** Run; PASS. Commit `reader: fetch from the sites, search on all at once`.

### Task 5: Passing a Cloudflare check (Ravenscans)

**Files:**
- Create: `apps/reader/src/features/cloudflare/CloudflarePass.tsx`, `apps/reader/src/features/cloudflare/useSitePass.ts`

**Interfaces:**
- Produces: `CloudflarePass({ site, onPassed, onCancel })`, a full-screen sheet with a WebView on `site.base`, the same User-Agent as `fetchText`, and a "Checking {name}…" header. It calls `onPassed` when the page's title stops being the check page (poll `document.title` via injected JS), then closes. `useSitePass()` opens it when any query throws `SiteBlocked`, and retries that query after `onPassed`.

- [ ] **Step 1:** Implement. RN's `fetch` on Android shares cookies with the WebView, so the pass carries over. Verify, don't assume.
- [ ] **Step 2:** On the emulator: search "solo leveling" → Ravenscans shows the sheet → it passes → Ravenscans results appear. Then save a Ravenscans search, title and chapter as fixtures. If it's Madara, set `template: 'madara'` and add it to Task 2's tests. If not, leave `template: 'unknown'` (Search shows "Not supported yet") and note it for Salim.
- [ ] **Step 3:** Commit `reader: pass Cloudflare checks in the app`.

### Task 6: Library, progress and settings (pure models + stores)

**Files:**
- Create: `apps/reader/src/store/{libraryModel,library,progressModel,progress,settingsModel,settings}.ts`, `apps/reader/tests/{library,progress,settings}.test.ts`

**Interfaces:**
- Produces:
  - `useLibrary` with `saved: (TitleRef & { savedAt: number; knownChapters: number })[]`, `save(ref)`, `remove(url)`, `isSaved(url)`
  - `useProgress` with `byTitle: Record<titleUrl, { chapterUrl: string; chapterName: string; page: number; readChapters: string[]; at: number }>`, `setPage(title, chapter, page)`, `markRead(title, chapterUrl)`
  - `useSettings` with `adultTitles: boolean` (default `false`), `mangaMode: 'strip' | 'pages'` (default `'strip'`), `pagesDirection: 'rtl' | 'ltr'` (default `'rtl'`)
  - Pure `newChapters(saved, latestCount): number`
- [ ] **Step 1:** Failing tests: `settings default to adult off and strip`; `a saved title survives a reload, bad entries are dropped` (models read JSON like Streaming's `mergeSettings`); `progress keeps the furthest page and marks read`; `newChapters counts only the extra ones`.
- [ ] **Step 2:** Implement the models; the stores persist them with AsyncStorage. Run; PASS. Commit `reader: library, progress and settings`.

### Task 7: Search tab
**Files:** `apps/reader/src/app/(tabs)/search.tsx`, `apps/reader/src/features/search/SiteSection.tsx`
- [ ] **Step 1:** A search field. Submitting runs `searchAll` and shows one section per site in `SITES` order: a header with the name, and a spinner, a row of covers, "Nothing found", "Couldn't reach {name}" with Retry, or "Checking {name}…" (the pass). Tapping a cover opens `title/[source]/[url]` (URL-encoded).
- [ ] **Step 2:** Emulator: search "solo leveling" → at least the four Madara sites show covers. Commit `reader: search all sites`.

### Task 8: Title page
**Files:** `apps/reader/src/app/title/[source]/[url].tsx`
- [ ] **Step 1:** Cover, name, genres as chips, description (expandable), Save button, the chapter list (newest first, read ones dimmed, "Continue: {chapter}" at the top when there's progress). Adult with the switch off: "Adult titles are off. Turn them on in Settings." and no chapters. Blocked: "This title can't be shown." and no chapters.
- [ ] **Step 2:** Emulator: open Solo Leveling on MangaRead → 200 chapters. Open an ecchi/smut title with the switch off → the notice. Commit `reader: title page`.

### Task 9: Reader
**Files:** `apps/reader/src/app/read/[source]/[chapter].tsx`, `apps/reader/src/features/reader/{Strip,Pages}.tsx`
- [ ] **Step 1:** Loads `getPages`. **Strip:** a vertical list of `expo-image` pages at full width, with height from each image's own ratio once loaded; `headers: { Referer: base + '/' }`. **Pages:** a horizontal pager, `pagesDirection` deciding the order. Tap toggles a bar with the chapter name, previous/next chapter and a page counter. Progress is saved as you scroll (`setPage`); reaching the last page marks the chapter read.
- [ ] **Step 2:** Emulator: read a ManhwaTop chapter (lazy images) start to end, with no placeholder images. Leave and reopen → it resumes on the same page. Next chapter works. Commit `reader: read chapters`.

### Task 10: Library and Settings tabs
**Files:** `apps/reader/src/app/(tabs)/index.tsx`, `apps/reader/src/app/(tabs)/settings.tsx`
- [ ] **Step 1:** Library: Continue reading (latest progress first), then saved titles as a grid with a "N new" badge (`newChapters`, refreshed by pull-to-refresh). Empty state: "Save titles from Search to find them here."
- [ ] **Step 2:** Settings: Adult titles switch (a dialog "Show adult titles? Titles marked 18+ will show in Search on this phone. Only turn this on if you're 18 or older." / Show them / Cancel), Manga reading (Strip / Pages), Pages direction (Right to left / Left to right), and the list of sites with their status from the last search.
- [ ] **Step 3:** Emulator: save a title, read a chapter, come back → Continue reading shows it. Commit `reader: library and settings`.

### Task 11: Whole-app check
- [ ] Run `npm test` and `npm run typecheck` in `apps/reader`, and the other apps' tests (nothing outside `apps/reader` should change, apart from the README's layout tree).
- [ ] Emulator walk-through of the spec's "Done when", with screenshots.
- [ ] README: add `apps/reader/` to the layout tree. Commit `reader: version 1 checked`.
- [ ] Phone install only when Salim asks.
