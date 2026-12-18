# screens chunk: UI/UX notes (facts from the 39 screen files)

Paths are relative to `app/src/main/java/in/melo/presentation/screens/` unless stated. Tokens that live in `ui/theme/` I read only by grep to resolve names (marked "theme file"). Typography sizes are in `ui/theme/Type.kt` (outside chunk, not read); screens almost always use `MaterialTheme.typography.*` roles.

## 1. Design tokens

### Spacing (theme file `ui/theme/MeloLayout.kt:30-37`)
Space1 4, Space2 8, Space3 12, Space4 16, Space5 20, Space6 24, Space8 32, Space12 48 dp. PageGutter = Space4 (16). SectionGap = Space8 (32) (`:52`). ItemGap = Space2.
Hard-coded values that bypass the scale (all dp): 6, 10, 14 (`HomeDialSettings.kt:87`), 15 (`ForYouCustomizeSheet.kt:238`), 28 (`HomeLoadingSkeleton.kt:29`, `ForYouCustomizeSheet.kt:193`), 38 + MiniPlayerHeight as list bottom padding (`AudiobooksScreen.kt:150`, `PodcastsScreen.kt:151`, `HomeScreen.kt:728`).

### Corner radii (theme file `MeloLayout.kt:61-81`)
Tiny 4, Small 6, Artwork 8, Control 10, Card 12, Row 14, Tile 16, Group 18, Panel 20, Dock 22, Popup 24, Menu 26, Sheet 28. Shapes: SmallArtworkShape 6, ArtworkShape 8, CardShape 12, PanelShape 20, SheetShape top 28, PillShape 50%, ArtistShape circle.
Used in screens: speed dial tile = Control 10 (`HomeSpeedDial.kt:140`); For You cards = CardShape (`ForYouShelf.kt:81`); settings group = CornerGroup 18 (`ForYouCustomizeSheet.kt:82`); app-icon preview = CornerTile 16 (`AppIconPicker.kt:52`) with ring on CornerPanel 20 (`:97`); song group rows use literal 16/4 dp with a 24 dp smooth-corner footer (`ArtistDetailScreen.kt:462-485`).

### Touch targets and icon sizes
ControlSize 48 dp minimum, ControlVisual 40 dp (theme file `MeloLayout.kt:83-87`). Icons: Small 16, Medium 20, Default 24, Large 32 (`:122-125`). Art sizes: Tiny 40, Compact 48, List 56, Hero 64 (`:90-93`). Hairline 0.5 dp (`:120`).
In screens: glass circle button 44 dp with 22 dp icon (`DetailPageChrome.kt:394-395`); play row 50 dp tall, 12 dp gap (`:696-697`); drag handle 40 dp (`AddonsSettings.kt:300`) and 44 dp (`ForYouCustomizeSheet.kt:174`); toggle +/- control only 24 dp (`ForYouCustomizeSheet.kt:344`) (smaller than 48 dp target, see Quality); dials: back chevron hint 56x22 dp (`HomeSpeedDial.kt:488`).

### Colour
- Colour scheme from Material 3 with `surfaceContainer*` levels; the app wraps cards with `pageCardColor(...)` (components file, outside chunk).
- Alpha scale (theme file `MeloAlpha.kt:12-18`): Disabled 0.38, Tertiary 0.50, Scrim 0.60, Secondary 0.70, Divider 0.12.
- Detail pages re-tint the whole scheme from the cover (`DetailPageChrome.kt:198-223` `ColorScheme.tintedBy`): primary = accent, `surfaceContainerLowest..Highest` = wash lifted 2/5/8/11/14 % toward onBackground; outline = 50 % alpha.
- Page palette rules (`DetailPageChrome.kt:294-314`): dark set = background lightness 0.13, wash 0.14..0.24, elevated 0.22, accent lightness 0.62..0.78, text white/80 %, divider white 12 %. Light set = background 0.91, wash 0.78..0.90, elevated 0.83, accent 0.30..0.44, text black/70 %, divider black 10 %. Palette extracted from a 128 px copy of the art, 24 swatches (`:225-233`), LRU cache of 128 (`:145`). Saturation floors: chroma threshold 0.12 so greys stay grey (`:233,317-320`).
- Contrast switch: dark ink `111111` when accent luminance > 0.18, else white (`:200`).
- Hard-coded colours: `Color(0xFFFF3B30)` red and `34C759` green (`ForYouCustomizeSheet.kt:84-85`); destructive red `FF3B30` light / `FF453A` dark with background-luminance 0.5 test (`SettingsComponents.kt:670-672`); Spotify green `1DB954`, YouTube red `FF0033` for search source icons (`SearchScreen.kt:364-365`); For You card gradient `81376E`/`111B48` (`ForYouShelf.kt:282`); history dial tile `141414` at 50 % (`HomeSpeedDial.kt:905`); dice colours (`:1079-1089`); explore fallback palette of 8 (`YouTubeExploreScreen.kt:424-431`).

