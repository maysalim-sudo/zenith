# rest1: UI/UX facts (TV flavour, logo generator, design docs, website CSS)

Scope: the UI files in this chunk are the Android TV app (`app/src/tv/**`, six Kotlin files, 2,100 lines), the logo generator, `design/MELO.md`, the Zenith theme spec/plan and the Melo website CSS. The phone UI is in other chunks. Paths are relative to `/home/torinou/Desktop/zenith-music`; `TvTheme.kt`, `TvKit.kt`, `TvApp.kt`, `TvScreens.kt`, `TvNowPlaying.kt` live in `app/src/tv/java/in/melo/tv/`.

## 1. Design tokens

### Colour (TV, `TvTheme.kt`)
| Token | Value | Line |
| --- | --- | --- |
| Canvas (base under blobs) | `#0B0B0D` | 47 |
| Fill (resting glass) | white 10% | 31 |
| FillStrong | white 18% | 32 |
| FillSelected (selected tab capsule) | white 28% | 33 |
| Bar (tab capsule track, segmented track) | white 8% | 34 |
| Placeholder (artwork loading) | `#2E2F33` | 35 |
| Platter (focused background) | solid white | 36 |
| OnPlatter (text/icon on platter) | `#0C0C0E`; secondary = 60% | 37-38 |
| TextPrimary / Secondary / Tertiary | white / 60% / 38% | 39-41 |
| Destructive | `#FF453A` (iOS red) | 44 |
| Accent | `LocalTvAccent`: playing song's colour, else the app icon's `ambient` (Zenith teal by default) | 27, 42-43; set at `TvApp.kt:94-99` |
| List row resting | white 6% | `TvKit.kt:~700` (`TvListRow` default `resting`) |
| Artwork glyph tint | white 22% | `TvKit.kt:377` |
| Progress track / fill | white 22% / solid white | `TvNowPlaying.kt:171` |
| Category card scrim | black 55% to 85% vertical gradient | `TvScreens.kt:228` |
| Now Playing scrim | transparent to black 35% vertical | `TvNowPlaying.kt:75-77` |
| Shelf placeholder blocks | white 6% | `TvKit.kt:755-775` |

### Colour (brand, from the Zenith spec and generator)
- Zenith: accent `#4FD1C5`, background `#07090A`, ring `#0F2A28`. Night Sky: `#B9A6FF` / `#0A0718` / ring `#241A4A`. Solar: `#FFB86B` / `#0D0A08` / ring `#2E1D0C`. Source: `design/zenith/gen_logo_drawables.py:19-24`, spec `docs/superpowers/specs/2026-12-04-zenith-themes-design.md:99-101`, pinned by `ZenithPaletteTest.specColours`.
- Accent readability rule: at least 4.5:1 (dark accent on background, light accent on white), `docs/superpowers/plans/2026-12-04-zenith-themes.md:19`.
- Upstream Melo tokens (still in force for the phone): dark bg `#000000`, surface `#0D0D0F`, raised `#191919`, text `#FAFAFA`, secondary `#9A9AA0`, divider `#2C2C2E`; light bg `#F7F6F2`, raised `#ECEBE7`, text `#171717` (`design/MELO.md:7-14`).

### Type scale (TV, `TvTheme.kt:49-62`; font `MeloSans` = SF Pro; `includeFontPadding = false`)
| Style | Size / weight | Used for |
| --- | --- | --- |
| LargeTitle | 29 sp Bold | page title, track title, detail title |
| Title | 22 sp Bold | defined, unused in this chunk |
| Headline | 16 sp SemiBold | shelf title, track artist, empty state title, category name |
| Body | 14 sp Medium | list rows, text field |
| Callout | 13 sp Normal | list values, empty subtitle |
| CardTitle | 12 sp Medium | lockup title |
| Caption | 11 sp Normal | lockup subtitle, durations, list subtitles |
| Tab | 13 sp SemiBold | tab pills, action buttons |
- No letter-spacing tokens on TV. Overrides inline: `fontSize = 12.sp` (`TvKit.kt:~628` header), `13.sp` song title (`:~690`), `14.sp` text field (`:~815`).
- Phone: Display 44/50, headline 28/34, title 22/28, body 16/24, supporting 14/21 (`design/MELO.md:27`). Wordmark: Doto dot-matrix, 25 sp, letter-spacing -0.5 sp, upper-case app name (`MeloIdentity.kt:59-63`, cross-reference).
- Website: Helvetica Neue stack; h1 clamp(54px,7vw,100px) weight 300 letter-spacing -4px; h2 clamp(32px,4vw,50px); labels monospace 11-12px letter-spacing 1-3px (`docs/assets/site.css`).

