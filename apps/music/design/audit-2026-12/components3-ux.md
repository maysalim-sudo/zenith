# components3: UI/UX notes (Zenith design study)

Scope: player-sheet machinery, queue sheet, nav, haptics, a few shared components, view-models. All paths are under `app/src/main/java/in/melo/presentation/`. Many tokens are referenced here by name (`MeloLayout.*`, `MeloMotion.*`, `MeloAlpha.*`) but defined in `ui/theme/` (other chunk): read those for the actual numbers. Values below are the ones literally present in this chunk.

## 1. Design tokens seen in this chunk

### Colour
- Fallback mesh colours (when art has no usable palette): `0xFF3A1C71`, `0xFFD76D77`, `0xFF2B5876`, `0xFFFFAF7B` (`components/player/PlayerMeshBackdrop.kt:60-65`).
- Mesh tuning: saturation x1.35 (cap 1.0), lightness clamped 0.28-0.58 (`:303-307`). Base fill is the first colour at lightness 0.12 (`:310-314`). Scrim over the mesh: vertical gradient black 0.14 to 0.42 alpha (`:153`).
- Progress-bar accents: bright accent from the most colourful swatch; light = sat x0.75, L 0.80; accent L clamp 0.56-0.66; dark L 0.36; grey covers (sat below 0.08) stay grey (`:166-184`). Accent pick ignores swatches under L 0.16, halves the score above L 0.80 (`:212-236`).
- App theme source: `SheetThemeState.kt:39-46` takes the album `ColorScheme` (all 34 fields lerped, `:221-259`) or the system scheme. Player area fill is `miniPlayerScheme.primaryContainer` (`:160`).
- Fixed colours worth noting: scrim `Color.Black` 0.45 behind the equaliser on art (`subcomps/EnhancedSongListItem.kt:324`), queue scrim up to 0.45 alpha (`scoped/SheetOverlayState.kt:109`), seek-bar inactive track = accent at 0.2 (`subcomps/PlayerSeekBar.kt:134`).
- Glass wash on dialogs: label colour at 0.08 (dark) / 0.06 (light) (`subcomps/FetchLyricsDialog.kt:73`). Round badge tint 0.16 (`:141`), synced pill 0.16, synced icon circle 0.18 (`:317,346`).
- Text alpha ladder in the quality badge: 0.45 (plain), 0.55 base/0.7 icon (shine) (`player/QualityBadge.kt:204,214,230`).

### Type
- Only theme styles are used (no raw font families in this chunk). Used: `labelSmall`, `labelMedium` (+1sp for the badge, `QualityBadge.kt:174-176`), `labelLarge`, `bodySmall/Medium/Large`, `titleSmall/Medium/Large`, `bodyLargeEmphasized` (section headings in the lyrics sheet, `LyricsMoreBottomSheet.kt:145`).
- Weights: song title Normal, playing title SemiBold (`EnhancedSongListItem.kt:376,384`); tab label SemiBold selected / Medium otherwise (`scoped/CustomNavigationBarItem.kt:95`); dialog titles SemiBold; synced badge Bold.
- Auto-fit text: `subcomps/AutoSizingText.kt` binary-searches 15 steps between 8sp and 100sp, line height = 1.2 x size (`:41-46,112`).
- Tight-wrap text trims the empty space after the last line (`subcomps/TightWrapText.kt:98-106`).

### Spacing and size (literal values)
- Song row: art 50dp (38dp compact), row padding 8dp (6dp compact), row corner 12dp (10dp compact), selection border 1.5dp, selected scale 0.98, EQ icon 18x16dp, check icon 28dp (`EnhancedSongListItem.kt:112,132-133,167,171,328,358`).
- Dialog (lyrics fetch): padding h20/v24, badge 64dp with 32dp icon, result avatar 40dp with 20dp icon, gaps 8/10/12/16/20/24dp, result list max height 350dp (`FetchLyricsDialog.kt:99,139-144,280,313-323`).
- Library action row: height 42dp, outer corner 26dp, joined inner corner 8dp, icon 20dp, gaps 8dp, content padding h16 (`LibraryActionRow.kt:76,122-123,151,173`).
- Lyrics sheet: side padding 16dp, bottom 24dp + nav-bar inset, group gaps `MeloLayout.Space3`, row gaps `Space1`, alignment buttons 48dp high, playback toggle row 74dp high with 20dp side padding (`LyricsMoreBottomSheet.kt:126-129,280,548`).
- Tab bar item: label gap 2dp (`CustomNavigationBarItem.kt:100`), icon box `MeloLayout.IconDefault`, min height `MeloLayout.ControlSize`.
- Quality badge: icon 13dp, gap 4dp, padding h6/v4 (`QualityBadge.kt:142,206-210`).
- Icons: SF Symbols drawn on a 31-unit canvas, extra 0.9 stroke for "bold" weight, default size 24dp (`icons/MeloIcons.kt:344-363`).