### Type (roles used; sizes are in Type.kt)
- Large titles: `headlineLarge` bold for dial headings (`HomeSpeedDial.kt:542`); detail page title `headlineMedium` bold, meta `bodyMedium` (`AlbumDetailScreen.kt:282-296`); settings page title `headlineSmall` (`SettingsScreen.kt:127`); sheet title `headlineSmall` bold (`ForYouCustomizeSheet.kt:121`) or `titleMedium` SemiBold centred (`SettingsComponents.kt:512-518`).
- Settings section caption: `labelMedium`, Medium weight, `letterSpacing = 0.6.sp`, UPPERCASE, onSurfaceVariant, inset by PageGutter (`SettingsComponents.kt:206-213`); same uppercase caption in `ForYouCustomizeSheet.kt:246-252`.
- Row title `bodyLarge`, row note `bodySmall` onSurfaceVariant (`SettingsComponents.kt:271-282`). Settings row minimum height 52 dp, icon slot 30 dp, vertical padding 10 dp (`:235-236,262-263`).
- Dial tile label = `labelLarge` minus 2 sp, white, one line (`HomeSpeedDial.kt:1167-1171`); empty state `bodyMedium`.
- Fonts: `GoogleSansRounded` (alias of `MeloSans`, theme file `Type.kt:41`) used for shelf card titles Medium/Normal (`HomeShelves.kt:68-74`), page titles (`HistoryScreen.kt:101`, `AudioCacheScreen.kt:102`) and Account tab title SemiBold (`AccountScreen.kt:112`). Wordmark in dot-matrix font 25 sp letter-spacing -0.5 sp (`presentation/components/MeloIdentity.kt:59-63`, outside chunk): shows `app_name` uppercase = "ZENITH MUSIC", wider than "MELO", check it fits next to the 64 dp mark at narrow widths (`AccountScreen.kt:91-100`).
- Genre/search typography: variable font `R.font.gflex_variable` (Google Sans Flex) with 8 axes (weight 500-820, width 72-166, slant 0 to -12, grade, ROND, XTRA, YOPQ, YTLC), base size 24-31 sp, line height 0.92x, letter spacing -0.7/-0.45/-0.18 sp by width, deterministic per genre id via hash jitter (`search/components/GenreTypography.kt:224-385`). Candidate styles are tried from expressive to compact until the title fits on one line or two (`:37-105`).

