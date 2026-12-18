# screens chunk: Melo leftovers

Read: 39 files, 17,796 lines, every line, each file to its end (large ones in parts: EqualizerScreen 1769, SettingsScreen 1503, HomeScreen 1430, HomeSpeedDial 1171, LibraryScreen 815). Nothing in the repo was changed. For a few findings I also grepped files outside the chunk (strings XML, PrivacyPolicyLink.kt, DiscordRPC.kt, LastFm.kt, AutomixModels.kt) to confirm the text the screen shows; those are marked "(outside chunk)".

Paths are relative to `/home/torinou/Desktop/zenith-music/app/src/main/java/in/melo/presentation/screens/` unless a full path is given.

## Visible or privacy-relevant (act on these)

### 1. Telemetry switches and text that describe Firebase and a listener counter, both of which are off
- **Where:** `SettingsScreen.kt:951-972` (Settings > Data > Privacy: "Share usage analytics", "Send crash reports"). The click handlers call `UsageAnalytics.setEnabled` and `CrashReporting.setEnabled` (lines 958, 968). Texts: `res/values/melo_core_strings.xml:504` and the next lines (outside chunk).
- **What:** analytics subtitle says "...with Firebase Analytics... Zenith Music always tells its server... for the public count of listeners". Crash text says "...to Firebase Crashlytics".
- **Users see it?** Yes.
- **Risk:** privacy (the text is false for this build: no google-services.json, empty stats endpoint, `UsageAnalytics.analytics()` returns null without a Firebase app).
- **Suggested action:** remove the whole Privacy section, or at least reword to say nothing is sent. Salim decides. If removed, `settings.analyticsEnabled` / `crashReportsEnabled` stay as unused prefs.

### 2. Privacy policy link goes to Melo's PRIVACY.md
- **Where:** `SettingsScreen.kt:973` calls `PrivacyPolicyLink()`; the URL is `presentation/components/PrivacyPolicyLink.kt:30` (outside chunk): `https://github.com/aarush-io/melo/blob/main/PRIVACY.md`. Link text is `privacy_policy_link` ("Privacy policy").
- **Users see it?** Yes (a tappable row).
- **Risk:** breaks-if-Melo-changes and misleading (Melo's policy describes Melo's Firebase and server).
- **Suggested action:** remove the row, or point it at a Zenith page. CLAUDE.md already notes this one as open.

### 3. Backup file name is `melo-backup.json`
- **Where:** `SettingsScreen.kt:941` (`exportLauncher.launch("melo-backup.json")`).
- **Users see it?** Yes, as the suggested file name in the Android save dialog.
- **Risk:** cosmetic.
- **Suggested action:** rename to `zenith-music-backup.json`. Import uses `OpenDocument` with any file name, so old backups still restore. Check the JSON content for a "melo" format marker in `PlayerViewModel.exportBackup` (outside chunk).

### 4. Melo's tagline on the first-run sign-in screen
- **Where:** `AccountScreen.kt:103-106` uses `melo_intro` and `melo_intro_sources`, which are verbatim upstream text in `res/values/melo_strings.xml:6-7` (and the 5 locale copies): "Made for listening." and "Spotify. YouTube Music. Your files. All in one quiet place."
- **Users see it?** Yes, it is the first screen (and every time the user signs out).
- **Risk:** cosmetic (Melo copy).
- **Suggested action:** Salim decides on Zenith copy. The header wordmark already uses `app_name` (`MeloWordmark` at `AccountScreen.kt:99`).

### 5. Discord second button links to a Zenith repository that does not exist yet
- **Where:** `DiscordSettings.kt:301` (preview) and `data/discord/DiscordRPC.kt:96-99,139-141` (outside chunk): `PROJECT_URL = https://github.com/maysalim-sudo/zenith-music`, default label "Visit Zenith Music".
- **Users see it?** Yes, on a friend's Discord profile card and in the preview.
- **Risk:** breaks until the repo exists (404). Same repo is the update source, so "Check for updates" (`SettingsScreen.kt:304-306`) also cannot succeed yet.
- **Suggested action:** Salim decides: hide button 2 by default (the `discordButton2Visible` setting) until the repo exists, or create the repo.

