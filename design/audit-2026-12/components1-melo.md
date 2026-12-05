# components1: Melo leftovers

Repo: `/home/torinou/Desktop/zenith-music`. Paths below are relative to `app/src/main/java/in/melo/presentation/` unless they start with `app/`.

## Coverage
- 49 files read, 16,598 lines in total, every file read to its last line (the three big ones in parts: CastBottomSheet 1758, LyricsSheet 1571, LyricsFocus 1019).
- Files: `MeloMain.kt` and 48 files in `components/` (AddTracksSheet through MeloMenu, as listed in components1.txt).
- Nothing in the repository was changed.

## Summary by risk
| Risk | Count |
|---|---|
| privacy | 0 |
| breaks-if-Melo-changes | 0 |
| cosmetic (user can see it) | 1 |
| cosmetic (comments / docs only, not seen by users) | 1 group (11 places) |
| legal-licence | 2 (one real, one to verify) |
| informational: third-party services, not Melo's | 3 (keep) |

Result for this chunk: it is clean. The user-facing brand text is already Zenith. There is no Melo URL, endpoint, Discord link, Firebase or analytics code in any of the 49 files. The Zenith Z-and-note logo and the "Zenith Music" share-card brand are already in place.

## Findings

### 1. Exported lyric file name still says "melo"  (cosmetic, users see it)
- **Where:** `components/LyricsShareVideo.kt:452`
- **What:** `"melo-lyrics-$slug-${...}.mp4/png"` is the file name that is saved to the gallery and handed to other apps.
- **Users see it?** Yes: in the gallery, in the file picker and in the file name a friend receives when a lyric card is shared.
- **Risk:** cosmetic.
- **Suggested action:** rename the prefix to `zenith-lyrics-`. The folder it is saved into is already `Zenith Music` (lines 465 and 487), so only this one string is left.

### 2. SF Pro Display fonts are baked into the app and into every exported lyric card  (legal-licence)
- **Where:** `components/LyricsShareCard.kt:82-86` (loads `R.font.sf_pro_display_heavy`, `_bold`, `_medium` and draws the card with them). The same family is the app's main font through `ui/theme/Type.kt` (`MeloSans`; `GoogleSansRounded` and `MontserratFamily` are only aliases of it). The files are in `app/src/main/res/font/sf_pro_display_*.otf` (5 weights).
- **What:** the KDoc says "The faces the lyrics screen draws with: SF Pro Display".
- **Users see it?** Yes, everywhere.
- **Risk:** legal-licence. SF Pro is Apple's font and Apple's licence does not allow redistributing it inside another app. It was already in Melo; sending the APK to friends is still handing the font out.
- **Suggested action:** Salim decides. Options: keep it for the private build and accept the risk, or switch to a free font with the same look (Inter, or the Plus Jakarta / Figtree family) by changing `Type.kt` only. The share card reads its fonts through the `CardFonts` class at `LyricsShareCard.kt:83`, so it would need that one class changed too. Note that exported images and videos carry the font's glyphs.

### 3. Google Sans Flex variable font in the top-bar titles  (legal-licence, to verify)
- **Where:** `components/ExpressiveTopBarContent.kt:194-204` (`R.font.gflex_variable`, with the axes ROND, XTRA, YOPQ, YTLC). File: `app/src/main/res/font/gflex_variable.ttf`.
- **What:** the large collapsing page title uses it. The README credits Doto (OFL) but I found no credit for this font in the README lines that mention fonts.
- **Users see it?** Yes (page titles on detail screens).
- **Risk:** legal-licence, unverified. I believe Google published Google Sans Flex under the SIL Open Font License, but I could not confirm it from the repository.
- **Suggested action:** check the licence of the file and add a credit line to the README if it is OFL. If it is not free to redistribute, swap it for another variable font.

### 4. Copyright header "Copyright (C) 2026 Melo Project" in all 49 files  (keep)
- **Where:** line 2 of every file in the chunk.
- **Risk:** none. CLAUDE.md says to keep every copyright header, and GPL-3.0 requires it. Not a problem; listed so nobody removes it.
- **Suggested action:** keep.

