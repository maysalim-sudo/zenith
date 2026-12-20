# Zenith all-in-one, step 4: Reader moves in — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Read tab is Zenith Reader: library and shelves, search across sites, title pages, the reader, sources and the Cloudflare pass, behaving as in Reader. When you're signed in, your manga lives on your Zenith account (step 3) and follows you to every device.

**Architecture:** Reader's own code (`sources`, `features`, its library/progress/settings stores) moves to `apps/zenith/src/read/`; its screens become routes under `src/app/manga/`, and the Read tab is Reader's Library. Reader's UI kit and theme are not moved: they came from the same code as Zenith's, so its screens use Zenith's kit and theme (lucide icons become Ionicons, the icon set Zenith's kit uses). The manga stores stay on the phone first (instant, offline) and a small sync layer mirrors them to the account.

**Tech Stack:** Expo 58, expo-router, @tanstack/react-query, `@zenith/api/data/manga` (step 3). Added to Zenith: `node-html-parser`, `react-native-webview` 14.0.1, `expo-screen-orientation` ~58.0.4 (the versions Reader and Streaming use).

**Spec:** `docs/superpowers/specs/2026-12-18-zenith-all-in-one-design.md` (step 4; "Read: … moved as they are, including the Cloudflare pass")

**Base:** branch `feat/zenith-read`, from step 3 with `feat/reader-sources` merged in, so the newest Reader moves (Sources page, Arabic sites, ToonGod, merged search, background pass, page heights).

## Global Constraints
- Every Reader feature keeps working the same (Salim's rule): shelves, long-press to move, new-chapter badges, read counts, Continue reading, merged search with badges and filters, See all / browse, chapter list order/marking/"read up to here", strip and pages modes, page slider, remembered page heights, adult switch (off by default), lolicon/shotacon always blocked, Sources page, Cloudflare pass (visible and background).
- Reading may turn the phone sideways, as in Reader; the rest of Zenith stays portrait.
- Storage keys are new (`zenith-read:…`); Tracker's keys are untouched.
- Theme, glass style and reduce motion are Zenith's (one look for the whole app). Reader's own theme setting is not moved.
- No ads. Nothing pushed or deployed.

## Decisions
1. **Where Reader's settings go:** a "Reading" group in Zenith's Settings with the rows Reader's Settings had: How chapters read, Page by page goes, Adult titles, Sources (opens the Sources page). Searchable like the other rows. Chapter order stays where Reader has it, on the title page.
2. **Search:** Read has a search button that opens Reader's search (all sites, merged cards). The Search tab joining shows and manga is step 6.
3. **Sync with the account (signed in):**
   - The stores keep one copy per person on the phone: `zenith-read:library:<guest|userId>` and `zenith-read:progress:<…>`.
   - Every change is compared with the previous state; what changed goes into an outbox (`zenith-read:outbox:<userId>`), one entry per title, the latest change winning. The outbox is sent 1.5 s after the last change, and again when the app opens or comes back.
   - After the outbox is sent, the app reads the account and takes it as the phone's copy, with anything still unsent laid on top. So deletions and shelf moves on another device arrive here, and nothing unsent is lost.
   - Refused changes (400) are dropped; network failures, sign-in problems and 404 (a server not updated yet) stay in the outbox.
   - Guest manga that couldn't be moved yet (offline, server not updated) is shown next to the account's and retried on every sync.
   - Reader's site queries are keyed under `read` and not saved in Zenith's offline cache (as in Reader).
4. **Signing in:** manga read as a guest is uploaded into the account (step 3's merge), then the guest copy is cleared, like shows. **Signing out:** back to the guest copy; the account's copy is removed from the phone (it's on the server).
5. **Reader app's data:** Android keeps each app's storage private, so Zenith can't read what Zenith Reader saved. That handover is Reader's final update (step 8): it signs in and uploads. The spec's "the new app finds Reader data on the device" is replaced by this.

## Review Focus
1. A change made offline survives the next start and reaches the account when back online.
2. A title removed on another device disappears here on the next sync, and isn't re-uploaded.
3. Reading a chapter (many page saves) sends one progress update per title, not one per page.
4. Signing in with guest manga moves it into the account exactly once.
5. Screens moved as they are: no Reader feature lost (checked on the emulator against the list above).

---

### Task 1: Move the code
**Files:** `apps/reader/src/{sources,features,store/{library,libraryModel,progress,progressModel,persisted,settings,settingsModel}}` → `apps/zenith/src/read/…`; screens → `src/app/manga/{search,sources}.tsx`, `src/app/manga/title/[source]/[url].tsx`, `src/app/manga/browse/[source].tsx`, `src/app/manga/chapter/[source]/[chapter].tsx`; `(tabs)/read.tsx` = Reader's Library; Reader's tests and fixtures → `apps/zenith/tests/read-*.test.ts`, `tests/fixtures/`.
- [ ] Copy; rewrite imports (`@/sources` → `@/read/sources`, Reader stores → `@/read/store/…`, kit/theme/toast → Zenith's); Reader's settings become `useReadingSettings` (theme/glass/motion fields removed); lucide icons → Ionicons names; routes → `/manga/…`.
- [ ] Root layout mounts `HiddenPass` and `CloudflarePass`; the chapter screen unlocks rotation while open.
- [ ] Reader's tests pass in Zenith; `tsc --noEmit` clean; `noRawValues` passes on the moved screens.

### Task 2: Reading settings in Settings
**Files:** `src/lib/settingsIndex.ts`, `src/app/settings.tsx`; tests `tests/settingsIndex.test.ts`.
- [ ] Test: group "Reading" with rows mangaMode, pagesDirection, adultTitles, sources; searching "18", "manhwa", "right to left", "sites" or "arabic" finds them. Run → fail. Add rows → pass.

### Task 3: Sync with the account
**Files:** `src/read/store/syncModel.ts` (pure), `src/read/store/sync.ts`, `src/read/store/scoped.ts`; modify `library.ts`, `progress.ts`; test `tests/read-sync.test.ts`.
- [ ] Tests (pure): `changes(before, after)` gives puts and deletes for titles and progress; `queue(outbox, changes)` keeps one entry per key, latest wins; `rebase(account, outbox)` lays unsent changes over the account copy (put replaces, delete removes); a title deleted elsewhere is gone after rebase; 50 page saves on one title → one outbox entry. Run → fail.
- [ ] Implement; `sync.ts` sends the outbox in order with `@zenith/api/data/manga`, then pulls; runs on start, sign-in, coming back, and 1.5 s after a change. Sign-in uploads the guest copy (`uploadLocalManga`) then clears it.
- [ ] Tests pass.

### Task 4: Check on the emulator
- [ ] Install over step 2's Zenith (data kept). Read tab: search, save to shelves, open a title, read in strip and pages mode, sideways, slider, mark chapters, Sources, adult switch, a Cloudflare site.
- [ ] Signed in against a local server (`EXPO_PUBLIC_API_URL` at the computer): guest manga moves into the account; a change made with the server stopped arrives after it restarts; a title removed through the API disappears from the phone.
- [ ] Screenshots to Salim.
