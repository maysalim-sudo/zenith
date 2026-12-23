# Zenith roadmap (draft, 2026-12-23)

Goal: one calm, reliable place to watch and read. Today the shell works: sign-in, synced
library, check-off, the player and its controls, the reader.

Status: draft. Salim adds items and confirms the order. Each block then gets its own short
design before it is built.

## What exists today, and what is wrong with it

| Area | Today | Problem |
|---|---|---|
| Settings | One searchable screen, opened by the gear on the You tab | Hard to find; nothing about the app itself (start tab, storage, version, updates) |
| Start-up | The phone's plain splash; on desktop, nothing | No Zenith boot screen |
| Failures | Offline banner, slow-connection hints, timeouts, retries and saved data exist | No crash screen or reload; blank screen while starting; saved data lasts one day |
| Search | One box, four chips | No filters; manga is a side strip; adult shows and movies never appear, even with the switch on (the screen doesn't pass it) |
| Browse | Type, country, genre, sort, ecchi/hentai tags | No language, year, rating or status; separate from Search |
| Title page | Play opens a separate full-screen player | No player on the page |

## 1. Never a blank or stuck screen
- Zenith boot screen (logo and loader) on phone and desktop.
- Crash screen: what happened, **Reload**, **Go home**.
- Slow connection: the hint exists; check every screen has it and a **Try again**.
- Offline: show the saved library and lists; retry by itself when the connection returns.
- Player: "this server is slow" with a one-tap switch.

## 2. Search and discover, rebuilt
- One search for shows, movies, anime and manga, grouped, with type tabs.
- Filters: type, genre, country, **original language**, year, minimum rating, status
  (airing or ended), and for manga the source sites and their language.
- Sort: best match, popular, rating, newest.
- Recent searches, suggestions while typing, filters remembered.
- Categories on the empty screen (anime, K-drama, Arabic, documentaries, and so on).
- 18+: one switch controls Search, Browse, Home and Read. Lolicon and shotacon stay blocked
  everywhere, switch or not.
- **Dub or sub:** the catalog does not know which dubs a server carries, so search can't
  filter by it truthfully. Planned instead: an audio/subtitle choice in the player, and a
  sub/dub preference for anime where a server supports it (to be tested per server).

## 3. The movie and show page (design approved 2026-12-23)
Player at the top of the title page: theater mode, mini player on scroll, lights off, reload,
server buttons, controls switch, "You might also like" beside it; continue/start over;
episode list for shows; Trailer button; the last working server tried first.
Dropped: Gen Z mode and download. On the phone it stacks in one column.

## 4. Settings and the app itself
- Settings in the desktop sidebar and one tap away on the phone.
- New: start tab, app language, storage and cache clearing, version and updates, reset.
- Keep everything that is there now.

## 5. Finish the desktop app
- Manga pages and the episode page at a sensible width.
- Rebuild the AppImage and .deb; Windows installer (built on Windows).
- Push `feat/zenith-desktop` and open its pull request (needs Salim's yes).

## 6. Read
- Sources still to add: Paradise BL, Area Manga, the six custom sites, ArHentai (listed at Salim's request; Claude will not build it).
- Manga inside the new search.

## 7. The swap
Zenith becomes the one app in place of the separate ones.

## Not yet verified from the last rounds
Volume boost by ear, the sleep timer and countdown in a real run, the new menu animations,
subtitles on servers other than vidlink and vidsrc.me.

## Proposed order
1 (stability) → 2 (search) → 3 (movie page) → 4 (settings) → 5 → 6 → 7.

## Who it is for
| Person | Devices |
|---|---|
| Salim | Linux, Android |
| Sister | Windows, Android |
| Brother | iPhone - not covered |
| Girlfriend | iPhone - not covered |
| Three friends | Android, Windows |

iPhone is out of scope (Salim, 2026-12-23): Zenith targets Android, Windows and Linux.

## 8. Chosen additions (in this order)
1. Notifications for new episodes and chapters.
2. Profiles for several people.
3. More watch statistics.
4. Automatic app updates (suggested earlier in the order: six other people depend on it).
5. "What do we watch tonight?": picks from what the chosen people all saved.
6. Watch together: playback in sync.
7. "Report a problem" button that sends Salim what went wrong.
8. Send a title to someone in the group.

## Recommended, not chosen
- Shared lists, friends' activity and ratings, a PIN on a profile.