### Elevation, shadow and glass
- Almost no drop shadows; depth comes from glass (`meloGlass`, `meloLightGlass`, `pressSink`, `pressShade`, `rememberPressDent` in `ui/glass`, outside chunk) and hairline rims.
- Header glass film (`DetailPageChrome.kt:363-383`): fill lerps white 62 % (light chrome) to black 30 % (dark chrome); sheen gradient top white 22 % (light) / 10 % (dark) fading to transparent at 55 %; rim 0.75 dp vertical gradient white 85 % to black 6 % (light) / white 30 % to white 6 % (dark).
- Folded top bar (`DetailPageChrome.kt:673-694`): backdrop blur 24 dp, run at 0.33 scale, opaque base plus a 62 % wash of the page colour, fades in with collapse fraction; solid colour when no backdrop (blur off or older Android).
- Cover edge blur 28 dp, masked to the bottom 42-78 % with a DstIn gradient, Android 12+ only (`:639-659`).
- Header scrim: status bar gradient 80 dp tall, black 28 % (dark chrome) or white 30 % (light chrome) (`AlbumDetailScreen.kt:160,243`); bottom overlay gradient 0 / 30 / 90 / 100 % of the surface colour (`:166-175`).
- Artwork rim: `artworkOutline` 1 dp (theme file `MeloLayout.kt:133`) and `artworkRim(shape, glass = true)` for the dial tile glass style.
- Glass settings exposed to the user (`SettingsScreen.kt:1185-1237`): transparency 0-100 %, blur 0..MeloSurfaceOptions.MAX_BLUR dp, saturation 0..MAX_SATURATION, tint (Song, White, Black, Blue, Purple, Pink, Orange, Green) and tint darkness 0-100 %. Surface style: Glass / Frost / Solid (`:376-378`).
- Dice-tile glow: radial gradient alpha 0.45 (dark) / 0.18 (light) (`HomeSpeedDial.kt:1087-1089`).

## 2. Components

| Component | File | Anatomy and states |
|---|---|---|
| Settings row (`SettingsRow`) | `SettingsComponents.kt:249-286` | icon slot 30 dp, title over note, trailing slot; disabled = alpha 0.38 on icon, title, note |
| Settings group (`SettingsSection` + `MeloGroupedList`) | `:195-222` | UPPERCASE caption, grouped card, optional footnote; hides itself when a search leaves it empty (`SettingsHeaded`, `SettingsStack` custom Layouts `:154-191`) |
| Switch row | `:320-353` | whole row toggles, check/cross thumb icon cross-faded 100 ms (`:363-367`), haptic GESTURE_START |
| Reorder switch row (up/down arrows + switch) | `:392-438` | arrows hidden at ends, haptic SEGMENT_TICK |
| Choice row + options sheet (`ThemeSelectorItem`, `SettingsOptionsSheet`) | `:446-556` | current value grey + chevron; sheet with centred title, grouped list (max 440 dp, scrolls), check mark on selected, optional note and per-option detail |
| Slider row | `:559-604` | label left, value right (single line), `MeloSlider` |
| Action row (1 or 2 buttons) | `:611-663` | one action = tonal button at the end; two = buttons under the text, aligned to the text start |
| Destructive row and confirm dialog | `:676-710` | centred red text; confirm button tonal red |
| Account row | `:714-732` | 48 dp round picture, title, subtitle, chevron |
| `DetailPlayRow` | `DetailPageChrome.kt:484-566` | Shuffle (glass pill) + Search (glass circle) + Play (accent pill, half the width). Search morphs into a field across the row; states: closed, open (Shuffle and Play shrink to 60 % and fade, leave layout at progress 0.999), disabled alpha 0.45 |
| `GlassCircleButton`, `GlassPill`, `AccentPlayPill` | `:389-472` | press-dent feedback (`pressSink`, `pressShade`), disabled alpha 0.45, Role.Button, content description |
| Detail action bar | `DetailActionBar.kt:58-107` | FlowRow centred, 8 dp gaps; plain actions as glass circles, selected as primary-filled, destructive as errorContainer; overflow into a "more" menu; order/split set in Settings |
| Collapsing header (album, artist) | `AlbumDetailScreen.kt:143-303`, `ArtistDetailScreen.kt:522-689` | cover, scrim, back glass button, title that scales 1 to 0.75 and moves from bottom-left to top, max lines 2 to 1; artist without photo shows a pattern of 7 icons (`ArtistDetailScreen.kt:692-761`) |
| Speed dial tile | `HomeSpeedDial.kt:727-882` | art + bottom 56 dp black gradient with label; top-end pin icon 14 dp; top-start new-release chip or mix play badge (22 dp round); rim by style Plain/Edge/Glass; `AnimatedContent` on art change |
| Lucky dice tile | `:935-1073` | 9-square die, light chases round the ring, lands on a face; states: idle, rolling (semantics state "finding"), reduced motion = no animation |
| History dial tile | `:896-927` | 36 % clock icon on dark 50 % |
| For You cards (playlist/radio/mood) | `ForYouShelf.kt:179-314` | 3:4 portrait (`TOP_PICK_RATIO = 0.75`), width = min(66 % of available, 300 dp), full-art with bottom gradient and eyebrow/title/subtitle |
| Mood card | `ForYouShelf.kt:316-349` | 154 dp wide, 1.15 aspect, `MoodArtwork` generated |
| Compact track shelf | `CompactTrackShelf.kt` | columns of 4 rows, 60 dp row, 48 dp art, hairline separator under text only, snaps to start, next column peeks (page width = screen - gutters - 24 dp) |
| Shelf cover card / list row | `HomeShelves.kt` | carousel 152 dp, large 212 dp, grid 2 up (16 dp gaps), pill 2 up (8 dp), list = compact shelf |
| Pinned pill / Liked card | `HomeScreen.kt:1240-1357` | 64 dp pill with 52 dp round art; liked card in primaryContainer with 64 dp tile and 30 dp play button |
| Customize sheet row | `ForYouCustomizeSheet.kt:277-336` | 24 dp red/green round toggle, 40 dp thumb, title + source, 44 dp drag handle, inset divider starting after the thumb |
| Customize pill | `:361-386` | 48 dp glass capsule, icon + label, records its own backdrop strip |
| Chips | `MeloChip` (components); row with fade edges 16 dp (`HomeSpeedDial.kt:709-723`) | selected/unselected, `onWash` variant for use on coloured backdrops |
| `TabAnimation` | `TabAnimation.kt:44-87` | 40 dp min height, 4 dp margin, 16x8 padding, selected = primary fill, unselected = light glass; fill and ink animate 200 ms; haptic TextHandleMove; Role.Tab |
| App icon picker | `AppIconPicker.kt` | horizontally scrolling radio list, 60 dp preview in a 68 dp ring box, ring 2.5 dp primary when selected, unselected scale 0.94, label SemiBold when selected |
| Equalizer | `EqualizerScreen.kt` | preset tabs row (56 dp), band card with three view modes (Sliders pager of 5+5 at 270 dp, Graph 290 dp, Hybrid), effect cards 150 dp wide with `WavyArcSlider` (wave amplitude 3 dp), volume card; unsupported-effect card in errorContainer at 38 % |
| Custom vertical slider | `EqualizerScreen.kt:927-1124` | 8-point rounded star thumb that rotates 0-360 deg with value, pill track, 4 dp padding, requests disallow-intercept while dragging |
| Rich presence preview | `DiscordSettings.kt:417-490` | mimics Discord card: 84 dp art, progress 4 dp, buttons 36 dp tall |
| Conversion row | `ConvertScreen.kt:269-326` | background by state: removed = surfaceContainerLow at alpha 0.6 + strike-through; needs review no choice = errorContainer; needs review with choice = tertiaryContainer; else normal |
| Add-on row | `AddonsSettings.kt` | position number as icon, switch, drag handle; lifted row uses surfaceContainerHigh |

