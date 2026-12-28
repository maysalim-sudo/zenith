# Zenith desktop: its own UX

Approved by Salim 2026-12-26 from the FigCraft pictures
(`.claude/mockups/2026-12-26-desktop-ux/screens/01`–`14`, kept out of the public repo).
Replaces `2026-12-23-desktop-layout-design.md` and `2026-12-26-front-row-design.md`.

The pictures are the authority for how a screen looks. This document is the authority for what
it does, and for the places where the pictures showed something Zenith has no data for
(marked **Differs from the picture**).

## Why

The desktop app is the phone layout made wider: big rounded cards, a floating +, one action per
screen, nothing on right-click. Salim: "very wrong and not what I want". A desktop app is used
with a mouse and keyboard, in a big window, next to other windows. It should show a lot at once,
let you act on many things at once, and be fast from the keyboard.

## Goals

- One window: sidebar, list, details pane. Pick a title and see it without leaving the list.
- Everything has a right-click menu, and the common things have a key.
- A plan for the evening (Tonight), a real week calendar, a reader that uses the width.
- **Nothing is lost.** Every feature the app has today stays reachable (table below).

**Not goals:** iPhone, a public website, new server features, redesigning the phone, the Music app.

**Would make it a failure:** a screen that is still the phone's screen in a wide column; a feature
that quietly disappeared; anything changed on the phone.

## Approaches considered

| | What | Outcome |
|---|---|---|
| Phone layout, stretched | What steps 1–7 on this branch did | Rejected by Salim |
| "Front row" | One shared layout, dressed up for wide screens | Dropped: still one design for two devices |
| **Own desktop UX** | Its own shell and screens; shares only data, rules and theme colours | **Chosen** |

## Rules

- Desktop screens live in `apps/zenith/src/desktop/`. They reuse the data hooks, stores and pure
  rules, never the phone's screens. The phone's files change only to hand over to a desktop screen.
- The desktop app is always the desktop layout, whatever the window's width. In a browser it
  needs 900 px, as now.
- Accent colour only for: now, where you are, progress, and the selection ring. The main button is
  white with ink text.
- All six themes work. Every text colour is at least 4.5:1 on its surface.
- Type 26 / 22 / 18 / 16 / 14 / 13 / 12 / 11. Corners: rows 7, segments 6–8, menus 10, dialogs 14,
  posters 6.
- No motion on things you do all day (changing shelf, selecting, opening a menu). Reduce motion is
  followed everywhere else.
- Nothing works only on hover: every hover button is also in the right-click menu.

## The window

- **Title bar**, 44 px, drawn by Zenith: logo, hide sidebar, back, forward, search box
  ("Search or type a command", Ctrl K), minimise, maximise, close. Drag it to move the window,
  double-click to maximise. *Cost: Windows' snap-layout popup doesn't show over our maximise
  button; Win+Z and dragging to an edge still work.*
- **Sidebar**, 232 px: Tonight, Calendar, Discover, Stats; **Watch** Watching, Up to date, Plan to
  watch, Completed, Paused, Dropped; **Read** Reading, Plan to read, On hold, Completed, Dropped;
  each shelf with its count. Foot: account, when it last synced, settings.
- **Rail**, 56 px, icons only, instead of the sidebar: while watching, below 1100 px, or when you
  hide the sidebar.
- **Details pane**, 340 px, on Watch and Read shelves; hidden below 1100 px or when switched off.
- Smallest window 900 × 560. The size and place are remembered; a place on a screen that's no
  longer there falls back to the centre.
- Back and forward go through pages and shelves, as in a browser (also Alt ← / →, mouse side
  buttons).

## Screens