### Corner radii (shapes)
- Joined-list pattern: first row 18dp top / 8dp bottom, middle rows 8dp, last row 8dp top / 24dp bottom (`LyricsMoreBottomSheet.kt:159,192,374-379,413-416,487-490,521-526`). Single card rows use `MeloLayout.CornerArtwork`/`PanelShape`.
- Segmented pair buttons: outer 26dp, inner 8dp, animated (`LibraryActionRow.kt:125-132,252-263`).
- Sheet corner: `dialPanelCorner` = max(pill*(1-f), 22dp*min(f/0.8,1)*(1 - last tenth)) so the sheet corner squares off at the end (`scoped/SheetVisualState.kt:43-46`). Hard-coded radii for the no-player state: 60dp, 32dp, 10dp (`:172,210-212`).
- Smooth ("squircle") corners at 60% smoothness, only when not dragging and not animating, and only if both radii are above 1dp (`scoped/SheetInteractionState.kt:81-85,162-186`).

### Elevation / shadow
- Seek bar capsule: `shadow(8.dp, CircleShape, clip=false)` (`PlayerSeekBar.kt:90-94`).
- Player sheet shadow follows the dynamic shape (`SheetInteractionState.kt:68-86`); elevation is computed in draw/`derivedStateOf` elsewhere.

### Blur / glass
- Player backdrop blur 64dp (API 31+; below that the radial falloff is relied on), scaled 1.3x and clipped so blur edges never show (`PlayerMeshBackdrop.kt:110,129-137`). A global "disable blur" setting exists (`PlayerViewModel.kt:225`).
- Dialog glass lives in `ui.glass` (`MeloDialogFrame`, `MeloMenuColors`): outside this chunk.

## 2. Components

| Component | Anatomy and states | Source |
|---|---|---|
| `PlayerMeshBackdrop` | 4 soft radial blobs (alpha 0.85 to 0), blurred, tinted by cover; drifts 8 s after a song change then stops, so a still player redraws nothing; colour crossfade 1.4 s | `PlayerMeshBackdrop.kt:107-155` |
| `PlaybackQualityBadge` | Between timestamps: Lossless / Hi-Res Lossless (shine) / Upgrading quality (pulse) / High (plain). Five states in an enum, 600 ms grace before it hides | `QualityBadge.kt:63,110-145` |
| `AudioStatsCaption` | The raw format line "FLAC . 44.1 kHz . 943 kbps", `labelSmall` at 0.45 alpha, tap opens the audio pipeline | `QualityBadge.kt:271-287` |
| `CustomNavigationBarItem` | Glyph over label, selected = colour + 1.08 scale, shared sliding pill drawn by the bar, role Tab, label hidden in compact mode (then contentDescription is used) | `CustomNavigationBarItem.kt:49-98` |
| `EnhancedSongListItem` | Art + title + (source badge, download indicator, artist . quality) + "more" button. States: normal, current (bars over art, heavier title, auto-scroll title), selected (border, tint, check or index number), loading (shimmer), compact | `EnhancedSongListItem.kt:105-445` |
| `PlayingEqIcon` | 3 bars; pause morphs bars to dots in 240 ms | `PlayingEqIcon.kt:31-128` |
| `PlayerSeekBar` | Capsule + `MeloScrubber`; holds the dragged position up to 5 s (or until within 4%) after release to avoid snap-back | `PlayerSeekBar.kt:61-85` |
| `FetchLyricsDialog` | Glass alert with five screens: Idle (prompt + "show options" switch + Search/Import/Cancel), Loading (spinner), PickResult (list, synced pill, LRCLIB credit), NotFound (editable title/artist), Error. Success closes it | `FetchLyricsDialog.kt:80-132` |
| `LyricsMoreBottomSheet` | Three groups (Lyrics actions, Appearance, Controls) plus the shuffle/repeat/favourite toggle row; confirm dialog for "reset imported lyrics" | `LyricsMoreBottomSheet.kt:68-559` |
| `LibraryActionRow` | Joined pills: primary (Shuffle or New) + tonal Import, then Search / Locate / Sort as joined icon buttons; Folders tab swaps to a breadcrumb area with a vertical slide | `LibraryActionRow.kt:79-348` |
| Mini-player dismiss / track swipe | See gestures below | `MiniPlayerDismissGestureHandler.kt` |
| Queue item swipe | Same tension model, plus "dismiss zone" flag the row can style | `QueueItemDismissGestureHandler.kt` |
| Lazy-list snapper | Local fork of Snapper for wheel-pickers; spring stiffness 400 | `snapping/LazyListSnapper.kt:46-51` |

