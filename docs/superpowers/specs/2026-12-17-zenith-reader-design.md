# Zenith Reader: manga and manhwa — design

Agreed with Salim on 2026-12-17. The reader comes before the web app, so the web and desktop
apps include reading from the start.

## Why
Salim reads manga and manhwa in Kotatsu. Kotatsu works, but it has no ad blocking and doesn't
know about his Zenith account. He always finds what he wants on five sites. The reader should
search exactly those, read cleanly, and later send reading progress to Zenith the way Streaming
does for episodes.

Kotatsu is **inspiration only**: which sites exist and how an app like this is organised.
**None of its code is copied.**

## What we know about the five sites (checked 2026-12-17, homepages only)
| Site | Address | Template | Adult genres seen |
|---|---|---|---|
| KissManga | kissmanga.in | Madara (WordPress) | none on its homepage, still to check |
| MangaGG | mangagg.com | Madara | ecchi, smut, doujinshi (`/genre/…`) |
| ManhwaTop | manhwatop.com | Madara | ecchi, smut, yaoi (`/manga-genre/…`) |
| MangaRead | mangaread.org (www) | Madara | ecchi, smut (`/genres/…`) |
| Ravenscans | ravenscans.org | unknown: shows a Cloudflare check | unknown |

Four of the five use one template, so one parser plus a few lines of settings per site covers them.
Genre addresses and names differ per site, so each site's settings say which genres are adult.
Not yet seen: search, chapter list and page-image pages, and kissmanga.in being the KissManga
Salim uses (kissmanga.org doesn't load).

## Approaches
1. **The phone reads the sites (chosen, my call).** Each search goes from the phone straight to
   the five sites at the same time; results arrive grouped by site. This is how Kotatsu works.
   It costs the Zenith server nothing, and Cloudflare checks can be passed in an in-app browser.
2. The Zenith server reads the sites for the app. One request per search from the phone, but
   every search and every page goes through Cloud Run, which costs money and makes one server
   the thing sites block. Not chosen.
3. Show the sites in a web view, like Streaming's player. Least work, but their ads come with them,
   which is what Salim wants to get away from. Not chosen.

## What gets built (version 1)
**A new app, `apps/reader`** (Expo 58, the same as Streaming; Android first), using `@zenith/api`
for sign-in later.

- **Sources:** a Madara parser, plus a settings entry per site: name, address, genre paths, which
  genres are adult. Ravenscans gets the same parser if its template turns out to be Madara.
  Otherwise it gets its own parser, or waits.
- **Cloudflare:** when a site answers with a check, the app opens it once in an in-app browser,
  keeps the pass (cookies), and retries. Salim never types anything in it.
- **Search:** one box searches all five sites at once. Results show per site as they arrive. A slow
  or broken site shows "couldn't reach" under its name without holding the others up.
- **Title page:** cover, description, genres, and the chapter list, newest first, with read chapters
  marked.
- **Reader:** pages drawn by the app itself, not the site's page, so the sites' ads and pop-ups
  never load. Manhwa scroll down in one long strip; manga can be read page by page, right to left.
  Tap to show or hide the bar; next and previous chapter; it remembers the page you stopped on.
- **Library:** save titles. It shows "new chapter" when a saved title has one, and Continue reading.
- **Adult titles:** the same switch as Streaming. It's off by default, kept per phone, and asks
  "18 or older?" before turning on. Off hides titles tagged ecchi, smut and the site's other adult
  genres (each site's settings list them).
- **Always blocked:** lolicon and shotacon genres, on every site, whatever the switch says. They are
  never shown and never an option. Seen: MangaGG has a lolicon genre.
- **Look:** the Zenith family design (Inter, the kit ideas from Music and Streaming), with its own
  themes chosen later.

## Version 2 (after the reader works)
- **Reading progress to the Zenith account:** the server tracks chapters read, the way it tracks
  episodes.
- **Tracker gets its reading section and a "Read" button** on titles.

## Not now
Downloading chapters for offline reading, iOS, more sites beyond the five, MyAnimeList.

## Left to the builder
How chapter images are fetched: some sites may need their own address as the Referer, or lazy-load
image addresses. Which of the reader's controls go in the bar.

## Done when (version 1)
- On Salim's phone: a search finds titles from all five sites, or a clear message for any that can't
  be reached.
- A chapter reads from start to end with no site ads.
- The adult switch hides and shows as described, and lolicon/shotacon never appear.
- Tests cover the parser against saved copies of each site's pages, so a site changing its layout
  shows up as a failing test.
