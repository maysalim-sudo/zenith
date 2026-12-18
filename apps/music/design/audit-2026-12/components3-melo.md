# components3: Melo leftovers

Coverage: 58 files, 9,746 lines, every file read from line 1 to its last line (PlayerViewModel.kt in two parts, 1-400 and 401-765). No file was left unfinished. A grep for `http`, `github`, `aarush`, `Melo's`, `Melo Project` was run afterwards only as a cross-check.

Headline: this chunk is presentation code (player sheet, queue sheet, nav, haptics, view-models). It has **no Melo-owned URL, endpoint, user-agent, telemetry call, deep-link scheme, notification text or user-visible "Melo" string**. Everything left is licence headers, one icon-licence question, comments, and internal names.

## Findings (grouped)

### M1. Licence header "Copyright (C) 2026 Melo Project" in all 58 files
- Where: line 2 of every file in this chunk (e.g. `components/player/PlayerMeshBackdrop.kt:2`, `viewmodel/PlayerViewModel.kt:2`).
- What: "Copyright (C) 2026 Melo Project ... GNU General Public License, version 3 or later".
- Users see it? No.
- Risk: legal-licence (it must stay).
- Action: **keep**. CLAUDE.md says to keep every copyright header. Any Zenith-written file added later can carry a Zenith line next to it. Do not bulk-rename.

### M2. SF Symbols used as the whole icon set (Apple's icons, via a third-party Compose port)
- Where: `presentation/icons/MeloIcons.kt:23-148` (imports of about 125 `SF*` symbols), `:150-153` (doc comment), `:155-294` (the mapping), `:296-338` (drawable-id to symbol map), `:355-401` (bold-weight builder). Dependency: `app/build.gradle.kts:162` (`com.github.cosmictaserdev-creator.Jetpack_SF_Symbols:sfsymbols-android:1.1.1`). MeloIcons is referenced 34 times inside this chunk alone, many more elsewhere.
- What: "The app's icons: Apple's SF Symbols, from the Jetpack_SF_Symbols port".
- Users see it? Yes (every icon).
- Risk: legal-licence. Apple's SF Symbols licence limits the symbols to apps/mockups for Apple platforms. A third-party port on Android is a grey area. The same question applies to the SF Pro fonts (`res/font/sf_pro_display_*.otf`; fonts are outside this chunk). For a private app for three people the practical risk is low; it matters if Zenith Streaming or the website are ever public.
- Action: **Salim decides**. Keep for now. Because every icon goes through the `MeloIcons` object, a later swap to another icon set (Material Symbols Rounded, Phosphor, Lucide) is a one-file change. Note that the same token also covers the reuse plan for the other Zenith apps.

### M3. Comments that name Melo (internal only)
- Where: `components/player/PlayerMeshBackdrop.kt:11` ("Melo's reduced-motion switch"), `subcomps/FetchLyricsDialog.kt:76` ("in Melo's glass alert"), `viewmodel/PlayerViewModel.kt:78` ("Melo's Spotify session"), `utils/MeloHaptics.kt:80,85` ("Melo's own Haptics setting"), `utils/ReducedMotion.kt:24` ("while Melo is open").
- Users see it? No.
- Risk: cosmetic.
- Action: **keep** (touching Melo's files makes upstream merges harder).

### M4. Internal Melo-named identifiers (low priority, counts only)
- `Melo*` classes/objects/functions used in this chunk: MeloIcons (def + 34 uses), MeloModel (7), MeloLayout (45), MeloAlpha (11), MeloMotion (7), MeloButton/MeloButtonSize/MeloButtonStyle (9), MeloListItem (9), MeloSwitch (7), MeloTextField (3), MeloDialogFrame (2), MeloScrubber (2), MeloSpinner (2), MeloBottomSheet (2), meloPainter (6), meloPress (1), `LocalMeloHaptics` (3), `MeloTheme`-style names pulled from `in.melo.ui.*`. File names `MeloIcons.kt`, `MeloHaptics.kt`.
- Package `in.melo.*` on every file (58).
- Users see it? No. Risk: cosmetic. Action: **keep** (decided).

### M5. Internal storage names in PlayerViewModel (low priority)
- Where: `viewmodel/PlayerViewModel.kt:93` SharedPreferences file `"ui_settings"`; keys `search_history`, `search_history_items`, `lyrics_offset_<id>`, `playlist_sort_<id>`, `measured_quality` (`:741-745`).
- Users see it? No. Risk: cosmetic. Action: **keep**. They are not Melo-branded names, and changing them would drop the user's saved history/offsets.
- Related and worth knowing: backup export/restore is `BackupManager` (called at `PlayerViewModel.kt:649-654`; code outside this chunk). Its file name, header and format should be checked by whoever reads `data/`.

### M6. Pointers for other chunks (this chunk only calls them)
- Lyrics endpoints: `PlayerViewModel.kt:657,676,689,703` call `LyricsRepository` / `LyricsProvider.LRCLIB`. The dialog shows the LRCLIB link from `R.string.lyrics_lrclib_uri` (`FetchLyricsDialog.kt:288-291`). LRCLIB is a third party, not Melo's. Check `data/repository/LyricsRepository` for any Melo-run mirror.
- Lossless upgrade lookups: `PlayerViewModel.kt:261` (`playback.LosslessUpgrade.searching`) is network code outside this chunk.
- Widgets and deep link: `PlayerViewModel.kt:317-334` (`widget.WidgetBridge`, `widget.PlayerDeepLink`). Check widget labels in the `widget/` chunk.
- Cast: `viewmodel/CastController.kt:62` uses Google's default receiver (`DEFAULT_MEDIA_RECEIVER_APPLICATION_ID`), not a Melo-registered receiver. Good, nothing to change. It serves local files over the LAN only (`LocalCastServer`).
- Share links: `utils/MusicSharing.kt:17-22` builds only `music.youtube.com` and `open.spotify.com` URLs. No Melo branding in the share text. Good.

## Checked and clean (no Melo content)
- No "Melo" in any `stringResource` call made from these files. Visible text all comes from `R.string.*` (resources are another chunk).
- No Firebase, Crashlytics, analytics, stats endpoint, user-agent, or `phone home` code in these 58 files.
- No intent actions, content providers, FileProvider authorities, channel IDs or notification code here.
- No Lottie/image/font assets are referenced by name except `R.drawable.rounded_upload_file_24`, `outline_save_24`, `outline_restart_alt_24` (generic icons, mapped to SF symbols).

## Counts by risk
- legal-licence: 2 (M1 keep, M2 Salim decides)
- cosmetic: 3 groups (M3, M4, M5, all keep)
- privacy: 0
- breaks-if-Melo-changes: 0