States covered well: loading (shimmer skeleton, spinner, `ListeningShelfPlaceholder`), empty (`ListeningStatusCard`, `MeloMessageState`), error (status card with Retry), disabled (alpha 0.38 or 0.45).

## 3. Motion

| What | Value | File:line |
|---|---|---|
| Equalizer screen enter | content alpha 0 to 1 in 500 ms, rises 40 dp in 400 ms `FastOutSlowInEasing` | `EqualizerScreen.kt:198-209` |
| Power button shape | corner 12 to 50 % via `animateIntAsState` (default spec) | `:388-391` |
| Collapsing header | snaps while dragging; on release springs to open or folded with `spring(stiffness = StiffnessMedium)` (damping left at the default, no bounce) | `CollectionDetailLayout.kt:167-170`, `ArtistDetailScreen.kt:229` |
| Palette tint fade | 260 ms `tween`, snap under reduced motion or when cached | `DetailPageChrome.kt:181,226` |
| Chrome tone cross-fade | 320 ms | `:343,357` |
| Play row search morph | spring damping 0.82, stiffness 420; Shuffle and Play scale to 0.6 and fade | `:496-499,512,522` |
| Speed dial tile art swap | enter: fade + scale from 0.94 + slide in from -10 % (x,y), 380 ms `FastOutSlowInEasing`, delay = (row+column) x 70 ms; exit: fade + scale to 0.98, 170 ms; reduced motion = fade 160 / 120 ms | `HomeSpeedDial.kt:766-798` |
| Dial first appearance | rows rise 24 dp, scale 0.92 to 1, fade, 420 ms, row x 70 ms delay, once per launch | `:1116-1132` |
| Lucky dice | light speed 8 squares per 720 ms (linear), min 450 ms, max wait 12 s, rest 2 squares with quadratic ease-out over `2*steps/speed` ms, landing spring damping 0.55, stiffness Medium; pop scale up to 1 + 0.6 x overshoot | `:976-1007,1102-1110,1046` |
| Dial page fling | spring `DampingRatioNoBouncy`, `StiffnessMediumLow`, settles on page or next item; flick threshold 600 px/s; slow release = past one third forward | `DialPageFling.kt:46-135` |
| Mixes/Speed dial pager hand-off | spring `StiffnessMediumLow`; min flick 400 dp/s; settle fraction 0.001 | `HomeSpeedDial.kt:578-629` |
| Even-frame fling | custom `runEven` interpolates the decay curve at the real frame time (fixes 120/165 Hz jitter and the stand-still frame at finger lift); display beat learnt from the shortest of last 4 frames, default 120 Hz | `EvenFling.kt:56-176` |
| Explore category change | forward: fade in 190 ms + slide in width/8 over 240 ms, out 140/200 ms; reduced motion = 100 ms fades | `YouTubeExploreScreen.kt:142-153` |
| Search source icon swap | fade in 180 ms + scale from 0.76 over 240 ms; out 100 ms | `SearchScreen.kt:195-203` |
| Settings switch thumb icon | cross-fade 100 ms | `SettingsComponents.kt:363-367` |
| Tab fill/ink | 200 ms | `TabAnimation.kt:62-63` |
| App icon selection | `animateDpAsState` ring 0 to 2.5 dp, `animateFloatAsState` scale 0.94 to 1 (default springs) | `AppIconPicker.kt:79-80` |
| Customize sheet | group size `animateContentSize` (default spring); haptic TextHandleMove while moving, LongPress on lift/toggle | `ForYouCustomizeSheet.kt:153,175,260` |
| Detail bottom padding | `animateDpAsState` MiniPlayerHeight + 16 when a song is loaded | `CollectionDetailLayout.kt:83` |

