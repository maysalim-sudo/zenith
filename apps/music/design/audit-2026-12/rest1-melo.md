# rest1: Melo leftovers (repo docs, build, CI, tests, TV, native)

Repository: /home/torinou/Desktop/zenith-music. Chunk list: 154 files, 16,503 lines.

## Coverage (honest)
- Read in full, to the last line: all `.github/*`, `.gitignore`, `AGENTS.md`, `CLAUDE.md`, `CHANGELOG.md`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `PRIVACY.md`, `README.md`, `SECURITY.md`, `app/build.gradle.kts`, `build.gradle.kts`, `app/lint.xml`, `gradle.properties`, wrapper properties, both manifests (`noInternet`, `tv`), all six TV Kotlin files (TvKit: import block only skimmed), TV strings (en, fr), `tv_banner.xml`, `design/MELO.md`, `design/README.md`, `design/zenith/gen_logo_drawables.py`, every file in `docs/` (FAQ, UPDATES, BUILDING, ADDONS, PRIVACY, both release notes, index.html, 404.html, site.css, robots, sitemap, the Zenith plan and spec). Also read: `PresenceTest`, `ReportedIssuesTest`, `DiagnosticNoiseTest`, `ZenithPaletteTest`, `WidgetEmptyStateTest`, `UpdatePromptTest` (body), plus the license headers of the C++ files.
- Not read line by line (scanned with pattern search for brand, URL, account, key, GitHub, Firebase, Discord and `Melo` text, then spot-read): the other ~70 unit tests, the 14 other androidTests, `app/src/main/cpp/**`, `native/analyzer/**`. These are algorithm and protocol code with no UI text; the scan found only the items listed below. Treat as "scanned", not "read".
- Binary or generated, only the head was read: `design/melo-mark.svg`, `docs/assets/img/melo.svg`, `support-melo.svg`, `zenith-music-icons.svg` (path data), `Doto-OFL.txt` (header; the OFL text is standard).
- `LICENSE`, `gradlew` and `gradlew.bat` are byte-identical to the upstream clone (`~/Desktop/melo`), so nothing is hidden in them.

## Findings by risk

### privacy (4)

