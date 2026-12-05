# core: UI/UX facts (part B), the design-system core

Paths are under `/home/torinou/Desktop/zenith-music/app/src/main/java/in/melo/`. Notation: `file:line`. All values are exact as read. "Not in chunk" means the value lives in files this reader did not read (XML layouts, `presentation/`).

Grep counts (indicative, whole `app/src/main/java`): `MeloAlpha.` 79 uses; the colour-role extensions (`tertiaryLabel`, `controlFill`, `selectedFill`, `pressedFill`, `groupedBackground`) 69 uses; `MeloLayout.` 593 uses in `presentation/` against about 1,700 raw `dp` literals there. So the layout tokens are used but are far from exclusive.

---

## 1. Design tokens

### 1.1 Colour: the three Zenith themes (`ui/theme/ZenithPalette.kt:35-58`)

| Theme | accentDark | accentLight | background | surfaceLadder (low, mid, high, highest) | glow | glassBase |
|---|---|---|---|---|---|---|
| Zenith (default, teal) | #4FD1C5 | #0F766E | #07090A | #0E1314, #151C1D, #1F2829, #2B3537 | #2FB7AA | #0E1415 |
| Night Sky (violet) | #B9A6FF | #5B3FD1 | #0A0718 | #120D25, #1A1431, #251D40, #312851 | #7C5CFF | #130E28 |
| Solar (amber) | #FFB86B | #B45309 | #0D0A08 | #15110E, #1D1915, #29231D, #352E26 | #FF9F43 | #17120E |

