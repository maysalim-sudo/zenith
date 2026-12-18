# res chunk: Melo leftovers

Repo: /home/torinou/Desktop/zenith-music, paths relative to `app/src/main/res/` unless noted (AndroidManifest is `app/src/main/AndroidManifest.xml`).

## Coverage
- 165 files, 11,485 lines listed in res.txt.
- Read to the end, line by line: manifest, all 6 English (`values/`) string files, styles (values, v31, v33), launcher_colors, logo_paths, notification_icons, widget_dimens, all `xml/` files, all 6 widget layouts, all widget/launcher/splash/car/source/Material drawables and the 3 mipmap-anydpi files. Drawable `pathData` strings were truncated when reading (geometry only, no text in them).
- The 5 other locales (de, es, fr, it, pt-BR) were then also read line by line with Read, to the last line of each file: `melo_core_strings`, `ui_strings`, `melo_strings`, `update_strings`, `discord_strings`, `scrobbling_strings`, `diagnostics_strings`, `zenith_strings`. For `melo_core` and `ui` I read a copy with the XML tags stripped (same keys and values, one per line). In `ui_strings` the two Google Fonts certificate arrays (lines 56-69 of that copy) were checked identical to English by comparison, not read as text. All 6 locales are therefore confirmed read to the end. Mechanical checks (same keys, placeholders, "Zenith" kept) were run as well.
- Result of the full read: nothing new beyond M1-M7. No locale says "Melo" in prose. The only "Melo" words are the 6 `melo_edition` values and the 5 `zenith_fork_notice` values (intended).

## Findings (grouped)

### M1. Firebase / telemetry consent text that is no longer true (privacy, users see it)
Firebase is off (no google-services.json) and the stats endpoint is empty, yet the UI still asks for consent to, and describes, both.
- Onboarding consent step, 6 locales, `values*/ui_strings.xml`: title+body at en:507-508, de:499-500, es:502-503, fr:508-509, it:502-503, pt-BR:502-503; crash-report note at en:627, de:625, es/fr/it/pt-BR:628. En text: "Share anonymous playback statistics through Firebase Analytics" / "Crash reports go to Firebase Crashlytics". Buttons `onboarding_consent_agree/decline`. Shown from `presentation/components/onboarding/OnboardingHost.kt:325-337,482,494`.
- Settings > Privacy: `settings_privacy_title/subtitle`, `settings_analytics_title/subtitle`, `settings_crash_reports_title/subtitle` in all 6 `values*/melo_core_strings.xml` (en:501-505, incl. the policy link, and 733-734; de:490-494,733-734; es/it/pt-BR:491-495,736-737; fr:502-506,736-737). En: "Shares playback starts ... with Firebase Analytics ... Zenith Music always tells its server ... for the public count of listeners." Both claims are false now. Rendered by `SettingsScreen.kt:951-973` (switches bound to `UsageAnalytics.setEnabled` and `CrashReporting.setEnabled`).
- Risk: privacy (misleading, and a pointless consent screen for 3 friends). Action: remove the consent onboarding step and the two switches (or hide them when no Firebase config), or reword to "nothing leaves your phone". Salim decides; touching Melo files makes merges harder, so a build-time hide is lighter.
- `settings_data_subtitle` ("Backup, restore and privacy") and `settings_group_*` are fine.

### M2. Privacy-policy link points to Melo's page (users see it, privacy)
- `strings: privacy_policy_link` (en melo_core:505; all locales, last of the 5 privacy lines), shown at `SettingsScreen.kt:973`; URL is `presentation/components/PrivacyPolicyLink.kt:30` = github.com/aarush-io/melo/blob/main/PRIVACY.md. That page describes Melo's Firebase and server. Known in CLAUDE.md. Action: remove the row together with M1, or point at a Zenith page. Risk: privacy/cosmetic.