Shared-element transitions: none found in these files. The mini-player to full-player transition is not in this chunk.

Haptics in screens: `LongPress` on drag start and toggles, `TextHandleMove` on reorder swaps, slider steps and equalizer bands (and 5 % volume steps), `Confirm`/`SegmentFrequentTick` on the dice, `GESTURE_START` for settings switches, `SEGMENT_TICK` for reorder arrows. All behind `LocalAppHapticsConfig` only in the settings rows (`SettingsComponents.kt:329-331`); the others call `LocalHapticFeedback` directly, so the "haptics off" setting may not silence them (see Quality).

Reduced motion: `LocalReducedMotion` is honoured in the palette tint, chrome tone, play-row morph, dial tile art change, dial entrance, dice and explore transitions, and it disables the dial fling (`HomeScreen.kt:724`). Not honoured: equalizer enter animation, `animateContentSize` in the customize sheet, search-source icon swap, app icon ring.

## 4. Gestures and interaction

- Home list: vertical list with the speed dial as a full-screen "page"; `DialPageFling` settles on dial pages, `EvenFling` elsewhere (`HomeScreen.kt:590-618,724`). Pull to refresh (`PullToRefreshBox`) with a custom empty indicator; the top bar shows refreshing and `pullFraction` (`:711-720`). Refresh also deals a new dial round (`HomeDialRounds.nextRound`).
- Dials: horizontal `HorizontalPager` per dial (3 columns x 3 or 4 rows, up to 3 pages), 12 dp page spacing so the next page peeks; Mixes dial sits to the left of Speed dial in an outer 2-page pager (`HomeSpeedDial.kt:638-678`). Tap a tile plays or opens; long press opens the options sheet (with "Remove from dial" only when opened from a dial, `HomeScreen.kt:1150-1153`).
- Landscape: dial becomes 6x2 (or 9x1); chips move into the top bar (`HomeScreen.kt:495-500`, `HomeSpeedDial.kt:320-325,374`).
- Detail pages: nested-scroll header that folds before the list scrolls; pull back down expands only when the list is at its top (`CollectionDetailLayout.kt:116-174`). Back via glass button and system back. Search inside a playlist via the play-row morph; Back or X clears it (`DetailPageChrome.kt:503-509`).
- Playlist rows: swipe actions configurable (none, queue, play next, like, remove), `onSwipeRemove` for owned playlists (`PlaylistDetailScreen.kt:299`); reorder mode with drag handles for local playlists only (`:304-313`).
- Sheets: `MeloBottomSheet` with `skipPartiallyExpanded = true` for customize, convert, pickers; sheets use `statusBars` inset padding so the title stays under the status bar (`ForYouCustomizeSheet.kt:111-117`).
- Drag reorder: add-ons via custom `detectDragGestures` with locked row heights and a 0.6 swap threshold (`AddonsSettings.kt:264-366`); other lists use `sh.calvin.reorderable` (`ForYouCustomizeSheet.kt`, `HomeDialSettings.kt`, `HomeScreen.kt` pins sheet).
- Library: tabs are a pager plus a chip row that scrolls to the selected chip; each tab's sort is remembered in `library_sort` prefs; the search field opens in place with Back closing it (`LibraryScreen.kt:215-261`).
- Equalizer sliders take over touch while dragging with `requestDisallowInterceptTouchEvent` (`EqualizerScreen.kt:1023,1047`).
- Discord, Google and Spotify sign-in are WebViews; the WebView stays invisible until `onPageCommitVisible` to avoid a white flash, and its background is the page colour (`DiscordLoginScreen.kt:179-185`, `GoogleSignInScreen.kt:187-192`).