### 6. Discord application ID is still Melo's (known)
- **Where:** `DiscordSettings.kt:91` builds the card name from `app_name` correctly, but the icon comes from Melo's Discord app (CLAUDE.md already says so).
- **Users see it?** Yes (icon on Discord profile).
- **Risk:** breaks-if-Melo-changes; cosmetic.
- **Suggested action:** keep for now; optional Zenith Discord app later.

### 7. Settings > About row opens Melo's GitHub (intended)
- **Where:** `SettingsScreen.kt:307-314` (`https://github.com/aarush-io/melo`), text `zenith_fork_notice`.
- **Users see it?** Yes.
- **Risk:** legal-licence (required fork credit).
- **Suggested action:** keep.

### 8. AutoMix model download host is Melo's release (known)
- **Where:** UI rows in `SettingsScreen.kt:1449-1477` (download, retry, delete, size in MB). URL is `playback/smart/AutomixModels.kt:57` (outside chunk): `github.com/aarush-io/melo/releases/download/automix-models/model_`.
- **Users see it?** Yes (the row and its progress).
- **Risk:** breaks-if-Melo-changes (if the release asset is renamed or deleted, AutoMix cannot download). Also a download from a third party.
- **Suggested action:** Salim decides: mirror the model files into the Zenith release later; keep for now.

### 9. Visual identity still Melo's palette in several hard-coded places
- **Where and what:**
  - `ForYouShelf.kt:282` home gradient overlay `Color(0xFF81376E)` (plum) and `Color(0xFF111B48)` (navy) on every "radio/artist" card when Home gradients is on.
  - `HomeSpeedDial.kt:1079-1081` dice tile washes `FA5A72` (crimson), `8B5CF6` (violet), `38BDF8` (cyan); dice ground `141414`/`F4F4F6` (lines 1087-1089).
  - `YouTubeExploreScreen.kt:424-431` eight fallback tile colours (terracotta, pink, lilac, blue, ochre...).
  - `SettingsScreen.kt:1216-1223` glass tint list offers Blue/Purple/Pink/Orange/Green (user choices, fine).
  - `ForYouCustomizeSheet.kt:84-85` iOS red/green `FF3B30`/`34C759`; `SettingsComponents.kt:672` destructive red `FF3B30`/`FF453A`.
  - Outside chunk: `ui/theme/Color.kt:13-17` still defines `BrandPurple*`, `BrandPink`, `BrandOrange`.
- **Users see it?** Yes.
- **Risk:** cosmetic (does not match the teal Zenith theme; CLAUDE.md says Phase 2 design decisions come later).
- **Suggested action:** Salim decides during the design phase. Not a rename task.

### 10. First-launch logo drawable should be checked
- **Where:** `AccountScreen.kt:96` and `SearchScreen.kt:354` use `R.drawable.ic_melo_mark` (also `ic_stat_melo` for the notification icon, outside chunk).
- **Users see it?** Yes (sign-in header, the "All" search source icon).
- **Risk:** cosmetic. CLAUDE.md says the logo drawables are regenerated by `design/zenith/gen_logo_drawables.py`; I did not open `ic_melo_mark.xml`, so please confirm it is the Z-and-note.
- **Suggested action:** verify only.

## Network and third-party dependencies in the screens (not Melo-owned)

