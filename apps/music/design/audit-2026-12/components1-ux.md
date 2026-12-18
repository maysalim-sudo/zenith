# components1: UI/UX notes (for the design study)

Source: `MeloMain.kt` plus 48 files in `presentation/components/` (all read in full, 16,598 lines). Paths are relative to `app/src/main/java/in/melo/presentation/`. Values that live in the theme files (`ui/theme/MeloLayout.kt`, `Type.kt`, `MeloMotion.kt`) are quoted from a quick look at those files because this chunk refers to them by name.

## 1. Design tokens

### 1.1 Tokens this chunk refers to (defined in `ui/theme/`, outside the chunk)
- **Spacing** (`MeloLayout.kt:30-40`): Space1 4, Space2 8, Space3 12, Space4 16, Space5 20, Space6 24, Space8 32, Space12 48 dp. `PageGutter` = 16 dp. `LargeTitleTop` = 8 dp.
- **Corner radii** (`MeloLayout.kt:61-81`): Tiny 4, Small 6, Artwork 8, Control 10, Card 12, Row 14, Tile 16, Group 18, Panel 20, Dock 22, Popup 24, Menu 26, Sheet 28 dp. Shapes: `ArtworkShape` 8, `CardShape` 12, `PanelShape` 20, `SheetShape` 28 (top only), `PillShape` 50 %, `ArtistShape` circle.
- **Sizes** (`MeloLayout.kt:84-125`): ButtonLarge 56, ButtonMedium 48, ControlSize 48 (touch), ControlVisual 40 (drawn), ArtTiny 40, ArtCompact 48, ArtList 56, ArtHero 64, RowMinHeight 72, icons 16 / 20 / 24 / 32.
- **Type scale** (`Type.kt:90-101`): Badge 11, Caption 12, Label 13, Body 14, Emphasis 15, BodyLarge 16, Title 17, Heading 20, LyricLine 30, Display 34 sp. Main font: SF Pro Display (`Type.kt:25-31`, weights 400/500/600/700/800). `GoogleSansRounded` and `MontserratFamily` are aliases of the same SF Pro family (`Type.kt:44-45`), so the many `fontFamily = GoogleSansRounded` lines in this chunk (CustomPresetsSheet, DismissUndoBar, GradientTopBar, LibrarySortBottomSheet) are not a second font. Wordmark font: Doto, bold, ROND 100 (`Type.kt:33-38`).
- **Motion tokens** (`ui/theme/MeloMotion.kt:30-41`): Fast 150 ms, Standard 220 ms, Emphasised 320 ms, curve `CubicBezier(0.25, 0.1, 0.25, 1)` "iOS default curve".
- **Alpha tokens** (`MeloAlpha`): Disabled, Secondary, Tertiary, Divider; used throughout.

### 1.2 Colours defined or hard-coded inside this chunk
| Where | Value | Use |
|---|---|---|
| `components/AmbientBlobs.kt:215-218` | value (HSV brightness) clamped 0.60 to 0.85; blob alpha 0.30 dark and light | the colour background |
| `components/AmbientBlobs.kt:172` | veil `Black`/`White` at 0.35 | card fill over the colour background |
| `components/AmbientBlobs.kt:299-302` | rim top = accent lerped to white 0.4 (dark) / 0.2 (light), alpha 0.85 / 0.80; rim bottom = accent alpha 0.50 / 0.45; fill = accent 0.10 / 0.08; width 1.25 dp (line 315) | `ambientRim` light edge on glass |
| `MeloMain.kt:573-575` | scrim `surfaceContainerLowest` alpha 0.35 (Android 12+) or 0.60 | dimming behind the open player |
| `components/CastBottomSheet.kt:1047-1049` | pure `#000000` (dark) / `#FFFFFF` (light), picked from the surface's luminance | Cast sheet body |
| `components/LyricsShareSheet.kt:214` | `#1C1C1E` sheet, white text; error text `#FF6961` (line 338) | share sheet (always dark) |
| `components/LyricsShareCard.kt:592` | `#121212` card base; scrim = black at (0.22 + 0.38 x luminance) / (0.10 + 0.30 x lum) / (0.22 + 0.38 x lum) / (0.34 + 0.40 x lum) at stops 0 / 0.35 / 0.60 / 1 (lines 434-440) | exported lyric card |
| `components/LyricsShare.kt:299` | `#121212` text on the white accent button | pick bar |
| `components/LyricsSheet.kt:320, 324` | `#101010` ink on accent when over artwork | lyrics sheet |
| `components/MeloHomeStyle.kt:69-80` | 9 mood pairs (base, ink): green `147A35/E2F6A2`, blue `087FAE/B4E9FF`, amber `9D5B00/FFE8A0`, rust `A24313/FFD6A4`, red `AA3027/FFA690`, pink `A82B68/FFB8DC`, violet `39216F/C9B6FF`, teal `0C706B/A6F0E6`, forest `1D633E/A8EFD0`, default `294D8D/B8D8FF` | Home mood tiles; background is a linear gradient to base x 0.55 (line 88) |
| `components/MeloIosControls.kt:710` | `#2C2C2E` / white (computed but never used, glass is used instead) | snackbar |
- The chunk never reads `LocalZenithPalette` directly. The theme reaches it through `MaterialTheme.colorScheme.primary`, `AppIcon.ambient` (`MeloMain.kt:356`) and `AppIcon.markLight/markDark` (`components/MeloMark.kt:80`), so a palette change flows in through those three paths. The hard-coded neutrals above would not change with the palette.