- The theme follows the app icon choice (`Theme.kt:147-151`, `AppIcon.live(context)`); there is no separate theme setting.
- `LocalZenithPalette` (`ZenithPalette.kt:63`) feeds the glass base tint.
- App-icon marks: `data/AppIcon.kt:46-48` (Zenith mark dark #B2F0EA / #4FD1C5, light #0D9488 / #0F766E). Used by the update card badge glow.

### 1.2 Colour: Material schemes (`ui/theme/Theme.kt`)

Dark scheme `DarkColorScheme` (`Theme.kt:85-110`), the neutral iOS-style base before Zenith overrides:
- background #000000, surface #0D0D0F, surfaceVariant #1C1C1E, onSurfaceVariant #8E8E93.
- Container ladder: Lowest #000000, Low #141416, mid #1C1C1E, High #2C2C2E, Highest #3A3A3C. surfaceBright #2C2C2E, surfaceDim #0D0D0F, surfaceTint transparent.
- onSurface/onBackground #FAFAFA. outline #636366, outlineVariant #38383A.
- primary #FAFAFA (monochrome), onPrimary #111111. secondary #D1D1D6, tertiary #E5E5EA. error is also #FAFAFA/#3A3A3C container (errors are not red by design).
- inverseSurface #E5E5EA, inverseOnSurface #1C1C1E.

Light scheme `LightColorScheme` (`Theme.kt:112-137`): background/surface #FFFFFF, surfaceContainer #F2F2F7, High #E5E5EA, Highest #D1D1D6, Low #F7F7FA, onSurface #111111, onSurfaceVariant #6E6E73, outline #8E8E93, outlineVariant #D1D1D6, primary #111111. Error is #2C2C2E.

`zenithDarkScheme(p)` (`Theme.kt:175-189`) overrides: primary = accentDark, onPrimary = background, primaryContainer = ladder[2], inversePrimary = accentLight, background = p.background, surface/surfaceContainerLow/surfaceDim = ladder[0], surfaceVariant/surfaceContainer = ladder[1], surfaceContainerHigh/surfaceBright/secondaryContainer/tertiaryContainer/primaryContainer = ladder[2], surfaceContainerHighest/errorContainer = ladder[3], surfaceContainerLowest = background.
`zenithLightScheme(p)` (`Theme.kt:192-197`) only swaps the accent: primary = accentLight, onPrimary = white, onPrimaryContainer = accentLight, inversePrimary = accentDark. **Light mode keeps the neutral grey ladder; only the accent is themed.**

Status bar: transparent status and navigation bars, contrast enforcement off (`isStatusBarContrastEnforced = false`, `isNavigationBarContrastEnforced = false`), icon darkness chosen by luminance > 0.55 of the page colour (`Theme.kt:43-74`). Edge-to-edge is on (`MainActivity.kt:99`, `enableEdgeToEdge()`).

### 1.3 Colour roles, named by job (`ui/theme/MeloColors.kt:22-53`)

| Role | Value |
|---|---|
| label | onSurface |
| secondaryLabel | onSurfaceVariant |
| tertiaryLabel | onSurface at 0.32 |
| separator | outlineVariant |
| controlFill | onSurface at 0.10 |
| selectedFill | onSurface at 0.18 |
| pressedFill | onSurface at 0.08 |
| groupedBackground | surfaceContainerLowest |
| groupedSurface | surfaceContainer |
| artworkOutline | onSurface at 0.12 |

Opacity roles `MeloAlpha` (`MeloAlpha.kt:12-18`): Disabled 0.38, Tertiary 0.50, Scrim 0.60, Secondary 0.70, Divider 0.12.
Note: `tertiaryLabel` is 0.32, but `MeloAlpha.Tertiary` is 0.50. The two "tertiary" values disagree.

### 1.4 Colour: artwork-derived palette (`ui/theme/ArtworkPalette.kt`)

- `ArtworkPalette` (`:45-60`) has seven roles: background, elevated, accent, onAccent, onBackground, onBackgroundVariant, divider.
- Built in HCT (`:75-95`). Neutral if chroma < 8 (`:66`).
  - Dark: background tone 10, max chroma 18; elevated tone 20 / 16; onBackground tone 98 / 4; variant starts at tone 72 / 10; accent starts at 80 / 56.
  - Light: background 96 / 10; elevated 89 / 14; onBackground 10 / 6; variant 42; accent 40.
  - `readableOn` walks the tone in steps of 2 until contrast is at least **4.5:1** (`MIN_TEXT_CONTRAST`, `:63`, `:109-117`).
  - onAccent #111111 if accent luminance > 0.4, else white. divider = onBackground at 0.14.
- Page palette fades over `MeloMotion.emphasised` = 320 ms (`:168-178`). Artwork read before is tinted on the first frame (128-entry `LruCache`, 128x128 px read, `:126-139`). Unknown artwork starts in the neutral theme palette.
- Now-playing tint, one accent for the whole app (`:181-299`):
  - Palette swatches: 128 px, 24 colours, unfiltered (`ACCENT_SWATCH_COUNT`, `ACCENT_PALETTE_PX`).
  - Pick = HSL chroma x (0.5 penalty if lightness > 0.80) + 0.01, times sqrt(population). Lightness below 0.16 is never picked while anything else exists.
  - `accentOf`: saturation at least 0.55 (greys stay grey below 0.12), lightness clamped 0.62-0.78 dark, 0.30-0.44 light.
  - Crossfade 260 ms `tween` (`TINT_FADE_MS`), or `snap()` with reduced motion. While a new sleeve loads, the last song's colour holds.
- Seed extraction (`ColorRoles.kt`): downscale to 128 px, `QuantizerCelebi` 128 colours, score by proportion x 0.7 plus chroma weights (target chroma 48), max 4 colours, hue gap from 90 down to 15 degrees; an "accuracy" slider interpolates every constant toward an "accurate" set. Neutral artwork (>= 92 % neutral pixels) returns its average grey. Output schemes: TonalSpot, Vibrant, Expressive, FruitSalad, Monochrome, plus a forced-grayscale variant. These feed `ColorSchemePair`, used when the user picks album-art colours.

### 1.5 Typography (`ui/theme/Type.kt`)

Font: **SF Pro Display** bundled in 5 weights (Regular, Medium, SemiBold, Bold, Heavy mapped to ExtraBold), family `MeloSans` (`:24-30`). `includeFontPadding = false` on every style (`:47`). `DotMatrixFamily` = Doto variable (weight 700, `ROND` 100) for the dot-matrix display (`:33-38`). `GoogleSansRounded` and `MontserratFamily` are aliases of `MeloSans` (`:41-42`).

| Style | size / line | weight | letterSpacing | Job (`:50-65`) |
|---|---|---|---|---|
| displayLarge | 38 / 44 | Bold | -0.6 | |
| displayMedium, displaySmall | 34 / 41 | Bold | -0.4 | |
| headlineLarge | 34 / 41 | Bold | -0.4 | large page title (Home, Library, Search) |
| headlineMedium | 28 / 34 | Bold | -0.3 | page or sheet title |
| headlineSmall | 22 / 28 | Bold | -0.25 | section header |
| titleLarge | 20 / 25 | Bold | -0.2 | heading in a section or card |
| titleMedium | 17 / 22 | SemiBold | -0.2 | row or card title |
| titleSmall, labelLarge | 15 / 20 | SemiBold | -0.1 | emphasised small text, button labels |
| bodyLarge | 16 / 22 | Normal | -0.1 | running text |
| bodyMedium | 14 / 19 | Normal | 0 | row second line |
| bodySmall | 12 / 16 | Normal | 0 | captions |
| labelMedium | 13 / 18 | Medium | 0 | metadata |
| labelSmall | 11 / 13 | SemiBold | +0.1 | badges |

Off-scale sizes `MeloTextSize` (`:89-102`): Badge 11, BadgeLarge 11.5, Caption 12, CaptionLarge 12.5, Label 13, Body 14, Emphasis 15, BodyLarge 16, Title 17, Heading 20, LyricLine 30, Display 34. `ExpTitleTypography` (`:104-108`) maps titleMedium to headlineLarge for the expressive title.
Rule: big text is bold and tight, small text is neutral. Sizes are `sp`, so they follow system font scale.

### 1.6 Spacing and layout (`ui/theme/MeloLayout.kt`)

- 4dp ladder: Space1 4, Space2 8, Space3 12, Space4 16, Space5 20, Space6 24, Space8 32, Space12 48 (`:30-37`). No 28, 36, 40.
- PageGutter = BarGutter = 16 (`:40,46`). ItemGap 8, SectionGap 32, HeaderGap 8, LargeTitleTop 8 (`:49-58`).
- Corners (`:61-73`): Tiny 4, Small 6, Artwork 8, Control 10, Card 12, Row 14, Tile 16, Group 18, Panel 20, Dock 22, Popup 24, Menu 26, Sheet 28. Shapes: SmallArtwork 6, Artwork 8, Card 12, Panel 20, Sheet top-28 only, Pill 50 %, Artist circle (`:75-81`).
- Material `Shapes` (`Shape.kt:15-21`): extraSmall 8, small 12, medium 12, large 20, extraLarge 28. These do not match the MeloLayout ladder (small and medium are equal).
- Touch targets: ButtonLarge 56, ButtonMedium 48, ControlSize 48, ControlVisual 40 ("never smaller than ControlSize", `:83-87`).
- Artwork sizes: Tiny 40, Compact 48, List 56, Hero 64 (`:89-93`). RowMinHeight 72 (= ArtList + 2x Space2). RowArtGap 12. RowDividerInset = 16 + 56 + 12 = 84 (`:96-102`).
- ShelfCardWidth 150 (two whole cards plus the edge of a third); GridCardMinWidth 140; FloatingBarMaxWidth 440 (tablets centre the bars) (`:108-117`).
- Hairline 0.5dp (`:120`); `Modifier.artworkOutline` default width 1dp (`:133`) at 0.12 alpha.
- Icons: Small 16, Medium 20, Default 24, Large 32 (`:122-125`).

### 1.7 Elevation and shadow

- Menu and alert panel, when not frosted: `shadow(elevation = 24dp, ambient and spot black 0.30)` (`MeloPopups.kt:201-207`). Not drawn on frosted panels (it would show through).
- Glass default `Shadow`: radius 24dp, offset y = radius/6 = 4dp, black 0.10 (`backdrop/shadow/Shadow.kt:23-26`).
- Switch thumb shadow 1.5dp, slider thumb 2dp (`MeloControls.kt:217,310`).
- Selection pill shadow: radius 12dp, y 2dp, black 0.30 (`GlassSelectionPill.kt:598-602`). Segmented thumb at rest: radius 2dp, y 1dp, black 0.22 (`MeloSegmentedControl.kt:452-456`); lifted lens: radius 10dp, y 2dp, black 0.28 (`:464-468`).
- Clear glass (player buttons): radius 17dp, offset y 14dp, colour #13252F, alpha = 0.35 x 0.6 on light ground only (`ClearLiquidGlass.kt:49,70,119-126`).

### 1.8 Glass parameters (`ui/glass/MeloGlass.kt`)

Three user styles: GLASS, FROST, SOLID (`:48-54`). Options default (`:71-78`): transparency 0.9, blur 10 (max 32), saturation 0.9 (max 2), darkness 0.3, tint SONG. Tints: SONG (now-playing accent), WHITE, BLACK, BLUE #3D7BFF, PURPLE #9B5CFF, PINK #FF4F9A, ORANGE #FF8A3D, GREEN #34C77B (`:85-94`). Glass needs Android 12 (blur) and the lens needs Android 13 (AGSL); below that every surface draws Solid (`:119,201`).

- Recording scale `RESOLUTION_SCALE` = 0.33 (`:130`): the backdrop is captured at a third of the resolution and the blur radius is multiplied by the same factor.
- GLASS: `colorControls(saturation)`, then `blur(options.blur dp)`, then `lens(height 24dp, amount 24dp, depthEffect, chromaticAberration)` (`:136-211`), highlight `Highlight.Default`, shadow `Shadow.Default`.
- FROST: blur 24dp, fill = glassBase at 0.65 alpha dark / #F7F7F9 at 0.60 light, plus 0.15 when it carries text (`:213-218`). No highlight, no shadow.
- SOLID fallback: surfaceContainer, or ladder[1] / #F2F7F7 when the ground is known (`:171-173`), 0.5dp edge.
- Edge hairline `surfaceEdgeColor`: white 0.10 dark, black 0.08 light; width 0.5dp (`:134,141`). `GLASS_EDGE_COLOR` white 0.10.
- Fill maths (`glassFill`, `:227-245`): theme near-black is glassBase (fallback #121212) or #FAFAFA light. Density = (1 - transparency) / 0.4 (`REFERENCE_TRANSPARENCY` 0.6). Base alpha = 0.4 x density. Tint wash 0.28 x density, shade 0.85 x darkness x density (black, dark mode only). Where text sits on it, composited again over theme at 0.55 dark / 0.65 light.
- Tint saturation follows the saturation slider relative to 1.5 (`REFERENCE_SATURATION`, `:321`).
- Content colour on glass: white or #111111; selected-item pill white 0.14 dark / black 0.08 light; menu scrim black 0.32 dark / white 0.45 light (`:326-342`).
- Sheen `GlassSheen`: vertical white 0.22 at 0, 0.04 at 35 %, transparent at 100 % (`:345-349`).
- Highlight default: width 0.5dp, blur radius 0.25dp, white 0.5 alpha, `BlendMode.Plus`, 45 degrees, falloff 1 (`backdrop/highlight/Highlight.kt`, `HighlightStyle.kt:54-58`).
- Lens shader: circle-map refraction, optional 7-tap chromatic dispersion (`backdrop/internal/Shaders.kt:60-167`).
- `ClearLiquidGlass` (player buttons, Android 13): reference pill 60dp; refraction profile flat to q = 0.61 then a steep lip; fold band brightens x1.08 and saturates 1.3; rim width 0.7 x 1.3 units, glint exponent 1.35 (+0.1 dark), saturation 3.1 (-1.1 dark); caustic on light ground only; full-resolution capture (`ClearLiquidGlass.kt:40-265`).
- The glass is captured by `LocalAppBackdrop` (pages) and `LocalPopupBackdrop` (menus and alerts); popups can sample the pages from their own window (`MeloGlass.kt:108-116`).
- Quality: `LayerBackdropModifier.kt:66-87` records once and blits (upstream drew twice per frame); `Spares.kt` and `RuntimeShaderCache.kt` keep up to 12 compiled shaders (4 pre-made on a background thread) so the bottom bar changing form does not stall a frame.

### 1.9 Icon sizes
Only through `MeloLayout.Icon*` (16/20/24/32) in this chunk. The update card badge is 72dp with radius 20 (`UpdatePrompt.kt:234,347`). Widget icons are in XML (not in chunk).

---

## 2. Components

### 2.1 MeloSwitch (`MeloControls.kt:143-232`)
- Capsule 64 x 28dp, thumb 40 x 24dp, 2dp padding. Frosted: see-through track (white 0.16 dark / black 0.09 light, x glass density 0.55-1.3), sheen, rim white 0.16 dark / 0.55 light, 0.5dp.
- On = system green #30D158 dark / #34C759 light at 0.78 alpha x density, **not the accent**.
- Thumb: white at 0.84 dark / 0.90 light, `THUMB_SHEEN` (white 0.55, 0.08, black 0.06), rim white 0.7.
- Press: thumb stretches x1.18 from the edge it is leaving, turns clearer (alpha x0.55). Disabled: alpha 0.45.
- Semantics: `Role.Switch`; accepts and ignores Material's `colors` and `thumbContent`. Null `onCheckedChange` = read-out.
- Haptic on every flip: `ToggleOn` / `ToggleOff`, skipped on first composition. Min interactive size 48dp via `minimumInteractiveComponentSize`.
- RTL aware (`translationX` mirrored).

### 2.2 MeloSlider (`MeloControls.kt:246-350`)
- Wraps Material 3 `Slider`. Track 5dp, fill = accent up to the value, thumb capsule 34 x 22dp. Held: thumb x1.22, clarity 0.6. Disabled: fill alpha 0.38, thumb alpha 0.6.
- Haptic `SegmentFrequentTick` each time the value crosses a step, only while held.

### 2.3 PressDent (`MeloControls.kt:364-406`)
- Dome-lit button that sinks 6 % (scale 0.94) when pressed; light flips (top white 0.10 to black 0.26, foot black 0.10 to white 0.14). A tap too quick to see still sinks fully (90 ms in) before it springs out (damping 0.55, `StiffnessMediumLow`).

### 2.4 Selection pill and `GlassPillMotion` (`GlassSelectionPill.kt`)
Shared by the tab bar and the segmented control. Details in section 3.

### 2.5 MeloSegmentedControl (`MeloSegmentedControl.kt:105-370`)
- Track radius 10 (`CornerControl`), padding 4dp, gap 2dp, thumb corner 8dp. Labels: `labelMedium` 13/18. Each cell vertical padding 9dp.
- Label drawn twice (idle `onSurfaceVariant` and black 0.87 over the thumb) cross-faded by thumb coverage, so colour change is a redraw only.
- Disabled option alpha 0.38; a drag let go over a disabled option springs back.
- Lens (Glass style and Android 13): lifted thumb magnifies labels by x1.14, lens height 8dp, amount 10dp, with chromatic aberration. Thumb grows 6dp.
- Haptics: tap = `SegmentTick`; each option crossed while dragging = `SegmentFrequentTick`. Past either end the drag gives at 0.25x. Release threshold 0.35 of a step. `Role.Tab`, no ripple.

### 2.6 Menu popover `MeloMenuPopover` and `meloPopupPanel` (`MeloPopups.kt:196-335`)
- Hangs off its button, trailing edges aligned, grows from the button's centre. Width 220-280dp (`IntrinsicSize.Max`), shape radius 26, inner vertical padding 6dp. Margin 12dp, top 8dp below inset.
- Colours `MeloMenuColors` (`:113-131`): dark fill #1C1C1E, rim white 0.10, label white, secondary white 0.70, separator white 0.10, pressed white 0.10. Light fill #F6F6F7, rim black 0.06, label #1A1A1A, secondary #1A1A1A at 0.55, separator black 0.09, pressed black 0.07.
- Material tiers: over the recorded pages = the app's glass with the scrim laid in (`underlay`); otherwise system cross-window blur 14dp (menu) / 18dp (alert) with a 0.72 (dark) / 0.78 (light) slab and a top sheen (white 0.07 to transparent at 40 %); else opaque with a 24dp shadow.
- Tap between rows lands on the panel (`pointerInput(Unit) {}`), tap on the scrim dismisses.

### 2.6b `MeloAlertDialog` / `MeloDialogFrame` (`MeloPopups.kt:365-510`)
- Drop-in for Material `AlertDialog` (ignores shape, containerColor, tonalElevation). Centred title (17sp semibold, 22 line) and message (15sp, 20 line, secondary), width up to 320dp, shape radius 28, outer padding 24dp, content padding 20/22/20/18. Buttons side by side under a 0.5dp hairline, each cell at least 52dp tall with 4dp padding, vertical hairline between.
- `DialogProperties` honours `dismissOnBackPress`, `dismissOnClickOutside`, `securePolicy`.

### 2.7 Update card (`update/UpdatePrompt.kt`)
- Alert frame 360dp. Anatomy: glow badge (72dp icon, radius 20, 0.5dp rim accent 0.35, radial glow radius 1.25x, alpha 0.5, 0.18, 0), eyebrow (11sp bold, +1.4sp, uppercase, accent), title "Zenith Music <version>" 28/32 bold -0.4, subtitle 14sp secondary, notes list, action zone.
- Phases `Offer, Downloading, Ready, Failed, Notes`; the lower half cross-fades (`fadeIn(220ms, delay 60)` / `fadeOut(120ms)`, size transition without clip).
- States: Offer (primary "Update now" or "Release page" if no APK + caption; Later / Not today), Downloading (6dp progress track, spring stiffness 120, "x of y MB", percent, Cancel; stray taps outside are ignored while downloading), Ready (Install + caption), Failed (caption, Retry, Close / Release page), Notes after an upgrade (Continue).
- Release notes: parses a Markdown subset; headings uppercase 11sp bold +1.2; bullets with 6dp accent dot, 14.5sp / 21; paragraphs 13.5sp / 19; tables become stacked rows in a 14dp-radius box; fade edges of 28dp top and bottom (`DstIn` mask); a "Download" section is hidden.
- Small dialog states (checking, current, failed, unconfigured) use `MeloAlertDialog` with `MeloButtonStyle.Text`.

### 2.8 Lyrics `BubblesLine` (`utils/LyricsUtils.kt:566-649`)
- Instrumental-gap indicator: three dots (radius 4dp) in a 64 x 48dp canvas, drawn when the playback position is inside the gap. A 3.5 s linear loop; each dot moves on a sine of amplitude 8dp, morphs circle to music note (path-node lerp) in the first half of its phase, scales 1.0 to 1.4, colour at 0.7 alpha.
- Lyric parsers support LRC, enhanced word-by-word LRC, TTML and Kugou/Paxsenix; same-timestamp lines become translations.

### 2.9 Widgets, Quick Settings tile (`widget/`)
- Two providers (`MediaWidgetSquare`, 110dp default width; `MediaWidgetWide`, 250dp) share one layout logic. Wide layout when measured width >= 215dp (`WIDE_LAYOUT_MIN_DP`); compact otherwise. A third provider, the 4x1 capsule (`MediaWidgetPill`, default 250dp).
- Everything but the buttons is one pre-rendered bitmap (`MediaWidgetArt`): centre-cropped cover with a CPU blur that ramps in over a region 2x the transport band (4 levels, sigmas x band 0.035 / 0.070 / 0.110 / 0.155, fading in at 28 / 50 / 70 / 86 % with 26 % feather, 3-pass box blur), then a scrim (transparent, #40000000 at 45 %, #B8000000, over 1.2x band). Bitmaps are capped at 1,200px (square) and 1,600px (pill); LRU 8 MB.
- 4x1 pill body: cover blurred to a 64px working width (blur 10 % of width), scrim #40000000 to #70000000, corner radius height/2, alpha 210/255. Cover is a circle.
- Controls: Previous / Play-Pause / Next (+ Like star and Shuffle on the pill). Disabled controls alpha 90/255 (35 %). With nothing played, every button opens the app. Tapping elsewhere opens the full player.
- Placeholder cover gradient: #2E3446, #1B2130, #07090E (stops 0, 0.45, 1). This is a blue-grey, **not** Zenith colours.
- Quick Settings tile: ACTIVE when playing, subtitle = track title (Android 10+), follows the snapshot live while the panel is open.

### 2.10 Launch iris (`ui/launch/MeloLaunchIris.kt`)
- See Motion.

---

## 3. Motion

### 3.1 Tokens (`ui/theme/MeloMotion.kt`)
- Durations: Fast 150, Standard 220, Emphasised 320 ms.
- Easing: `CubicBezier(0.25, 0.1, 0.25, 1)` (iOS default).
- Springs: Press (damping 0.8, stiffness 900), Move (no-bounce, 500), Bounce (0.6, 420).
- All `fast()/standard()/emphasised()/press()/move()/bounce()` getters return `snap()` when `LocalReducedMotion` is on; `*Spec()` variants never do. `LocalReducedMotion` is set in `MeloTheme` from `observeReducedMotion()` (`Theme.kt:159-163`).
- Rule from the file: fades and colour use the three durations; anything a finger moves or that lands somewhere uses a spring.

### 3.2 Bespoke values (not from `MeloMotion`)
| Where | Motion |
|---|---|
| Switch (`MeloControls.kt:158-169`) | thumb spring d 0.78 / s 700; stretch spring 0.7 / 900 to x1.18; clarity spring 0.8 / 900 |
| Slider (`:265-270`) | swell spring 0.6 / 800 to x1.22; clarity spring 0.8 / 900 |
| PressDent (`:376,381`) | in: tween 90 ms; out: spring 0.55, `StiffnessMediumLow` |
| Tab glyph press `pressBounce` (`PressBounce.kt:76-79`) | push in to 0.66 in 170 ms `FastOutSlowInEasing`, then spring damping **0.3**, `StiffnessMediumLow` (visible overshoot). Waits for the push-in even on a very quick tap |
| Menu popover (`MeloPopups.kt:244-246`) | open: spring 0.74 / 520, scale 0.5 to 1, alpha ramps over the first 35 %, origin at button centre; close: tween 150 ms `FastOutLinearIn` |
| Alert (`:384`) | spring 0.8 / 600, scale 1.12 to 1 and alpha 0 to 1; scrim fades with the same progress |
| System blur behind popups | 14dp menu, 18dp alert, scaled by the progress (`PopupWindowEffects`) |
| Update card (`UpdatePrompt.kt:284,463`) | action zone fadeIn 220 (delay 60) / fadeOut 120; progress spring stiffness 120; notes fade edges default animateFloat |
| Lyric bubbles | 3,500 ms linear loop (`LyricsUtils.kt:582`) |

### 3.3 Selection pill physics (ported from liquid_glass_easy, `GlassSelectionPill.kt:89-486`)
Hand-integrated (semi-implicit Euler, 1/240 s substeps), one frame loop for everything:
- Travel spring: stiffness 280, damping 31.4. Lift springs: stiffness 250, damping 19.0 (width) / 22.1 (height), i.e. ratios about 0.6 and 0.7, so it overshoots. Material (glass) spring: stiffness 1000, damping 63.3 (critically damped, 4x as stiff).
- Lift is held for the whole journey and released at 92 % of the way (`HANDOVER_START`). Drag follows the finger with a 0.05 s time constant. Glass hand-off tau 0.09 s out, 0.05 s back. Sign easing tau 0.25 s.
- Squash from the pill's acceleration (position differentiated twice over a 0.3 s window): width x(1 + d), height x(1 - d); sensitivity 0.00007; clamp +/-12 %; response 0.18 s. A trip keeps one direction of deformation the whole way.
- Lifted size = rest + 9dp in height (`PILL_GROW_HEIGHT`); lens height 12dp, amount 14dp, magnify x1.2 while lifted; rim and shadow gone by 55 % of the hand-off (`rimOf`). When settled it drops to a plain flat pill (`isFlat`) at no cost.
- "Reduce animation": `reduceMotion` flag makes every move a snap with no lift.
- The segmented control uses the same class with lens 8dp / 10dp and magnify x1.14.

### 3.4 Launch (`MeloLaunchIris.kt`, `MainActivity.kt:57-93`)
- Android 12+: the system splash is held (first frame blocked) until `ANIMATION_MS` = 1,250 ms (mark draws in 1,070 ms plus a beat). The splash then opens as an iris from the logo centre: 700 ms (`EXIT_IRIS_MS`), `PathInterpolator(0.4, 0, 0.2, 1)`, soft edge 140dp, logo grows x1.25 and fades, 288dp logo box. With animations off: 160 ms fade. A rotation or restored activity skips the hold.
- Theme-coloured logo drawables per icon: `splash_logo_zenith` (rising), `splash_logo_lit_zenith` (last frame), and Night Sky / Solar versions (`:230-242`).
- Android 8-11: window background = palette background (`MainActivity.kt:59-65`).

### 3.5 Song-change and other motion owned elsewhere
No song-change animation, mini-player to full-player transition, shared-element transition or pull-to-refresh UI is in this chunk. Only the logic is: `MeloModel.refreshHome()` (`:1387-1391`) is what pull-to-refresh calls (library, recommendation dial, Home feed and the selected category). The artwork-to-tint crossfade is 260 ms (`rememberNowPlayingTint`) and the page palette fade is 320 ms (`rememberArtworkPalette`).

### 3.6 Haptics inventory (this chunk)
`ToggleOn` / `ToggleOff` (switch flips), `SegmentFrequentTick` (slider steps while held, segmented drag crossings), `SegmentTick` (segmented tap). Nothing else, and none is gated on a "haptics off" setting visible here.

---

## 4. Gestures and interaction
- Segmented control and tab bar pill: tap = travel; press and drag = pick the pill up, it follows the finger, release over an option snaps (threshold 0.35 of a step; rubber-band 0.25x past the ends).
- Slider: Material semantics (drag, keyboard, steps), custom thumb and haptic detents.
- Switch: tap or toggle on the whole row (read-out mode when `onCheckedChange` is null).
- Menu popover: tap outside dismisses, tap between rows is absorbed.
- Update card: modal; outside-tap blocked while downloading; back button dismisses (cancels the download).
- Widget: whole body opens the player; buttons act without opening the app; Like and Shuffle are routed to the live app, or open the player if the app is dead.
- Swipe actions on list rows are configured in `MainActivity.kt:141-153` (two slots, left and right, each one of add to queue / play next / like, otherwise none). The gesture itself is in `presentation/`.
- Share intents: `ACTION_VIEW` link and `ACTION_SEND` text are treated as a Spotify link (`MainActivity.kt:182-186`); `onNewIntent` re-runs it.

## 5. Layout and navigation (what this chunk shows)
- Single activity, `ComponentActivity`, edge-to-edge, `MeloMain(model, sharedLink)` inside nested providers (`MainActivity.kt:154-170`).
- Provider stack: `LocalShowScrollbar`, `LocalTrackQuality`, `LocalCompactLists`, `LocalSourceBadges`, `LocalTrackSwipe`, `LocalMeloSurface` (glass options), then `MeloTheme` outside them.
- Dark theme = setting light / dark / system.
- Bars float over the pages as glass or frost; when so, pages drop the dark fade under the bar (`pagesUnderGlass()`, `MeloGlass.kt:121-128`). FloatingBarMaxWidth 440; gutters equal PageGutter so edges line up with the content.
- A permission prompt for local media at the first launch only; notification permission once, when the first download starts (Android 13+).
- Popups use `WindowInsets.safeDrawing` and are windows of their own (`Dialog` with `decorFitsSystemWindows = false`).

## 6. Accessibility
- Semantics: `Role.Switch` (switch), `Role.Tab` (segmented control options, `selectable`), Material `Slider` semantics, widget toggle/like/shuffle have `contentDescription` strings (`R.string.widget_play`, `widget_pause`, `widget_like`, `widget_shuffle_on/off`, `player_remove_from_liked`). Widget previous/next descriptions are not set in Kotlin (check the layouts, not in chunk).
- Update card badge: `contentDescription = null` (decorative). Update dialog buttons are real `MeloButton`s.
- Touch targets: switch 48dp minimum (`minimumInteractiveComponentSize`), alert buttons at least 52dp, ControlSize 48. **Segmented options are about 36dp tall** (9dp + 18dp line + 9dp, inside a 4dp padded track; `MeloSegmentedControl.kt:327`), under the 48dp guideline.
- Contrast: artwork pages guarantee 4.5:1 for accent and secondary text by construction (`ArtworkPalette.kt:62-117`). Glass fill is raised where text is read off it (`carriesText`). Selected segmented label is black 0.87 on a white thumb. The status bar icon colour follows page luminance.
- Reduced motion: honoured by `MeloMotion.*()`, the tint crossfade and the pill (`reduceMotion`), the iris (160 ms fade). **Not honoured** by `MeloSwitch`, `MeloSlider`, `PressDent`, `pressBounce`, `meloMenuPopover`, `MeloDialogFrame`, `ProgressTrack`, the notes fade edges or `BubblesLine` (infinite loop), which call springs or tweens directly.
- Font scaling: type is in `sp`; `MeloLayout` sizes are `dp`, so rows with large system fonts have fixed 72dp minimum heights and 52dp alert button cells that can clip or grow.
- Locales: `uppercase(locales[0])` for eyebrows; RTL handled in switch, segmented control, pill. Hard-coded English messages exist (see core-melo.md A16).

## 7. Quality notes

### Worth copying into Zenith Tracker, Zenith Streaming and the website
1. **Token-first layout.** One `MeloLayout` object holds a 4dp ladder, corner ladder, targets, artwork sizes and the one hairline width, each with a one-line job. Port it as CSS custom properties.
2. **Colour by job, not by name.** `label / secondaryLabel / tertiaryLabel / separator / controlFill / selectedFill / pressedFill / grouped*` (`MeloColors.kt`) are easy to carry to the web as `--label-2` and so on.
3. **One palette object per theme.** `ZenithPalette` (accent dark / light, page, 4-step surface ladder, glow, glass base) is already close to a design-token JSON file that can be shared.
4. **Contrast guarantee for tinted pages.** HCT tones plus a 4.5:1 loop. Same recipe works with `culori` or `material-color-utilities` in JS.
5. **Three-duration plus three-spring motion vocabulary** with a single reduced-motion switch (`MeloMotion`).
6. **Glass as a material with a plain fallback chain** (Glass, Frost, Solid; capability checks; rim, sheen, shadow numbers). The CSS translation: `backdrop-filter: blur(...) saturate(...)`, a 0.5px inner border, a top sheen gradient.
7. **Selection pill physics** (lift, overshoot, squash from acceleration, glass hand-off) is the standout piece and fully parameterised; it can be redone with CSS springs or Framer Motion using the same stiffness and damping.
8. **Popup choreography:** scale from the anchor, alpha ramp over the first third, scrim and blur tied to one progress value.
9. **Widget approach:** render once as a bitmap keyed by artwork, push controls first, hold the last good cover on failure, cool-off after failed fetches.
10. **Update card:** one card with phases and a cross-faded action zone rather than a chain of dialogs.

### Inconsistent, hard-coded, or likely UX problems
| Where | Problem |
|---|---|
| `MeloPopups.kt:113-131` | Menu and alert colours are neutral iOS greys (dark #1C1C1E), not the themed ladder, so over a teal / violet / amber page the menus read grey. `frostFill()` in `meloLightGlass` is called without `themeBase` (`MeloGlass.kt:272`) so frost on in-page controls is also neutral. |
| `Theme.kt:192-197` | Light mode is only an accent swap; page, surfaces and greys stay neutral, so "light Zenith / Night Sky / Solar" are nearly the same. |
| `MeloLaunchIris.kt:214` | `SPLASH_BLACK` is #0B0B0B ("Melo's window black"), while the pages are #07090A, #0A0718, #0D0A08. A slight colour step when the iris opens. Android 8-11 background already uses the palette (`MainActivity.kt:63`). |
| `MediaWidgetArt.kt:334` | Widget placeholder gradient is a fixed blue-grey, not the theme. |
| `MeloAlpha.Tertiary` 0.50 vs `tertiaryLabel` 0.32; disabled is 0.38 (MeloAlpha, slider fill), 0.45 (switch), 0.6 (slider thumb), 0.35 (widgets, 90/255) | Four "disabled" opacities. |
| Hard-coded `dp` in glass files | Popups use 6/8/12/18/20/22/24/52dp, update card 14/20/22/28/32 etc. instead of `MeloLayout` tokens; `Shape.kt` Material radii (8/12/12/20/28) do not match `MeloLayout`. |
| `UpdatePrompt.kt` | Hard-coded `sp` sizes 11, 28, 14, 13, 14.5, 13.5, 12.5 bypass the type scale (14.5 and 13.5 exist nowhere else). |
| Segmented cells about 36dp | Below the 48dp touch-target rule that `MeloLayout.ControlSize` states. |
| Switch "on" is system green (#30D158 / #34C759) in all three themes | Probably intended iOS feel, but it ignores the accent: teal, violet, amber themes all get green switches. A Salim decision for the design phase. |
| Reduced motion gaps | See section 6. The switch, slider, pressBounce and popup springs ignore it. |
| `PressBounce.kt:76-79` | Damping 0.3 gives a large visible overshoot after a 0.66 push-in; the comment says deliberate. Check on a small icon in a dense bar. |
| `GlassSelectionPill` / `PillSquashModel` | Per-frame `ArrayList` + `removeAll` allocation in the frame loop (`:444-453`); fine while it runs only during a move. |
| Lyric bubbles | Infinite animation, no reduced-motion check, runs while visible (`LyricsUtils.kt:575-585`). |
| Brand colours unused | `Color.kt:13-31` (purple brand) is dead code. |
| Hard-coded English messages | `LyricsImportSecurity.messageFor`, several `MeloModel` errors (see core-melo.md A16) are untranslated and unstyled. |
| `MeloSwitch` ignores `colors`, `thumbContent` | Documented but a silent API trap for new screens. |
| Type-scale duplication | `displayMedium` and `displaySmall` and `headlineLarge` are all 34/41; `titleSmall` and `labelLarge` are identical. |
| SF Pro | Not redistributable (see core-melo.md A11). Every size above assumes its metrics (tight negative tracking on 34-17 sizes). Replacing the font means re-checking line heights. |

### Presentation-neutral facts to carry over
- Pages are blank behind glass bars: no dark fade is needed when glass is on (`pagesUnderGlass`).
- Everything that carries text over a see-through surface raises its fill instead of dropping contrast (`carriesText`).
- Never show a cover without its 1dp 0.12-alpha outline (`artworkOutline`).
- Touch target rule: visual 40dp inside a 48dp hit area.
