# Zenith all-in-one, step 2: the app shell — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `apps/zenith` exists, installs as an update over Zenith Tracker (same application ID), keeps every bit of Tracker's data, has the five tabs Home · Watch · Read · Search · You, and shows no ads.

**Architecture:** `apps/zenith` starts as a copy of `apps/tracker` (Expo 58 since step 1), so it reads the same AsyncStorage keys and keeps sign-in, themes, the icon module and release signing. Ads are removed; Tracker's four tabs are regrouped into the five new ones. `apps/tracker` stays untouched until the swap (step 8).

**Tech Stack:** Expo 58, expo-router 58, @zenith/api, @tanstack/react-query, zustand.

**Spec:** `docs/superpowers/specs/2026-12-18-zenith-all-in-one-design.md` (order of work, step 2)

## Global Constraints
- Application ID `com.salimmay.zenith`, scheme `zenith`, display name "Zenith".
- The storage keys stay exactly Tracker's: `zenith-session`, `zenith-guest-library`, `zenith-prefs`, `zenith-tracker:settings`, `zenith-query-cache`.
- No ads anywhere: no AdSlot, no consent prompt, no tracking prompt, no ads SDK or config.
- Keep every Tracker feature (Salim's rule: redesigns keep everything). Tracker's six themes and icon switching stay; moving to the three family themes is Salim's call, asked separately.
- Nothing pushed; commit only when Salim says.

## Review Focus
1. Tracker's data after installing Zenith over it: guest library and progress (and sign-in, when signed in).
2. Deep links (`zenith://…`, Trakt return) still land, since routes moved into new tabs.
3. The + button and Search tab both open search; Search as a tab has no dead "Cancel".
4. No ads code or config left (a test greps for it).

---

### Task 1: Copy Tracker into apps/zenith and remove ads
**Files:** Create `apps/zenith/**` from `git ls-files apps/tracker`; Modify its `package.json`, `app.json`, `src/app/_layout.tsx`, `src/app/settings.tsx`, `src/lib/settingsIndex.ts`, the five screens with `AdSlot`; Delete `src/ads/`. Test: `apps/zenith/tests/shell.test.ts`.
- [ ] Write `tests/shell.test.ts`: the five storage keys appear in the code as in Tracker; `app.json` keeps package `com.salimmay.zenith`, scheme `zenith`, name `Zenith`; no source file or config mentions `AdSlot`, `google-mobile-ads`, `tracking-transparency` or `startAds`. Run → fails (no app yet).
- [ ] Copy the tracked files; package name `zenith`, slug `zenith`; drop `react-native-google-mobile-ads` and `expo-tracking-transparency` (package and plugin config); remove ad slots and the ad-privacy setting.
- [ ] `npm install`, `npm test`, `npx tsc --noEmit` → all pass.

### Task 2: Five tabs
**Files:** `src/app/(tabs)/_layout.tsx`, new `watch.tsx`, `read.tsx`, `find.tsx`; `index.tsx`, `library.tsx`, `upcoming.tsx`, `profile.tsx` reused.
- [ ] Tabs, in order: Home (`index`, Tracker's Up Next), Watch (`watch`: Library | Upcoming segmented, reusing those screens), Read (`read`: what's coming, and "Open Zenith Reader" via `zenithreader://`), Search (`find`: Tracker's search screen without Cancel), You (`profile`). `library` and `upcoming` stay as files but are hidden from the bar.
- [ ] Test: the tab list and order (from `_layout.tsx`'s TABS).

### Task 3: Check on the emulator
- [ ] Install Tracker (step 1 build), add a show as guest and mark an episode; install Zenith over it.
- [ ] Zenith opens with the show and progress; walk the five tabs, a title page, Search from the tab and from +, Settings; no ads anywhere.
- [ ] Screenshots to Salim.