### 1.3 Elevation, shadow, glass
- Almost nothing uses shadows. The one real shadow is the snackbar: 16 dp, ambient and spot colour black at 0.25 (`components/MeloIosControls.kt:717`). `DismissUndoBar` has `shadowElevation` 4 dp (`components/DismissUndoBar.kt:66`). The nav bar's shadow elevation is a constant 0 dp (`MeloMain.kt:399`).
- Depth is made with glass modifiers defined elsewhere: `meloPageGlass`, `meloLightGlass(shape, carriesText)`, `meloGlass`, `meloPanel`, `meloPopupPanel`, `playerDockGlass`, `glassAccentFill`. Used here for: top-bar action capsule (GradientTopBar.kt:379), tonal and text-field fills (MeloControls.kt:106, MeloFields.kt:78, MeloIosControls.kt:121, 384), chips (MeloHeadings.kt:195, 269), icon buttons (MeloControls.kt:141), snackbar (MeloIosControls.kt:718), lyrics round buttons (LyricsChrome.kt:224), lyrics pick bar (LyricsShare.kt:258).
- Blur values: popup panels `PopupWindowEffects(frost, 14.dp)` (GradientTopBar.kt:445, 534); the page behind the open player is blurred up to 60 px, in steps of 2 px, using a cached RenderEffect on Android 12+ (`MeloMain.kt:531-542`: `fraction x 120 / 2`, rounded to 2); lyric rows blur 0 to 2.4 dp times the user's strength / 2.5 (`components/LyricsFocus.kt:106-107, 496`); lyrics glow blur 6 dp and bloom 12 dp (lines 123-128); share preview clip blur 10 dp (LyricsShareSheet.kt:469).
- Glass is recorded into two backdrop layers (`appBackdrop` for pages, `screenBackdrop` for popups) and recording is switched off over web pages and in the Solid surface style (`MeloMain.kt:321-336`). `LocalMeloSurface` has a SOLID style, so glass has a non-glass fallback.
- Smooth ("squircle") corners: `AbsoluteSmoothCornerShape` with 60 % smoothness for the nav bar (`MeloMain.kt:717-727`), undo bar (DismissUndoBar.kt:110-119) and sort cards (LibrarySortBottomSheet.kt:334, 398-407), switchable to plain rounded corners in settings (`useSmoothCorners`).

### 1.4 Component size facts
Icon sizes: 14 dp source badge (ListDensity.kt:46), 16 dp (cast volume ends, chip icons), 18 dp (cast refresh icon, share button icon), 20 dp (MeloIcons in buttons and tick), 22 dp (cast hero icon), 24 dp (default; top-bar actions; cast tile icon 20), 26 and 34 dp profile icon / avatar (GradientTopBar.kt:401, 408), 28 dp (account service mark), 30 / 40 dp (lyrics transport glyphs), 48 dp (swipe overlay icon). Disc and tile sizes: cast icon disc 36 dp (tile) / 44 dp (hero) / 52 dp (device row); selection mark 28 dp (LibraryCards.kt:157), checkbox ring 22 dp (MeloIosControls.kt:585), pipeline stage node radius 11.5 dp.

## 2. Components

For each: what it is, anatomy, states, variants.

### Navigation and page chrome
- **Main scaffold** (`MeloMain.kt:388-618`): scaffold, bottom bar, a full-screen page box, scrim, player sheet, undo bar, and the first-run `OnboardingHost` (619-622). Anatomy of the page box: ambient blobs, then `AppNavigation`, all inside one layer the glass samples.
- **Bottom nav bar**: five tabs chosen in settings (Home, Explore, Search, Library, Podcasts or Audiobooks) built at `MeloMain.kt:167-181`; three styles (`NavBarStyle.DEFAULT` floating capsule, `FULL_WIDTH`, and a third that follows the player); compact (icons only) setting, forced on in landscape (209-212). States: shown, hidden by route or search (196-204), slid away while the player is open (439-448), folded (see motion).
- **Home top bar** `HomeGradientTopBar` (`components/GradientTopBar.kt:163-369`): large title (headlineLarge bold) or the Z mark; actions capsule with History (turns into an update arrow when a release is pending, lines 290-309), Settings or "more" menu, profile avatar; `centerContent` slot for the landscape mood chips (271-284). Variants: title text vs. mark as title (`markAsTitle`), settings button direct vs. menu vs. speed-dial overlay.
- **Genre bar** `GenreGradientTopBar` (GradientTopBar.kt:110-158): `LargeTopAppBar`, expandedHeight 160 dp, vertical gradient between two given colours.
- **Detail bar** `CollapsibleCommonTopBar` (components/CollapsibleCommonTopBar.kt:39-152) around `ExpressiveTopBarContent`: back button (filled icon button, start 12 dp, top 4 dp), actions slot, a title that shrinks and slides up while scrolling.
- **MeloTopBar** (components/MeloIosControls.kt:644-699): 56 dp, back button start, title centred semibold, actions end, under the status bar.
- **Large title / section header / chip** (components/MeloHeadings.kt): `MeloLargeTitle` (headlineLarge; the KDoc says 34 sp bold), `MeloSectionHeader` (headlineSmall, optional chevron, whole row is the tap target, min height 48 dp), `MeloChip` (see below).
- **Status bar fade** `StatusBarFade` (AmbientBlobs.kt:269-287): 8-stop vertical gradient, height = status bar inset + 28 dp, alpha 0.85 x (1 - t)^2, shown by a scroll fraction.
- **ScrolledUnder** (AmbientBlobs.kt:231-261): nested-scroll tracker (header rides up by the scroll offset; fraction reaches 1 at 24 dp); saved with the page state so a page keeps its header position when you come back.