**1 Tonight** (opens first). A strip of time starting now, 4.8 px a minute; each thing is a block
as wide as it is long. Drag to reorder, or Shift ← / → from the keyboard. Heading: "4 things,
3 h 38 min. You'd finish at 23:50." **Clear**, **Add**, **Play from the top**. The dashed slot
gives the time left to the strip's right edge, when that's 15 minutes or more. A block is never
narrower than 96 px; the hour marks move with the blocks, so they stay true. Longer evenings
scroll sideways. Things without a known length count as 45 min (episode) or 110 min (film) and
are shown with "about". Marking something watched takes it off. The plan is kept until you clear it.
Below: **Up next** (All / Shows / Movies, today's sorts), **New this week**, **Keep reading**.
Empty plan: "Nothing planned. Add something, or press T on any title."

**2 Watch shelf, grid.** Posters 122 px (size setting), progress line, "S2 E7 · 4 left". One click
selects and fills the details pane; double-click or Enter opens. All / Shows / Movies / Anime,
Filter (genre, year, your rating), Sort, grid or list.

**3 Watch shelf, list.** Columns Title, Kind, Length, Year, Your rating, Genre, Added; click a
heading to sort. Tick boxes, Shift and Ctrl selection, and a bar with what you can do to all of
them: Add to Tonight, Move to, Mark watched, Remove.
**Differs from the picture:** Rating is *your* rating; Zenith doesn't store the public one.

**4 Details pane.** Backdrop, facts, Play, status menu, …, how far you are, time left, season menu,
Mark all watched, episodes with ticks. For manga: cover, Read Ch. 61, newest first, Go to chapter,
chapters.

**5 Title page.** Art on the right, big title, facts, public rating, overview, Play, Tonight,
status, Trailer, …; seasons; episodes with stills; Cast, Details, More like this. "Specials" is
listed as a season but can't be ticked, as now.

**6 Watching.** Rail, video, episodes and "From Tonight" docked at the right, about-this-episode
and the server under the video. "Ends at 23:50, or 21:05 if you stop here." Buttons for theater,
picture in picture, full screen, lights off, reload.

**7 Picture in picture.** A small window that stays on top, 480 × 270, so you can use the rest of
Zenith. The video's page can't be carried between windows, so it **loads again at the same second**;
expect a few seconds. Bringing it back does the same. On Linux the desktop decides whether it may
stay on top.

**8 Calendar.** A week in columns, ‹ › Today, Week / Month / List, All / Shows / Movies. *Week changed on 2026-12-28, see "Calendar week" at the end.*
**Differs from the picture:** no air times (the server only knows the day) and no Manga tab (the sites
don't say when chapters come). The server sends only from today on, so Zenith keeps the days it has
seen; earlier days fill in as you use it. Movies are those on Plan to watch with a release date ahead.

**9 Discover.** Shows / Movies / Manga; genre, country, year, rating, language, status, sort. With no
filter: "Because you're watching X", then the rows you chose in Settings, then the endless grid.
**Quick picks** menu (K-dramas and the others) and **Pin this** keep today's Browse. Manga keeps its
sources, types, genres, status, sorts and the "needs a check" button.

**10 Search and commands (Ctrl K).** Your library first, then things to do, then everything else and
manga. ↑ ↓ Enter; Tab shows what you can do with the picked line; Esc closes. "See all results" opens
Discover with the words in it.

**11 Read shelf and reader.** Covers 148 px, "3 new". All / Manga / Manhwa: titles whose kind isn't
known show only in All. Reader: strip, one page or two pages; right to left or left to right; chapter
menu; page pictures at the side; progress at the foot. In two pages, a wide picture (a spread) stands
alone, and the first page stands alone.

**12 Stats.** All / Shows / Movies; This month / This year / All time; four numbers; hours each month;
library by status; top genres; **top shows** (kept from today, not in the picture).
**Differs from the picture:** pointing at a month gives its hours only; episodes per month aren't stored.

**13 Settings** (Ctrl ,). A dialog, 940 × 680: Look, Up next, Library, Discover, Player, Reading,
Account, Privacy, and a search box. New: **Poster size** (100–200, starts at 122; also Ctrl + scroll),
**Rows in lists** (Comfortable 47, Compact 36), **Details pane** (on), **Reader: two pages**.
**Differs from the picture:** Discover's rows move with arrow buttons and leave out what only the phone
shows; the manga sources stand inside Reading; the TMDB notice is at the foot of every group.
Settings opens over whatever is there. A video under it pauses, and keys stay in the dialog.

## Keyboard and mouse

| Where | Keys |
|---|---|
| Anywhere | Ctrl K search · Ctrl , settings · Ctrl B sidebar · Alt ← → back, forward · Ctrl 1–4 the first four pages · Esc close or clear |
| A shelf | arrows move · Shift + arrows, Ctrl + click, Ctrl A select · Enter open · Ctrl Enter in a new window · Space play · T Tonight · W watched · Ctrl C copy link · Del remove · Menu key or Shift F10 the right-click menu |
| Tonight | Space play from the top · ← → pick a block · Shift ← → move it · Del take off |
| Player | as now, plus S skip intro, L lights off, P picture in picture, T theater, W watched |
| Reader | ← → by reading direction · Space · Home, End · [ ] chapters · F full screen |

Letter keys go by the key's place as well as its letter, so they work on an Arabic layout. Keys do
nothing while you type in a box, and only Esc works on the page behind an open dialog or menu.

Removing is undone from the bar at the bottom, never asked about first. For more than one title, one
Undo brings all of them back.

## Where today's features go

| Today | On desktop |
|---|---|
| Home (continue, this week) | Tonight |
| Watch: Library, Upcoming, Browse | Watch shelves, Calendar, Discover |
| Search tab, + button | Ctrl K, Discover, Add on Tonight |
| Browse rows, order, pinned filters | Discover; Settings → Discover |
| Big poster at the top | Phone only: Discover has no big poster. Setting hidden on desktop |
| Status, rate, remove sheet | Status menu, … menu, right-click (rating is a row of stars) |
| Season and episode pages | Inside the title page; an old link opens the title page at that season |
| Player on the title page, mini player | Watching, picture in picture |
| Server list, server's own controls, reload, trailer | Watching (Server menu, …) |
| Gear menu and All settings in the player | Same, in the player |
| Manga search, sources, one source's list | Discover → Manga; Settings → Reading → Sources |
| Manga title page (mark read up to here, bulk, shelves, open on site) | Same page, laid out for desktop |
| Top shows, breakdowns | Stats |
| Sign in, Trakt, sign out | Account menu at the sidebar's foot; Settings → Account |
| Not signed in | Foot says "On this computer", with Sign in |
| Zenith Music link | Android only, as now |
| Adult titles question, TMDB notice | Same, saying "this computer" |

## More than one window

"Open in a new window" and picture in picture run a second copy of the app's page. Changes made in one
must show in the others, and an older copy must never overwrite a newer one: each window reloads what
another window saved, as soon as it's saved. Only the first window talks to the server in the
background (manga sync, Trakt). Closing the first window closes the others.

## When things go wrong

- **Offline:** saved shelves still show; the foot says "Offline, showing what's saved".
- **Loading:** grey shapes in the size of the real thing. After 5 s: "Still loading…".
- **A failed request:** says what failed, with Try again, only in the part that failed.
- **No server plays it:** as today, plus the Server menu under the video.
- **An empty shelf** says what goes there and how.

## Constraints

- No new packages. No server change or deployment. Nothing pushed, published or committed without
  Salim's word.
- Windows and Linux both. `node_modules` in the shared folder belongs to Linux; don't reinstall it.
- Lolicon and shotacon stay blocked everywhere, including new windows, Ctrl K and Discover.

## How it's checked

Rules (sorting, selection, time strip, keys, page pairs, weeks) are pure and tested with
`node --test`. Each stage ends by running the app and comparing it with its picture at 1440 × 900 and
900 × 720. The last stage checks six themes, keyboard only, and both systems.

## Left to the builder

File splits inside `src/desktop/`, exact hover shades within the contrast rule, skeleton shapes.

## Calendar week (2026-12-28, asked for by Salim: too much empty space)

- The week is a short strip, as tall as its fullest day. Month and List did not change.
- **Coming up:** each show once, soonest first, with a countdown. Titles with no date fill the row or stand behind "Show all".
- **For the free evenings:** unfinished shows, fewest episodes left first (films on the list under Movies), up to three rows if the window has room.
- **Planning:** drag a picture onto a day, or use its Plan button or "Plan for" in the right-click menu. A plan has a dashed outline. Move it by dragging or by menu; take it off with ×, Del or the menu. All have Undo. Esc drops a drag. Past days can't be planned.
- Only the title is saved for a day, on this computer only (`zenith-desktop:plans:<person>`). The episode is worked out from what comes next in the show, going on from day to day.
- Today's plan is Tonight's own list. When a planned day comes, or was missed, the main window moves it into Tonight.
- While dragging, the strip stays at the top of the page, and it scrolls sideways at its edges in a small window.
- Code: `apps/zenith/src/desktop/calendar/`; rules tested in `tests/desktop-plans.test.ts`.
- Not checked: Linux, a real screen reader.

## Updates (2026-12-28)

- **Settings → Updates**: one line saying how it stands, with one button (Check for updates, Update, Restart now, Try again), and the switch *Update by itself*, on from the start.
- **Sidebar**, above the account: a row only while there is something to do ("Zenith 2.1.0 is ready · Restart"). The rail shows an icon that opens Settings → Updates. No dialog and no toast.
- By itself it downloads, then installs when Zenith closes. Closing never brings Zenith back; *Restart* does.
- Opening Zenith a second time brings the running window to the front.
- How it works, and how a release is made: `apps/zenith/RELEASE.md`.