## 3. Motion (exact values)

### Sheet and player
- Panel growth is not a uniform scale: width reaches full by 80% of the open fraction, depth (bottom edge) by 40%, both ease-out quadratic `1-(1-x)^2` (`SheetVisualState.kt:32-40`). Collapsed side padding fades out with the width curve (`:261,278`).
- Full-player content: held for the first 6% (mini row still visible), then fades in over the next 20% (`FullPlayerVisualState.kt:34-38`), sliding up from an initial offset; the backdrop is moved back up by the same amount so no second top edge shows (`:46-50`).
- Sheet open/close uses one `defaultAnimationSpec` for both translation and expansion fraction, with fling velocity carried in (`SheetMotionController.kt:29-67`). Collapse has no bounce and no squash (`SheetVerticalDragMath.kt:67-75`).
- Queue sheet spring is `MotionScheme.expressive().defaultSpatialSpec()` (`QueueSheetState.kt:50-51`).
- Mini player appears with tween 260 ms FastOutSlowIn, scale 0.985 to 1 (`SheetThemeState.kt:146-159`).
- Album colours: single spring `StiffnessMediumLow` interpolating the whole scheme (replaces 68 `animateColorAsState`) (`:195-207`). During a track change the previous album scheme is kept to avoid flashing to the system colours (`:95-111`).
- Progress accent colours tween 900 ms FastOutSlowIn (`PlayerMeshBackdrop.kt:178`).

### Song-change animations
- Backdrop colours 1.4 s tween and blobs drift 8 s (`PlayerMeshBackdrop.kt:116,126`); quality badge swap: new label slides in from half its width on the right and fades, old one leaves left, 350 ms (`QualityBadge.kt:98,129-133`).
- Mini player track swipe: leaves 160 ms FastOutSlowIn, track changes, card re-enters from the opposite side at 60% of the width using spring NoBouncy / MediumLow (`MiniPlayerDismissGestureHandler.kt:149-165`).
- Album-art prefetch of neighbours (radius 1) at 600x600 so a skip never waits for art (`PrefetchAlbumNeighbors.kt:64-114`).

### Loops and idle
- EQ bars: phase 3.6 s, wander 12 s, linear, integer speeds so the loop is seamless (`PlayingEqIcon.kt:41-42,80-82`).
- Quality shine: 3 s linear sweep, band 60% of the width, drawn with `SrcIn` in the draw pass (`QualityBadge.kt:233-262`). Upgrading pulse: alpha 1 to 0.4, 900 ms FastOutSlowIn reversing (`:101-102,187-193`).