### Buttons and fields (iOS-flavoured set)
- **MeloButton** (MeloControls.kt:57-117): sizes Large 56 / Medium 48 dp; styles Primary (primary fill), Tonal (grey `controlFill` as glass), Outlined (identical grey fill, primary-coloured text; there is no outline despite the name), Text (transparent). Pill shape, label `labelLarge`, one line. States: pressed (scale 0.96 plus a light shade `pressedFill`), disabled (alpha `MeloAlpha.Disabled`), icon or leading content optional.
- **MeloIconButton** (MeloControls.kt:119-153): 48 dp touch, 40 dp drawn, glass or filled, icon 24 dp.
- **MeloFilledIconButton / MeloTonalIconButton / MeloFilledButton** (MeloIosControls.kt:132-228): same recipe built on `minimumInteractiveComponentSize`, no ripple, `meloTouch` press feedback (scale + shade). `MeloFilledButton` min width 58 dp.
- **MeloTextField** (MeloIosControls.kt:241-405): grey glass rounded fill (`CornerCard` 12), min height 46 dp, caption label above (labelMedium, secondary colour), supporting text below, error = 1 dp error-colour border and error-colour note, leading and trailing slots, placeholder in tertiary colour. Two overloads (String, TextFieldValue).
- **MeloSearchField** (MeloFields.kt:55-98): 40 dp pill, magnifier, clear button appears with a 150 ms fade (the clear button is 40 dp, below the 48 dp touch guide; the KDoc says the caller pads it).
- **MeloMessageState** (MeloFields.kt:106-138): centred empty / error state: 48 dp icon, titleLarge, bodyMedium message max 320 dp wide, at most one text action. `ListeningStatusCard` reuses it.
- **Progress**: `MeloProgressBar` (MeloIosControls.kt:416-447) 4 dp round track; indeterminate slides a 30 % segment, 1100 ms linear. `MeloSpinner` (454-483) eight spokes, 100 ms per step, alpha fades 1 to 0.25 behind the lead. `MeloProgressRing` (487-502) 2 dp ring from the top. `MeloPullToRefreshBox` (507-537) hides Material's indicator and fades in the spinner, translating by 48 dp x pull fraction (capped at 1.4).
- **Selection**: `MeloCheckmark` (iOS list tick, 48 dp target, 20 dp tick), `MeloCheckbox` (22 dp round, 1.5 dp tertiary ring, filled primary when checked). `MeloListItem` (604-637): min height 52 dp, 28 dp accent leading slot, headline bodyLarge, supporting bodySmall.
- **Snackbar** `MeloSnackbar` (MeloIosControls.kt:707-744): glass card, `CornerGroup` 18, shadow 16 dp, message bodyMedium max 3 lines, action in primary labelLarge semibold; sits at the page gutter.
- **Dialog / menu / sheet**: `MeloAlertDialog` (outside chunk, used by PlaylistNameDialog, AudioPipelineDialog, save-lyrics dialog), `MeloBottomSheet` (outside; used by 8 sheets here, always `skipPartiallyExpanded = true`), `MeloMenu` + `MeloMenuItem` (MeloMenu.kt:43-96): iOS pop-up, label first, icon trailing at 20 dp, row min 44 dp, row radius 14, press wash (no ripple), destructive items use the error colour, `MeloMenuDivider` is an 8 dp band, not a hairline.
- **Cards and rows**: `MeloCard` (MeloCard.kt:24-56, rimmed surface; becomes a flat rectangle inside a grouped list), `MeloListRow` (MeloListRow.kt:59-182, flat row, 56 dp art, 72 dp min height, play button at the end, selection = scale 0.98 + 2 dp border + badge with index or tick), `LibraryArtworkRow` / `AlbumGridItemRedesigned` (LibraryCards.kt; art 56 dp or 40 dp compact; shimmer placeholders; selected = secondaryContainer background), `SourceBadge` (14 dp service icon, folder for local files, link for add-ons), `LocalBadge`.
- **Chips**: `MeloChip` (MeloHeadings.kt:151-214): drawn 34 dp, touch 48 dp, pill, selected = primary fill / unselected = `controlFill`, haptic TextHandleMove, `role = Tab`, optional leading slot. `WashChip` (225-288) is the variant for pages over the colour background: glass, selected = page accent at 0.86 alpha (1.0 in Solid), black or white ink by luminance, shape `CornerCard` 12.
- **Sort sheet** `LibrarySortBottomSheet` (LibrarySortBottomSheet.kt): direction card (icon disc 44 dp that rotates 0 to 180 degrees), radio rows with `MeloCheckmark`, optional view toggle card (switch), source toggles slot. `PlaylistSortBottomSheet` is the same look.
- **Library status**: `ShimmerBox` placeholders (outside chunk) for loading rows, grid items, and the Cast device list (3 rows 68 dp with 28/4 dp asymmetric corners, CastBottomSheet.kt:1711-1729).