### Spacing (TV, `TvTheme.kt:16-24`)
Safe margin horizontal 38 dp, vertical 22 dp; card spacing 16 dp; shelf spacing 24 dp; top bar height 51 dp; content starts at 69 dp (below the floating bar). Row content padding: top 11 dp, bottom 14 dp (`TvKit.kt:298-299`). Bar sits 18 dp from the top (`TvApp.kt:331`). Detail page starts at ContentTop + 8 dp. Settings page has 160 dp side padding (`TvScreens.kt:457`). Phone: 4/8 dp rhythm, 16 dp gutters, 28 dp between sections (`design/MELO.md:32`).

### Corner radii
Lockup artwork 10 dp (`TvKit.kt:400`); artists and tab pills circular; category card 10 dp (`TvScreens.kt:220`); list row 11 dp (`TvKit.kt:~713`); text field 10 dp; song row 10 dp, its thumbnail 5 dp; detail artwork 12 dp (circle for artists); Now Playing artwork 14 dp; progress bar capsule; equalizer bars 1 dp. Phone artwork 8-10 dp, discovery cards 12 dp (`design/MELO.md:32`).

### Elevation and glass (TV)
- Focus shadow: `shadowElevation` 14 dp default; 10 dp action buttons, 11 dp list rows and text field, 12 dp round buttons, 0 dp for tab pills; black ambient and spot colour (`TvKit.kt:112-145`).
- Glass on TV is flat translucent white, not blurred (no blur parameters in this chunk). The phone's glass (blur, saturation, tint, Frost/Solid styles) lives in `ui/glass/MeloGlass.kt` (other chunk); the theme plan says `glassFill(dark, alpha, tint, base)` takes a palette `glassBase` (`plan:78-80`).
- Background: soft colour blobs from `ambientBlobs` in the playing song's colours (or the icon's) over `#0B0B0D`, with a mesh backdrop (`PlayerMeshBackdrop`) on Now Playing (`TvApp.kt:87-104`, `TvNowPlaying.kt:73`).

### Icon sizes (TV)
Tab icon box 29 dp, glyph 15 dp; list row icon 18 dp; trailing 16 dp; action button icon 18 dp; round button glyph = 46% of the button (42 dp and 60 dp buttons); text-field icon 18 dp; artwork placeholder glyph 34% of the box; mini equalizer 14 x 12 dp (12 dp in the tab pill); spinner 24 dp. Mark in the bar: 26 dp high (`TvApp.kt:340`). Icon set: Material Icons Rounded (TV) while the phone uses SF Symbols vectors.
- Launcher: adaptive 108 dp canvas with the mark scaled 0.6 inside the 66 dp safe circle, plus a monochrome themed layer (`gen_logo_drawables.py:85-93,118`); notification icon is the white Z+note cropped to 24 dp (`:126`); TV banner 320 x 180 dp with the 180 dp mark centred on `#07090A` (`tv_banner.xml`).