### Lists, buttons, navigation
- Song row: highlight uses `MeloMotion.emphasisedSpec()`, selection `standardSpec()`, selection scale `pressSpec()` through one shared `Transition` (`EnhancedSongListItem.kt:146-165`).
- Tab icon: colour `MeloMotion.fast()`, scale `MeloMotion.bounce()` (`CustomNavigationBarItem.kt:67-75`). Press = `pressBounce` on the glyph only (`:88-89`).
- Library buttons: Import expands with spring MediumBouncy/Low, hides with NoBouncy/Medium (`LibraryActionRow.kt:187-201`); corners animate with `animateDpAsState`.
- Page transitions: easing `CubicBezier(0.2, 0, 0, 1)`; tab switch 220 ms, slide 24dp; detail 260 ms, slide in 48dp, outgoing page only 16dp (48/3); incoming fade 160 ms after 30 ms delay; outgoing fade 100 ms; direction follows tab order and layout direction (RTL aware); WebView pages (Google/Discord sign-in) cut with no animation to avoid flicker (`navigation/Transitions.kt:27-71`).
- Predictive back: sheet collapses along the back-gesture progress (`PlayerSheetPredictiveBackHandler.kt`), cancel returns with a tween of the sheet duration; lyrics view commits with half the duration (default 350 ms) (`LyricsPredictiveBackHandler.kt:26,47-52`). Below API 34 plain `BackHandler`.
- Reduced motion: page transitions off (`Transitions.kt:48,62`), mesh backdrop snaps (`PlayerMeshBackdrop.kt:116,125`). Source of truth: Android "Remove animations" via `ANIMATOR_DURATION_SCALE` observer (`utils/ReducedMotion.kt:25-39`).

### Performance-minded motion design (worth copying)
- Expansion fraction is read only in draw/layout lambdas or `derivedStateOf`, so a drag never recomposes the parent (`FullPlayerCompositionPolicy.kt:29-36`, `FullPlayerVisualState.kt:18-25`, `SheetVisualState.kt:51-59`).
- The full player is composed hidden after 650 ms, or once expansion passes 0.12, so the first expand is not janky; skipped on low-RAM devices (`FullPlayerCompositionPolicy.kt:43-75`, `PrewarmFullPlayerState.kt:26-36`). High-frequency updates only run when expanded, fully opaque and the queue is closed (`FullPlayerRuntimePolicy.kt:45-50`).

## 4. Haptics (`utils/MeloHaptics.kt`)
- Semantic API: `Haptic` enum of 11 meanings (Tick, Tap, Select, ToggleOn, ToggleOff, SkipNext, SkipPrevious, Resume, Pause, Expand, Slam) (`:38-74`). Screens never specify strength.
- Rhythms are 1-3 beats built from three primitives (Tick 8 ms/110, LowTick 10 ms/95, Click 14 ms/210), longest pattern under about 65 ms. Mirrored pairs: ToggleOn rises, ToggleOff falls; SkipNext accelerates, SkipPrevious reverses; Resume swells, Pause lands then releases (`:145-200`).
- Three device tiers: composed primitives (API 30+ if supported), amplitude waveform, plain on/off waveform (`:204-216,244-250`). Obeys the system "Touch feedback" switch and the in-app Haptics setting; uses `USAGE_TOUCH` on API 33+ (`:227-229,392-401`).
- `RhythmHapticFeedback` maps Compose feedback types onto these rhythms (`:109-133`).
- Used: seek bar steps every 5% (20 steps) with `TextHandleMove` (`PlayerSeekBar.kt:119-123`); mini-player snap with `LongPress` (`MiniPlayerDismissGestureHandler.kt:85`); queue row uses View constants `GESTURE_THRESHOLD_ACTIVATE/DEACTIVATE/GESTURE_END` (`QueueItemDismissGestureHandler.kt:103-130,155-159`); queue sheet fires once when it reaches the top edge (`QueueSheetRuntimeEffects.kt:43-51`).

## 5. Gestures and interaction