### Cast sheet (CastBottomSheet.kt)
Two tabs in a pager (Controls, Devices) with a `MeloSegmentedControl` at the bottom (669-677). Controls tab: hero card for the active device (44 dp icon disc, title, status line, Disconnect button, volume slider with 16 dp ends), Wi-Fi and Bluetooth tiles (64 dp, 36 dp disc, disc turns primary when on), Audio pipeline tile. Devices tab: list of device rows (52 dp icon with a rotating 8-point scalloped star behind the active one) with status `BadgeChip`, battery or volume indicator, scanning placeholder, empty state. States: permission step (CastPermissionStep, 452-511), scanning, empty, connecting (spinner in the disc), connected, refreshing (progress bar).

### Audio pipeline dialog (AudioPipelineDialog.kt)
Five stages (Track, Decoder, Resampler, DSP, Output) down a vertical signal line; each row is "label: value" with unknowns shown as a dash; verdict row says whether the output is bit-exact. See motion.

### Player-adjacent
- **Album carousel** `AlbumCarouselSection` (AlbumCarouselSelection.kt:65-328): Material 3 multi-browse carousel with no-peek mode, spacing 8 dp, item radius 18 dp, cover mix and canvas clip layers on the focused item.
- **Canvas clip** `CanvasClipPlayer` (CanvasClipPlayer.kt): its own muted looping ExoPlayer on a `TextureView`, crop-to-fill matrix, falls back to the next URL on error.
- **Buffering glyph** `BufferingGlyph` / `BufferingArc` (BufferingRing.kt).
- **Collage** `AlbumArtCollage` + 5 patterns (AlbumArtCollage.kt, CollagePatterns.kt): up to 6 covers in rotated pill, circle, rounded rectangle and rounded-star shapes (`RoundedStarShape`), patterns Cosmic Swirl, Honeycomb Groove, Vinyl Stack, Pixel Mosaic, Stardust Scatter.
- **Undo bar** `DismissUndoBar` (DismissUndoBar.kt): capsule with message, tonal Undo button, close button; a primary-tinted fill drains left to right over `durationMillis` (default 4000, MeloMain.kt:111) as the countdown.
- **Expressive scrollbar** (ExpressiveScrollBar.kt, ExpressiveScrollBarMetrics.kt): see gestures.
- **Download button / progress** (CollectionDownloadProgress.kt): tonal icon button that turns primary when complete; content description changes between download, cancel and remove; progress block with text, bar, "waiting for network" and retry.
- **Identity** (MeloIdentity.kt, MeloMark.kt): `MeloWordmark` = app name upper-cased in Doto 25 sp, letter spacing -0.5 sp; `MeloRecord` = static dot-matrix vinyl (decorative, hidden from screen readers); `MeloMark` = Z and note, also the pull-to-refresh indicator; `ListeningHomeHeader` (headlineSmall semibold).

### Lyrics (largest block, about 7,500 lines)
- **LyricsSheet** (LyricsSheet.kt:234): full-screen lyrics page, two layouts (portrait stack; landscape lyrics left + 360 dp controls panel right, line 1256), two modes (Synced / Static) in a segmented control, immersive mode that folds the controls away after a timeout, options sheet, save / translate / share / sync-offset.
- **Header / scrubber / transport** (LyricsChrome.kt): see sizes in section 1.4 and motion.
- **Synced list** `SyncedLyricsList` + `FocusedLyricRow` + `SweptText` (LyricsFocus.kt): focus stack with distance falloff, word sweep, per-word lift, per-letter swell, glow.
- **Plain list** `PlainLyricsLine` (LyricsSheet.kt:1311-1395): primary line plus romanization and translation lines at 75 % size, alignment left / centre / right.
- **Strip** `CurrentLyricStrip` (LyricStrip.kt): one-line current lyric above the scrubber that opens the lyrics.
- **Break bar** (LyricStrip.kt:292-326): 96 x 3 dp countdown for intros and instrumental breaks.
- **Sync controls** (LyricsSyncControls.kt): pill row of five buttons (-0.5 s, -0.1 s, centre readout / reset, +0.1 s, +0.5 s).
- **Pick bar and share sheet** (LyricsShare.kt, LyricsShareSheet.kt): see gestures and quality.

## 3. Motion

Durations are ms. "tween" = fixed duration; spring values are (damping ratio, stiffness).

### Global and navigation
| What | Value | Where |
|---|---|---|
| Nav bar show / hide | tween 220, LinearOutSlowIn | MeloMain.kt:237-241 |
| Bar bottom padding, corner radius changes | tween 400 | MeloMain.kt:227-231, 400-409 |
| Fold of the tab bar into one tab plus docked mini player | spring (0.86, 420) | MeloMain.kt:259-263 |
| Scroll needed to fold or open the bar | 48 dp, direction change resets the count | MeloMain.kt:266-284, 628 |
| Scrim behind open player | fade 350 in and out; alpha 0.35 (Android 12+) / 0.60 | MeloMain.kt:563-581 |
| Page blur behind open player | 0 to 60 px by expansion x (1 - predictive back fraction), 2 px steps | MeloMain.kt:531-542 |
| Undo bar | slideIn from below + fade in; slideOut upward + fade out | MeloMain.kt:601-616 |
| Navigation top radius | 10 dp when the mini player sits on the bar; 26 dp when expanded; lerps over the first 20 % of the expansion for the third style | MeloMain.kt:455-464 |

