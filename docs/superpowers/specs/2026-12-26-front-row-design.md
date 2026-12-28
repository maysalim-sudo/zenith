# Front row: a new look for Zenith

> **Not approved.** On 2026-12-26 Salim asked for a desktop design of its own instead of one structure shared with the phone. The new one is `2026-12-26-desktop-ux-design.md`.

Status: draft, waiting for Salim's approval (2026-12-26).
Pictures: `.claude/mockups/2026-12-26-front-row/` (git-ignored: they contain show artwork).

## Why
Salim, 2026-12-26: the interface is "trashy rn". The review of the main screens in the Windows
desktop app found:

1. Two sets of parts are mixed: Tracker's `src/components` and the kit in `src/ui/kit`. Two rows
   of tabs on one screen mark the selected tab differently.
2. Teal marks the main button *and* everything selected, so nothing stands out.
3. Too many controls come before the content (Search shows about 40 filter buttons; Watch has
   four rows of controls).
4. The artwork is small and the space around it is empty.
5. The faint grey text is about 2.8:1 against the page. The usual minimum is 4.5:1.
6. Titles sit at different heights, the Add button floats out of line, and the sidebar disappears
   on Browse and title pages.

## Goal
Opening Zenith feels like taking your seat: what you were watching fills the front row, and one
button plays it. Everything else is quieter.

**Not goals:** new features, new servers or manga sites, the website, Zenith Music, iPhone,
light mode.

**It has failed if** a feature or setting that exists today can no longer be reached, if a theme
looks broken, or if opening Home feels slower.

## Approaches considered
| | For | Against |
|---|---|---|
| Tidy up only | Fastest; low risk | Still small posters on black; does not fix "trashy" |
| **A. Front row (chosen)** | Strongest look; works on phone and desktop | Fewer titles at once |
| B. Compact list with a details panel | Fast with a big library | Plain; mostly suited to desktop |

Salim chose **A, with B's list as a view in the Library**.

## Rules for every screen
These also go into a short `apps/zenith/DESIGN.md`, so later work keeps to them.

1. **One main button per view, in the accent colour.** The accent is otherwise only for progress,
   text links, switches that are on, and the keyboard focus ring.
2. **Selected is a light fill with white text**, never the accent: tabs, chips, sidebar, seasons,
   servers. A chip that filters also gets a check mark, so colour is not the only sign.
3. **At most two rows of controls** before the content. Longer choices go in a menu or a panel.
4. **Two greys for text:** secondary `#A3A9AA`, tertiary `#8E8E93`. The lowest contrast of
   either, on any of the six themes and four surfaces, is 4.6:1. The old 32% white stays only for
   decoration and disabled things.
5. **One left edge and one title height** on every screen. Add and other page actions sit in the
   title row, on the right.
6. **Text over a picture always has the page colour behind it** (at least 72% cover), and
   buttons over a picture use the glass style chosen in Settings.
7. **Show artwork, not episode stills,** in large pictures. A still can spoil the episode.
8. **Every control shows a visible ring** when reached with the keyboard.
9. Existing motion values only. Pictures fade (220 ms), nothing slides or zooms by itself, and
   Reduce motion turns fades off.

## One set of parts
Everything uses `src/ui/kit`. The parts in `src/components` that have a twin there (Button, Chip,
IconButton, Segmented, Text, search field, empty state, skeleton, press) are replaced and deleted.
Parts without a twin (posters, progress bar, stats, boot and crash screens) stay and take the rules.

New kit parts:
- **Tabs:** words with a line under the selected one. For page sections (TV shows · Movies,
  Library · Upcoming · Browse). Segmented stays for settings.
- **MenuButton:** a button showing the current choice ("Any status") that opens a menu.
- **WideCard:** landscape picture, progress line, title, one line of details, check button.
- **ListRow:** small poster, title, details, status, progress, actions.
- **FrontRow:** the large picture with title, facts and buttons.
- **PageHeader:** title, tabs and actions in one row at one height.

## Screens

### The frame (desktop)
- The sidebar stays on **every** screen except the chapter reader, the full-screen player,
  theater mode and sign-in.
- It has no border or panel of its own; the page runs behind it.
- "Saved on this device · Sign in" sits at its foot for guests, instead of a banner on Home and You.
- On the phone the bottom bar stays as it is, with the selected tab in white. The guest note is
  one line at the end of Home and You.

### Home
1. **Header:** TV shows · Movies, sort, Add.
2. **Front row.** Which title: the one you stopped partway through most recently (show or movie,
   from your library); otherwise the first in Up next, in your chosen order.
   - Title; then "S2 E4 · Woe's Hollow · 50 min", or "23 min left" if you started it.
   - **Play S2 E4** or **Resume S2 E4** · Mark watched · Episode info.
   - After Mark watched, it moves on to that show's next episode, with Undo as today.
   - It never rotates by itself, and its title is not repeated in Up next.
   - On the Movies tab it is the movie you stopped partway, otherwise the first on your list, with
     year and length, **Play**, Mark watched and Open. Up next is then your movies to watch.