### M3. Melo tagline strings, 6 locales, DEAD (no code uses them)
- `values*/melo_strings.xml:2` `melo_home_eyebrow` ("SOUND ON. WORLD OFF."), `:3-4` `melo_home_title/subtitle` ("Your music. Nothing else."), `:8` `melo_edition` ("MELO / MUSIC, SIMPLIFIED"; es "MELO / LA MÚSICA, SIMPLIFICADA", de "MELO / MUSIK, VEREINFACHT", fr, it, pt-BR likewise).
- grep of `app/src/main/java` and `res/layout`: `melo_edition`, `melo_home_eyebrow`, `melo_home_title`, `melo_home_subtitle` have no references. Users do not see them today.
- Risk: cosmetic (only if someone wires them up). Action: leave, or delete `melo_edition` (only visible "MELO" word in the res chunk). Keep if upstream merges matter.
- Used and fine: `melo_intro` ("Made for listening.") and `melo_intro_sources` at `AccountScreen.kt:103-105`; `melo_discover` at `HomeScreen.kt:928`. These are Melo's copy but brand-neutral.

### M4. Diagnostics tells people to use GitHub issues (users see it)
- `values*/diagnostics_strings.xml:7` `diagnostics_send_subtitle`, 6 locales. En: "Paste it into a GitHub issue or a message". There is no Zenith issue tracker. Action: reword to "Send it to Salim" or similar. Risk: cosmetic. (`diagnostics_description` is fine.)

### M5. Add-on error text about an app attestation (users see it, low)
- `values*/melo_core_strings.xml` `addon_problem_attestation`: "This add-on only works with the app it was made for." Backed by `data/addons/AddonModels.kt:42` (`bitchordAuth`) and `AddonClient.kt:163` (HTTP 401). It describes add-ons that lock to another app's identity (not Melo's). Risk: none for Zenith, informational. Action: keep.