### Ambient colour background (AmbientBlobs.kt)
Three radial blobs on Lissajous paths (different whole-number speeds), cycle 36 s, advanced in 120 ms steps (not per frame), frozen for 1.5 s after any touch so scrolling does not share frames with a blob step, colour crossfade 900 ms, radius 0.48 x the larger screen side, paused when the player covers the pages, on a web page, in the background or with reduced motion (`MeloMain.kt:364-373`).

### Song-change animations
- **Cover mix** (CoverMix.kt): when the track changes without a swipe, the next cover grows through the current one in uneven patches: duration 2600 ms, progress = smoothstep with 25 % linear mixed in (line 54-58), blur from 20 dp to 0 reaching sharp at 85 % progress in 64 steps (line 61-65), mask from an AGSL value-noise shader (3 octaves, scale 2.6, softness 0.20; Android 13+), blur-only on Android 12, plain fade below 12 or with reduced motion or after a failure. Another skip mid-mix finishes the first mix, then mixes the next (AlbumCarouselSelection.kt:178-228).
- **Carousel** programmatic scroll: spring no-bounce, medium-low stiffness (AlbumCarouselSelection.kt:108-113); a swipe that settles on a new page selects that song with a LongPress haptic (230-249).
- **Canvas clip fade** 450 ms; hidden while covers slide (AlbumCarouselSelection.kt:294-299, 331).
- **Lyrics header** song swap crossfade 260 in / 200 out (LyricsChrome.kt:113).
- **Play / pause glyph** (lyrics): scale from 0.6 + fade, 160/220 in, 120/160 out (LyricsChrome.kt:374-377).
- **Buffering**: the glyph shrinks 22 % and dims 55 % while a fine arc grows in (320 in, 240 out, FastOutSlowIn); the arc turns every 1100 ms linear and its sweep breathes 70 to 210 degrees over 1300 ms reversing (BufferingRing.kt:54-107).

### Lyrics motion (LyricsFocus.kt, LyricMotion.kt)
- One curve for every handover: `CubicBezier(0.41, 0, 0.12, 0.99)`, settle 400 ms (LyricsFocus.kt:102-103, 542).
- Line brightness by distance from the focused line: 1, 0.8, 0.7, 0.58, 0.46; blur 0, 1, 1, 1.7, 2.4 dp x (strength / 2.5); unsung words at 0.45 of ink; browsing by hand holds all rows at 0.8; picking dims unpicked rows to 0.45 (lines 106-115).
- Focused row: 1.0 scale, others 0.98, pressed 0.96 (120 ms); glow fades in over 420 ms.
- Scroll to next line: tween 350 to 500 ms starting early, lead = the gap before the next line; the rows behind the target fan out with 9 % stagger over up to 7 rows (lines 134-139, 444-461, 473-484). A jump of more than 3 lines is instant, a seek preview animates 110 ms.
- Sweep edge is feathered by 30 dp; a held word swells letter by letter (stagger 0.09 of its length, span 1.5 x its length, in 0.25 / hold 0.30 / out 0.75), only words of 1 to 7 letters that are held long enough, never CJK, Hebrew / Arabic or hyphenated words; sung words lift 2 dp, rise over up to 700 ms, minimum 250 ms (LyricMotion.kt:182-285).
- The clock is the player's position carried forward every frame, ignoring backward corrections under 250 ms (LyricsFocus.kt:294-325).
- The one-line strip: line change 340 ms FastOutSlowIn, 35 % vertical slide; break bar morph 420 ms with `CubicBezier(0.41, 0, 0.12, 0.99)`; "not found" text shows 5 s then fades 900 ms (LyricStrip.kt:71-79).
- One-line marquee: as each word starts, the line glides so that the word two ahead is fully in view; lines with no word timing cross their overflow with 8 % rest at the start and 88 % progress at the end; edge fade 14 dp (LyricMarquee.kt:31-34, 99).
- Lyrics sheet enter: spring (low bounce, medium-low stiffness) from 6 % lower; predictive back = scale 0.92, slide 8 % of the height, fade (LyricsSheet.kt:290-300, 675-681); immersive mode scales the text 1.1x with a low-stiffness spring (545-549).

