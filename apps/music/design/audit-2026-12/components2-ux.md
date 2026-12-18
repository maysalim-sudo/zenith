# components2: UI/UX notes (for the design study)

Source: 43 files under `app/src/main/java/in/melo/presentation/components/` (shared components, the player sheet, the full player, the queue, onboarding). Paths below are relative to that folder unless a full path is given. Line numbers are from the files as read. Values that live in other files (`MeloLayout`, `MeloMotion`, `MeloAlpha`, `MeloTextSize`, `ui/glass/*`) are named but not resolved here; where a comment gives the number I quote it.

## 1. Design tokens

### Colour
- No hard palette in this chunk. Colours come from `MaterialTheme.colorScheme` plus Melo helpers `label`, `secondaryLabel`, `separator`, `controlFill`, `selectedFill` (`MeloShelfCard.kt:35-37`, `PlayerArtistPickerBottomSheet.kt:11-12`). Zenith's palette (`ZenithPalette`) therefore flows in through those. Good for reuse: nothing here needs recolouring except the items below.
- Hard-coded colours (all justified, but note them when porting):
  - Mix view popup, the only fixed-dark surface: card `0xFF0D0D0D`, well `0xFF1E1E1E`, chip `0xFF2A2A2A`, lows blue `0xFF2E45E6`, mids orange `0xFFE08B35`, highs cream `0xFFF1DDC4`, frame blue `0xFF3A9BDC`, faders yellow `0xFFF2C230`, scrim black 60 % (`player/MixViewPopup.kt:112-137`). Grey-cover fallback `0xFF7D7D86 / 0xFFB9B9C2 / 0xFFF2F2F5` (:637). Camelot badge hues 165-345 (:736), minor `hsv(h,.32,.93)`, major `hsv(h,.62,.9)` (:750).
  - Player backdrop base `0xFF121212` (`player/PlayerArtworkBackdrop.kt:100`).
  - Onboarding scrims black 38 % and 55 % (`onboarding/OnboardingHost.kt:112-113`).
  - Mini-player and queue scrims use `Color.Black` / `colorScheme.scrim` (`UnifiedPlayerOverlaysLayer.kt:105`).
  - `ToggleSegmentButton` inactive default is `Color.Gray` (`ToggleSegmentButton.kt:54`), an outlier.
- Alpha scale used inline: 0.025 surface gradient, 0.055/0.09/0.16 panel rim (`MeloSurfaces.kt:84-88`), 0.28 grabber (:247), 0.88 bar fill (:156), 0.25 inactive scrubber track (`MeloScrubber.kt:106`), 0.08 current queue row (`QueueBottomSheet.kt:1902`), 0.38 disabled (`ToggleSegmentButton.kt:234`), 0.55 artist ink (`player/FullPlayerMetadata.kt:355`). Named ones come from `MeloAlpha` (`Scrim`, `Secondary`, `Tertiary`, `Divider`, `Disabled`).
- Player ink: white with a 28 % cast of the cover hue (`PLAYER_INK_TINT = 0.28`), fixed lightness 0.6, saturation at least 0.6, plain white below saturation 0.08, changes over 900 ms (`player/PlayerInk.kt:27-53`).
- Chrome on the player: top buttons are `playerDockGlass` circles; fallback fill white 10 % (dark) or 55 % (light), rim gradient white 30 to 6 % (dark) or 70 to 20 %, sheen gradient 8 to 0 %, hairline 0.75dp, blur 10dp (`player/FullPlayerTransport.kt:193-223`). Landscape cover buttons add a black 28 % veil (`FullPlayerContent.kt:594`). Full-bleed cover adds a 22 % veil (:450).

