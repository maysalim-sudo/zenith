# Zenith: one repo for every app, then web and desktop — plan

Decided with Salim on 2026-12-11. Start: 2026-12-12.

## Why
More Zenith apps are coming: a **web app** and a **desktop app**, both "everything in one"
(Tracker and Streaming together). Today Streaming copies 12 files from Tracker ("keep the
two in step"), and that copying gets worse with every new app.

## Decisions
- **One repo for Zenith** (rename `Zenith-tracker` to `zenith`), organised as apps and shared packages.
- **Zenith Music stays in its own repo.** It is a GPL-3 Kotlin fork of Melo: keeping it separate
  keeps the GPL off the other apps and lets it keep pulling Melo's fixes.
- **The desktop app is built with Tauri** (Rust core, the system web view, ~5–15 MB). Tauri ≥ 2.5
  has `initialization_script_on_all_frames`, so our player script can reach the servers' frames the
  way the phone app's patched WebView does. A throwaway test comes first; if video won't play
  smoothly in Linux/Mac web views, Electron is the fallback.
- **The web app's player shows the servers' own controls.** Browsers don't let a site run its
  script inside another site's page, so clean mode, Zenith's controls and quality picking are
  phone- and desktop-only.

## Update 2026-12-18: one app for Streaming, Reading and Tracking; Music stays its own app
Decided with Salim.
- The all-in-one app (phone, `apps/web`, `apps/desktop`) brings together **Tracker, Streaming and
  Reader**. They share the Zenith account, the server and `packages/api`, and all use TypeScript.
- **Zenith Music stays a separate app.** It now lives in this repo (`apps/music`) but doesn't go
  into the all-in-one app, because:
  - it is GPL-3 (a Melo fork), and putting its code in would make the whole app GPL-3;
  - it is native Android in Kotlin and can't be reused in the Expo, web or Tauri app;
  - bit-perfect output, Android Auto, Cast, widgets and TV need native Android;
  - it keeps pulling Melo's fixes.
- They still feel like one family: the same DESIGN.md look and logo family, a Music tile in the
  all-in-one app that opens Zenith Music, and maybe a shared Zenith sign-in later.
- Open for later: a small music tab written fresh in TypeScript (search and play, no Melo
  code), only if Salim wants music inside the all-in-one app too.

## Target layout
```
zenith/
  apps/
    tracker/      ← zenith-client
    streaming/    ← stream-client
    web/          ← new: Tracker + Streaming in one (Expo for web, reusing screens and kit)
    desktop/      ← new: Tauri around apps/web, plus frame.js in every frame
    site/         ← the marketing website (site/)
  server/         ← the API (Cloud Run service zenith-tracker, project zenith-tracker-api)
  packages/
    api/          ← talking to the server + shared types (replaces the 12 copied files)
    design/       ← themes, colours, Inter (from DESIGN.md)
  docs/  marketing/
```
npm workspaces link apps and packages; no extra build tool.

## Phases (each on its own branch, each with a short design Salim approves first)
1. **Restructure** (branch `chore/restructure`): no change users can see.
   - `git mv` the folders so history stays.
   - Create `packages/api` from the copied files and `packages/design` from the themes.
   - Set up npm workspaces.
   - Fix paths: Expo/Metro config, the Android builds, Vercel and Firebase configs for `site`.
     Cloud Run still deploys from `server/`.
   - Done when: Tracker and Streaming build for Android and run on the emulator; all tests pass
     (server 54, Streaming 125, Tracker 62 on 2026-12-11); the server deploys.
   - Rename the GitHub repo last: it needs Salim's yes, and GitHub redirects the old URL.
2. **Web app** (`apps/web`): Tracker and Streaming in one, on the same Zenith account. It may grow
   out of the "Zenith website that brings everything together" idea; check `site/` first.
3. **Desktop app** (`apps/desktop`): the Tauri test, then Tauri wrapping the web app, with the full
   Zenith player (frame.js on all frames, pop-up and navigation blocking as on the phone).

## Not now
Music joining the repo; a shared UI kit package (each app keeps its own kit, as decided on
2026-12-06); iOS.