### Press feedback and haptics
- Universal press: scale 0.96, spring (0.8, 650), honours `LocalHomePressMotion` and reduced motion (MeloHomeStyle.kt:54-63). Plus a 0.1-level shade (`pressedFill`) on filled controls (MeloControls.kt:155-160).
- Lyrics glass button: scale 0.88, spring medium-bouncy / medium (LyricsChrome.kt:211-215); transport glyph: scale 0.86 plus a disc at 0.14 alpha, spring no-bounce (LyricsChrome.kt:412-426); back button in the floating toolbar 0.82 (LyricsFloatingToolbar.kt:87-94).
- Wash chip: dips to 0.88 on selection and springs back (medium-bouncy / medium); fill and ink fade 240 ms (MeloHeadings.kt:242-256, 287-288).
- Haptics: Compose `TextHandleMove` for chips, scrubber steps (each 1/20 of the bar, LyricsChrome.kt:292-295), cast volume steps (CastBottomSheet.kt:1311-1315), transport taps, pick-bar Cancel; `LongPress` for carousel song change, swipe prev / next, starting a lyric pick, Share. The whole app wraps platform haptics in `RhythmHapticFeedback` (MeloMain.kt:306-320) and a settings switch turns haptics off.
- Sheets: Cast sheet open = 220 + 130 x travel ms, return-to-rest 170 + 120 x travel, close 240, all FastOutSlowIn; scrim 0.45 over 240 ms (CastBottomSheet.kt:861-865, 893-906, 924). Height changes inside the sheet animate 280 ms (line 629).
- Other: scrollbar handle expand / label 200 / 180 ms (ExpressiveScrollBar.kt:268-278, 523-537); sort card icon rotation spring (0.7, low) and scale spring (0.62, medium-low) (LibrarySortBottomSheet.kt:307-328); title swap in the home bar fade 220 (+60 delay) + slide 280, shrink by 22 % with scroll (GradientTopBar.kt:211-232); overlay panels scale from 0.96 at the top-right corner, 180 ms with a 160 ms fade (GradientTopBar.kt:462-468); Z mark: gleam 900 ms on release / 1100 ms when it first appears, refresh bounce 0.92 s sine alternating, release spring (0.42, 260) (MeloMark.kt:61, 105-110, 192-195); marquee text starts after 2000 ms at 25 dp/s with a 500 ms edge-fade (MarqueeText.kt:97-150).
- Audio pipeline: signal pulse 2400 ms linear per pass, flow alpha 450 in / 320 out, stage lights up inside 24 dp of the pulse (AudioPipelineDialog.kt:145-162, 597-620).

## 4. Gestures and interaction
- **Player sheet**: tap on the scrim collapses it (`MeloMain.kt:577-579`); predictive back collapse feeds the blur and the scrim (216-217). (The full sheet itself is outside this chunk, in `UnifiedPlayerSheetV2`.)
- **Tab bar fold**: scroll down 48 dp folds the bar to the current tab and docks the mini player beside it; scroll up 48 dp or tap the tab opens it; landscape always shows the split layout when something plays (MeloMain.kt:246-284).
- **Carousel**: swipe covers to change song, tap the focused cover to open its album, only if the album is known (AlbumCarouselSelection.kt:272-277).
- **Lyrics screen**:
  - Swipe horizontally over the page: more than 100 dp changes song (right = previous, left = next) with a LongPress haptic and a 100 dp accent pill that slides in from the edge (LyricsSheet.kt:683-729, 1210-1249).
  - Tap a synced line to seek there (offset aware); long-press a line to start choosing lines to share, tap to add or remove, 250 characters at most, a Toast says when the card is full (LyricsShare.kt:95, 147-155).
  - With controls hidden (immersive), a tap in the lower half brings them back; taps in the upper half still seek; wobble up to 2.5 x touch slop still counts as a tap; a mouse click is left to the line (LyricsControlsGesture.kt:31-110). The player scrubber drags with the lyrics following the finger and the seek applied on release (LyricsChrome.kt:288-306).
  - Scrolling by hand pauses auto-follow for 5 s after the last touch (LyricsFocus.kt:146, 389-401).
  - Predictive back (Android 13+) with a scale and slide preview.
- **Cast sheet**: drag the sheet header or the list down to dismiss, 72 dp or a fling above 1400 px/s (CastBottomSheet.kt:933-954); nested scroll hands the drag to the sheet only at the top of the list (977-1011); horizontal pager between tabs; tap a Wi-Fi or Bluetooth tile to open the system settings.
- **Scrollbar** (ExpressiveScrollBar.kt:541-598): press = widens and shows an unfold icon; drag on the handle keeps the grab offset, drag elsewhere centres the handle on the finger and jumps; the bubble shows the first letter ("#" for digits) of the item under the handle.
- **Selection mode**: long-press a library row or card to start, tap to toggle, a numbered badge shows the order (LibraryCards.kt:65-71, 151-161; MeloListRow.kt:165-180).
- **Pull to refresh**: Home uses the Z mark as the indicator (stretches with the pull, sweeps a light, bounces while loading); other lists use the 8-spoke spinner (MeloIosControls.kt:507-537).
- **Menus**: "more" buttons open iOS-style frosted pop-ups; the Home profile and the dial settings are full-width panels in a transparent `Dialog` with a frosted backdrop and tap-outside to close (GradientTopBar.kt:433-621).