## 5. Layout and navigation

- Top-level tab screens (`HomeScreen`, `LibraryScreen`, `PodcastsScreen`, `YouTubeExploreScreen`, `SearchScreen`) get `paddingValues` from the shell for the bottom bar and add `MiniPlayerHeight` + 38 dp (or 24 dp) bottom content padding so the last item clears the floating mini player.
- Home, Library, Podcasts and Explore share `HomeGradientTopBar` (large title beside actions); Podcasts and Explore scroll the title away and keep only a status-bar fade (`rememberScrolledUnder`, `StatusBarFade`); Home folds its title with `headerFold`; Library keeps it fixed with chips pinned below.
- Detail pages use `MeloPageScaffold` + `MeloTopBar` (back icon at `Space2` start padding) for secondary screens (history, cache, audiobooks, converter) or the collapsing cover header for album, artist and playlist.
- Settings: a single scrolling `Column` per page, 16 dp gutters, `Space6` (24 dp) between sections, bottom padding = `Space8` + mini player + navigation bar (`SettingsScreen.kt:139-149`). The Settings home is a grouped overview: account, offline switch, Connections, Streaming quality, Listening, Look, App, About. In a search the whole settings tree is composed once with a `SettingsFilter` and unmatched rows measure to zero height (`:237-264`, `SettingsComponents.kt:115-191`).
- Edge-to-edge: `safeDrawingPadding` and `imePadding` on the sign-in screen (`AccountScreen.kt:83`); `statusBarsPadding` inside headers; `navigationBarsPadding` in sheets (`ConvertScreen.kt:107,353`); `WindowInsets.ime` check to top-align empty states while the keyboard is open (`LibraryScreen.kt:782-790`).
- Max content width 480 dp on the sign-in screen (`AccountScreen.kt:87`); explore grid columns = floor((width - 2 gutters + 12) / 232) clamped 2..6 (`YouTubeExploreScreen.kt:204`).
- Full-screen detail cover option: square cover as tall as the screen is wide, only when width <= 0.62 x height (`CollectionDetailLayout.kt:89-91`), otherwise a 300 dp banner; header min height 64 dp + status bar.