### Type
- Fonts: `GoogleSansRounded` on titles in the player, queue, sheets and dialogs (`FullPlayerMetadata.kt:364`, `QueueBottomSheet.kt:1300`, `SongInfoBottomSheet.kt:279`); everything else is the theme typography (SF Pro per CLAUDE.md).
- Player title: `headlineSmall` Bold + GoogleSansRounded; artist: `titleMedium` with `letterSpacing = 0.sp` (`FullPlayerMetadata.kt:362-369`).
- Queue: title `headlineLarge` SemiBold (portrait) or `titleLarge` (landscape), count `bodyMedium` (`QueueBottomSheet.kt:1299-1317`); row title `bodyLarge` (Bold when current), artist `bodyMedium` (:2058-2070).
- Mini player: title `titleMedium`, artist `bodyMedium` (`UnifiedPlayerSheetShared.kt:166-167`).
- Cards: `bodyMedium` Medium for title and `bodyMedium` grey for the second line (`MeloShelfCard.kt:85-96`). Large page title is `LargeTopAppBar` Bold with `expandedHeight = 112.dp` (`MeloTopBar.kt:56,77`).
- Named sizes from `MeloTextSize`: `Heading`, `Title`, `Emphasis`, `Caption`, `BodyLarge`, `Label`, `Badge` (onboarding and mix view). Lyrics morph header: Title 21sp line height SemiBold, Emphasis 19sp (`FullPlayerContent.kt:944-945`). Onboarding card: Heading 25sp line height SemiBold; body Emphasis 21sp (`OnboardingHost.kt:312,319`).
- Timer readout `displaySmall` SemiBold (`TimerOptionsBottomSheet.kt:274`). "Play" button label `titleLarge` with `TightWrapText`, line height 22sp (`SongInfoBottomSheet.kt:628-634`).
- Marquee: velocity 25dp/s, spacing 24dp, 2 s initial delay, only while playing and fully expanded (`FullPlayerMetadata.kt:292-297`).

### Spacing and radii
- Named: `MeloLayout.Space1..Space6`, `PageGutter`, `Hairline`, `PanelShape`, `SheetShape`, `ArtworkShape`, `ArtistShape`, `PillShape`, `CornerArtwork` (8dp per `UnifiedPlayerSheetShared.kt:253`), `CornerRow`, `CornerSmall`, `CornerTiny`, `CornerPopup`, `CornerDock`.
- Literal values used a lot: 12/16/24dp paddings, 8dp gaps; radii 8 (toggle default, mini cover), 10 (lyrics header art), 14 (queue row), 16 (mini card), 18 (player cover card), 20 (preset row), 24 (spotlight frame), 26 (queue top and artist picker), 32 (floating nav), 60 (toggle rows, "pill"). Smooth corners: `AbsoluteSmoothCornerShape` at 60 % smoothness on queue, toggles, presets, favourite button (`QueueBottomSheet.kt:556`, `FullPlayerTransport.kt:272`, `SongInfoBottomSheet.kt:585`).
- Shelf card: artwork square with hairline `artworkOutline`, 6dp to the text, no card behind (`MeloShelfCard.kt:101-102`).
- Icon sizes seen: 18 (indicators, badges, check), 22-24 (default, toggles), 25 / 32 (mini skip / play), 32-36 (player transport), 40 (play/pause on dock), 86 (album placeholder, `FullPlayerPlaceholders.kt:248`), 96 (placeholder art, `OptimizedAlbumArt.kt:177`), 32 (small placeholder, `SmartImage.kt:276`).

### Elevation, glass
- Bar material: see-through fill (dark `surfaceContainerHigh` at 88 %, light `surface` at 88 %), hairline `separator`, shadow 3dp black 18 % (`MeloSurfaces.kt:97-105,148-157`). When the app backdrop is recorded (Glass or Frost style) it switches to `meloGlass(shape)` instead (:101). Page controls use `meloPageGlass` (glass over recorded pages, else lightweight glass: :113-116).
- Panel (`meloPanel`): opaque `surface` + 2.5 % top gradient + 0.75dp gradient border (16 % to 5.5 % to 9 %) (:77-90). Rows inside `MeloGroupedList` draw flat (`LocalMeloGrouped`).
- Sheets: glass sheets (not Solid) draw the screen under them, over the menu scrim; Solid uses `surfaceContainer` (dark) or `surface` (light) with a black 40 % scrim (`MeloSurfaces.kt:162-235,242`). `tonalElevation = 0` everywhere.
- Mini card shadow: 3dp x `miniReadyAlpha`, off once expansion is above 0.18, while dragging, or while the queue is open (`UnifiedPlayerSheetV2.kt:513-526`).
- Glass details used directly here: pill lens grows by `PILL_GROW_HEIGHT` while moving (`PlayerInternalNavigationBar.kt:211`); player buttons use `clearLiquidGlass` with blur 10dp where supported, else the frosted fallback.

## 2. Components

