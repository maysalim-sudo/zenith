# Zenith all-in-one app (phone + desktop): design

Decided with Salim on 2026-12-18. Not committed yet (Salim's call). Builds on
`2026-12-11-zenith-restructure-design.md` (update of 2026-12-18) and the Tauri test of 2026-12-18.

## Intent
One Zenith app for everything Salim follows: shows and movies (tracking and watching) and manga
(reading), on the phone and on the computer. It ends the switching between three apps, and puts
"what's next" for all of them in one place.

## Goals
1. **One app, two builds:** `apps/zenith` is one Expo app. The phone build is an Android app; the
   desktop build is Tauri around the same screens (Windows and Linux).
2. **One merged Watch world:** a show or movie has one page with your progress, the next episode
   and Play. Tracker's and Streaming's overlapping screens become one.
3. **Read:** Reader's library, sources and reader, unchanged in behaviour.
4. **Home:** "Continue" (next episode, next chapter), new episodes this week, a Music tile.
5. **One Search** over shows, movies and manga, grouped by kind.
6. **Desktop gets the full Zenith player** (player script in every frame, pop-up and navigation
   blocking), as proven by the Tauri test.
7. When the new app does everything the three do, it replaces them on the phone.

## Non-goals
- Music inside the app (Zenith Music stays its own app; the tile opens it).
- The public website / web app (a later showcase, planned separately).
- iOS and Mac.
- Redesigning Reader's reading experience or the player's controls (moved as they are).

## Anti-goals
- Two pages for the same show, or two lists that disagree.
- Losing anyone's data when Tracker updates into the all-in-one (lists, progress, sign-in, settings).
- Copying files between apps again: shared code lives in `packages/`.

## Constraints
- Expo 58 / React Native 0.88 for everything (Tracker moves up from 57 first).
- Same libraries the apps already use: expo-router, @tanstack/react-query, zustand, `@zenith/api`.
- The phone app keeps **Tracker's application ID `com.salimmay.zenith`**, so it arrives as a Tracker
  update. Its display name becomes "Zenith".
- Look: `apps/music/DESIGN.md` tokens, three themes, Inter. One theme for the whole app.
- Streaming's native player module (`zenith-player`, a patched WebView) and the Tracker icon module
  (`zenith-icon`) move into `apps/zenith/modules`.

## Approaches considered (picked: 1)
1. **One Expo app, two builds (picked).** One codebase and one design; the few platform pieces get
   a desktop file of their own (`*.desktop.ts` resolved by Metro for the web build used by Tauri).
2. Shared packages (`packages/watch`, `packages/read`) with thin phone and desktop shells: cleaner
   boundaries, much more setup, same end result.
3. Separate desktop screens (React + Vite in Tauri): rejected, two designs drift apart.

Within the app, "Watch" is **one merged world** (Salim's pick) rather than separate Track and Watch
sections.

## How it's laid out
Tabs: **Home · Watch · Read · Search · You.** On desktop the tabs become a left sidebar.

- **Home:** Continue row (next episode per show you're watching, next chapter per manga you're
  reading, newest first), "New this week" (episodes airing), the Music tile (opens Zenith Music:
  `app.zenith.music` on the phone, the installed desktop app on the computer; if missing, says so).
- **Watch:** your lists (Watching · Plan to watch · Done), Upcoming, Browse (Streaming's browse).
  - **Title page (merged):** poster and backdrop, status and progress (Tracker), seasons and
    episodes with watched marks (Tracker), Play / Resume on each episode (Streaming), where to watch.
  - **Player:** Streaming's player, moved as it is.
- **Read:** Reader's library, sources, title page and reader, moved as they are, including the
  Cloudflare pass (the user completes a site's browser check once in a visible view).
- **Search:** one box; results grouped Shows & movies / Manga; each opens its own title page.
- **You:** account, Trakt link, settings, theme, Streaming's and Reader's settings in sections.

## Platform pieces
| Piece | Phone | Desktop (Tauri) |
|---|---|---|
| Player | `zenith-player` patched WebView + frame.js | iframe page + `initialization_script_for_all_frames` (frame.js), pop-up/navigation blocking in Rust |
| Reader fetching | app `fetch` with browser headers | Rust HTTP command (custom Referer/User-Agent/cookies; no CORS) |
| Cloudflare pass | visible WebView, cookies reused | visible Tauri window; its cookies handed to the Rust HTTP client |
| Storage | AsyncStorage | AsyncStorage's web backend (localStorage) inside the Tauri webview |
| Ads | none | none |

## Order of work (each step its own plan, each ending with screenshots)
1. Move Tracker to Expo 58; its tests pass and it runs on the emulator.
2. Create `apps/zenith` (shell, tabs, theme, sign-in) with the Tracker ID; data from Tracker survives
   the update (checked on the emulator by installing Tracker, then the new app over it). No ads.
3. Manga on the account: server endpoints, `@zenith/api/data/manga`, Reader's upload of its local
   data (tests against a local server; deploying waits for Salim).
4. Move Reader in, reading and writing manga through the account.
5. Merge Tracker and Streaming into Watch (merged title page, lists, player).
6. Home and Search across both worlds.
7. Tauri desktop build (player, Reader fetching, Cloudflare pass, sidebar).
8. Swap: the old Streaming and Reader apps say "Zenith now does this" and link to the new app
   (Reader's update also uploads its local manga data, see above).

## Calls made by Claude (Salim can change them)
- Tab names and order: Home · Watch · Read · Search · You.
- Display name "Zenith"; Tracker's ID kept.
- Continue row mixes shows and manga, newest activity first.
- Old Streaming/Reader apps get a final update pointing to Zenith, rather than just stopping.

## Found while checking the design
- Tracker and Streaming already share the same library and playback-position code
  (`@zenith/api/data/library`, `positions`), so the merged Watch world has one source of truth.
- **Reader's manga library and progress live only on the device** (AsyncStorage in
  `apps/reader/src/store`), not on the Zenith account. So the desktop would start empty, and the
  phone's manga library doesn't carry over when the Tracker-ID app replaces the Reader app.

## Decided by Salim (2026-12-18)
1. **Manga goes on the Zenith account.** The server stores each user's manga library (shelves,
   titles, source and URL) and reading progress (chapter, page), like shows. Phone and desktop share
   it. Nothing is lost on the switch: Reader's last update uploads its local library and progress to
   the signed-in account (and asks to sign in if needed); the new app also offers a one-time import
   if it finds Reader data on the device. This adds a step: **server endpoints + `@zenith/api/data/manga`**
   (before "Move Reader in"). Deploying the server is outward-facing: Salim says when.
2. **No ads.** The all-in-one app has none: Tracker's `src/ads`, Google Mobile Ads, the ad consent
   and `expo-tracking-transparency` don't come over.

## Left to the builder
The merged title page's exact layout within DESIGN.md, how lists from Tracker and Streaming map onto
one model in `@zenith/api` (they already share the server), file moves, and test layout.