**P1. PRIVACY.md describes Melo's data flows, not Zenith's.**
- Where: `PRIVACY.md:1-75` (all of it); copy at `docs/PRIVACY.md:3`; summaries at `README.md:217`, `docs/FAQ.md:75-77`, `CHANGELOG.md:21-24`, `CHANGELOG.md:75`.
- What: "Melo sends crash reports to Firebase Crashlytics"; "api.melo.aarushsagar.com"; "Open an issue in the Melo repository".
- Users see it? Yes, CLAUDE.md says the in-app privacy link still points to Melo's page.
- Risk: privacy (it says crash reports and a live counter are on, but Firebase and the counter are both off in Zenith, and it names a stranger's server). It also lists "GitHub raw.githubusercontent" and the AutoMix model download, which are still true.
- Action: Salim decides. Suggest a short Zenith policy (what the app really sends: Spotify, YouTube, lyrics services, GitHub update check, AutoMix models, Discord if signed in), point the in-app link at it, and delete the Firebase and stats sections.

**P2. Firebase Analytics and Crashlytics SDKs are still compiled in.**
- Where: `app/build.gradle.kts:151-153` (`firebase-bom`, `firebase-analytics`, `firebase-crashlytics`); plugins `build.gradle.kts:7-8`; apply logic `app/build.gradle.kts:12-16`; comment `app/build.gradle.kts:127-133` ("The Firebase project knows only the phone app").
- Users see it? No (no `google-services.json`, so no Firebase client starts).
- Risk: privacy and size. The libraries still add code, and the analytics SDK may merge `AD_ID` and similar permissions into the manifest.
- Action: keep for now (CLAUDE.md decided: "code runs without it"). Check the merged manifest once for `com.google.android.gms.permission.AD_ID` and Google Play services telemetry components. Removing the SDKs touches Melo's code, so only if Salim asks.

**P3. README live-listener badge hits Melo's server.**
- Where: `README.md:17`.
- What: `https://api.melo.aarushsagar.com/api/stats/live/badge.svg`.
- Users see it? Only people who view the README on GitHub (not the app). Each view makes GitHub's image proxy call Melo's server.
- Risk: privacy (minor), breaks-if-Melo-changes.
- Action: remove with the rest of the README showcase (see B3).

**P4. `AddonClient` and update checks send `User-Agent: Melo/<version>`; lyrics send `User-Agent: Melo`.** (Cross-reference, code outside my chunk, seen via the add-on doc.)
- Where: `docs/ADDONS.md:27` documents it; code at `app/src/main/java/in/melo/data/addons/AddonClient.kt:211`, `update/AppUpdater.kt:260`, `data/repository/LyricsProviders.kt:149`, `LyricsRepository.kt:140`.
- Users see it? No. Add-on servers, lyrics hosts and GitHub see it.
- Risk: cosmetic / privacy (minor: it tells third parties this is Melo, not Zenith).
- Action: Salim decides. Renaming to `ZenithMusic/<version>` is a 4-line change, but add-on servers may allow-list "Melo" and a few lyrics mirrors may rate-limit unknown agents. Suggest leaving as is.

### breaks-if-Melo-changes / breaks the release flow (6)

**R1. The release scripts and docs still produce Melo names and IDs, which contradict CLAUDE.md.**
- Where: `scripts/package-release.ps1:7-8,26,35` (`in.melo`, `in.melo.tv`, `Melo-v$Version.apk`, `Melo-TV-v...`, `Melo-SIGNING-CERTIFICATE.txt`; script is in another chunk, noted here because the docs depend on it); `docs/BUILDING.md:25,30`; `docs/UPDATES.md:49`; `README.md:83-85`.
- What: "Melo-v<version>.apk" vs the app's expected `Zenith-Music-v<version>.apk` (proved by `GitHubReleaseTest.kt:28-81`).
- Users see it? Yes, indirectly: an APK named `Melo-v...` is not picked by the updater, so the in-app update would say "no unambiguous APK" and open the GitHub page. Also the script's metadata check would fail (it compares `applicationId` to `in.melo`, but the build produces `app.zenith.music`).
- Risk: breaks-if (release will fail or the updater won't find the file).
- Action: rename in the script and in BUILDING.md and UPDATES.md before the first Zenith release.

**R2. `versionName "1.4.1"` / `versionCode 11` are Melo's.**
- Where: `app/build.gradle.kts:51-52`.
- Users see it? Yes (Settings, TV About, update dialog).
- Risk: breaks-if. The updater compares the GitHub tag with `versionName` numerically; the first Zenith tag must be above 1.4.1 or it is never offered. A friend upgrading from a Melo 1.4.1 build is not possible (different app ID), so Zenith can restart at 1.0.0 only if the checker allows it.
- Action: Salim decides: keep counting from 1.4.1 (simple, update works) or reset to 1.0.0 (and note the updater only needs `new > installed`, which a fresh install baseline satisfies).

**R3. Documented update flag points at Melo.**
- Where: `docs/UPDATES.md:6` (`-PmeloUpdateRepository=aarush-io/Melo`); `docs/BUILDING.md:25` (`-PmeloUpdateRepository=aarush-io/melo`).
- Users see it? No (docs). Risk: if copied, a build would offer Melo's APK as an update. The build default is already `maysalim-sudo/zenith-music` (`app/build.gradle.kts:18`), so the flag is only a trap.
- Action: replace with `maysalim-sudo/zenith-music` or delete the flag from the examples.

**R4. README "Check a download" block lists Melo's signing certificate.**
- Where: `README.md:96-102` (SHA-256 `22e31cfd...ac90`, "Every Melo release is signed with the same key").
- Users see it? Only on GitHub. Risk: breaks-if and misleading; Zenith has no release key yet (CLAUDE.md).
- Action: remove until Zenith has its own key, then publish Zenith's digest.

**R5. CI workflow assumes a GitHub repo that does not exist yet.**
- Where: `.github/workflows/build.yml:4-9,59` (runs on `main` pushes/PRs; artifact named `melo-debug`).
- Users see it? No. Risk: cosmetic. It also builds with no `google-services.json` (fine) and no Scrobbling keys (fine).
- Action: keep; rename artifact to `zenith-debug` when a repo is created. It points to `scripts/check-ui-tokens.sh`, which exists.

**R6. `.gitignore` does not cover `release-linux/`.**
- Where: `.gitignore` (full file); `git status` shows `?? release-linux/`.
- Risk: someone might commit build output or a signed APK. Action: add `release-linux/` (and check for keystore copies inside it before any commit).

### cosmetic (visible Melo identity in files and docs) (15)

**C1. README is Melo's page under a 2-line fork notice.**
- Where: `README.md:4-217`. Items: Melo logo images (`:7-8`, `:25`), "Your music. Your space." tagline (`:11`), GitHub release and download badges (`:15-16`), `Discord join us` badge to `discord.gg/h3Hzk4seXj` (`:19`), "Recognition" section with Upstar, Trendshift, and press links (`:34-66`), "Get it on GitHub / Obtainium" buttons to `aarush-io/melo` (`:74-75,89`), five-icon text "Mint, Ice Blue, Amethyst, Emerald and Monochrome" (`:151,162`), Star History (`:185-193`), "Melo is free and will always be" (`:169`), disclaimer (`:208-217`).
- Users see it? Only on GitHub, and nothing is published. Risk: cosmetic, but see C2.
- Action: Salim decides: keep (CLAUDE.md says keep as is), or replace with a short Zenith README + keep the fork notice and Credits section (required for licence). If kept, at least delete the Discord invite, Recognition, Star History and Download sections.

**C2. Donation QR and UPI ID of Melo's developer are in the repo.**
- Where: `README.md:167-175`; `docs/assets/img/readme/support-melo.svg` (title "Support Melo with UPI", `aarushhh@fam`).
- Users see it? On GitHub only. Risk: cosmetic, but it asks strangers to pay Melo's author in a Zenith repo (and a friend could pay by mistake).
- Action: remove (CLAUDE.md says nothing to promote or monetise).

**C3. Melo-branded images.**
- Where: `docs/assets/img/readme/melo-logo-dark.png`, `melo-logo-light.png`, `melo-hero.png`, `app-icons.png` (the five old icons), `home.png`, `library.png`, `player.png`, `customize.png` (Melo-coloured screenshots); `docs/assets/img/melo.svg`; `design/melo-logo.png`, `design/melo-mark.svg`.
- Risk: cosmetic. Action: replace with Zenith screenshots after the design phase; keep nothing that shows the M logo in a Zenith README.

**C4. `design/MELO.md` and `design/README.md` still document Melo's system.**
- Where: `design/MELO.md:1-42` (mint M mark, five icon colours, black `#000000` background, "Nothing OS" reference); `design/README.md:3-9`.
- Risk: cosmetic, and wrong for the design study (Zenith colours are in the spec and `ZenithPalette`).
- Action: keep `MELO.md` as the record of upstream tokens, add a pointer to `docs/superpowers/specs/2026-12-04-zenith-themes-design.md`; or delete `melo-mark.svg` / `melo-logo.png` if the M should not ship.

**C5. Website pages in `docs/` are Melo's landing page.**
- Where: `docs/index.html:7-34` ("Melo — A quieter home for your music.", links to `aarush-io/melo` releases, source and privacy, "Not affiliated with ... Nothing"); `docs/404.html:6,15` ("Melo home"); `docs/assets/site.css`; `docs/robots.txt`; `docs/sitemap.xml` (empty).
- Users see it? Only if GitHub Pages is enabled for the Zenith repo; then it would publish a Melo site with Melo's download button.
- Action: do not enable Pages for `docs/` as is; replace when the Zenith website is built (planned). Salim decides.

**C6. FAQ is Melo's, with Melo links.**
- Where: `docs/FAQ.md:3-85` (names "Melo" ~25 times; `:13` release link to `aarush-io/melo`; `:77` Melo privacy link; `:75-77` Firebase crash answer; `:73` "since 1.4.1").
- Risk: cosmetic, and the crash-report answer is now untrue.
- Action: rename to Zenith Music in a pass, fix `:13`, `:77`, `:73-77`.

**C7. Release notes of Melo.**
- Where: `docs/releases/v1.0.0.md` (`:21` Melo checksum), `docs/releases/v1.1.0.md`; `CHANGELOG.md:1-116`.
- Users see it? No (the updater reads GitHub release bodies). Risk: cosmetic. Action: keep as upstream history or delete; add a `## Zenith Music 1.x` section on top of the CHANGELOG for Zenith's own notes.

**C8. Contributor and issue templates speak for the Melo project.**
- Where: `.github/ISSUE_TEMPLATE/bug_report.yml:2,15,131` (`grep -i melo`); `build_from_source.yml:2`; `feature_request.yml:17`; `question.yml:2,17`; `config.yml:4,7` (links to `aarush-io/melo` SECURITY.md and `protocol/`); `protocol.yml`; `.github/PULL_REQUEST_TEMPLATE.md`; `CONTRIBUTING.md:1,14,21,33`; `CODE_OF_CONDUCT.md:3`; `SECURITY.md:3,23`.
- Risk: cosmetic. `config.yml` sends people to Melo's issue tracker docs.
- Action: Salim decides: delete `.github/ISSUE_TEMPLATE/` and CONTRIBUTING/CODE_OF_CONDUCT for a private repo (nothing is public), or rename. If a public repo is ever created, fix `config.yml` first.

**C9. Docs that name the project as "Melo" (count).**
- `docs/ADDONS.md` (title "Writing a Melo add-on", `:3,7,10,...`, plus `User-Agent: Melo/<version>` at `:27`), `docs/BUILDING.md` (`:1,3,25,30,32`), `docs/UPDATES.md` (`:5-6,26,69,87-89`), `docs/FAQ.md`, `docs/PRIVACY.md`, `README.md`, `CHANGELOG.md`, `SECURITY.md`, `CONTRIBUTING.md`, `PRIVACY.md`.
- Action: rename in a docs pass only if the docs are used; low priority.

**C10. `design/zenith/gen_logo_drawables.py` writes files with Melo names.**
- Where: `design/zenith/gen_logo_drawables.py:126-128` (`ic_stat_melo.xml`, `ic_melo_mark.xml`).
- Users see it? No. Risk: none (internal resource names stay on purpose). Action: keep.

**C11. TV app: the word mark is the app name in Doto dot-matrix capitals.**
- Where: `TvApp.kt:333-342` draws `MeloMark` and `MeloWordmark`; `MeloIdentity.kt:59-63` (cross-reference) renders `app_name.uppercase()` in Doto at 25 sp, so the TV top bar shows "ZENITH MUSIC" at the left of the tab capsule.
- Risk: cosmetic, a layout concern (see ux notes UX-T6), not a Melo leftover.
- Action: check on a TV that it does not collide with the capsule (centre) at 1080p.

**C12. TV About screen has no fork or licence notice.**
- Where: `TvScreens.kt:491-498` (Version, Check for updates only).
- Users see it? Yes. Risk: legal-licence (low). CLAUDE.md says the fork notice sits on Settings › About; TV has no About text.
- Action: add one line "Zenith Music is a fork of Melo by aarush-io, GPL-3.0" to TV About, or leave (TV is installed only by the three of you).

**C13. TV strings exist only in English and French.**
- Where: `app/src/tv/res/values/tv_strings.xml`, `values-fr/tv_strings.xml` (no `-de/-es/-it/-pt-rBR`).
- Risk: cosmetic. CLAUDE.md and AGENTS.md require all six languages; `TranslationsTest` does not cover the `tv` source set, so a German TV shows English. Action: Salim decides (probably fine for 3 users).

**C14. Test fixtures that quote Melo's names.**
- `app/src/test/java/in/melo/update/GitHubReleaseTest.kt:43-47,63,72,84-92` (origin tests use `aarush-io/Melo`; correct as a fixture, do not change); `ReleaseNotesTest.kt:44,53,72` (`Melo.apk` in a table fixture); `app/src/androidTest/.../UpdatePromptTest.kt:46` (fixture URL `aarush-io/melo/releases/download/v99.0.0/Zenith-Music-v99.0.0.apk`, not downloaded).
- Risk: none. Action: keep.
- `SpotifyPlaylistWriteTest.kt:36-102` and `SpotifySuggestionUpdateTest.kt:37` create and delete playlists named "Melo — temporary test", "Melo — local file test", "Melo — immediate add test" on the signed-in Spotify account when run with `-e spotifyPlaylistWrite true`. A friend running the tests would see them for a moment. Cosmetic, internal. Keep.
- `HashcashDeviceTest.kt:30-31` (`melo-hashcash-context`) and `Login5NetworkTest.kt:30,46` (`melo-protocol-check@example.invalid`) are dummy values, never sent to a real account. Keep.

**C15. `design/zenith/zenith-music-icons.svg` and the Zenith docs mention a claude.ai artifact URL.**
- Where: `docs/superpowers/specs/2026-12-04-zenith-themes-design.md:3` (https://claude.ai/artifact/GqGUQgdYVqLpJUeCpMXdqe).
- Users see it? No. Risk: none unless the repo goes public. Action: keep or strip the link before publishing.

### legal-licence (3)

**L1. Handing the APK to friends triggers the GPL source obligation; no Zenith source host exists.**
- Where: `LICENSE` (identical to upstream), `CLAUDE.md` Licence section; AutoMix files `native/analyzer/*.cpp|h` and `app/src/main/cpp/jni/*.cpp` say the code "remains itself governed by the AGPLv3"; Mornye files `app/src/main/cpp/bitperfect/*` are LGPL-3.0-only.
- Risk: legal-licence. GPL v3 section 6 and AGPL section 13 say anyone who receives or uses the app over a network can ask for the source. CLAUDE.md says "no Zenith GitHub repository yet".
- Action: keep all headers and credits as is (correct). When APKs go to friends, include a note "source: <private repo or zip, available on request>". Keep `README.md:199-204` Credits (BitChord, Mornye, Orchard, Resona, Kizzy, Doto).

**L2. SF Pro font and SF Symbols.**
- Where: `design/MELO.md:25` ("SF Pro Display: regular, medium, semibold, bold and heavy"), `docs/superpowers/specs/...-themes-design.md:128` (Fonts stay SF Pro); `app/build.gradle.kts:160-164` (`Jetpack_SF_Symbols:sfsymbols-android` "SF Symbols as Compose vectors"); TV and phone type use `MeloSans` (`TvTheme.kt:69`).
- Risk: legal-licence. Apple's SF fonts and SF Symbols licences allow use for apps on Apple platforms (and mock-ups), not redistribution inside an Android APK. The font files are outside this chunk, so I could not confirm that they are bundled. Not a problem for a 3-person private app, but a problem if it is ever promoted.
- Action: Salim decides. Before any public release, swap SF Pro for an OFL font (Inter, or the Sora from the mock-ups) and replace the SF Symbols vectors.

**L3. Copyright headers read "Melo Project".**
- Where: every Kotlin test (`Copyright (C) 2026 Melo Project`), C++ files ("Copyright (C) 2026 Melo Project" beside BitChord, SFG545, Kushagra Singh).
- Risk: none. Action: keep (CLAUDE.md). `ZenithPaletteTest.kt:2` already uses "Zenith Music, a fork of Melo", which is the right pattern for new Zenith files.

### Melo items that are fine to keep (one line each)
- `app/build.gradle.kts:18-25,48,55-56` already points updates at `maysalim-sudo/zenith-music`, empty stats endpoint, `app.zenith.music`. Good.
- `app/build.gradle.kts:37,101-107`: signing file `.signing/melo-release.properties`, config name `meloRelease`, flags `meloNoInternet`, `meloAbiSplits`, `meloTestApplicationId`: internal names. 8 uses. Keep.
- `app/src/main/cpp/CMakeLists.txt` (library names `melo_analysis`, `melo_loopmix`, `melo_exclusive`, `melo_usb`, `melo_libusb`, option `MELO_BUILD_NATIVE_TESTS`), JNI symbol names `Java_in_melo_*` (5 files + `exports.map`), C++ namespaces `melo::smart|usb|loopmix` (10 files): internal, tied to the Kotlin package. Keep. Native sources download Oboe 1.11.0 and libusb 1.0.27 from github.com/google and libusb (third-party, hash-pinned).
- `AGENTS.md` and `app/lint.xml`: Melo's engineering notes; keep for upstream merges.
- Package `in.melo` and `Melo*` class names appear in ~80 test files and all TV files (`package in.melo.tv`, `MeloModel`, `MeloTheme`, `MeloSans`): internal, keep.
- `docs/ADDONS.md:64` and `AddonClient`: manifest field `bitchordAuth` belongs to BitChord, not Melo; keep.
- Dependencies are third-party only (Metrolist innertubex, NewPipe, Kizzy-style Discord code not in this chunk); no key or client ID of Melo's developer appears in the build files. Scrobble keys come from `local.properties` (`app/build.gradle.kts:34-35,58-61`).

## Counts
- privacy: 4 (P1-P4)
- breaks-if-Melo-changes / release flow: 6 (R1-R6)
- cosmetic: 15 (C1-C15)
- legal-licence: 3 (L1-L3)
- Total 28 entries, plus the grouped internal-name counts above.

## Top 3
1. `PRIVACY.md` (and the in-app link to Melo's privacy page) describes Firebase crash reports and Melo's live counter server, none of which Zenith does (P1).
2. The release path is still Melo's: `scripts/package-release.ps1`, `BUILDING.md` and `UPDATES.md` use `in.melo` and `Melo-v...apk`, while the updater needs `Zenith-Music-v<version>.apk`, and `versionName` is Melo's 1.4.1 (R1, R2).
3. The README and `docs/` site carry Melo's donation QR (`aarushhh@fam`), Discord invite, signing-certificate digest and download buttons, and `docs/index.html` would publish Melo's website if Pages is switched on (C1, C2, C5, R4).
