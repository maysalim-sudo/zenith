# playback1: Melo leftovers (Part A)

Repo: /home/torinou/Desktop/zenith-music, folder `app/src/main/java/in/melo/playback/`.

## Coverage
- 49 files, 16,806 lines in the chunk. All 49 were covered, but not every line was read by eye.
- **Read line by line to the end:** MeloPlaybackService.kt (865, imports skipped), YouTubeDataSource.kt (410), DiscordPresence.kt (230), Scrobbling.kt (194), CastSupport.kt (105), CarArtworkProvider.kt (133), AutoLibrary.kt (60-625), DownloadCenter.kt (200-406).
- **Pattern-scanned across all 16,806 lines, not read line by line:**
  - Every `Melo`/`spotifeur`/`aarush`/`http`/`github`/`discord`/`firebase`/`user-agent`/`key`/`secret` hit.
  - Every copyright header.
  - Every user-visible string literal in the remaining files.
  - The pure DSP files (CrossfadeController.kt at 4,494 lines, TransitionFilterProcessor, PrecisionAudioSink, BitPerfect*, audio/*, AudioOutputStatus) were checked this way only.
- A branded sentence phrased without those words in an unread DSP file could be missed. The pure DSP code has no UI or network text, so I judge the risk low.

## Result
This chunk is clean of user-visible Melo branding, Melo URLs and Melo servers. There are no Melo links, no Melo user-agent and no hard-coded Melo keys. The only outside host strings are Google and Spotify image hosts and a YouTube browser user-agent.

## Findings

### 1. Telemetry call sites in the playback service (privacy, inert today)
- **Where:** MeloPlaybackService.kt:163 and 811 (`MeloTelemetry.setPlaying`); 179, 185, 192 and 250 (`UsageAnalytics.playbackStarted`, `playerPlayingTime`, `buffering`, `playbackError`); QueuePreloader.kt:189 and 215 (`CrashReporting.nonFatal`).
- **What:** the calls report play counts, listening time, buffering time and error categories (`spotify_catalog`, `youtube_music`, `blocked`, and so on).
- **Users see it?** No.
- **Risk:** privacy. It is inert now: `MeloTelemetry` returns when `MELO_STATS_ENDPOINT` is blank (data/MeloTelemetry.kt:64), `UsageAnalytics` needs a default FirebaseApp (data/UsageAnalytics.kt:54), and `CrashReporting` has `enabled=false` by default.
- **Suggested action:** keep, since it is already gated. Be aware it would come back if someone adds a Firebase config or sets an endpoint. Salim decides whether to cut the calls.

### 2. Hidden storage identifiers still say "spotifeur" (breaks-if-changed, outside the chunk)
- **Where:** `MeloStorageIds.kt` (not in this chunk). It is used here by DownloadCenter.kt:398 for the download notification channel id.
- **What:** Base64 values that decode to `spotifeur_downloads`, `spotifeur_local_art`, `spotifeur-backup` and `spotifeur-youtube-account`.
- **Users see it?** The channel id is internal, but the channel name "Downloads" is what shows.
- **Risk:** cosmetic.
- **Suggested action:** keep. They are kept for compatibility across installs and the code says so. Fork-only installs could rename them, but it is not worth the merge conflicts.

### 3. Discord presence keeps Melo's application ID (already known, only the call site is here)
- **Where:** DiscordPresence.kt:102 (`DiscordRPC(context, token)`).
- **What:** the Discord activity is sent through the `data/discord` layer. This file has no ID or text of its own.
- **Users see it?** Yes, as the icon on the Discord card. CLAUDE.md already notes this.
- **Risk:** breaks-if-Melo-changes.
- **Suggested action:** keep. The optional step is a Zenith Discord app later, which would be changed in data/discord, not here.

### 4. Android Auto custom command names (internal)
- **Where:** AutoLibrary.kt:591-594, the strings `in.melo.car.LIKE`, `SHUFFLE`, `REPEAT` and `RADIO`.
- **What:** session command action names.
- **Users see it?** No.
- **Risk:** cosmetic.
- **Suggested action:** keep. They are part of the `in.melo` namespace and users never see them.
- **Good news:**
  - The car root folder uses `R.string.app_name`, which is "Zenith Music".
  - The notification small icon `ic_stat_melo` (DownloadCenter.kt:390) is already the generated Zenith logo, despite the file name.
  - The CarArtworkProvider authority is built from the package name (`packageName + ".carart"`, CarArtworkProvider.kt:94), so it is already `app.zenith.music.carart`.

### 5. Third-party licence headers (legal-licence, keep)
- **Where:** 10 files carry "Copyright (C) 2026 BitChord Project" with Apache-2.0 terms, plus the Melo line. They are: audio/OutputNegotiator.kt, audio/DirectAudioProbe.kt, AudioOutputStatus.kt, StandbyQueueTransfer.kt, StableSessionPlayer.kt, and audio/bitperfect/BitPerfectTransport.kt, BitPerfectRoutingSink.kt, BitPerfectOutput.kt, BitPerfectAudioSink.kt, BitPerfectPcm.kt.
- **Where (second one):** audio/bitperfect/BitPerfectPcm.kt:5-9 is adapted from Mornye (github.com/mornyeapp/Mornye, by zarzet), `SPDX-License-Identifier: LGPL-3.0-only`.
- **Users see it?** No.
- **Risk:** legal-licence.
- **Suggested action:** keep every header exactly as it is. Make sure the README credits and third-party notices list BitChord (Apache-2.0) and Mornye (LGPL-3.0). Another reader should confirm that.
- **Also:** the other 49 headers say "Copyright (C) 2026 Melo Project", GPL-3.0-or-later. Keep them too. CLAUDE.md already requires it.

### 6. Network hosts in this chunk (not Melo-owned)
- **Where:** CarArtworkProvider.kt:101 allows only `ytimg.com`, `googleusercontent.com`, `ggpht.com`, `scdn.co` and `spotifycdn.com`.
- **Where (second):** YouTubeDataSource.kt:398 sends a generic Chrome 131 Windows user-agent as the fallback.
- **Where (third):** CastSupport.kt:57 serves local files to the Cast device over a local `http://<ip>:<port>/<token>`. It uses Google's default media receiver (CastSupport.kt:29), so there is no Melo receiver app ID.
- **Users see it?** No.
- **Risk:** none. Nothing here belongs to Melo.
- **Suggested action:** keep.

### 7. Internal-only mentions (low priority, counts)
- **Log tags and thread names:** 11 constants and strings, none user-visible: MeloAudio (PlaybackDiagnostics.kt:37, MeloPlaybackService.kt:383), MeloPlaybackService (:96), MeloOutput (:699), MeloUpgrade (LosslessUpgrade.kt:424), MeloTransitionFilter (TransitionFilterProcessor.kt:496), MeloScrobble (Scrobbling.kt:192), MeloCrossfade (CrossfadeController.kt:4007), MeloYouTube (YouTubeDataSource.kt:397), MeloAddons (AddonMediaSource.kt:198), MeloDiscord (DiscordPresence.kt:218), and the thread name `Melo-USB-volume` (BitPerfectOutput.kt:178). Keep, per CLAUDE.md.
- **Class names:** `MeloPlaybackService`, `MeloMediaSourceFactory` and `MeloDownloadService` (DownloadCenter.kt:343). The manifest service names are internal. Keep.
- **Doc comments that say "Melo":** about 45 lines in 36 files. Examples are AutoLibrary.kt:74 ("Melo in the car"), :97, :119, :222 and :291 (a voice example "on Melo"), AudioPipeline.kt:111 and 115, LastQueue.kt:18, MixQueueItems.kt:14, 18 and 26, Normalization.kt:76, PlaybackSkips.kt:29, CastSupport and CarArtworkProvider (:25), and PrecisionAudioSink.kt:28. They are code comments only. Leave them so upstream merges stay clean.
- **Package references:** `in.melo.*` imports and the `in.melo` package, which stay on purpose.
- **Local storage names (not user-visible):** SharedPreferences `music_library`, `player_state`; DataStore `equalizer` (EqualizerRuntime.kt:26); cache folders `addon-audio`, `recent-audio` and `car-artwork`; queue files `last_queue` and `last_queue_progress` (LastQueue.kt:23-24). Keep. Renaming would lose a user's existing data.
- **Debug only:** `SignalProbe` only attaches when `BUILD_TYPE == "debug"` (MeloPlaybackService.kt:445).

### 8. Cosmetic side note, not Melo's: hard-coded English error text
- **Where:** SpotifyPlayer.kt:131, 486 and 593-603. For example "The audio connection was interrupted...", and "Spotify does not allow this track to play in this session." (:597).
- **Users see it?** Yes, as a player error. It is not localised and the Spotify wording could confuse users on YouTube-only playback.
- **Risk:** cosmetic.
- **Suggested action:** Salim decides. This is a small localisation or wording item, not a Melo leftover. The same applies to the output-route labels in AudioOutputStatus.kt and OutputNegotiator.kt (English only, no brand name).

## Nothing found (checked)
- "Melo" in any toast, dialog, notification text, share text, exported file name, widget label, Cast label or accessibility description: **none** in this chunk.
- Melo GitHub, website, docs, privacy, issue, donation or `raw.githubusercontent` URLs: **none**.
- Melo-owned API keys, client IDs, or `User-Agent` / headers that say Melo: **none**. Scrobbling keys come from `data/scrobbling` and `local.properties`, outside this chunk.
- Melo-run lyrics mirror or AutoMix model host: **none** in these files. The AutoMix model download lives elsewhere (`playback/smart`), not in this chunk.
- Discord invite or community links: **none**.

## Counts by risk
- cosmetic: 3 (items 4, 7, 8)
- privacy: 1 (item 1, inert)
- breaks-if-Melo-changes: 1 (item 3)
- legal-licence: 1 (item 5, keep)
- other or none: item 2 (kept for compatibility) and item 6 (clean)