None of these phone home to Melo. For completeness:
- `SpotifyGoogleSignIn.kt:41-46`: Spotify's own Google OAuth client ID `1046568431490-ij1gi5...apps.googleusercontent.com`, copied from Spotify's 9.2 Android app, plus the redirect `accounts.spotify.com/login/google/redirect`. Belongs to Spotify, not Melo. Risk: legal/terms-of-service and breaks if Spotify changes it. Keep (Melo feature).
- `DiscordLoginScreen.kt`: signs in with discord.com in a WebView, reads the user token, stores it encrypted. `LOGIN_URL = https://discord.com/login`, spoofed Chrome user agent `FALLBACK_USER_AGENT` (line 89). Discord ToS risk is already disclosed in `discord_token_warning`. Keep.
- `GoogleSignInScreen.kt:60-64`: Google ServiceLogin to music.youtube.com, reads SAPISID cookies. Keep.
- `AudiobooksScreen.kt` uses LibriVox (public API); credit string `audiobooks_credit` names LibriVox and the Internet Archive. Fine.
- `AddonsSettings.kt`: "add-ons" are user-pasted third-party servers; `JioSaavn.NAME` is built in. Fine, no Melo host.
- `ScrobblingSettings.kt:218,239,245`: links to the service's own API-key, ListenBrainz settings and sign-up pages. Keys come from `local.properties` via `builtInCredentials()` (CLAUDE.md). Outside chunk: `data/scrobbling/LastFm.kt:132` sends User-Agent `"Melo (https://github.com/aarush-io/melo)"` on every scrobble request. Risk: privacy-light (tells Last.fm the client is Melo); suggested action: change to Zenith when scrobbling is touched.
- `DiscordSettings.kt` / `HomeScreen.kt`: no other Melo URL.

## Copyright and licence text (keep)
- All 39 files start with `Copyright (C) 2026 Melo Project` GPL-3.0 header (lines 1-8). **Keep** (CLAUDE.md: keep every copyright header).
- `DialPageFling.kt:9` and `EvenFling.kt:9`: `// Modified for Melo on 2026-11-16. Licensed under GPL-3.0; see LICENSE.` Keep.
- `DetailPageChrome.kt:9-15`: file header says "Melo's own colour scheme ... Licensed under GPL-3.0". Keep.

## Internal-only mentions (low priority, keep per CLAUDE.md)
Counts are approximate (imports included) of `Melo*` identifiers, `melo_*` resources and `in.melo` packages per file:
- Settings and account group: SettingsScreen ~274, SettingsComponents ~116, AccountScreen ~75, ScrobblingSettings ~52, AddonsSettings ~48, DiscordSettings ~77, DiscordLoginScreen ~17.
- Home group: HomeScreen ~130, HomeSpeedDial ~55, ForYouShelf ~46, ForYouCustomizeSheet ~26, HomeShelves ~25, HomeDialSettings ~29, HomeLoadingSkeleton ~16.
- Detail pages: ConvertScreen ~135, ArtistDetailScreen ~79, PlaylistDetailScreen ~63, AlbumDetailScreen ~51, DetailPageChrome ~19, DetailActionBar ~23, CollectionDetailLayout ~11.
- Library and search: LibraryScreen ~109, SearchComponents ~68, SearchScreen ~39, YouTubeExploreScreen ~64.
- Others: PodcastsScreen ~97, AudiobooksScreen ~89, EqualizerScreen ~82, HistoryScreen ~47, AudioCacheScreen ~49, GoogleSignInScreen ~22, SpotifyGoogleSignIn ~11, TranslationLanguageDialog ~22, CompactTrackShelf ~22, AppIconPicker ~6, TabAnimation ~5, EvenFling 1, DialPageFling 1, GenreTypography 0.
- Log and page identifiers: `DiscordLoginScreen.kt:172` log tag `"MeloDiscord"`; `GoogleSignInScreen.kt:74` injected CSS id `melo-hide` (invisible to users; not sent anywhere).
- Pref names seen in screens: `LIBRARY_SORT_PREFERENCES = "library_sort"` (`LibraryScreen.kt:191`), no Melo-named prefs in these files.
- Hard-coded English fallbacks that are not Melo but are untranslated: `PodcastsScreen.kt:143` "Podcast search failed.", `:442` "This podcast could not be loaded.", `EqualizerScreen.kt:1681` "dB" and `:1647` "Hz" suffixes.

## Counts by risk (user-facing findings above)
- cosmetic: 5 (items 3, 4, 9, 10, and the log/CSS id group counts as internal)
- privacy: 2 (items 1, 2) plus 1 low (LastFm user agent, outside chunk)
- breaks-if-Melo-changes: 3 (items 6, 8, and 2 as secondary)
- breaks until Zenith repo exists: 1 (item 5, also the update check)
- legal-licence: 2 (item 7 and the copyright headers, both keep)
- No Melo-owned endpoints, keys, or analytics are called from any file in this chunk.