## 6. Accessibility

Good:
- Every glass button sets `contentDescription` and `Role.Button` (`DetailPageChrome.kt:406-408`). Merged semantics on cards and dial tiles (title + subtitle) (`HomeSpeedDial.kt:759-764`, `PodcastsScreen.kt:377-382`).
- Radio semantics in the icon picker (`AppIconPicker.kt:85-91`); `Role.Tab` for tab chips.
- State descriptions: dice "finding" (`HomeSpeedDial.kt:1011`), page-dots description "page x of y" (`:505`).
- Reorder handles carry descriptions (`AddonsSettings.kt:301`, `ForYouCustomizeSheet.kt:180`).
- Playlist/play row hides the buttons from the accessibility tree once the search field covers them (`DetailPageChrome.kt:556-562`).
- Reduced-motion support (see Motion). Disabled states dim to 0.38/0.45 and are actually disabled.

Gaps (concrete):
- Touch targets under 48 dp: customize sheet add/remove toggle 24 dp (`ForYouCustomizeSheet.kt:344`); page-hint chevron 56x22 dp (`HomeSpeedDial.kt:488`); `SettingsSwitch` scaled 0.8 on equalizer effect cards (`EqualizerScreen.kt:1270`); chevron/page dots are decorative so fine.
- Decorative or missing descriptions: `contentDescription = null` on artwork in `BookRow`, `ContinueCard`, `ChapterRow` is replaced by merged row text (fine), but `EqualizerScreen` slider thumbs have no semantics (custom canvas slider, `:927-1124` uses `pointerInput` only, no `progressBarRangeInfo`, no keyboard/TalkBack adjust).
- `Icon(MeloIcons.Search, contentDescription = null)` fine; but `AccountScreen.kt:111` and `:96` icons are decorative (null) next to text, fine.
- Hard-coded English strings: `PodcastsScreen.kt:143,442`, "Hz"/"dB" in equalizer (`EqualizerScreen.kt:1647,1681`), language names (`SettingsScreen.kt:286-291`, intentionally native).
- Contrast: white text on arbitrary art relies on bottom gradients (dial label gradient black 70 %, `HomeSpeedDial.kt:815`; For You black 96 % at the foot). Dark-ink-over-art for light theme uses `onPrimary` (`artworkForeground`, `ForYouShelf.kt:84-89`, `HomeSpeedDial.kt:214-218`) with no measurement, so a light-theme foreground can be white on a dark tile only because the scrim exists.
- `fontScale`: fixed heights in sp-to-dp for podcast cards (`PodcastsScreen.kt:367-368`, 44 sp and 40 sp) scale with font size (good), but dial label gradient is a fixed 56 dp and the equalizer vertical band row is a fixed 270 dp (`EqualizerScreen.kt:673`), which will clip at large font scales.

## 7. Quality: what is worth copying

- **Palette-from-cover tinting** (`DetailPageChrome.kt:125-327`): one function takes a cover and returns a complete, contrast-checked scheme (accent, wash, elevated, dividers, ink), cached, with a snap when known and a 260 ms fade when new. Reuse in Zenith Tracker/Streaming for any "page takes the colour of its poster".
- **Chrome that decides its own tone** (`ChromeTheme`, `:338-355`): chrome glyphs flip white/black by the luminance of the cover's top 10 % band, cross-faded 320 ms.
- **Settings system**: one row, one group, one search filter, all pages composed once; grouped-list look with caption/footnote; every row hides itself when not matched (`SettingsComponents.kt`). Directly reusable for a website's settings.
- **Play-row search morph** (`DetailPageChrome.kt:484-631`): one glass shape turning from button to field with a spring.
- **Collapsing header** math is identical in three screens (album, artist, equalizer) and works well (nested scroll + spring settle); it could be one component.
- **Even-frame fling** (`EvenFling.kt`): a documented fix for high-refresh stutter; worth keeping.
- **Loading skeletons that match final geometry** (`HomeLoadingSkeleton.kt`).
- **State handling on lists** is complete (loading, empty, error with retry, partial load error line) on podcasts, audiobooks, explore, library, history.
- **Dial concept** (page-sized grid, fills the viewport, dealt once per round so a song starting does not move tiles) is a strong home pattern.

