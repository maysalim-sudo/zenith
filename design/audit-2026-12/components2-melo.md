# components2: Melo leftovers

Repo: /home/torinou/Desktop/zenith-music. Chunk: 43 files, 16,791 lines, all under `app/src/main/java/in/melo/presentation/components/` (and its `onboarding/` and `player/` subfolders).

Coverage: every file was read to its last line (QueueBottomSheet 2132, RoundedParallaxCarousell 1573, FullPlayerContent 1296 included). For 40 files I started at line 9 and skipped the licence header; I checked lines 1-8 of all 43 with grep and each is the same "Copyright (C) 2026 Melo Project / GPL-3" notice. I also looked up the string resources these files use (`res/values/*strings.xml`) to see what users actually read.

Good news first: this chunk is clean of Melo branding in what users see. The strings used here (`melo_player_description`, `import_from_file`, `onboarding_welcome_title` and so on) already read "Zenith Music". Nothing here sends a request to a Melo server and nothing carries a Melo user-agent, API key or client ID. There are no Melo images, fonts or Lottie files referenced.

## Findings

### 1. Privacy-policy link still opens Melo's PRIVACY.md
- **Where:** `components/PrivacyPolicyLink.kt:30` (the constant `PRIVACY_POLICY_URL`). It is used by `PrivacyPolicyLink()` (same file, line 24) and by the onboarding consent card, `onboarding/OnboardingHost.kt:92` (import) and `:420` (click).
- **What:** `"https://github.com/aarush-io/melo/blob/main/PRIVACY.md"`
- **Users see it?** Yes. The text is "Privacy policy" (`privacy_policy_link`) and it opens Melo's GitHub page.
- **Risk:** breaks-if-Melo-changes (the file can move or vanish), plus privacy (that page describes Melo's Firebase, not Zenith).
- **Suggested action:** Salim decides. Either write a short Zenith PRIVACY.md in the Zenith repo and point to it, or remove the link in both places. CLAUDE.md already lists this as "still points to Melo".

### 2. First-run consent card describes Firebase Analytics and Crashlytics that no longer exist
- **Where:** `onboarding/OnboardingHost.kt:156` (the first step is `OnboardingStep.CONSENT`), `:271-274` (`setAnalytics` calls `UsageAnalytics.setEnabled`), `:294`, `:323-338`. Strings in `res/values/ui_strings.xml:507-508` and `:627`.
- **What:** "Share anonymous playback statistics through Firebase Analytics" and "Crash reports go to Firebase Crashlytics".
- **Users see it?** Yes, on the very first launch, before the welcome. It also shows a "Privacy policy" link (finding 1).
- **Risk:** privacy / cosmetic. `google-services.json` is gone, so the card promises data collection that cannot happen, and the Agree and Decline choice does nothing useful.
- **Suggested action:** Salim decides. The simplest option is to drop the CONSENT step, so the tour starts at WELCOME. That is a flow change in `OnboardingStep` (outside this chunk, `data/Onboarding*`). I did not check that file. Keep it as is only if Salim adds his own analytics later.

### 3. Welcome card and pull-to-refresh draw Melo's "M" mark
- **Where:** `onboarding/OnboardingHost.kt:295` calls `MeloMark(...)` at height 44dp. `MeloMark` is defined in `components/MeloMark.kt:64` (not in my chunk), where its comment says "Melo's M, coloured like the icon on the home screen".
- **What:** the welcome step shows the old M letter instead of the Z-and-note logo.
- **Users see it?** Yes (welcome card; the same composable is also the pull-to-refresh indicator).
- **Risk:** cosmetic.
- **Suggested action:** rename to Zenith, i.e. redraw `MeloMark` with the Z-and-note logo. It is the same "M-letter fallback" item that other chunks will probably report, so it is one entry. The CLAUDE.md "do not touch Melo files" note applies only to the name, not the drawing.

### 4. Hard-coded English strings, one in French (outside the six-locale string files)
These are not Melo brand, but they are copy that ships untranslated, and the first one is plainly inherited.
- `components/SpotifyPlaylistEditor.kt:158` and `:163` throw `"Image illisible."` (French). It is shown to the user through `error = failure.message` (line 145). Users see it: yes, when a picked cover image cannot be read. Risk: cosmetic.
- `components/UnifiedPlayerSheetShared.kt:142` `"Cover of ${song.title}"`; `:171` `"Connecting to device…"`; `:172` `"Preparing playback…"`; `:180` `"Loading audio…"`. The mini player shows lines 171-180 as its title and artist while loading, and TalkBack reads line 142.
- `components/OptimizedAlbumArt.kt:128, 196, 204, 212, 221` `"Album art of $title"`, `:175` `"$title placeholder"`. These are accessibility descriptions.
- `components/player/BottomToggleRow.kt:95, 113, 125` `"Shuffle"`, `"Repeat"`, `"Favorite"`. This public composable looks unused: `FullPlayerTransport.kt:245` has a private `BottomToggleRow` that uses string resources.
- `components/player/FullPlayerProgress.kt:380` `semanticsLabel = "Playback position"`.
- **Suggested action:** move them to `zenith_strings.xml` (six locales) in a later polish step; keep for now otherwise. Salim decides on priority.

### 4b. `Toast` strings via view-model
- `UnifiedPlayerSheetV2.kt:142-143` shows `playerViewModel.toastEvents` as toasts. The text comes from elsewhere (not this chunk).

### 5. Code that came from other projects (licence notes, keep)
- `components/player/PlayerArtworkBackdrop.kt:45` says "Modified for Melo on 2026-11-24. Licensed under GPL-3.0". It shows the file was adapted from another GPL project. Comments in Spanish (`RoundedParallaxCarousell.kt`, `FullPlayerContent.kt:758-762`) and Chinese (`FullPlayerContent.kt:719, 835`) point to the same kind of inherited code (the carousel is a standalone copy of Material 3's carousel; the Spanish and Chinese comments suggest PixelPlayer-style origins). Risk: legal-licence, low. Keep the headers.
- **Suggested action:** keep. Do not strip the header lines. If Salim ever wants a "credits" page, these are the files to list.

### 6. Third-party endpoints reached from this chunk (indirectly)
- `player/PlayerCanvas.kt:49-53` calls `CanvasRepository` (`data/canvas/`, not in my chunk). I looked at its URLs only. They are Tidal, Apple Music's web player and `https://vivimusicanvas.mkmdevilmi.workers.dev/canvas.json` (`CommunityCanvas.kt:33`). That last one is a community-run worker, not Melo's, but it is someone's personal Cloudflare worker.
- **Users see it?** No (the animated cover just appears).
- **Risk:** privacy / breaks-if-owner-changes.
- **Suggested action:** keep; flag for whoever audits `data/canvas`.

### 7. Internal-only mentions (low priority, count only)
- Licence header "Copyright (C) 2026 Melo Project": 43 files. Keep (GPL).
- Comments that say Melo: `PlaylistTransferDialogs.kt:41` ("CSV exported by Melo"), `OnboardingHost.kt:142` ("Melo's first run"). Comment `SongInfoBottomSheet.kt:132` "(issue #8)" refers to Melo's issue tracker. All harmless.
- `Melo*` class, function and theme names (`MeloScrubber`, `MeloShelfCard`, `MeloBottomSheet`, `MeloTopBar`, `MeloButton`, `MeloLayout`, `MeloMotion`, `MeloAlpha`, `MeloIcons`, `meloGlass`, `meloPress` and so on), `R.string.melo_*`: used in every file. Kept on purpose.
- `UsageAnalytics` (OnboardingHost.kt:88, 273) and `SettingsStore ... analyticsEnabled` (line 272) are the analytics hooks (see finding 2).
- No log tags in this chunk beyond `Log.d("TimerOptions", ...)` at `UnifiedPlayerOverlaysLayer.kt:324`, which is a no-op debug line.

## Count by risk
- cosmetic: 3 (finding 3, finding 4, finding 4b folded into 4)
- privacy: 2 (findings 1 and 2; finding 6 is also privacy-adjacent but belongs to another chunk)
- breaks-if-Melo-changes: 1 (finding 1, shared with the privacy entry)
- legal-licence: 1 (finding 5, keep)

Distinct entries: 6 (1, 2, 3, 4, 5, 6). Nothing here needs a rename to pass the "private Zenith" test except findings 1-3.
