# Zenith Reader: one card per manhwa, and Cloudflare without waiting — design

Agreed with Salim on 2026-12-18.

## Why
Search shows one row per site. With more sites (English and Arabic) that becomes a long scroll of
repeated titles. Salim wants one card per manhwa, with small badges for which sites have it, its
language, and 18+. Sites behind a Cloudflare check must not keep their titles out of search or hold
the others up.

## What changes

### Merged results
- Every switched-on site's results go into **one grid** instead of a row per site.
- **Merging:** cards whose names match after ignoring case, punctuation, spaces and "(Official)"-type
  tails become one card ("SOLO LEVELING" on MangaRead + "Solo Leveling" on KissManga). Arabic
  titles written in Arabic don't match English names, so they stay their own cards. That's expected.
- **Badges on a card:** up to two site badges plus "+N", a language badge (EN / AR), and 18+ when
  the title or its site is adult.
- **Cover:** from the first site that has one, preferring sites whose pictures load directly.
- **Tapping a card** on one site opens it. On several sites, a sheet lists them, with each site's
  chapter count once known, so you can open the most complete one.
- **Order:** cards on more sites first (usually the popular ones), then in the order sites answered.
  Cards appear as each site answers; a card gains badges as more sites match it.
- **Adult rules are unchanged:** while Adult titles is off, adult sites aren't asked and adult titles
  are hidden; lolicon/shotacon never show.
- **See all** for one site stays, reached from the filter sheet's Sites row ("Only this site").
- **Long-press** a card: shelf sheet, as now. With several sites, it shelves the first.

### Cloudflare checks
1. **Search never waits for a blocked site.** Open sites fill the grid; a blocked site's titles join
   when it opens.
2. **Passes in the background.** At app start (and when a search finds a site blocked) the app loads
   each blocked, switched-on site in a hidden in-app browser with the same User-Agent. Most checks
   ("Verifying…") pass by themselves; the pass cookie is shared with the app's requests and lasts for
   hours. After passing, the site is searched again and its cards merge in.
3. **Only a "tick the box" check needs Salim.** If the hidden browser is still on the check after
   ~15 seconds, the grid shows one line at its top: "ToonGod needs a quick check · Open". Open shows
   the existing check screen; when it passes, that site's cards join. No popups.
4. **Pictures:** sites marked `imagesViaApp` have their covers and pages fetched by the app (as for
   Ravenscans), so passes cover pictures too.
5. **Limits:** a pass belongs to the connection; switching Wi-Fi ↔ mobile can bring a check back. The
   background pass handles that quietly most of the time. Salim is never asked to tick for the app.

## Not now
Matching Arabic titles to English ones (would need a title database such as MyAnimeList — later,
with the MAL integration). Choosing a "preferred site" per title.

## Plan (for the builder)
1. **Merge model (pure, tested):** `normalizeTitle(name)`, `mergeResults(cards, siteResult)` →
   `Card { key, name, cover, sites: {source,url,cover}[], lang[], adult }`; order rule; tests with
   real names from the fixtures, including names that must NOT merge.
2. **Search screen:** one grid of `MergedCover` (badges), filled from `searchAll` as sites answer;
   status line for sites still loading, failed or needing a check; long-press shelf; site picker sheet.
3. **Background pass:** `HiddenPass` (a 1×1 hidden WebView, one site at a time) + `passStore` states
   per site: unknown / passing / needs-you / open. Auto-run at start for switched-on sites that were
   blocked last time (remembered) and whenever search meets a block. Tests for the state machine.
4. **"Needs a quick check" line** wired to the existing check screen; site searched again after.
5. **Filter sheet:** "Only this site" → See all grid.
6. Check on the virtual phone (English sites merge, Arabic stay apart, 18+ badges, a blocked site
   joining later) and on Salim's phone for Ravenscans/ToonGod.

## Done when
- One search shows one card per manhwa with site, language and 18+ badges.
- A Cloudflare-protected site never delays the grid; its cards join when it opens, and Salim only
  sees a one-line "needs a quick check" when a box must be ticked.