## 8. Inconsistencies and likely UX problems

1. **Duplicated header code**: `CollapsingAlbumTopBar` and `CustomCollapsingTopBar` are ~95 % identical (`AlbumDetailScreen.kt:143-303` vs `ArtistDetailScreen.kt:522-689`), as is the nested-scroll connection in four places (`CollectionDetailLayout.kt`, `ArtistDetailScreen.kt:183-233`, `EqualizerScreen.kt:228-265`). Extract before reusing in other apps. The Artist screen also keeps Spanish comments ("Lógica del Header Colapsable", `ArtistDetailScreen.kt:158,189`).
2. **Two spacing idioms**: `MeloLayout.Space*` and bare `dp` literals both appear within the same files (e.g. `ConvertScreen.kt:107` vs `:108`, `EqualizerScreen.kt` mostly literals: 8, 12, 16, 24 dp). The scale is not enforced.
3. **Hard-coded colours** not from the palette (see section 1). With three Zenith themes (teal, Night Sky, Solar) the plum/navy gradients, crimson/violet dice and `34C759` green stay the same in every theme.
4. **Touch targets** below 48 dp (section 6), notably the customize toggles.
5. **Haptics bypass the setting**: only `SettingsSwitch`/reorder rows use `performAppCompatHapticFeedback(... LocalAppHapticsConfig ...)`; dial dice, sliders, reorder lists and tabs call `LocalHapticFeedback` directly (`HomeSpeedDial.kt:939`, `EqualizerScreen.kt:941`, `TabAnimation.kt:61`, `ForYouCustomizeSheet.kt:103`, `AddonsSettings.kt:279`). Turning "Haptic feedback" off may not silence them (not verified in the helper, outside chunk).
6. **Reduced motion gaps** (list in Motion).
7. **Fixed heights**: equalizer sliders 270/290/220 dp (`EqualizerScreen.kt:673,727,1530`), `AudioCacheScreen` bottom 48 dp, library bottom 24 dp + mini player; these ignore font scale and small screens. Landscape equalizer was not considered.
8. **Per-screen bottom padding formulas differ** (`+38.dp + MiniPlayerHeight`, `+ 8.dp + 12.dp`, `+ 24.dp`, `+ 80.dp`, `+ 20.dp`); a single "content bottom inset" token would remove the guesswork (`HomeScreen.kt:697-698,728`, `LibraryScreen.kt:446`, `CollectionDetailLayout.kt:207`, `EqualizerScreen.kt:282`).
9. **Error text can be raw exception messages** (`PodcastsScreen.kt:143` fallback English, `PlaylistDetailScreen.kt:159` shows `failure.message`, `HomeScreen` shows `youTubeHome.error`): not localised or friendly.
10. **Unused code in the equalizer**: `UnsupportedEffectRow`, `IndividualEffectRow`, `HybridFrequencyResponseGraph(frequencies)` parameter, large commented reasoning (`EqualizerScreen.kt:1163-1167`, `1334-1442`). Harmless but noisy.
11. **`Modifier.clip18()`** is named for 18 dp but clips `PanelShape` (20 dp) (`ConvertScreen.kt:133`).
12. **Add-on drag math is a custom gesture** while the rest of the app uses the reorderable library, so the feel differs (`AddonsSettings.kt` vs `ForYouCustomizeSheet.kt`).
13. **The Settings overview opens "Check for updates" with a row that looks like navigation (chevron) but fires a network check** (`SettingsScreen.kt:304-306`): no confirmation or inline status is shown here (the updater shows its own dialog; not verified).
14. **Wordmark width**: "ZENITH MUSIC" in a 25 sp dot-matrix font with a 64 dp mark could overflow on small widths on the sign-in screen (`AccountScreen.kt:91-100`, max one line, no scaling); verify on a 360 dp-wide phone.
15. **Dial tile labels sit on a fixed 56 dp black gradient**, which dims bright art strongly in light theme (design choice); long titles are one line.
