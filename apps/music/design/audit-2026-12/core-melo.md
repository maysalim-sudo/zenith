# core: Melo leftovers (part A)

Repository: `/home/torinou/Desktop/zenith-music`. Paths below are relative to it, under `app/src/main/java/`.

## Coverage

- 97 files listed in `core.txt`, about 17,500 lines, all read to the last line.
- `in/melo/MeloModel.kt` (3,114 lines) was read in full with blank lines and the import block (lines 10-110) filtered out of the main pass. The imports were checked on their own and hold nothing Melo-owned.
- Every other file was read with blank lines and imports filtered out. A grep sweep for `melo`, `aarush`, `github`, `http`, `firebase`, `analytics`, `telemetry`, `privacy` and donation words was run over all 97 files afterwards.
- In this chunk there is **no** Melo website, Discord invite, donate, issue-tracker, privacy-policy or raw.githubusercontent URL, and no Firebase code. The only network endpoints are Discord's gateway and API (not Melo's), GitHub (Zenith repo via `BuildConfig.UPDATE_REPOSITORY`) and the places listed below.

## Findings by risk

### privacy / network

**A1. The app still starts Melo's usage-ping and analytics objects**
- Where: `in/melo/MeloApplication.kt:28-32` (`MeloTelemetry.initialize`, `UsageAnalytics.setEnabled`, `CrashReporting.setEnabled`).
- What: `MeloTelemetry.initialize(this)` is called on every start. Its own doc comment says it pings Melo's API "for the public live count" and "runs whatever the analytics setting says" (`data/MeloTelemetry.kt`, outside this chunk).
- Users see it? No.
- Risk: privacy. It is only inert because the stats endpoint default is empty (CLAUDE.md says so; `app/build.gradle.kts:22-25,56`).
- Suggested action: keep the empty default. Ask the `data` reader to confirm that nothing is sent with an empty endpoint. Optionally remove the call, or comment it out for the fork. Salim decides.

