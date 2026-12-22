# Zenith all-in-one, step 7: the desktop app (Tauri) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Zenith on Windows and Linux: the same screens as the phone (Expo's web build) inside Tauri, with the tabs as a left sidebar, Read's sites and Zenith's server reachable, Streaming's player with Zenith's controls, and the Cloudflare check in a window of its own.

**Architecture:** `apps/zenith/desktop/` is a Tauri 2 app whose page is `expo export --platform web`. Platform pieces get a `.web.ts(x)` twin that Metro picks for the web build; the phone build is unchanged. One Rust command, `http_request`, makes every web request of the desktop app (no browser origin rules, real Referer/User-Agent, its own cookie jar, pictures as data); a `fetch` wrapper sends `http(s)` requests through it when the page runs in Tauri. The player is an `<iframe>` of the same wrapper page as the phone's; `frame.js` reaches the servers' frames through Tauri's script-in-every-frame (proven in `spikes/tauri-test`), and Rust blocks pop-ups and the app page leaving itself.

**Tech Stack:** Tauri 2 (Rust: `tauri`, `reqwest` with cookies, `tokio`), WebKitGTK on Linux (GStreamer libav/hls/mp4 present here), WebView2 on Windows. Expo 58 web (react-native-web, already used by Tracker).

**Spec:** `docs/superpowers/specs/2026-12-18-zenith-all-in-one-design.md` ("Platform pieces", step 7)

## Found while looking
- Zenith's web build already runs (Tracker supported web): Home, tabs, Search UI render in a browser.
- The live server allows no browser origins (`CORS_ORIGINS` is empty), so a plain web page can't use it. The desktop app doesn't need that changed: its requests go through Rust. (A public web version later would need Salim to set `CORS_ORIGINS`.)
- On the phone the Cloudflare pass and the app share cookies (Android's cookie manager); on the desktop they don't. Copying the pass cookie into Rust's requests (same User-Agent) is **not enough**: Cloudflare still answers Rust's own connection with a check (403 "Just a moment"), as it also judges how the connection is made. So a site behind Cloudflare keeps its pass window open (hidden) and its requests run inside it (`sites.rs`, answers back through the `site_answer` command, the only one those windows may call). A browser-like Rust client (BoringSSL) would need clang, here and on Windows; not chosen.
- A pass counts when Cloudflare's cookie appears **or** the site answers a request run in its window (MangaGG never sets the cookie).
- Linux (WebKitGTK) loads the servers' streams but won't start a video inside their frame. frame.js reports the stream it finds; on Linux Zenith plays it in its own video (hls.js) over the frame, its pieces through Rust's `zstream:` proxy with the server's Referer (`src-tauri/src/stream.rs`). The screen's controls work unchanged. If that fails, "Play in VLC" appears. Subtitles: frame.js finds the server's subtitle files in its JSON answers (or asked for by address, `subtitleFind.ts`, compiled into `frame.generated.js`, which Rust includes); the own video reads the one picked through the same proxy (SRT or WebVTT, old encodings by language).
- Player controls (2026-12-22, `2026-12-22-player-controls.md`): the gear menu and All settings window work in the dev app on Linux; picture fit, subtitle look and timing, opened files and volume boost go through `looks.ts` (shared by the frame and the own video). F makes the whole window fullscreen (`core:window:allow-set-fullscreen`).
- Checked in the desktop window: Search (live server), Read search with ManhwaTop and MangaGG passing in the background, Ravenscans' visible check window, a chapter's pages.

## Decisions
1. **Requests:** all `http(s)` requests from the desktop page go through `http_request` (server API, manga sites, site pictures). Nothing else changes in the app code.
2. **Sidebar:** at 900 px wide and up, the five tabs are a left sidebar; narrower windows keep the bottom bar.
3. **Player:** the phone's wrapper page and `frame.js`, unchanged; only how the page is hosted differs (`<iframe srcdoc>` + a small `ReactNativeWebView` stand-in). Phone-only bits (brightness, volume swipe, screen lock to landscape) are off on desktop; keyboard: Space, ←/→, F.
4. **Ad blocking:** the phone's blocklist needs request interception, which WebKitGTK doesn't offer to Tauri; on desktop the player relies on pop-up and navigation blocking, plus `frame.js`'s clean-up. Said to Salim.
5. **Builds:** Linux (`.deb` and AppImage) here; the Windows installer is built on Windows (Salim's Windows session) from the same folder.

## Review Focus
1. The phone build is unchanged (same tests, same Android bundle).
2. A manga site that needs a Cloudflare check passes once and then loads.
3. A server pop-up or a redirect of the main page never leaves Zenith.

---

### Task 1: Tauri shell, requests through Rust, sidebar
- [ ] `desktop/` (Cargo, `tauri.conf.json`, icons from Zenith's), loads the web export; `http_request` with a cookie jar; `src/lib/desktopFetch.web.ts` installs the `fetch` wrapper; tests for the wrapper's request/response mapping.
- [ ] Sidebar at ≥ 900 px.
- [ ] Check: Home, Search, Watch → Browse load from the live server in the desktop window.

### Task 2: Read on desktop
- [ ] Site pages and pictures through `http_request` (pictures as data URLs); the Cloudflare pass as a Tauri window (`pass_site`), cookies into the jar; `CloudflarePass.web.tsx`/`HiddenPass.web.tsx`.
- [ ] Check: Read search, a title page, a chapter.

### Task 3: Player on desktop
- [ ] `PlayerSurface` (native: the WebView as today; web: iframe + stand-in); token handed to Rust for the all-frames script; pop-up/navigation blocking; keyboard.
- [ ] Check: Severance plays, controls, server switch, check-off.

### Task 4: Builds
- [ ] `npm run desktop:build` → `.deb` + AppImage; run it here; screenshots to Salim.
