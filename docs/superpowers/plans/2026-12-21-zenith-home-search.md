# Zenith all-in-one, step 6: Home and Search across both worlds — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home shows what you're in the middle of across shows, movies and manga, what's airing this week, and a way into Zenith Music; Search finds shows, movies and manga from one box.

**Architecture:** Home keeps Tracker's Up Next (TV Shows · Movies, the cards, sort, the + button) and gains three things above it: a **Continue** row, **New this week**, and a **Zenith Music** tile. Search keeps Tracker's search and adds a **Manga** row (Reader's merged cards) when you type; "See all" opens Read's search with the same words.

**Tech Stack:** Expo 58; added: `expo-intent-launcher` ~58 (opens Zenith Music by its app id).

**Spec:** `docs/superpowers/specs/2026-12-18-zenith-all-in-one-design.md` (step 6; "Home", "Search")

## Decisions
1. **Continue** = what you've started and not finished, newest first: episodes and movies with a saved place (signed in) and manga in Continue reading (without finished or dropped titles). The next episode of every show is already Up Next's cards right below, so it isn't repeated here.
2. **New this week** = your shows' episodes airing today and the next 6 days (the calendar Upcoming uses), soonest first; hidden when there are none.
3. **Zenith Music** = a tile that opens `app.zenith.music`. Zenith Music has no link of its own (it answers Spotify links), so it's opened by app id; when it isn't installed the tile says so. Android needs the package declared to see it: added to `withSiblingApps`.
4. **Manga in Search** waits 0.7 s after typing and needs 2 letters (it asks every switched-on site), shows up to 12 cards; tapping one opens the same site picker as Read's search.

## Review Focus
1. A guest (no places) still gets manga in Continue and no errors.
2. Typing fast doesn't leave old manga results on screen.
3. Music tile on a phone without Zenith Music: a clear message, no crash.

---

### Task 1: Home rows (pure first)
**Files:** `src/home/continue.ts` (pure), `src/home/ContinueRow.tsx`, `src/home/NewThisWeek.tsx`, `src/home/MusicTile.tsx`; `(tabs)/index.tsx`. Test `tests/home-continue.test.ts`.
- [ ] Tests: `continueItems(positions, reading, library)` mixes both, newest first, drops finished/dropped manga; `thisWeek(episodes, today)` keeps today..+6 days, soonest first.
- [ ] Rows above Up Next (both TV Shows and Movies).

### Task 2: Manga in Search
**Files:** `src/app/search.tsx`, `src/home/MangaResults.tsx`, `src/app/manga/search.tsx` (accepts `q`).
- [ ] Manga row under the search box while typing; See all → `/manga/search?q=…`.

### Task 3: Check on the emulator
- [ ] Home rows with a show place and a manga in progress; New this week; Music tile (not installed on the emulator → message). Search "solo" shows shows and manga.