## 2. Components (TV kit, `TvKit.kt`)
- **TvLockup / TvMusicLockup** (386-439, 443): square artwork (circle for artists) with a two-line caption underneath. States: resting, focused (lift 1.08 with shadow; the caption drops 7 dp and goes to full-opacity white; resting title at 86%), pressed (scale back to 35% of the lift), loading (placeholder `#2E2F33` with a note glyph). Width 128 dp (116 dp for artists in shelves, 104 dp for Up next). Optional overlay and long-click slots.
- **TvShelf / TvShelfTitle / TvRow** (477, 455, 291): headline + horizontally scrolling row that moves by whole cards.
- **TvTabPill / TvTabIcon** (495, 528): 29 dp high capsule segments inside a `Bar` capsule; selected = white 28% capsule; focused = white platter with dark text; unfocused text 66%. Optional leading slot (equalizer).
- **TvSegmented** (558): a capsule of tab pills for filters (3 dp padding, 2 dp gap). Defined, not used in this chunk.
- **TvActionButton** (`TvScreens.kt:111-133`): 36 dp capsule, icon + label (Play, Shuffle, Radio, Like); focus lifts 1.06 and turns white platter; Like icon takes the accent when liked.
- **TvRoundButton** (850): 48 dp default (42 dp secondary, 60 dp play); active = accent tint; focus lift 1.12 and platter.
- **TvListRow / TvListHeader** (572, 624): min 42 dp row, leading icon, title, subtitle (2 lines), value, trailing icon; destructive (red) and disabled (38% text) variants; focus lift 1.03.
- **TvSongRow** (645): 48 dp with artwork (34 dp thumb) or 42 dp with a number; current track shows an accent title and an equalizer (white on the artwork scrim); focus lift 1.025.
- **TvTextField** (792): 43 dp translucent field that becomes a platter on focus; single line; Up/Down keys move focus out; search IME action; autocorrect off.
- **TvMiniEqualizer** (704): three bars, 420/560/360 ms (+40 ms per bar) linear reverse; paused bars rest at 0.45/0.8/0.6 of the height.
- **TvActivityIndicator** (731): 8 spokes, 840 ms loop, head alpha falls 10% per spoke.
- **TvShelfPlaceholder** (755): static white 6% blocks (a 144 x 14 dp title and 6 squares), no shimmer "so they cost nothing to draw".
- **TvEmptyState** (778): centred headline + optional callout.
- **TvProgress** (`TvNowPlaying.kt:162-178`): 5 dp capsule, not focusable or seekable; times in Caption below.
- **TvCategoryCard** (`TvScreens.kt:212-237`): 180 x 88 dp card, artwork under a 55-85% black scrim, 5 dp colour stripe on the left (category colour or accent), 2-line headline bottom-left.
- **Phone components named in docs** (not read here): Speed Dial, Artist dial, Mixes, rounded tab dock with five tabs, mini player folding into the tab bar (`design/MELO.md:34-36`, `CHANGELOG.md:53-55`).

## 3. Motion
| What | Value | Where |
| --- | --- | --- |
| Focus lift scale | spring damping 0.72, stiffness 420 | `TvKit.kt:103,123-131` |
| Focus lift shadow, caption drop | spring damping 1.0, stiffness 420 | `:104,132,401` |
| Press feedback | scale = 1 + 35% of the lift | `:125` |
| Platter colour (focus) | tween 140 ms | `:170` |
| Tab bar hide/show | alpha and translate -72 dp, tween 260 ms | `TvApp.kt:237-238,301-304` |
| Tab selection on focus | 140 ms delay, then switch (Home, Explore, Library) | `TvApp.kt:362-366` |
| Now Playing enter / exit | fade in 220 ms, fade out 180 ms | `TvApp.kt:113` |
| Scroll to top (Back, bar focus) | `animateScrollToItem(0)` | `TvKit.kt:219` |
| Row scroll | by whole cards, `animateScrollToItem` | `:322` |
| Equalizer, spinner | see components | |
| Splash (phone, Android 12+) | ring fades in 400 ms; the Z draws itself (`trimPathEnd`) 150 to 800 ms; the note fades in 750 to 1000 ms; `fast_out_slow_in` | `gen_logo_drawables.py:105-108` |
| Pull-to-refresh mark | stretch, bounce, gleam kept, now drawn as the Z+note | plan `:78-83` (unverified on device per the plan) |
- Song-change animation: the TV Now Playing screen shows no transition when the track changes (content swaps), apart from the mesh backdrop re-colouring (`PlayerMeshBackdrop`). Phone song-change motion is in other chunks.
- Reduced motion: TV forces `LocalReducedMotion = false` (`TvActivity.kt:36`), so it cannot be turned off on TV. Phone honours Android's "Remove animations" for artwork press feedback (`design/MELO.md:36`).
- Haptics: none on TV (not applicable).

## 4. Gestures and interaction (TV)
- D-pad model: everything is a focus target; no swipes. Click = select; long-click is wired in `TvLockup` and `TvSongRow` but no screen passes `onLongClick`, so there is no context menu on TV.
- Remote keys handled anywhere: Fast-forward and Rewind seek 10 s on Now Playing (`TvNowPlaying.kt:66-67`); Menu opens Now Playing when a song is loaded (`TvApp.kt:131-135`); the keys are collected by `TvActivity` (`TvActivity.kt:44-55`). Play/pause media keys are left to the system.
- Back: pops a pushed page, else scrolls to top and focuses the tab bar, else goes to Home, else leaves the app (`TvApp.kt:202-211`). Back from Now Playing returns focus to the card that opened it (`:222-235`), and from a detail page to the card that opened it (`:179-199`).
- Initial focus: `tvInitialFocus` retries 30 times at 100 ms until the window takes focus (`TvKit.kt:176-189`); the bar retries 20 times (`TvApp.kt:214-219`).
- Row entry from Up/Down lands on the first visible card, never the nearest (`TvKit.kt:334-340`).
- Text entry: the system TV keyboard; Search runs on every change (debounced in the model) and again on the IME action.
- Selecting a song that is already playing opens Now Playing instead of restarting it (`TvApp.kt:160-167`, `TvScreens.kt:347-355`).