### M6. Things the UI describes that depend on third parties (users see them)
Not Melo-owned, but they break if the host changes:
- AutoMix model: `settings_automix_model_*` (en melo_core ~lines 690-700, all locales). Downloaded from Melo's release (`playback/smart/AutomixModels.kt:57`, github.com/aarush-io/melo/releases/download/automix-models). Already decided in CLAUDE.md. Risk: breaks-if-Melo-changes. Action: mirror the 3 model files to the Zenith release later; the UI text can stay.
- Lyrics sources: `lyrics_provider_*` names LrcRed/BetterLyrics/LyricsPlus mirrors/Unison/LRCLIB/KuGou. `lyrics_lrclib_uri` = https://lrclib.net/ (`values*/ui_strings.xml:202`). In code: lyricsplus.prjktla.workers.dev, lyricsplus-seven.vercel.app, lyrics-plus-backend.vercel.app (`LyricsProviders.kt:159-161`). Community-run mirrors. Risk: breaks-if-host-changes.
- Animated artwork: `settings_animated_canvas_*`, `canvas_source_*`, `lyrics_share_apple_canvas/spotify_canvas`. Manifest URL is `data/canvas/CommunityCanvas.kt:33` = vivimusicanvas.mkmdevilmi.workers.dev (a third party, not Melo's owner as far as the name shows). Risk: breaks-if-host-changes.
- Missing in 5 locales: `lyrics_share_apple_canvas` and `lyrics_share_spotify_canvas` exist only in English (fall back to English). Cosmetic.

### M7. Fonts and icons with licence questions (legal-licence, users see them)
- SF Pro Display (5 weights) in `font/sf_pro_display_{regular,medium,semibold,bold,heavy}.otf`, used by the widget layouts (`layout/widget_media_*.xml`, 7 TextViews). Apple's SF fonts are licensed for Apple-platform UI and mockups, not redistribution in an Android app. Known in CLAUDE.md as "still Melo's". For a private three-person APK the practical risk is small. Action: Salim decides; swap for Inter or similar when the type is redesigned.
- `drawable/ic_car_*.xml` (17 files: albums, artists, downloads, home, library, like, liked, playlists, radio, recent, repeat, repeat_off, repeat_one, shuffle, shuffle_off): 31x31 viewport, 0.9 stroke, hand-offset groups. They look like SF Symbols exports (my suspicion, not confirmed by any comment). SF Symbols' licence forbids use outside Apple platforms. Shown in Android Auto. Action: check upstream's source; replace with Material Symbols (Apache-2.0, already used in the `rounded_*` set) if SF. Risk: legal-licence.
- Material Symbols (`rounded_*`, `outline_*`, `round_*`, `home_24_rounded_filled`, `tab_24`, `ic_explore_24`): Apache-2.0, fine.
- Brand marks `ic_discord`, `ic_google`, `ic_source_spotify`, `ic_source_youtube_music`: third-party trademarks, used as source labels; stylised discs for Spotify/YT Music. Fine for private use.
- `values*/ui_strings.xml` also holds the two Google Fonts certificate arrays (`com_google_android_gms_fonts_certs_*`): Google's public certs, not Melo's. Fine.

### M8. Identity plumbing in the manifest (internal, low)
Kept on purpose; listed so nothing is a surprise:
- `MeloApplication`, `MeloPlaybackService`, `MeloDownloadService`, `Theme.Melo`, `Theme.Melo.NightSky`, `Theme.Melo.Solar` (`AndroidManifest.xml:31,37,56,64,104,113`, styles). Comment at :28 "play X on Melo" (comment only).
- Firebase flags `firebase_analytics_collection_enabled=false` etc. (`AndroidManifest.xml:40-43`): harmless with Firebase off.
- Authorities use `${applicationId}.carart` and `.updates`, so they are `app.zenith.music.*`. No `melo://` scheme, no custom intent actions, no shortcut labels. Intent filters: open.spotify.com, spotify.link, spotify:, SEND text/plain labelled `share_spotify_link` ("Open Spotify link in Zenith Music").
- App label, three launcher aliases and the QS tile label all use `@string/app_name` = "Zenith Music" (`values/styles.xml:2`). The tile icon `ic_stat_melo` is the Zenith glyph (generated).
- Resource names `ic_melo_mark`, `ic_stat_melo`, `melo_*` strings (4 files x 6 locales), `for_you_source_melo` key (value is "Picked by Zenith Music" in all locales): internal.
- `xml/update_paths.xml`: cache dirs `updates/` and `shared/`, nothing Melo.

### M9. Things already right (verified)
- No "Melo" in any English UI value, widget label (`widget_*_label` = "Now playing 2x2/4x2/4x1"), content description, update dialog, Discord, scrobbling or cast string.
- `scrobbling_key_optional` says "instead of Zenith Music's own API key"; keys come from `local.properties`, so this is accurate only if Salim supplies keys. Check wording if he doesn't.
- `zenith_fork_notice` (5 locales checked) names Melo and aarush-io under GPL-3.0: intended.
- Update strings do not name a repo or URL.
- `locales_config.xml` lists en, fr, de, es, it, pt-BR, matching the 6 value folders.

### M10. Discord second button opens "this project" (all 6 locales, `discord_buttons_footer`; users see it, low)
- Text: "the second opens this project". The URL is `data/discord/DiscordRPC.kt:139` = github.com/maysalim-sudo/zenith-music, a repository that does not exist yet (CLAUDE.md: no Zenith GitHub repo yet). Risk: cosmetic (dead link on friends' Discord cards). Action: Salim decides: keep until the repo exists, or let the button be empty.

### Seen in passing, outside this chunk (for other readers)
- `data/scrobbling/LastFm.kt:132` User-Agent "Melo (https://github.com/aarush-io/melo)"; `data/repository/LyricsRepository.kt:140` and `data/lyrics/LyricsTranslation.kt:61` User-Agent "Melo" (privacy: identifies the app as Melo to third parties).
- `presentation/screens/SettingsScreen.kt:312` opens github.com/aarush-io/melo.

## Counts by risk
- privacy: 2 (M1, M2)
- legal-licence: 2 (M7 SF Pro fonts, M7 car icons)
- breaks-if-host-changes: 3 (AutoMix host, lyrics mirrors, canvas host)
- cosmetic: 4 (M10 Discord button to a repo that does not exist yet; M3 dead taglines, M4 GitHub issue wording, locale gap in M6)
- internal-only: M8 (about 6 names, no action)