| Gesture | Values | Source |
|---|---|---|
| Sheet vertical drag | Overscroll allowed 20% of mini height each way; commit if drag over 5dp, else velocity over 150 px/s, else past 50% | `SheetVerticalDragMath.kt:30-65`, `SheetVerticalDragGestureHandler.kt:106-107` |
| Mini player horizontal swipe, dismiss mode | Tension zone: first 100dp moves the card at most 30dp; then haptic and spring (damping 0.8, Low) to the finger; then 1:1 with stiff spring; dismiss at 40% of screen width with 200 ms tween; "Undo" bar 4 s | `MiniPlayerDismissGestureHandler.kt:70-146`, `PlayerViewModel.kt:519-540` |
| Mini player swipe, track mode | Left = next, right = previous; commit at 25% width | `:148-165` |
| Queue item swipe | Left only; tension 60dp/20dp max; dismiss at 40% width; exit 180 ms; if the VM does not remove the row within 1 s the row springs back; undo bar 4 s | `QueueItemDismissGestureHandler.kt:38-47,88-98,161-181`, `PlayerViewModel.kt:494-510` |
| Queue sheet drag | Fast up under -520 px/s, fast down over 450 px/s; min travel 12dp (quick flick needs 35% of that); commit threshold 5% of hidden offset clamped 14-56dp | `QueueSheetController.kt:164-198`, `QueueSheetState.kt:67-79` |
| Song row | Tap plays, long-press selects (or opens the menu if none supplied), tap in selection mode toggles, swipe via `TrackSwipeBox` | `EnhancedSongListItem.kt:130,284-297,266-267` |
| Tap bar background | Optional "tap background closes player" setting | `PlayerViewModel.kt:208,219` |
| Pull to refresh | None in this chunk (cast panel refresh is button-driven, `CastController.kt:132-139`) | |

## 6. Layout and navigation
- One `NavHost`, start tab chosen in settings and applied on next launch (`navigation/AppNavigation.kt:48-69`). Tabs and order: Home, Search, Library, Podcasts, Explore (`MainRootRoutes.kt:21-22`); Podcasts tab becomes Audiobooks when podcasts are off (`AppNavigation.kt:79-84`).
- 20 routes (`Screen.kt:15-47`): home, explore, search, library, podcasts, podcast_detail, audiobooks, audiobook, settings, equalizer, history, google_sign_in, discord_login, convert, settings_category, playlist_detail, album_detail, artist_detail. IDs are URL-encoded.
- Navigation helpers refuse to navigate unless the current entry is at least STARTED, `launchSingleTop`, and top-level switches save/restore state (`NavControllerExtensions.kt:15-69`). Album/artist jumps from the player first snap the sheet closed, then replace any existing album/artist screen so the back stack does not pile up (`PlayerAlbumNavigationEffect.kt:29-39`, `NavControllerExtensions.kt:43-57`).
- The player sheet is a persistent overlay above the NavHost, not a destination. Nav bar styles (`DEFAULT`, `FULL_WIDTH`, hidden) change the mini player radius and side padding (`SheetVisualState.kt:164-176,242-244`). The sheet keeps itself mounted while the keyboard is open so the mini player does not flicker (`SheetOverlayState.kt:69-73`).
- Safe areas: bottom inset added to lyrics sheet (`LyricsMoreBottomSheet.kt:110,127`); IME tracked through `WindowInsets.ime` (`SheetOverlayState.kt:54-63`).

## 7. Accessibility
Good:
- Tab items carry `Role.Tab`, `selectable`, and a contentDescription when the label is hidden; glyph semantics cleared to avoid double reading (`CustomNavigationBarItem.kt:78-82,89`).
- "More options for <title>" and "Selected" descriptions come from string resources (`EnhancedSongListItem.kt:356,435`).
- Reduced motion handled centrally; haptics obey system switch.
- Sheet and lyrics support predictive back.
Problems:
- `PlayerSeekBar.kt:135` hard-codes the English label "Playback position" (not localised; the app ships six locales).
- Song row art uses `contentDescription = song.title` (`EnhancedSongListItem.kt:317`) while the title is also text next to it, so a screen reader likely says the title twice. Use null for decorative art.
- Song row tap is `pointerInput(detectTapGestures)` (`:284-297`), not `clickable`, so it exposes no click action or role to TalkBack. Likely a real accessibility bug.
- Quality badge and caption use `clickable` with `indication = null` and about 24dp height (labelMedium + 4dp padding twice) (`QualityBadge.kt:137-142,273-285`): no visual feedback and well under the 48dp target.
- Library icon buttons are 42dp (`LibraryActionRow.kt:76`), under 48dp unless `MeloTonalIconButton` pads (check in `components/`).
- `PlayingEqIcon` and the shine/pulse loops do not read `LocalReducedMotion` (only the mesh and nav do), so infinite animation runs even with "Remove animations".
- The Immersive-mode row in the lyrics sheet is not clickable as a row, only its switch is (`LyricsMoreBottomSheet.kt:459-493`), while sibling rows are (`:420,455,529`). Inconsistent target.
- Lyrics alignment is stored as the raw strings "left"/"center"/"right" (`:281,296,311`).