## 5. Layout and navigation (TV)
- Structure: one activity (`TvActivity`, landscape, singleTask, LEANBACK launcher) -> `TvApp` -> `TvMainShell` with five destinations (Home, Explore, Library, Search, Settings) plus a pushed-page stack (`TvRoute.Item` for album/playlist/artist, `TvRoute.Category` for Explore) and a full-screen Now Playing overlay.
- Top bar: a translucent capsule centred at the top with Home, Explore, Library, a conditional "Now Playing" pill (with the equalizer), then Search and Settings icons; brand mark and wordmark at the left (`TvApp.kt:333-343`). It floats over the pages; pages scroll under it and the bar slides away once the page is scrolled (more than 32 px or past item 0) and comes back when it takes focus (`TvKit.kt:211-239`, `TvApp.kt:237`).
- Pages keep their state in `rememberSaveableStateHolder` per destination; a pushed page keeps the tab's page composed underneath but fences off its focus (`TvApp.kt:248-273`).
- Home: shelves Recently played, the YouTube personalised shelves, Your mixes, Artists for you. Explore: category shelves of cards. Library: Playlists (Liked songs first), Albums, Artists. Search: a grid with the text field first (adaptive 128 dp columns). Detail: header (190 dp artwork, kind label, title, subtitle, actions) then Songs, then "More like this". Settings: Account, Playback (shuffle, repeat, refresh), About (version, check for updates).
- Insets: no system insets (TV). Overscan-safe margins 38 dp x 22 dp. The activity handles `configChanges` itself and is forced to landscape.
- The TV app is a separate install (`app.zenith.music.tv`) with its own sign-in state; it starts as a guest and calls `continueWithoutAccount()` (`TvApp.kt:81-83`).

## 6. Accessibility
- Content descriptions exist on the icon-only controls: tab icons (Search, Settings), all Now Playing round buttons use strings from `tv_strings.xml` (Shuffle, Previous, Play or pause, Next, Repeat, Like, Radio). Decorative icons and artwork use `null` (correct).
- Focus visibility: a clear scale-up + white platter; the white platter text switches to `#0C0C0E`. Contrast white on `#0B0B0D` is above 18:1; secondary 60% white is about 7:1; tertiary 38% white is about 3.5:1 (used for disabled rows and the empty text-field placeholder: below 4.5:1).
- Touch targets: not relevant to a remote, but the tab segments are 29 dp tall (small for a pointer or a touch TV).
- Reduced motion on TV: forced off (see Motion). Font scaling: TV text is in `sp`, but several rows use fixed heights (29 dp tabs, 42-48 dp rows, 43 dp field), so a large TV font scale would clip.
- The Now Playing progress bar has no semantics (not a slider, no text description); the times are plain text.
- The Like toggle exposes the same description whether liked or not (no state description).
- Localisation: English and French only for TV strings (see melo.md C13).

## 7. Quality notes

### Worth copying (for Zenith Tracker, Streaming and the website)
1. **One focus model for every control**: `tvLift` + `tvPlatter` + `tvClick` (`TvKit.kt:112-172`). A single spring and a single "white platter" make a consistent ten-foot language, and scale/shadow run in the draw phase so focus changes recompose nothing.
2. **Safe-margin and chrome tokens** in one `object` (`TvDimensions`), with a floating bar that steps aside while content scrolls under it.
3. **Focus bookkeeping that returns you where you were** (`chrome.lastFocused`, `returnFocus` stack, `pendingReturn`). Back always lands on the card that opened the page.
4. **Row that scrolls by whole cards** with a retargeting animation (`TvRow`), so fast d-pad presses do not strand half a card.
5. **Playing song's colour drives the accent**: blobs, accent and mesh backdrop follow the artwork, falling back to the app theme (`TvApp.kt:87-99`). This is the best expression of "the glass takes its tint from the palette".
6. **Static placeholders** rather than shimmer (cheap on TV hardware), and empty states with a reason.
7. **Logo generated from one geometry** (`gen_logo_drawables.py`): launcher, mono, splash (animated), preview, notification, TV banner and colours all from `THEMES`. A pattern worth reusing for the family (add a `THEMES` entry, rerun).
8. **Theme spec with a contrast test** (accent >= 4.5:1 on dark and on white), pinned in `ZenithPaletteTest`.

