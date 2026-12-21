# Zenith all-in-one, step 5: one Watch world — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Zenith plays what it tracks. Streaming's player moves in, so Play / Resume works from the title page, the season list, the episode sheet and Up Next; Watch gets Streaming's Browse (big poster, rows, pinned filters); the player's settings join Settings. One title page, one list.

**Architecture:** Zenith's title page (Tracker's: seasons, episode sheet, watched marks, status) stays the one title page; its "Watch in Zenith Streaming" link becomes an in-app Play / Resume. Streaming's player (`src/player`, the `play/[type]/[id]` screen, the `zenith-player` native module, the WebView patch with the ad and tracker blocklist, the frame script build) moves to `apps/zenith/src/watch/`, as do its Home rows (Watch → Browse) and check-off logic. Streaming's kit and theme are not moved (same origin as Zenith's); lucide icons become Ionicons.

**Tech Stack:** Expo 58; added to Zenith: `expo-keep-awake` ~58.0.4, `patch-package` ^8.0.1 (dev, `postinstall`), the `zenith-player` module, `plugins/withAdBlock.js`, `scripts/frame.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-18-zenith-all-in-one-design.md` (step 5; "Watch: your lists, Upcoming, Browse"; "Player: Streaming's player, moved as it is")

## Global Constraints
- The player moves as it is: servers, quality, subtitles, gestures, lock, autoplay next with its countdown card, resume, check-off at 90 % with Undo, keep-awake, fullscreen/landscape, the ad and tracker blocklist, pop-up and navigation blocking.
- One title page and one list (spec anti-goal): Streaming's title page and My List screens don't move; Zenith's Library is the list (same server library).
- Streaming's settings that move: Player (Play next episode, Subtitle language, Resume, Video quality, Gestures), Browse (Rows, Big poster at the top, Adult titles for shows and movies). Stored under `zenith-watch:settings`.
- Theme, glass, poster colour, reduce motion are Zenith's.
- Watching saves your place only when signed in (the server keeps places per account), as in Streaming; guests can still play, and check-off works for them through the guest library.
- No ads. Nothing pushed or deployed.

## Decisions
1. **Watch tab:** Library · Upcoming · Browse (Streaming's Home, which is a browse page: big poster, rows, pinned filters, Continue watching). Streaming's search screen comes along as the Browse page ("Browse by genre, country and more"), because its filters are where rows get pinned; the Search tab joins shows and manga in step 6.
2. **Leaving out:** Streaming's sign-in, profile, title page, My List screen, "Open Zenith Tracker" and Zenith's "Open Zenith Streaming" (now the same app). Streaming's My List sort "Date added" is added to Library's sort (Recent → A–Z → Added) so it isn't lost. Streaming's words "My List" become "Library".
4. **Season list:** its rows already open the episode sheet, which now has Play / Resume; no second play button per row.
5. **The player's gesture layer** moves with its old look (it was parked in Streaming too), with its few old tokens next to it.
3. **The WebView patch** applies to every WebView in the app: Read's Cloudflare views get the same ad blocking (Cloudflare isn't on the list); the in-every-frame script only runs where the player asks for it.

## Review Focus
1. Play from each place opens the right episode, and Resume starts where you stopped.
2. Finishing an episode (90 %) checks it off once and Undo puts it back.
3. Leaving the player restores portrait and the status bar; Read's sideways reading still works.
4. A guest can play without errors popping up (no places saved).
5. Read's Cloudflare pass still works with the patched WebView.

---

### Task 1: Move the player
**Files:** `apps/streaming/src/player/*` (not `GestureLayer.tsx`), `src/app/play/[type]/[id].tsx`, `src/data/playback.ts`, `src/lib/{checkOff,time,home,labels,browse}.ts`, `src/features/player/UpNextCard.tsx`, `src/components/nav.ts`, the settings model's player and home parts → `apps/zenith/src/watch/…` and `src/app/play/…`; `modules/zenith-player`, `patches/`, `plugins/withAdBlock.js`, `scripts/frame.mjs`; Streaming's tests → `apps/zenith/tests/watch-*.test.ts`.
- [ ] Copy; imports to `@/watch/…`; settings → `useWatchSettings`; lucide → Ionicons; `package.json` (`postinstall`, `frame`, test runs `frame` first), `app.json` plugins (`withAdBlock`, `expo-screen-orientation`).
- [ ] Moved tests pass; `tsc` clean; `noRawValues` scans `watch`.

### Task 2: Play from the title page, seasons, episode sheet and Up Next
**Files:** `src/components/WatchInStreaming.tsx` → `src/watch/PlayButton.tsx`; `title/[type]/[id].tsx`, `season/[id]/[season].tsx`, `episode/[id]/[season]/[episode].tsx`, `components/UpNextCard.tsx`.
- [ ] Test (pure): `playLabel(next, position)` → "Play S01E02", "Resume S01E02 · 32 min in", "Play" for a movie.
- [ ] Title page: Play / Resume for the next episode (shows) or the movie, with the progress bar. Season list: a play button per episode. Episode sheet and Up Next: play in the app.

### Task 3: Browse in Watch, settings
**Files:** `(tabs)/watch.tsx`, `src/watch/BrowseView.tsx` (Streaming's Home), `features/home/*`, `features/settings/HomeRowsSheet.tsx`, `src/lib/settingsIndex.ts`, `src/app/settings.tsx`, Library sort.
- [ ] Tests: settings index has groups Player and Browse with Streaming's rows; "subtitles", "1080p", "autoplay", "hero" find them; Library sort has "added".
- [ ] Watch segments Library · Upcoming · Browse.

### Task 4: Check on the emulator
- [ ] Install over step 4's Zenith. Title page Play → player (servers, controls, landscape, back to portrait). Resume shows after stopping (signed in, local server). Season list and Up Next play. Browse rows, Home rows sheet, a pinned filter. Settings rows. Read: a chapter and the Cloudflare view still work.
- [ ] Screenshots to Salim.