| Component | Anatomy and states | Where |
|---|---|---|
| `MeloShelfCard` | Square artwork (clipped, outline, `surfaceContainerHigh` backing), title, optional grey subtitle. Variants: shape (artist circle), centred text, title lines, `overlay` for selection marks. Press: `meloPress` (art shrinks). Click and long click, role Button. | `MeloShelfCard.kt` |
| `MeloGroupedList` | Inset grouped list: one rounded surface, hairline between rows starting at the text inset, children flat. Custom `SubcomposeLayout`. | `MeloSurfaces.kt:46-74` |
| `MeloBottomSheet` | Wraps `ModalBottomSheet`, `skipPartiallyExpanded = true` (a partial stop crashes, comment :173). Glass or solid. Grabber 36x5dp. | `MeloSurfaces.kt:170-235` |
| `MeloPageScaffold`, `MeloLargeTopBar` | Page frame with colour background; top bar scrolls away with content and a soft fade under the status bar. Large title collapses into a small one on a see-through bar with a hairline that fades in with `collapsedFraction`. | `MeloSurfaces.kt:125-146`, `MeloTopBar.kt:40-79` |
| `MeloScrubber` | Thin pill, no thumb, swells 5 to 11dp under a finger. Seek on touch anywhere, drag follows, commit on lift. Three styles: plain, Glow, Wave. AutoMix: feathered "transition window" marker and whole-bar pulse. RTL mirrored. Semantics: progress range and `setProgress`. | `MeloScrubber.kt` |
| `MixPulse` | One beat clock (phase locked to the blend's tempo) shared by bar and "Mixing" label; opacity = raised cosine squared. | `MixPulse.kt` |
| Mini player | 56dp card: 40dp art, marquee title over artist, previous / play-pause / next glyphs (40dp slots, ripple + press sink). States: connecting, preparing, buffering ring, cover mix (old cover under new one reveals with a pattern). Progress line along the foot, plain 2.5dp or glow. | `UnifiedPlayerSheetShared.kt`, `MiniPlayerProgress.kt` |
| Nav bar | Floating glass capsule of tabs (80dp, 64dp compact, icons only in landscape split). One shared selection pill glides between tabs (lens in Glass style). Folds to a circle the size of the mini player when the player is up. | `PlayerInternalNavigationBar.kt` |
| Queue sheet | Header (grabber, "Next up", count, source chip, refresh), list with sections "Queued" and "Next from <source>", reorder handle, swipe to remove, undo bar, glass toolbar (shuffle, repeat, timer, more) and a "more" menu (locate, clear). | `QueueBottomSheet.kt` |
| `SongInfoBottomSheet` / `EntityOptionsSheet` | Header (72dp art, title 2 lines, artist), row of Play / Like / Share whose widths squeeze when one is pressed, Add to queue / Play next, download, add to playlist, radio, pin, info rows in a grouped list. | `SongInfoBottomSheet.kt` |
| `TimerOptionsBottomSheet` | Grouped rows (52dp min), check on the active one, "after N songs" row with minus and plus, custom page with big readout and slider, "Turn off" in error colour. Subtitle states which timer is running. | `TimerOptionsBottomSheet.kt` |
| `TrackSwipeBox` | Row swipe with configurable action per direction (queue, next, like, remove). Reveal tinted `tertiaryContainer` (error for remove), icon pops at threshold. | `TrackSwipe.kt` |
| `ToggleSegmentButton` | Four overloads (icon id, vector, text, text and icon). Background colour tween and corner spring when active. Disabled 38 %. | `ToggleSegmentButton.kt` |
| `TrackDownloadIndicator` | 18dp: check (downloaded), error icon, progress ring (paused or percent), spinner (queued). Labels include the title and percent. | `TrackDownloadIndicator.kt` |
| `SmartImage`, `OptimizedAlbumArt` | Coil images with placeholder icon on `surfaceContainerHigh`, crossfade, size caps (list 96/128, default 300, cap 2048). | `SmartImage.kt`, `OptimizedAlbumArt.kt` |
| `ShimmerBox` | Skeleton gradient sweep 1400 ms, static under reduced motion. | `ShimmerBox.kt` |
| Dialogs | Import playlist (file or link, busy bar, error text), delete playlist (error container button), save and rename preset, Spotify, local and YouTube playlist editors (name, cover picker, public switch). All use `MeloAlertDialog` and `MeloButton` (Medium; Text style for Cancel). | `PlaylistTransferDialogs.kt`, `SavePresetDialog.kt`, `SpotifyPlaylistEditor.kt` |
| `ReorderPresetsSheet` | Full-screen dialog: tonal close button, red-tinted reset button, FAB "Done", drag handle, eye toggle, gradient fade under list. | `ReorderPresetsSheet.kt` |
| Full player | Top bar (collapse, cast, queue, more), cover (carousel or full-bleed), credits + add + lyrics chips, lyric strip, scrubber with times and quality badge or "Mixing", transport, toggle row (shuffle, repeat, favourite), audio caption. | `player/*` |
| `MixViewPopup` | Card over dimmed player: outgoing header, two waveform decks with frame, faders, playhead, bar-length chip, incoming header; skeleton while analysing. | `player/MixViewPopup.kt` |
| Onboarding | Dimmed scrim, hole cut with a pulsing ring over the control a step points at, card with step count, primary pill button (50dp), quiet text button (44dp min). | `onboarding/OnboardingHost.kt` |
| Carousel | Own copy of Material 3 multi-browse carousel with real rounded clip: NO_PEEK, ONE_PEEK (large item 80 % of width), TWO_PEEK (60 % focused, 45 % neighbours). | `RoundedParallaxCarousell.kt` |
| `WavyArcSlider` | 270 degree arc (start 135), wavy active part, thumb 16dp scaling 1.2x, tick haptic per integer. Phase animation was removed, so the wave is static. | `WavyArcSlider.kt` |

## 3. Motion

### Springs and tweens (value, file:line)
- Player sheet open and close: spring, damping ratio 1 (critically damped), stiffness 195, carries finger velocity; `snap` under reduced motion (`UnifiedPlayerSheetV2.kt:222-227`). Overlay animations use `ANIMATION_DURATION_MS = 255` (`UnifiedPlayerSheetShared.kt:77`).
- Mini card fades out by 20 % expansion (`UnifiedPlayerSheetLayers.kt:104`); full player alpha and slide come from `FullPlayerVisualState`; full player depth scale `lerp(1, 0.972, openFraction)` while the queue opens (:163). The mini glass is held away until the player fill is opaque: fill starts at 6 % open and ends at 12 % (light) or 20 % (dark) (`UnifiedPlayerSheetV2.kt:508-509`).
- Dock flight: the cover narrows to a square, scales and lands on the mini cover at 6 % open; corner goes from the resting corner (18dp, 0dp full-bleed) to 8dp (`player/DockFlight.kt:42-83`).
- Lyrics morph: 420 ms `FastOutSlowInEasing`, one progress value drives cover, title and artist copies (`player/LyricsMorph.kt:55`, `FullPlayerContent.kt:261-266`). Credits cross-fade 300 ms on song change (`FullPlayerMetadata.kt:358`).
- Cover mix on skip: tween linear for `CoverMixTiming.DURATION_MS` (mini player, `UnifiedPlayerSheetShared.kt:125`); player cover and backdrop: backdrop cross-fade 900 ms ease (`PlayerArtworkBackdrop.kt:93`), ink 900 ms (`PlayerInk.kt:33`).
- Pause squish: cover scales to 0.95 in 260 ms ease (`FullPlayerContent.kt:1015-1018`), not for full-bleed.
- Orientation change: content alpha 0 to 1 in 380 ms ease (`FullPlayerContent.kt:838-841`); top bar slides and fades 350 ms in, 220 ms out.
- Delayed content gate (loading tweaks): content fade in 260 ms, out 140 ms; placeholder 360 / 140 ms (`FullPlayerPlaceholders.kt:164-181`).
- Queue rows: normal `animateItem` fade in 140 ms, fade out 120 ms, placement 180 ms; while reordering spring no-bounce, stiffness medium-low; picked row scales 1.01 with the same spring (`QueueBottomSheet.kt:821-843`). Predictive back: scale `1 - 0.1p`, translate 80dp, top corner 28 to 48dp, pivot bottom centre (:693-706). Undo bar slide and fade (:1085-1086). Scroll to current: jump beyond 20 rows, animate otherwise.
- Queue swipe reveal: colour 150 ms, icon alpha and scale 120 ms; pill reveals 56dp then grows (`QueueBottomSheet.kt:1936-1953`).
- Track swipe: threshold 96dp; icon scale 0.85 to 1.15 with `DampingRatioMediumBouncy`; row returns with `DampingRatioLowBouncy` and `StiffnessMediumLow` (`TrackSwipe.kt:102,107,148`).
- Scrubber: swell uses `MeloMotion.press()`; fill glides on frame clock over 90 % of the last report interval (cap 250 ms) and snaps above a 10 % jump (`MeloScrubber.kt:166-189`). Glow flare 160 / 700 / 420 ms, held 220, lit 700, breath 0.82 and back in 1600 ms; wave swell 600 ms; AutoMix window fade 500 ms (:318-338, 577). Hidden under a finger so it does not look like a drag target.
- Pulse: cover 700 ms, depth fade 900 ms, rest opacity 10 %, phase pull 6 % per frame, breath period 1.8 s without a tempo (`MixPulse.kt:140-152`).
- Nav pill drag: threshold 0.35 of a tab; rubber band 0.25 past the ends (`PlayerInternalNavigationBar.kt:303,318-321`); search double-tap window 350 ms, navigation then 160 ms delay.
- Song info buttons: press spring damping 0.8, stiffness 300; neighbours give up width (play 0.5 +0.08, others minus). Every action waits 180 ms with the pressed look before it runs (`SongInfoBottomSheet.kt:546,611-621`).
- Toggle buttons: colour 250 ms, corner spring low stiffness (`ToggleSegmentButton.kt:215,220`). Favourite button corner 300 ms (`SongInfoBottomSheet.kt:574`).
- Mix view popup: scrim 200 ms, card fade 180 ms + scale 0.92 to 1 in 220 ms, exit 150 ms to 0.95; skeleton sweep 1400 ms linear; waveform colours cross-fade 900 ms (`MixViewPopup.kt:172,194-195,271,629`).
- Onboarding: appear 320 ms; card swap fade 240 ms (60 ms delay) + scale 0.94 to 1 in 280 ms, exit fade 140 ms; scrim 260 ms; ring pulse 900 ms reverse, alpha 0.45 to 1; first card waits 700 ms; anchor lookup polls every 120 ms (`OnboardingHost.kt:106-109,186-192,240`).
- Sheets for presets: slide `it/6` + fade 220 / 200 ms (`ReorderPresetsSheet.kt:173-174`).
- Shimmer: 1400 ms with 200 ms delay (`ShimmerBox.kt:44`).

### Haptics
- Rhythm class `rememberHaptics()` (`presentation.utils.Haptic`): `SkipPrevious`, `SkipNext`, `Pause`, `Resume`, `Expand` (mini player and full-player transport, sheet expand).
- Platform constants: queue reorder start/stop `GESTURE_START` / `GESTURE_END` via `performAppCompatHapticFeedback`, which honours an app-wide haptics setting (`LocalAppHapticsConfig`) (`QueueBottomSheet.kt:890-902`). Scrubber `TextHandleMove` every 1/20 of the bar (`FullPlayerProgress.kt:360-363`). Nav drag `SegmentFrequentTick`, unfold `ContextClick`. Track swipe armed `LongPress`; queue menu buttons `TextHandleMove`; sheet reaches top edge `LongPress`. Wavy arc `TextHandleMove` per integer.
- Inconsistency: some use the app haptics switch, some call `LocalHapticFeedback` directly (queue menu, scrubber, track swipe, nav bar), so the "haptics off" setting may not cover them. Worth checking in the reuse.

## 4. Gestures and interaction

- Mini player: tap or vertical drag to open; horizontal swipe changes track or dismisses, controlled by `miniPlayerSwipe` (off, tracks, dismiss) with threshold 40 % of screen width and a gesture handler (`UnifiedPlayerSheetV2.kt:192,404-416,688-692`). Tapping the background of the open player closes it if the setting is on.
- Full player: drag up anywhere except the bottom exclusion zone (max of 20dp and nav inset + 8dp) opens the queue; activation 4dp, quick flick velocity 520 px/s (`FullPlayerContent.kt:663-717`).
- Queue: drag the header or the toolbar to move the sheet; drag the list down from the top to pull the sheet; pulling back up cancels (`QueueBottomSheet.kt:577-682`). Reordering is on a handle only; swipe left to remove only for rows after the current song (`canReorder = index > currentSongDisplayIndex`). Title tap scrolls to the current song.
- Scrubber: touch down seeks at once; a hidden vertical-drag detector around the bar stops the sheet's collapse gesture stealing the touch (`FullPlayerProgress.kt:290-295`).
- Nav bar: drag along the bar carries the pill and ticks; a tap on Home when already there triggers a reselect (scroll to top), Search double-tap focuses search; tapping a folded circle unfolds.
- Row swipes: set in Settings (`LocalTrackSwipe`); a direction without an action is left to the pager.
- Song options: long-press menus open `MusicOptionsHost` (track, album, artist, playlist variants).
- Predictive back: queue (Android 14+ `PredictiveBackHandler`, else `BackHandler`) and the player sheet.
- Onboarding: Back steps back and never exits; Skip is explicit (`OnboardingHost.kt:169-170`).
- Pull to refresh: not in this chunk (the pull indicator is `MeloMark`).

## 5. Layout and navigation

- Shell: floating glass nav capsule over content, mini player card docked above it, full player grows from the card (sheet with `translationY` and fill). The tab bar hides as the player opens; the sheet anchor moves several times and the code carries the running animation to the new anchor (`UnifiedPlayerSheetV2.kt:300-311`).
- Nav styles: DEFAULT (floating capsule, max width `FloatingBarMaxWidth`) and FULL_WIDTH (adds the system inset); compact mode drops labels (64dp). Landscape: icons only, 64dp per tab (`SplitTabWidth`), the mini player sits beside the bar (`split`).
- Mini and nav edges line up: `NavBarSideInset = Space3 + 8dp`; the folded circle is `MiniPlayerHeight` wide plus an 8dp gap.
- Full player portrait: top bar, cover (card with 24dp side padding, or full-bleed square under the status bar with a 40dp strip), a "deck" block (credits, lyric strip, scrubber, transport) at its natural height. A tall screen hands spare height first to the gaps around the transport (max 48dp), then splits it above the cover and under the title (`FullPlayerContent.kt:1181-1249`). Full-bleed only on screens up to aspect 0.62 (width over height). Landscape: two halves, cover buttons float on the cover's top corners.
- Pages: `MeloPageScaffold` and `MeloLargeTopBar` give every pushed page the same frame (colour background shows through, status-bar fade).
- Insets: bottom sheets use `safeDrawing` bottom; the glass version reaches behind the gesture bar and pads inside (`MeloSurfaces.kt:190-206`). `sanitizeNavigationBarBottomInset` caps the nav inset at 96dp because some floating-window modes report almost the whole window (`PlayerInternalNavigationBar.kt:102-107`). Queue header adds the status-bar inset plus 10dp. Full-screen dialogs set `decorFitsSystemWindows = false`.

## 6. Accessibility

- Good: scrubber exposes `progressBarRangeInfo` and `setProgress` with a configurable step (default 0.01) so TalkBack can adjust it (`MeloScrubber.kt:196-205`); carousel has `Role.Carousel`; heading semantics on large titles (`MeloTopBar.kt:55`); download indicator labels include track title and state; player sheet has a description with the title (`melo_player_description`); nav items carry labels; icon buttons use `stringResource` descriptions in most places; sleep timer steps have labels; decorative icons use `null`.
- Reduced motion (`LocalReducedMotion`, `rememberReducedMotion`) is honoured by: scrubber styles, MixPulse, sheet animation (snap), queue list animations and scale, SmartImage crossfade, ShimmerBox, backdrop cross-fade, cover-mix reveal.
- Gaps: not honoured by onboarding ring pulse, TrackSwipe icon bounce, `OptimizedAlbumArt` crossfade (350 ms, `OptimizedAlbumArt.kt:106`), marquee, dock flight, lyrics morph, press springs.
- Touch targets under 48dp: mini glyph slots 40dp (`UnifiedPlayerSheetShared.kt:259`), player top buttons 42dp, queue drag handle 40dp (`QueueBottomSheet.kt:905`), more-options button 36dp (:2098), step buttons use default `IconButton` (48dp), scrubber touch height 32dp (:627), queue row remove 40dp. The nav capsule tabs fill the bar, so they are fine.
- Hard-coded English in descriptions (not localised): see the Melo file, finding 4 (`Album art of`, `Cover of`, `Shuffle`, `Repeat`, `Favorite`, `Playback position`, mini player loading lines).
- Contrast: the player uses white-ish ink on a darkened artwork backdrop whose scrim follows the cover's average luminance (`0.22 + 0.38 * lum` and so on, `PlayerArtworkBackdrop.kt:108-113`); chrome buttons add a veil over a pale full-bleed cover. The mix view is its own fixed dark theme. The onboarding primary button picks black or white ink by `primary.luminance() > 0.5` (`OnboardingHost.kt:380`).
- Font scaling: most text uses theme styles (scales), but several fixed `lineHeight` values (21sp, 22sp, 25sp, 16sp) and fixed `dp` heights (70dp credits block, 66-86dp toggle row, 182dp controls, 288dp mix deck) can clip at large font sizes.

## 7. Quality notes

### Worth copying
1. **One beat clock** (`MixPulse`) driving both bar and label; read only in draw so playback never recomposes. Same pattern for the scrubber: the playhead is a `State` read in the canvas, with a frame-clock glide.
2. **Scrubber** as a component: thumbless, swells under the finger, RTL aware, accessible, three optional styles, window marker feathered with a smoothstep so there is no visible edge.
3. **Shared pill and morphs**: nav pill that lifts into a lens while moving; lyrics morph that moves real copies of cover, title and artist by progress; dock flight of the cover to the mini cover. These are position-driven (progress 0..1) rather than separately timed, so they stay in sync with the finger.
4. **Press and gesture discipline**: critically damped sheet spring carrying velocity; hidden vertical drag detector under sliders; bottom-edge exclusion so system gestures win; queue sheet drag from the list with nested scroll.
5. **Graceful degradation**: glass over recorded pages, lightweight glass inside pages, solid fallback; clear-glass only if supported; reduced motion snaps rather than skips.
6. **Backdrop from artwork**: 8x8 colour grid to 48px, three box blurs, cached, drawn scaled, with scrim computed from luminance: no live blur (`PlayerArtworkBackdrop.kt:45-48,143-205`). Cheap and reusable for Tracker or Streaming cover pages.
7. **Grouped list** (`MeloGroupedList`) and `meloPanel`: one surface, hairlines at the text inset, nested rows flat; easy way to make settings screens consistent.
8. **Empty, loading and error states**: skeletons that read as "work in progress" (mix view), placeholders for every image, a shimmer that stops under reduced motion.

### Inconsistent, hard-coded or likely problems
- `BottomToggleRow` exists twice: public `player/BottomToggleRow.kt` (hard-coded English descriptions, radii 60dp, 8dp gaps) and a private one in `player/FullPlayerTransport.kt:245` (6dp gaps, glass-aware, localised). The public one looks dead; the two differ in look.
- Every action in `SongInfoBottomSheet` waits 180 ms before running (`:611-621` and similar): a deliberate "show the press" but it adds latency to Play, Like, Share and queue actions. Consider 60-100 ms or starting the action at once and the visual in parallel.
- Haptics are mixed (see section 3): some paths use the app switch, some do not.
- `OptimizedAlbumArt` crossfades 350 ms and ignores reduced motion, while `SmartImage` caps at 180 ms and respects it (`SmartImage.kt:76`). Two image components with different rules.
- Corner radii are a mixture of tokens and literals (26, 18, 14, 20, 60, 32); smooth corners only in some places (queue, toggles), plain `RoundedCornerShape` in others (queue list in motion switches to the plain one on purpose, `QueueBottomSheet.kt:552-567`).
- `UnifiedPlayerSheetV2`: `isCastConnecting = false` is hard-coded (`:205`), and `castSheetOpenFraction = 0f` (`:451`), so the connecting state in the mini player is dead code for now.
- `onOpenCustomTimePicker` is wired to a `Log.d` no-op (`UnifiedPlayerOverlaysLayer.kt:323-325`) and is unused by the timer sheet.
- Some static visuals look like leftovers: `WavyArcSlider` has the phase removed ("per user request"); `RoundedParallaxCarousell.kt` has commented-out clip variants; `OptimizedAlbumArt.kt:266-346` is a block of commented code.
- Performance workarounds sit in UI code (prewarm the full player at alpha 0, `UnifiedPlayerPrewarmLayer`; "lightweight" queue shape while scrolling). Fine, but a rewrite for another app should not copy them blindly.
- Many composables take 30+ parameters (`QueueBottomSheet`, `UnifiedPlayerMiniAndFullLayers`, `FullPlayerContent`), which makes reuse by another app costly. Treat them as references, not libraries.
- Strings: the mini player's "Connecting to device…", "Preparing playback…", "Loading audio…" and `contentDescription`s listed in the Melo file are not localised.
- The dock toggle row heights (66-86dp), controls block (182dp) and deck (70dp min) are fixed; on small or large-font devices they may crowd; the full-bleed layout measures the deck's natural height to avoid this, but the card layout relies on `SpaceAround`.