### Inconsistent, hard-coded or likely UX problems
- **U1. Hard-coded values everywhere.** Radii (10, 11, 12, 14 dp), sizes (29, 36, 42, 43, 48, 60 dp) and font overrides are literals in the components, not tokens (`TvKit.kt`, `TvNowPlaying.kt`). Only dimensions in `TvDimensions` and styles in `TvType` are tokenised. `scripts/check-ui-tokens.sh` guards the phone `presentation/` and `ui/` folders only (`check-ui-tokens.sh:94-95`), not `tv/`.
- **U2. Colours bypass the theme on TV.** `TvGlass` uses fixed white alphas and `#0B0B0D`, `#2E2F33`, `#FF453A`; only the accent follows the palette. The canvas ignores Zenith/Night Sky/Solar backgrounds (`#07090A`, `#0A0718`, `#0D0A08`) so TV looks the same under all three themes except for the blobs and accent. Decide whether TV follows `ZenithPalette.background`.
- **U3. Unused or unreachable pieces.** `TvType.Title`, `TvSegmented`, `onLongClick`, `TvListRow` destructive/disabled/leading icon: defined, not used. No context menu or "add to playlist" on TV.
- **U4. Settings rows that do nothing.** The Account row has `onClick = {}` and the Version row `onClick = {}` (`TvScreens.kt:466,492`), yet each still lifts and turns white on focus, which looks tappable. Sign-in on TV is not available, but the Library hint says "Sign in on the phone app" (`tv_strings.xml:31`), and the TV install has a separate session, so signing in on the phone does not change the TV (see `TvApp.kt:80`).
- **U5. No seek control or position scrubbing** on TV Now Playing: the bar is display-only; seeking is only by the remote's rewind/fast-forward keys (10 s steps). No lyrics, queue editing, sleep timer, equalizer or quality on TV, while CLAUDE.md says keep every feature on the phone (TV is a reduced client).
- **U6. Brand lock-up on TV.** The top bar left shows the mark + dot-matrix "ZENITH MUSIC" at 25 sp next to a centred capsule; "ZENITH MUSIC" is about 2.2x wider than "MELO" in the same font, so check that it does not touch the capsule at 1080p, and that the wordmark in Doto reads well at ten-foot distance. (Not verified on a device.)
- **U7. Mixed icon sets.** TV uses Material Icons Rounded, the phone uses SF Symbols vectors, so the same action looks different (Shuffle, Heart).
- **U8. Mixed motion language.** Spring (focus), tween (bar, platter, fades), linear (equalizer, spinner): fine, but only the focus spring is parameterised in one place. The bar tween (260 ms) and the Now Playing fades (220/180 ms) are literals.
- **U9. Safe-area math.** Content starts at 69 dp under a bar that is 18 + 51 = 69 dp; changing either breaks the first-row alignment. Both are tokens (`TopNavBarHeight`, `ContentTop`) but are not linked by a formula.
- **U10. Website CSS (`docs/assets/site.css`)** is hand-minified with fixed colours (`#0b0b0b`, `#191919`, `#f1f0ec`, `#adada9`, `#383838`) and no Zenith tokens; breakpoints 900 and 600 px; reduced-motion honoured; skip link and focus outline present (`:focus-visible` 2 px, 6 px offset). Good bones for the Zenith website: pill buttons (100 px radius, 48 px min height), 1,200 px max width, 64 px or 40 px gutters, a CSS-only decorative vinyl.

## 8. Facts about the logo, for the shared design study
- Mark geometry on a 120-unit grid: Z path `M38,38H74L42,82H82`, stroke 8, round caps and joins; ring radius 46, stroke 4; note head circle r 5 at (84,48); stem `M89,48V30c0,4 4,5 4,7`, stroke 3 (`gen_logo_drawables.py:14-17`). Family rule: Tracker has a dot in that spot, Streaming a play mark, Music a note (`:4-5`).
- Tints per theme: Z in the accent, note white, ring in a dark tint of the accent, background near-black with a slight hue (see section 1).
- Preview tile: 120 dp rounded square, 28 dp corners (`:81`, `:94-96`). Splash vector 288 dp, mark scaled 1.2.