## 8. Quality: worth copying
1. A semantic haptics layer with mirrored patterns and device tiers (`MeloHaptics.kt`).
2. The "tension, then snap" swipe model: resists the first 60-100dp, haptic click, then free drag. It prevents accidental dismissal during scroll.
3. Whole-`ColorScheme` crossfade with one `Animatable` plus a fallback to the previous album scheme, so a skip never flashes (`SheetThemeState.kt:181-215`).
4. Draw-phase-only animation reads (graphicsLayer lambdas, `derivedStateOf` thresholds) for 60+ fps drags.
5. Mesh backdrop from cover palette with careful rules for monochrome covers, near-black, near-white (`PlayerMeshBackdrop.kt:194-300`). Cached and shared with the progress bar.
6. Joined-pill shapes with animated inner/outer corner radii (18/8/24 and 26/8) give grouped lists without dividers.
7. Quality badge state machine that waits 600 ms before hiding so an upgrade reads as one label replacing another (`QualityBadge.kt:94-123`).
8. Page transitions that cut for WebView pages, respect RTL, and mirror on back (`Transitions.kt`).
9. Undo bars with timers instead of confirmation dialogs (queue row, mini-player dismiss).

## 9. Quality: inconsistent, hard-coded or risky
- Magic numbers repeated instead of tokens: 18/8/24dp radii (`LyricsMoreBottomSheet.kt` x10), 26dp and 42dp (`LibraryActionRow.kt`), 60/32/10dp (`SheetVisualState.kt:172,210-212`), 22dp sheet corner (`:44`), 64/40dp badge sizes (`FetchLyricsDialog.kt`). Move to a shared scale when reusing the study.
- Loading placeholder art is a **circle** (`EnhancedSongListItem.kt:224-226`) but real art is a small rounded square (`:169`), so the shimmer-to-art swap changes shape. Also its text placeholders use `MeloLayout.ArtworkShape`.
- Two haptic paths: `HapticFeedback` (Compose) in the mini player and seek bar vs `View.performHapticFeedback` in the queue row (`AppHaptics.kt`), with an unused `intensityScale` (`:21-22`).
- `SearchOff` maps to the same magnifying-glass symbol as `Search` (`MeloIcons.kt:253-254`), so the "not found" badge looks like a plain search icon. Also identical duplicates: Close/Clear/ClearAll, MoreHoriz/MoreVert, Download/DownloadForOffline, Cancel/RemoveDone, Delete/DeleteSweep, Album/Library.
- Dead or leftover code: `if (false)` and `|| false` in `LibraryActionRow.kt:253,259,265,280`; commented-out time labels in `PlayerSeekBar.kt:101-108,137-144`; unused `screenHeight` in `LyricsMoreBottomSheet.kt:121`; the collapse path still launches a squash animation to a fixed 1.0 (`SheetVerticalDragGestureHandler.kt:125-136`); unused `TAG`, `SnapperLog` no-op.
- Spanish comments in `AutoSizingText.kt`, `PlayingEqIcon.kt`, `PlayerSeekBar.kt`, `LibraryActionRow.kt` (upstream author); fine, just note for documentation.
- `QueueItemDismissGestureHandler` starts a coroutine per drag delta (`:94,132`) and waits 1000 ms before springing back (`:171`): a slow remove leaves a row stranded off-screen for a second.
- Ten-digit-precision timing assumptions: seek reconcile uses wall-clock 5000 ms and 0.04 (`PlayerSeekBar.kt:80`), which on very long tracks (podcasts, audiobooks) means a 4% window of many minutes.
- Cast panel is local-files-only; a Spotify/YouTube track shows only a toast "local only" after connection (`CastController.kt:176-179`), i.e. the failure is shown after the user has already picked a device.