## 5. Layout and navigation
- **Structure**: one scaffold (`MeloMain.kt:388`) with the nav bar as `bottomBar`; page content gets the scaffold's `innerPadding`; the player sheet and undo bar are drawn on top inside a `BoxWithConstraints` (493-617); onboarding above everything (619-622).
- **Where the bar is hidden**: Settings, Equalizer, Settings category, Playlist / Album / Artist / Podcast detail, Convert, Google sign-in, Discord login, and Search while its field is active (`MeloMain.kt:196-204`).
- **Signed-out gate**: with no Spotify and no guest mode, a plain screen or the account screen replaces the whole app (120-128). Guest mode is allowed so local files, YouTube Music and multi-service playlists work without an account.
- **Insets**: bottom inset is sanitised (`sanitizeNavigationBarBottomInset`, MeloMain.kt:219-221); horizontal padding of the floating bar is 16 dp when the system inset is above 30 dp (gesture bar), else the inset itself (222-226); the full-width bar uses 0; top bars use `statusBarsPadding` or `windowInsetsPadding(statusBars)` (CollapsibleCommonTopBar.kt:95, MeloIosControls.kt:656); sheets use `navigationBarsPadding` (AddTracksSheet.kt:93, CastBottomSheet.kt:460, 675); the Cast sheet reserves side nav-bar insets for landscape (CastBottomSheet.kt:1034). `MeloStatusBarStyle(color)` keeps the status bar icons readable against each bar (CollapsibleCommonTopBar.kt:78-80, GradientTopBar.kt:122, 193).
- **Responsive**: landscape forces icons-only bar, a split bar with the mini player in the same row, and a side-by-side lyrics layout (MeloMain.kt:209-212, 254-258; LyricsSheet.kt:1067-1097). Cast sheet and several sheets cap their height from `screenHeightDp` (CastBottomSheet.kt:573-578, LocalPlaylistSheets.kt:145, LyricsShareSheet.kt:221).
- **Page background**: pages are see-through when the colour background is on (`pageBackground()` AmbientBlobs.kt:158-159), solid otherwise; cards switch to a 35 % veil (`pageCardColor`, 168-170). Sheets, dialogs and menus stay solid.
- **Page list spacing**: 8 dp between rows, 3 dp in compact mode (ListDensity.kt:35).

## 6. Accessibility
Good:
- Contrast is calculated, not assumed: `preferredContrastColor` checks the lyric highlight against a 4.5:1 ratio and falls back to the content colour, then black or white (LyricsSheet.kt:191-230).
- Reduced motion is honoured in the new work: `LocalReducedMotion` (MeloMain.kt:369, CoverMix via AlbumCarouselSelection.kt:153, 318; MeloListRow.kt:79-88; MeloMark.kt:81; MeloHomeStyle.kt:57; LyricsFocus reducedMotion parameter, line 448). The ambient blobs hold still.
- Headings are marked (`semantics { heading() }`: large title, section headers, account menu title, mark as title). Toggles and tabs have roles (`Role.Tab`, `Role.Switch`, `Role.RadioButton`, `Role.Checkbox`, `Role.Button`).
- Selection state is exposed (`semantics { selected = ... }`: LibraryCards.kt:65, 133; MeloListRow.kt:104; LibrarySortBottomSheet.kt:211).
- Lyrics: "Show controls" custom accessibility action while the controls are hidden (LyricsSheet.kt:780-784), `onClickLabel` on header and glass buttons, scrubber has `semanticsLabel`, break bar has a content description, buffering state has a description (BufferingRing.kt:59-61), cast volume slider describes "volume + value" (CastBottomSheet.kt:1322).
- Decorative art is hidden (`MeloRecord` uses `clearAndSetSemantics`; most icons next to text pass `contentDescription = null`).
- Touch targets: most controls separate the drawn size from the touch size (ControlVisual 40 / ControlSize 48, chip 34 / 48, `minimumInteractiveComponentSize` in the iOS buttons).

Gaps and to check:
- `SmartImage(..., contentDescription = null)` on collage covers, album grid items and playlist rows (AlbumArtCollage.kt:103, LibraryCards.kt:73, 137, AddTracksSheet.kt:110): covers are clickable but have no name. The text beside them is read instead in list rows, but in the collage and the grid the cover is the only target.
- `MeloSearchField` clear button is 40 dp (MeloFields.kt:88); Cast refresh button 36 dp (CastBottomSheet.kt:1214), cast chips and the 28 dp selection badge are not targets. Check the real hit area in the app.
- The expressive scrollbar has no semantics at all and can only be used by touch (ExpressiveScrollBar.kt).
- `AudioPipelineDialog` decides reduced motion by itself from `ANIMATOR_DURATION_SCALE == 0` (line 139-143) instead of `LocalReducedMotion`, so a user who set reduced motion inside the app still gets the pulse.
- Some labels are not translated: "Tap to connect" (CastBottomSheet.kt:1181), "-" and "✓" glyphs; see the Melo file.
- Font scaling: most type is in sp, but several rows fix both size and line height in sp (`MeloTextSize`, `lineHeight = 21.sp`, AudioPipelineDialog.kt:678) and fixed dp heights wrap text rows (chips 34 dp, search 40 dp, 46 dp text field minimum), so very large system font sizes would clip. Not tested.
- `Toast` is used for the lyrics share limit and translation states (LyricsShare.kt:153, LyricsSheet.kt:1127-1136): unthemed and not announced like the snackbar.