3. **Up next.** Wide cards. The line shows how far you are through the show; the text shows the
   next episode and how many are left.
   - Clicking the picture plays; clicking the title opens its page. The check button marks watched
     with today's saving and done feedback.
   - Anything else you left partway comes first, whichever tab is open, so nothing you started is
     hidden.
   - Desktop: cards fill the width, up to two rows. Phone: one row that scrolls sideways.
   - An episode that hasn't aired yet says "Airs Friday" and has no play or check, as today.
   - **Show all** opens the full list in place, as list rows. Swipe to mark watched lives on these
     rows on the phone, because it would clash with sideways scrolling on the cards.
4. **Keep reading:** manga covers with the chapter.
5. **New this week**, then **Up to date** (with "In 3 days", and Hide as today).
6. **Zenith Music** tile on Android, as today.

Empty library: the front row shows a trending title with Play and Add to Library, and one line
saying your shows will appear here.

### Watch
- **Header:** Watch, then Library · Upcoming · Browse, then Add.
- **Library, second row:** find box · All types · Any status (with counts in the menu) · sort ·
  grid or list.
- **Grid:** posters, as today. **List:** list rows. The choice is remembered on the device, and
  Settings › Library can change it too. Grid is the default.
- The list shows the next episode for shows you're watching, and the year for everything else.
  Play and check appear where they apply. On the phone a row is poster, title, next episode and a
  check, with the progress line underneath.
- **Upcoming:** list rows grouped by day, each keeping its countdown.
- **Browse:** the same front row for the pick of the day, then the rows you chose in Settings. The
  full Browse page gets its filters as menus in one row.

### Title page
- The player stays at the top, as approved on 2026-12-23.
- Before you press play, the picture carries the title, facts and **Play S1 E1**, like Home.
- Under it, one row: Trailer · **Server: vidlink** (menu of all five) on the left; Theater, Mini
  player, Lights off and Reload as icons with names on hover, on the right. On the phone these four
  are in a menu.
- Status, rating, seasons, cast and similar titles keep their places.
- The accent comes from the poster when Poster colour is on, as today.

### Search
- One box, then All · Shows · Movies · Anime · Manga as tabs, with **Filters** and **Sort**.
- Desktop: the filter column stays, but each group is closed and shows its choice ("Genre: Drama").
  Active filters appear as removable chips above the results.
- Results are a poster grid with a small Add button on each picture; "In library" shows as a check.
- Before you type: recent searches with Clear, categories, then trending.
- Under Manga, **Browse by site and genre** stays, and manga from several sites stays merged.

### Read
- Front row for manga: the cover on the left, its blurred copy filling the back, and
  **Continue chapter 12**.
- Search manga stays in the header.
- Then Continue reading and your shelves, with their counts, "3 new" badges and "12 / 40 read".
  Long-press, or right-click on desktop, still moves a title to another shelf. A cover that fails to load shows the title on a plain
  card instead of an empty box.
- The reader itself does not change here.

### You and Settings
- **You:** titled "You", not "Zenith". With nothing watched, the chart and the big zero are replaced
  by one line and a button to Home. Otherwise it is the same content.
- **Settings:** same groups and order, new selected style, sidebar visible.
- Sign-in, Trakt, sheets, menus, boot and crash screens take the shared parts.

### Mouse and keyboard (desktop)
- Right-click a card, poster or row (long-press on the phone): Play · Mark watched · Episode info ·
  Open · Change status · Remove.
- Hovering a wide card brightens it and shows a play symbol. Esc closes menus, dialogs and theater
  mode.

## When things go wrong
| Case | What you see |
|---|---|
| No wide picture | The poster, blurred behind and sharp on the right |
| Picture still loading or failed | The page colour with title and buttons already usable |
| Long title | Two lines, then "…"; the full title is on its page |
| Offline | Saved library and pictures, as today; Play explains it needs a connection |
| Slow or failed request | The existing slow hint and Try again, in the new style |
| Short window | The front row is 42% of the window height, never under 300 or over 460 |

## Where the information comes from
No server change is needed. The server already sends the wide picture, next episode, its length and
how many are left. `mergeUpNext` in `src/watch/lib/home.ts` already joins Up next with saved places.
Pictures load at 1280 wide for the front row and 780 for cards. The Library view is one new setting,
`libraryView: 'grid' | 'list'`, default `grid`.

## Order of work
Each step works on its own and ends with tests, a type check and screenshots at 1280×800 and
390×844. Nothing is committed unless Salim says so.

1. **Foundation:** greys, accent rule, focus ring, new kit parts, old twins replaced, DESIGN.md.
   The whole app already looks more consistent after this.
2. **Frame:** sidebar on every screen, page header.
3. **Home.**
4. **Watch:** Library grid and list, Upcoming, Browse.
5. **Title page.**
6. **Search.**
7. **Read, You, Settings and the rest.**
8. **Final check:** every screen on all six themes, keyboard only, Reduce motion on, large text;
   a Windows build, driven like the last one.

## Tests
- Which title is in the front row, and the order of Up next (pure functions, test first).
- `libraryView`: default, saved, and a bad saved value.
- Contrast: both greys at least 4.5:1 on every theme and surface.
- `noRawValues` keeps passing. A new check fails if a deleted `src/components` twin is imported.

## Decisions made for Salim (say if any is wrong)
- Clicking a card's picture **plays**; the title opens the page.
- Swipe to mark watched moves from Home's cards to the full list.
- The five servers go into one menu instead of five buttons.
- Grid stays the default Library view.
- The new greys are for this app only; Zenith Music keeps its own.
- The ManhwaTop pictures, narrow manga pages and muted vidlink are separate fixes, not part of this.