**A2. Update checker sends a Melo User-Agent**
- Where: `in/melo/update/AppUpdater.kt:259-260`.
- What: `.header("User-Agent", "Melo/${BuildConfig.VERSION_NAME}")` goes to `api.github.com` and to the APK download.
- Users see it? No (it shows in GitHub's logs and rate-limit accounting).
- Risk: cosmetic.
- Suggested action: rename to `Zenith-Music/<version>`.

**A3. Diagnostic report is a "bug ticket" flow**
- Where: `in/melo/MeloModel.kt:2807-2815` (`diagnosticReport()`, `clearDiagnostics()`), plus `DiagnosticLog.record(...)` calls on 12 lines (e.g. 492, 505, 583, 615, 940, 1030, 1260, 2712).
- What: "A report for a bug ticket: entitlements, library sizes and recent failures, without identifiers."
- Users see it? Yes, in Settings (the screen is outside this chunk).
- Risk: privacy (local only; the user copies or shares it by hand). The text and the "send to the developer" target belong to the `presentation` and `diagnostics` readers.
- Suggested action: keep. Check that the report header does not say "Melo".

**A4. Discord gateway: spoofed Discord-Android client, user-token login**
- Where: `com/my/kizzy/gateway/DiscordWebSocket.kt:213` (User-Agent `Discord-Android/314013;RNA`), `gateway/entities/Identify.kt:28-30` (`browser = "Discord Android"`, `device = "Generic Android Device"`), `rpc/KizzyRPC.kt:35-38,173`, `rpc/ExternalAssets.kt:32`.
- What: the app logs in with the user's Discord token and pretends to be the official Android client. The token is sent to `discord.com/api/v9/...` and `wss://gateway.discord.gg`.
- Users see it? No.
- Risk: breaks-if-Discord-changes / account risk. Discord's terms forbid self-bot style use, and a pinned build number can go stale. This is not Melo's own server.
- Suggested action: keep (decided). Tell Salim and his two friends once that it uses their Discord login token.

**A5. Discord application ID is still Melo's (known, listed for completeness)**
- Where: `rpc/KizzyRPC.kt:82-101,142` (`applicationId` is a parameter here; the value is set outside this chunk) and `rpc/ExternalAssets.kt:28` (`/applications/$applicationId/external-assets`).
- What: artwork is pushed to Discord's external-assets endpoint under Melo's Discord application.
- Users see it? Yes, as the Discord status icon and name.
- Risk: breaks-if-Melo-changes (if Melo deletes or renames the Discord app, the icon and the card break).
- Suggested action: Salim decides (optional own Discord app, already noted in CLAUDE.md).

### breaks-if-Melo-changes / identity plumbing

**A6. Old project name "Spotifeur" is hidden in storage IDs (found through `LocalArtworkUri`)**
- Where: `in/melo/utils/LocalArtworkUri.kt:14` reads `MeloStorageIds.artworkUriScheme`. In `in/melo/data/MeloStorageIds.kt:15-19` the values are base64 and decode to `spotifeur_local_art`, `spotifeur_downloads` (download notification channel id), `spotifeur-backup` (backup format), `spotifeur-native-keys-`, `spotifeur-youtube-account` (key alias).
- Users see it? Mostly no. The notification channel **id** is internal, but the backup format string is written into backup files.
- Risk: cosmetic / compatibility. Changing any of them breaks reading old data and old backups.
- Suggested action: keep (stable on-disk IDs; Zenith is a fresh install anyway). If Salim ever wants a clean break, change them before the first release, never after. Salim decides.

**A7. Internal names kept on purpose: counts**
- Intent actions: `in/melo/widget/MediaWidgetActions.kt:122-126` (`in.melo.widget.TOGGLE/NEXT/PREVIOUS/LIKE/SHUFFLE`); extra `in.melo.extra.OPEN_PLAYER` (`widget/WidgetBridge.kt:119`).
- SharedPreferences and DataStore names: `app_updates` (`update/AppUpdater.kt:67`), `melo_widget` (`widget/MediaWidgetSnapshot.kt:109`), `music_library`, `spotify_device` (`MeloModel.kt:270,291,306`), `first_launch`, `download_notifications` (`MainActivity.kt:112,124`), `melo_telemetry` (`data/MeloTelemetry.kt`, outside).
- Id and log tags: `melo:home-mood:` (`MeloModel.kt:2015`), `MeloLibrary` (987), `MeloSearch` (2461, 2537), `MixesDial`.
- Temp file prefix `melo-` for the downloaded APK (`update/AppUpdater.kt:147`).
- Users see it? No.
- Risk: cosmetic.
- Suggested action: keep (decided).

**A8. Updater needs the same signing key as the installed app**
- Where: `in/melo/update/AppUpdater.kt:198-214` (`verifyArchive`).
- What: it refuses an update APK whose package name, version code, version name or signing certificate differs from the installed app ("APK signing certificate differs").
- Users see it? Yes, as a failed update.
- Risk: breaks-if (Zenith has no release key yet, CLAUDE.md). A debug-signed install can never update to a release-signed APK, and Melo cannot update to Zenith because the package name differs.
- Suggested action: Salim decides the signing key first. Every Zenith release must use that one key.

**A9. Release asset naming is hard-wired**
- Where: `in/melo/update/GitHubRelease.kt:12-13,26-28`.
- What: `Zenith-Music-v<version>.apk` and `Zenith-Music-TV-v<version>.apk`; the repository comes from `BuildConfig.UPDATE_REPOSITORY`. A phone build also accepts any single non-TV APK if the exact name is missing (`GitHubRelease.kt:28`).
- Users see it? No.
- Risk: breaks-if-release-assets-misnamed. This matches CLAUDE.md.
- Suggested action: keep. Mention in the release checklist.

### legal-licence

**A10. Kizzy headers forbid copying, which conflicts with GPL-3**
- Where: `com/my/kizzy/gateway/entities/HeartBeat.kt:1-11`, `gateway/entities/Ready.kt:1-11`, `rpc/KizzyRPC.kt:1-11`, `rpc/RpcImage.kt:1-11`, `utils/Ext.kt:1-11`. Also "Modified by Zion Huang" in `DiscordWebSocket.kt:53`, `KizzyRPC.kt:31`, `RpcImage.kt:16`, `UserInfo.kt:4`.
- What: "can not be copied and/or distributed without the express permission of yzziK(Vaibhav)".
- Users see it? No.
- Risk: legal-licence. It is Melo's inherited problem; Zenith inherits it.
- Suggested action: keep the headers (do not delete someone's notice). Salim decides whether to check Kizzy's real licence. The app is private, so the practical risk is low.

**A11. Apple's SF Pro Display font is bundled**
- Where: `in/melo/ui/theme/Type.kt:22-30` (`R.font.sf_pro_display_regular/medium/semibold/bold/heavy`). Files: `res/font/sf_pro_display_*.otf` (5 files).
- What: "Bundled SF Pro Display weights, used consistently across Melo."
- Users see it? Yes, it is the whole app's typeface.
- Risk: legal-licence. Apple's licence only allows SF fonts for mock-ups of Apple platforms, not for shipping in an Android app. CLAUDE.md already lists "Fonts (SF Pro) ... still Melo's".
- Suggested action: Salim decides. Options are Inter, Figtree or the system font. Doing it before the design phase ends is cheap because the whole app reads a single `FontFamily` (`MeloSans`).

**A12. Third-party notices that must survive**
- Kyant0/backdrop v2.0.0, Apache-2.0: `ui/glass/backdrop/NOTICE.md` plus a header in every vendored file. Good.
- nordify/css-liquid-glass, MIT: only in the header of `ui/glass/ClearLiquidGlass.kt:10-14`.
- liquid_glass_easy (Ahmed Gamil), MIT: only in the header of `ui/glass/GlassSelectionPill.kt:10-14`.
- NewPipeExtractor v0.26.3, GPL-3.0-or-later: header of `org/schabi/newpipe/extractor/utils/Utils.java:1-15`.
- Material Color Utilities (Hct/DynamicScheme) used in `ui/theme/ColorRoles.kt`, `ArtworkPalette.kt`: come through the Material library.
- LRCLIB attribution link `utils/LyricsUtils.kt:541`.
- Users see it? No, except LRCLIB.
- Risk: legal-licence. MIT and Apache need the notice text to ship with the binary too.
- Suggested action: keep. Check that the README or the About screen credits list nordify and liquid_glass_easy, not only source headers.

**A13. "Copyright (C) 2026 Melo Project" header, 60 files**
- Where: every `in/melo/**` file in this chunk, except `ZenithPalette.kt`, which already says "Zenith Music, a fork of Melo".
- Users see it? No.
- Risk: legal-licence. Required by GPL-3 and CLAUDE.md says to keep them.
- Suggested action: keep.

### cosmetic, wording and comments (low priority)

**A14. Code comments that say "Melo" or "the M" (not user-visible)**
- `in/melo/ui/launch/MeloLaunchIris.kt:33,35,46,51,213` (the splash is still "the M rising"; the drawables are the Zenith Z), `MainActivity.kt:52,59`, `ui/theme/Type.kt:23,51`, `ui/theme/Theme.kt:83,146`, `ui/glass/MeloControls.kt:10`, `ui/glass/MeloPopups.kt:10,361,427`, `widget/PlaybackTile.kt:18`, `widget/WidgetBridge.kt:61`, `utils/Formats.kt:18,73`, `utils/LyricsUtils.kt:61`, `ui/theme/ArtworkPalette.kt:184`, `MeloModel.kt:1962,2332,3021`.
- Risk: cosmetic.
- Suggested action: keep. Touching them only makes upstream merges harder.

**A15. User-facing strings in this chunk**
- Zenith already: `update/UpdatePrompt.kt:255` ("Zenith Music $version"), `:112` (clip label "Zenith Music update"), string `melo_updates_unavailable` = "Zenith Music updates are not configured for this build" (`res/values/melo_strings.xml:9`).
- Users see it? Yes.
- Risk: none. The hard-coded "Zenith Music" at `UpdatePrompt.kt:255` will not follow a localised app name.
- Suggested action: keep.

**A16. Hard-coded English user messages (not Melo-branded, not translated)**
- `MeloModel.kt:912, 1100, 1236 ("N saved tracks"), 2034, 2229, 2559, 2560, 2774-2776, 2828-2832, 2941`; `utils/LyricsImportSecurity.kt:152-165` (six messages).
- Users see it? Yes.
- Risk: cosmetic. The app ships six locales, so these are the odd ones.
- Suggested action: move to `zenith_strings.xml` if the friends use non-English locales. Low priority.

**A17. Spanish-language comments and dead scaffolding**
- `utils/shapes/OtherShapes.kt` (the whole file is Spanish scaffolding comments; two unused duplicate `createRoundedTriangleShape` and `createSemiCircleShape` overloads), `utils/LyricsUtils.kt:577` ("Animación ralentizada").
- Risk: cosmetic.
- Suggested action: keep.

**A18. Dead colour tokens**
- `ui/theme/Color.kt:13-31`: `BrandPurple*`, `BrandPink`, `BrandOrange`, `LightPrimary` and others. A grep over all of `app/src/main/java` finds no use outside this file.
- Risk: cosmetic. They are the old Melo purple brand.
- Suggested action: remove when the design phase starts (safe, no usages).

## Counts

| Risk | Findings |
|---|---|
| privacy / network | 5 (A1, A2, A3, A4, A5) |
| breaks-if-Melo-changes / identity | 4 (A6, A7, A8, A9) |
| legal-licence | 4 (A10, A11, A12, A13) |
| cosmetic | 5 (A14, A15, A16, A17, A18) |
| **Total** | **18** |

## Not found in this chunk (checked)

Melo website or docs URL, privacy-policy URL, Discord invite, donate and sponsor links, Firebase or Crashlytics code, API keys or client IDs, raw.githubusercontent URLs, "send to developer" flows, and Melo-branded assets referenced by name (the splash and logo drawables are the Zenith variants: `splash_logo_zenith`, `splash_logo_lit_zenith` and so on).