### 5. Comments and KDoc that still say "Melo"  (cosmetic, internal only, users never see it)
Eleven places, all comments:
- `MeloMain.kt:375` "in Melo's own colour"
- `components/AudioPipelineDialog.kt:95, 270, 347` ("the processing Melo applies", "What Melo does to the samples", "Android's mixer after Melo")
- `components/CastBottomSheet.kt:739` "a pipeline Melo can describe"
- `components/GradientTopBar.kt:184, 248, 290` ("Melo's M", "While a newer Melo is waiting")
- `components/MeloMark.kt:64` KDoc says "Melo's M" but the code now draws the Z and note
- `components/LyricsShareCard.kt:463` "Melo's mark"
- `components/LyricsShareVideo.kt:446` KDoc says it saves to "Movies/Melo / Pictures/Melo" but the code saves to "Zenith Music"
- **Suggested action:** leave them (merging from upstream is easier if Melo's files are touched as little as possible), or fix `MeloMark.kt:64` and `LyricsShareVideo.kt:446` because those two are now wrong rather than just old.

### 6. Identity plumbing that is internal only  (low priority, keep)
- `components/LyricsShareVideo.kt:438` FileProvider authority is `${packageName}.updates`. It follows the application ID, so it is already `app.zenith.music.updates`.
- DataStore keys written by this chunk: `lyrics_card_logo` (LyricsShareSheet.kt:93), `lyrics_alignment`, `show_lyrics_translation`, `show_lyrics_romanization`, `use_animated_lyrics`, `animated_lyrics_blur_enabled`, `animated_lyrics_blur_strength`, `disable_blur_all_over`, `keep_screen_on_lyrics` (LyricsSheet.kt:357-397). None carries the name Melo. Keep.
- String resource names used from this chunk: `melo_loading_library`, `melo_home_compact_title`, `melo_previous`, `melo_pause`, `melo_next`. The names stay on purpose. The values I checked ("Loading your music…", "Listen now") do not say Melo.
- Class and function names `Melo*` (MeloMain, MeloCard, MeloButton, MeloMark, MeloMenu, ...): about 60 names across 17 files. Stay on purpose.

## Third-party services this chunk uses (not Melo's, so nothing to remove)
Listed because they matter for a private app; each can break without notice.
1. **Lyric card backgrounds from other companies' services**: `LyricsShareSheet.kt:78-79, 398-405` offers Apple Music, Spotify and Tidal moving covers plus a "community index". The code behind it is outside this chunk (`data/canvas/*`). The community index is a Cloudflare worker owned by someone else (`vivimusicanvas.mkmdevilmi.workers.dev`, `data/canvas/CommunityCanvas.kt:33`), not by Melo's author. Apple, Spotify and Tidal are read through unofficial endpoints. Suggested action: keep; Salim may want to know they can stop working.
2. **Share video audio**: `LyricsShareVideo.kt:321-343` cuts the song from the same YouTube Music audio the player uses, and matches Spotify tracks to YouTube Music by title. Keep.
3. **LRCLIB credit and link**: `LyricsSheet.kt:873-877` shows "Lyrics provided by" with `https://lrclib.net/` (string `lyrics_lrclib_uri`). It is LRCLIB's own page, not Melo's. Keep (it is the data source's credit).
4. Lyrics translation (`LyricsSheet.kt:1129`) calls `LyricsTranslation`, which is outside this chunk. Worth a look by whoever reads `data/lyrics/`, since it is a network call.

## Not found in this chunk (checked on purpose)
Melo or aarush-io URLs, GitHub or Discord links, donation or sponsor pages, Firebase, Crashlytics, analytics, privacy-policy links, stats endpoints, Melo user-agent strings, "send to developer" flows, and keys or client IDs belonging to Melo's developer. Only `Screen.DiscordLogin` appears (MeloMain.kt:198, 334) as a route name for the Discord login that Salim kept.

## Smaller notes (not Melo leftovers, but found while reading)
- Hard-coded English text that does not go through string resources (so the other five languages show English): `CastBottomSheet.kt:1181` "Tap to connect"; `AudioPipelineDialog.kt:234, 242, 338-340, 372, 397` ("-bit", " kbps", "AudioTrack (offload)", "AudioFlinger"; these are technical terms); `LibrarySortBottomSheet.kt:80-81` defaults "View" and "Playlist View"; `LyricsChrome.kt:332` the "-" before remaining time; `MeloListRow.kt:174` the check mark "✓". `LocalPlaylistSheets.kt:196, 214` write "Spotify" and "YouTube Music" (brand names, fine).
- Dead or duplicated code: `CastBottomSheet.kt` has an unused `CastSheetContainer` (822), `CollapsibleCastTopBar` (1060, with a commented-out block at 1097) and `ScanningIndicator` (1731); `LyricsSheet.kt:417-461` registers the same keep-screen-on observer twice (two identical `DisposableEffect` blocks); `MeloHeadings.kt:171-181` has an always-null `washAccent` branch; `MeloIosControls.kt:710` computes `card` and never uses it.
- Spanish comments left from the original developer: `AlbumArtCollage.kt:46-50`, `AlbumCarouselSelection.kt:52, 61, 89, 231`, `CastBottomSheet.kt` (about 10 lines between 1387 and 1672), `MarqueeText.kt:55`. Harmless.