## 7. Quality: worth copying
1. **One shared motion vocabulary for lyrics**: a single easing curve and settle time for dim, blur, scale and scroll (LyricsFocus.kt:102-103). Copy this idea: pick one curve per feature and reuse it everywhere.
2. **Draw-phase animation**: values that change every frame are read inside `graphicsLayer {}` or `drawWithContent` so nothing recomposes (MeloMain.kt:439-472, 531-542; LyricsSheet.kt:675-681, BufferingRing.kt). The fold animation even re-anchors the player sheet once per fold, not once per frame (MeloMain.kt:294-298).
3. **Quantised expensive effects**: blur radius in 2 px steps, cover-mix blur in 64 cached steps, ambient blobs stepped at 8 fps and paused during touch (MeloMain.kt:538, CoverMix.kt:42, AmbientBlobs.kt:222-223).
4. **Press feedback is one modifier** (`meloPress`) with reduced-motion and a settings switch, reused by buttons, chips, rows and cards.
5. **The iOS-set**: a coherent small kit (button, tonal button, icon button, text field, search field, spinner, progress, checkmark, checkbox, list item, top bar, snackbar, menu) all drawn with the same glass modifiers and no ripples. This is the nearest thing to a design system in the code and the best candidate to carry over to Zenith Tracker and Zenith Streaming.
6. **Empty / error state** in one place (`MeloMessageState`).
7. **Smooth fallbacks**: glass falls back to solid (SOLID style), cover mix to a fade, blur to none (below Android 12), predictive back to plain back.
8. **Safe share pipeline**: the save-to-gallery code writes with `IS_PENDING` so a half-copied file never shows (LyricsShareVideo.kt:462-483); the card is drawn on a software canvas so it looks the same on every phone and API 26+ (LyricsShareCard.kt:37-48); the preview plays exactly what is exported.
9. **Lyrics edge cases handled**: RTL lines, wrapped lines, CJK and Arabic (not letter-animated), repeated words, syllable timing, offset-aware seeking.
10. **Ink over artwork**: lyrics, header and glass buttons all take the cover's ink (`rememberPlayerInk`), so the screen follows each song (LyricsSheet.kt:313-325).

## 8. Quality: inconsistent, hard-coded or likely problems
- **Raw durations everywhere instead of the motion tokens**: `MeloMotion` defines Fast 150 / Standard 220 / Emphasised 320 but only MeloFields and MeloHeadings use it. The chunk has about 25 other raw values: 160, 170, 180, 200, 240, 260, 280, 340, 350, 400, 420, 450, 500, 900, 2400, 2600 ms. For the new design system, define a small token set and route everything through it.
- **Two radius vocabularies**: named `MeloLayout.Corner*` (13 steps from 4 to 28 dp) plus many literals (8, 10, 12, 18, 20, 26, 28, 360 dp; e.g. LibrarySortBottomSheet.kt:176-201, 334; LyricsSheet.kt:1234-1237; CastBottomSheet.kt:1719-1724; DismissUndoBar.kt:111-118). Cards inside the same sheet use 8 dp rows inside a 20 dp group (LibrarySortBottomSheet.kt:176, 197).
- **Hard-coded neutrals that ignore the theme palette**: `#1C1C1E` (share sheet), `#FF6961`, `#121212`, `#101010`, `#2C2C2E`, black/white sheet in Cast, 9 mood colour pairs. Fine for a card that must always look the same; not for chrome in a palette-driven app. For the Zenith themes (Night Sky, Solar) the share sheet stays iOS grey.
- **`Outlined` button has no outline** (MeloControls.kt:75, 81): the name and the look differ.
- **Dead branches and duplicated code**: `MeloChip` has a `washAccent = null` branch that can never run (MeloHeadings.kt:171-181); Cast sheet has three unused composables; `LyricsSheet.kt:417-461` runs the same observer twice; `MeloSnackbar` computes colours it does not use. These hint at past redesigns and cost reading time.
- **Hard-coded dp offsets**: collage patterns use `300.dp` as an assumed width (CollagePatterns.kt, about 25 places) instead of the measured size; lyrics paddings of 66, 72, 100, 110 dp are fixed (LyricsSheet.kt:807, 839-843) and assume the header height; the strip is nudged 6 dp down (LyricStrip.kt:101) to sit in the scrubber's dead zone. These will break if the header or scrubber size changes.
- **Performance risk spots**: the lyrics row draws the line up to four times (unsung copy, bloom, glow, lit copy) with blur layers on every row of the visible stack, `blur()` per row on Android below 12 is CPU-based; the Canvas clip runs a second ExoPlayer and decoder behind the player; AGSL mask only on Android 13+. All are guarded by settings (blur on or off, strength, reduced motion), but they are the first place to look if a low-end phone stutters.
- **Material 3 expressive carousel and `ExperimentalMaterial3Api`** are used in several places (opt-ins in CastBottomSheet, LyricsFloatingToolbar, LyricsSheet). `LyricsFloatingToolbar` looks unused by the current `LyricsSheet` (the sheet builds its own back + segmented row at lines 1019-1062), so there may be two competing designs of the same bar.
- **Mixed Material and custom controls**: raw `IconButton`, `TextButton`, `RadioButton`, `Slider` imports still appear next to the Melo set (CustomPresetsSheet.kt:33, GradientTopBar.kt:65-72, LibraryCards.kt `Surface`); they keep ripples and 48 dp sizes, so press feedback differs between screens.
- **Toasts and snackbars**: two feedback styles for passing messages (Toast in lyrics, themed snackbar elsewhere).
- **Language**: a few comments and strings are in Spanish or English-only (see the Melo file), and the type-scale naming (`GoogleSansRounded` meaning SF Pro) is misleading when someone later changes the font. Rename the alias when the font is replaced.
