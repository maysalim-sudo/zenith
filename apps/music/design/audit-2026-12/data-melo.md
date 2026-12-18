# data chunk: Melo leftovers (Part A)

Repo: /home/torinou/Desktop/zenith-music, paths relative to `app/src/main/java/in/melo/data/` unless noted.

## Coverage
- Chunk: 119 files, 19,574 lines. Every file was read to the end (second, complete pass after the first grep-led pass). Method: each file was printed with its licence header, `import` lines and blank lines removed, split into 33 parts, and every part was read to its last line. Licence headers were checked separately by grep: 118 say "Copyright (C) 2026 Melo Project", one (settings/BitPerfectMode.kt) also says BitChord Project and Apache-2.0 (see N1). Import lines are only package names and were not read one by one.
- Nothing in this chunk contains a hard-coded Melo owner endpoint, a Melo API key or a Melo server address. The only Melo-owned network target is the empty-by-default stats endpoint (already handled).

## 1. Findings that matter (ordered)

### F1. Discord application ID is Melo's
- Where: discord/DiscordApplication.kt:12 (`ID = "1573613840254369944"`); used discord/DiscordRPC.kt:101,124,125.
- What: the application ID that Melo registered in Discord's Developer Portal.
- Users see it? yes (Discord card icon and the "Listening to ..." application identity; name is overridden by `activityName`/app name, icon is Melo's).
- Risk: breaks-if-Melo-changes (if Melo deletes the app, artwork mirroring stops and the card shows broken art). Also ties friends' Discord activity to Melo's app.
- Action: Salim decides. Already known in CLAUDE.md. Cheapest fix is to register a "Zenith Music" Discord app and swap the one constant.

### F2. Discord "Visit Zenith Music" button points at a repo that does not exist yet
- Where: discord/DiscordRPC.kt:139-141 (`PROJECT_URL = "https://github.com/maysalim-sudo/zenith-music"`, `DEFAULT_BUTTON_2`).
- What: every Discord card for a user with button 2 on (default `discordButton2Visible = true`, preferences/AppSettings.kt:208) shows a button to this URL. CLAUDE.md says there is no Zenith GitHub repo yet.
- Users see it? yes (friends and anyone viewing their Discord profile).
- Risk: cosmetic now (dead link); also advertises the project, which contradicts "nothing promoted publicly".
- Action: Salim decides: hide button 2 by default, or point it somewhere private, or leave until the repo exists. The doc comment at DiscordRPC.kt:36,42 still says "Listening to Melo" / "Visit Melo" (comment only).

### F3. User agent "Melo" and Melo's GitHub sent to third-party servers
- Where and what:
  - scrobbling/LastFm.kt:132 `"Melo (https://github.com/aarush-io/melo)"` sent to Last.fm / Libre.fm / Sonosphere on every scrobble and login.
  - repository/LyricsRepository.kt:140 `"Melo"` to lrclib.net.
  - repository/LyricsProviders.kt:149 `"Melo"` to lrc.red, lyrics-api.boidu.dev, unison.boidu.dev, the six LyricsPlus mirrors, lyrics.kugou.com.
  - lyrics/LyricsTranslation.kt:61 `"Melo"` to translate.googleapis.com and inputtools.google.com.
  - addons/AddonClient.kt:211 `"Melo/${BuildConfig.VERSION_NAME}"` to every add-on server the user configures (add-on URLs often hold a personal token).
- Users see it? no (server logs only; Last.fm's API console would list the app by key owner).
- Risk: privacy (low: tells those services which client you are) and cosmetic. Also credits aarush-io's repo as the contact in Last.fm requests; if Melo's author is ever contacted about abuse from Zenith traffic, it lands on them.
- Action: rename to `Zenith Music/<version>` in all 5 places (one shared constant is the cleanest). Keep in mind add-on authors may allow-list by UA; `Melo/` is not documented as required in the files read, but check the protocol doc (not in this chunk).

### F4. Libre.fm placeholder key "melomelo..."
- Where: scrobbling/ScrobbleService.kt:51 (`LIBREFM_KEY = "melomelomelomelomelomelomelomelo"`), used as both key and secret.
- Users see it? no. Libre.fm only checks the key's shape.
- Risk: cosmetic.
- Action: optional rename to any 32-char string. Low priority.

### F5. Last.fm and Sonosphere keys: none in the repo
- Where: scrobbling/ScrobbleService.kt:43-44 read `BuildConfig.LASTFM_API_KEY`, `LASTFM_SECRET`, `SONOSPHERE_API_KEY`, `SONOSPHERE_SECRET` (supplied from `local.properties`).
- Risk: breaks-if-missing: Last.fm and Sonosphere scrobbling does not work in a Zenith build unless Salim registers his own Last.fm API account and puts the keys in `local.properties`. Libre.fm and ListenBrainz work without keys. ListenBrainz already sends "Zenith Music" as `media_player` and `submission_client` (ListenBrainz.kt:73), good.
- Action: Salim decides whether he wants Last.fm (needs his own free API key at last.fm/api/account/create).

### F6. Telemetry code still present but inert
- Where: MeloTelemetry.kt:42-110 (posts a random install ID, "android", open flag to `BuildConfig.MELO_STATS_ENDPOINT` every ~5 min while the app is open); CrashReporting.kt (Firebase Crashlytics); UsageAnalytics.kt:23-43 (Firebase events named `melo_playback_start`, `melo_player_playing_time`, `melo_buffering`, `melo_playback_error`).
- State: stats endpoint empty so `initialize()` returns at line 64 and nothing is sent. Crashlytics and Analytics resolve through `runCatching` and return null without a Firebase app (CrashReporting.kt:72, UsageAnalytics.kt:50-54), so nothing leaves the phone.
- Users see it? Settings/onboarding screens (outside this chunk) still show analytics consent and "Send crash reports" (AppSettings.kt:166-169: analytics default false, crash reports default true). Check the UI chunk for the wording.
- Risk: privacy: none right now. If someone later adds a `google-services.json`, events would flow. Not harmful, but the consent screen asks about something that no longer exists.
- Action: keep the code (merge-friendly). Salim decides whether to hide the privacy toggles and first-run consent step (`OnboardingStep.CONSENT`, Onboarding.kt:19). Telemetry is deliberately off.

### F7. Remote player config fetched from a third party GitHub repo
- Where: youtube/innertubex/InnerTubeXResolver.kt:329 `https://raw.githubusercontent.com/ZemerTeam/zemer-cipher/master/library/src/main/assets/player_configs.json`.
- What: on warm-up the app downloads YouTube cipher/player configuration from ZemerTeam's repo (not Melo's), caches it with ETag (lines 120-135).
- Users see it? no. Risk: breaks-if-owner-changes, and a trust point: whoever controls that repo controls the signature config used to unscramble stream URLs. Not Melo's, but the dependency came with the fork.
- Action: keep; mention to Salim. If the repo disappears, YouTube playback via InnerTubeX falls back to NewPipe (youtube/newpipe/).

### F8. Third-party hosted services (not Melo's) that receive song/artist/album text
These are not Melo's infrastructure, but a private app now depends on random community servers and sends the track title, artist, album and duration to them:
- Lyrics: lrc.red, lyrics-api.boidu.dev (BetterLyrics), unison.boidu.dev, lyrics.kugou.com, lrclib.net, and six LyricsPlus mirrors (lyricsplus.prjktla.my.id, lyricsplus.atomix.one, lyricsplus.binimum.org, lyricsplus.prjktla.workers.dev, lyricsplus-seven.vercel.app, lyrics-plus-backend.vercel.app). repository/LyricsProviders.kt:69-161, LyricsRepository.kt:117,128. All six providers are on by default (AppSettings.kt:68).
- Motion covers: vivimusicanvas.mkmdevilmi.workers.dev (a community Cloudflare worker, canvas/CommunityCanvas.kt:33, whole manifest fetched), Apple Music (amp-api.music.apple.com, token scraped from the web player's JS, AppleMusicCanvas.kt:43-44,317-330), Tidal (api.tidal.com with a public embed token `vNVdglQOjFJJGG2U`, TidalCanvas.kt:34-37), Spotify canvaz-cache (needs the signed-in session). Title, artist and album go to Apple and Tidal.
- Translation: translate.googleapis.com and inputtools.google.com, lyric lines are sent (lyrics/LyricsTranslation.kt:59-60).
- Streams: JioSaavn (jiosaavn.com/api.php, JioSaavn.kt:100) with spoofed `X-Forwarded-For`/`X-Real-IP: 49.36.0.1` and `Cookie: explicit_content=1` (lines ~160-170) to get the Indian catalogue; LibriVox through archive.org.
- Users see it? only by outcome. Risk: privacy (low, no account data) and breaks-if-they-change. The JioSaavn header spoofing and scraped Apple token are legal/ToS grey areas inherited from Melo.
- Action: Salim decides; nothing needs renaming. Could be listed in the privacy text.

### F9. Spotify and Discord impersonation of official clients
- Where: SpotifyAndroid.kt:15,19 (official Spotify Android client ID `9a8d2f0ce77a4e248bb71fefcb557637`, "Spotify/9.2.0.26 Android/..." user agent); SpotifySession.kt:182-196 (client token with device data including installer package); discord/SuperProperties.kt:20-53 (pretends to be Discord Android 314.13), discord/DiscordRPC.kt:49-54 (signs in with the user's own Discord token over the gateway).
- These belong to Spotify and Discord, not to Melo. Users see it? no. Risk: legal-licence / account risk (ToS), inherited. The device-data block sends `installingPackageName` (SpotifySession.kt:~255), which now reveals `app.zenith.music` only indirectly (it sends the installer of the app, not our ID).
- Action: keep (core feature); worth one sentence to Salim and friends that Spotify/Discord account use is unofficial.

### F10. Brand text left in user-visible strings (all already say Zenith, or are neutral)
- Checked: BackupManager.kt:56 and PlaylistCsv.kt:38 error messages say "Zenith Music or Melo" (intentional, accepts old files). Login5.kt:190 message says "Zenith Music". DiagnosticReport.kt:51 header "Zenith Music diagnostic report". DiscordRPC buttons say "Zenith Music". ListenBrainz client name "Zenith Music". No visible string in this chunk still says only "Melo".
- Action: none.

### Additional findings from the full read (low priority)
- N1. settings/BitPerfectMode.kt:1-9 carries a second copyright line "BitChord Project" and an Apache-2.0 notice (another open-source project whose code Melo reuses). Users see it? no. Risk: legal-licence. Action: keep the header exactly as is.
- N2. addons/AddonModels.kt:96-101 reads a manifest field named `bitchordAuth` (an add-on that "only serves one particular app"); add-ons that set it are refused with the "needs attestation" message (AddonStore.kt:190, AddonClient.kt:67). Users see it? only as the refusal message. Risk: cosmetic. Action: keep; this is the add-on protocol, not branding.
- N3. lyrics/LyricsTranslation.kt:171 sends `client=dict-chrome-ex` to translate.googleapis.com (the identifier of Google's Chrome dictionary extension) next to the User-Agent "Melo" (F3). Users see it? no. Risk: legal-licence/privacy-low (unofficial use of Google's endpoint). Action: Salim decides; keep for now.
- N4. SpotifyPlaylists.kt:3 (doc comment) points to `protocol/06-playlist-writes.md`, a Melo repo document (Part A item 6; outside this chunk). Cosmetic, comment only.
- N5. Comments that mention Melo's desktop app ("the desktop's JavaFX one", "shared between the Android and desktop players"): youtube/innertubex/potoken/PoTokenGenerator.kt:4, PoTokenPage.kt:4, settings/TrackAnalysisState.kt:3. Comment only; no action.
- N6. Hard-coded English user-visible strings that are not Melo-specific (no change needed for the fork): e.g. "Discovery Station" (HomeRecommendationEngine.kt), "Shows"/"Episodes" (YouTubePodcasts.kt), "From the community" / "Trending community playlists" (MixesDial.kt, these must equal YouTube's own shelf titles), sort labels in model/SortOption.kt, collage and palette names (CollagePattern.kt, AlbumArtPaletteStyle.kt), `model/Lyrics.kt` doc comment in Spanish. Cosmetic only.
- N7. Re-checked on the full read, no change to earlier findings: F1 to F10 still stand. No other URL, key, user agent or identifier turned up (YouTube web keys, Tidal embed token `vNVdglQOjFJJGG2U`, BotGuard request key, JioSaavn DES key `38346591`, Spotify client ID are all third-party public values).

## 2. Identity plumbing (internal, low priority)
| Item | Where | Visible? | Note / action |
|---|---|---|---|
| Backup format id decodes to `spotifeur-backup` (the app's pre-Melo name, base64 in MeloStorageIds) | MeloStorageIds.kt:16, BackupManager.kt:92 | file content only | keep: backups already made restore; a Zenith-only format would break restoring Melo backups |
| Local-art URI scheme `spotifeur_local_art`, download notification channel id `spotifeur_downloads` | MeloStorageIds.kt:15,16 | channel id internal, channel name comes from resources | keep |
| Keystore aliases `spotifeur-native-keys-`, `spotifeur-youtube-account`, `melo_discord_account`, `melo_scrobble_accounts` | MeloStorageIds.kt:18-19, discord/DiscordAccountStore.kt:109, scrobbling/ScrobbleAccounts.kt:150 | no | keep; a different appId means a fresh keystore anyway |
| SharedPreferences named with melo: `melo_onboarding`, `melo_telemetry`, `melo_addons`, `melo_audiobooks` | Onboarding.kt:48, MeloTelemetry.kt:49, addons/AddonStore.kt:43, librivox/AudiobookProgress.kt:31 | no | keep |
| Event and ID strings: `melo_playback_start` etc. (UsageAnalytics.kt:23-43), `melo:home-mood:<mood>` (HomeRecommendationEngine.kt:237), thread name `melo-diagnostics` (DiagnosticLog.kt:30) | | no | keep |
| Log tags `MeloDiagnostics`, `MeloSearch`, `MeloAddons`, `MeloScrobble`, `MeloNewPipe`, `MeloInnerTubeX`, `MeloJioSaavn`, `MeloLibriVox` | 8 files (DiagnosticLog, YouTubeMusic, AddonClient/Resolver, ScrobbleRetry/ListenBrainz, NewPipeResolver, InnerTubeXResolver, JioSaavn, LibriVox) | logcat only | keep (decided) |
| Other prefs, neutral names | spotify_accounts, spotify_device, spotify_audio_policy, app_settings, pinned_items, local_playlists, youtube_music, youtube_account, youtube_matches, scrobble_accounts, discord_account, diagnostics, innertubex_player_config, DataStore `lyrics_display` | no | none |

## 3. Telemetry / network summary (what leaves the phone)
- To Melo: nothing (stats endpoint empty, Firebase absent). Verified paths: MeloTelemetry.kt:64,98; CrashReporting.kt:72; UsageAnalytics.kt:50.
- To the services the user logs into or uses: Spotify (spclient, login5, clienttoken, open.spotify.com embed, canvaz), YouTube (music.youtube.com, www.youtube.com, youtubei, googlevideo, BotGuard create/GenerateIT via PoTokenWebView with public key `AIzaSyDyT5W0Jh49F30Pqqtyfdf7pDLFKLJoAnw`; `AIzaSyC9XL3ZjWddXya6X74dJoCTL-WEYFDNX30` for WEB_REMIX; both YouTube's own public web keys, not Melo's), Discord gateway, Last.fm family and ListenBrainz (only if signed in), listed third parties in F8.
- Diagnostics report is built locally and only shared when the user pastes it (DiagnosticReport.kt). It scrubs URLs and IDs. No "send to developer" flow in this chunk.
- Crashes: `DiagnosticLog.catchCrashes()` stores crash stack heads locally only.

## 4. Melo mentions in comments / docs only (no action; counts)
- Doc comments saying "Melo" in: ArtistDialFill (4), MixesDial (4), Music (1), ListeningHistory (2), HomeRecommendationEngine (1), HomeRecommendations (3), SpotifyDeepLink (1), SpotifyUserProfile (1), PlaylistCsv (1), AddonModels (4), AddonClient (4), diagnostics (DiagnosticLog 1, AdvancedPerformanceDiagnostics 1), settings (OutputPcmMode 1, BitPerfectMode 1, MixSettings 1), preferences (AppSettings 4, ForYouLayout 1), scrobbling (ScrobbleService 1), MeloStorageIds (1), CrashReporting (2), NewPipeResolver (1), DiscordRPC (2, see F2).
- `Copyright (C) 2026 Melo Project` header in nearly every file: required by the licence, keep.
- `in.melo` package/imports and `Melo*` identifiers (MeloTheme, MeloTelemetry, MeloStorageIds, MeloSurfaceStyle, MeloGlassTint, MeloModel): intentional.
- YouTubeMusic.kt:10 credits Resona (MIT) and canvas/innertube code credit other projects: keep their notices.

## 5. Counts
- Cosmetic: F2, F3 (also privacy-low), F4, plus comment mentions.
- Privacy: F3 (UA), F6 (inert), F8.
- Breaks-if-Melo/third-party-changes: F1 (Discord app ID, Melo's), F7 (ZemerTeam config), F8.
- Legal-licence: F9 (Spotify/Discord impersonation, JioSaavn header spoofing), copyright headers (keep).
- Assets: none in this chunk.
