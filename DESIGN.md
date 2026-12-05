---
version: alpha
name: Zenith
description: One family look for Zenith Music, Zenith Tracker, Zenith Streaming and the Zenith website. Calm near-black pages, one jewel accent per theme, glass that takes its tint from the content, and motion with weight.
colors:
  # Zenith (default theme, teal)
  primary: "#4FD1C5"
  primary-light-mode: "#0F766E"
  on-primary: "#07090A"
  background: "#07090A"
  surface-1: "#0E1314"
  surface-2: "#151C1D"
  surface-3: "#1F2829"
  surface-4: "#2B3537"
  glow: "#2FB7AA"
  glass-base: "#0E1415"
  # Night Sky theme (violet)
  night-sky-primary: "#B9A6FF"
  night-sky-primary-light-mode: "#5B3FD1"
  night-sky-background: "#0A0718"
  night-sky-surface-1: "#120D25"
  night-sky-surface-2: "#1A1431"
  night-sky-surface-3: "#251D40"
  night-sky-surface-4: "#312851"
  night-sky-glow: "#7C5CFF"
  night-sky-glass-base: "#130E28"
  # Solar theme (amber)
  solar-primary: "#FFB86B"
  solar-primary-light-mode: "#B45309"
  solar-background: "#0D0A08"
  solar-surface-1: "#15110E"
  solar-surface-2: "#1D1915"
  solar-surface-3: "#29231D"
  solar-surface-4: "#352E26"
  solar-glow: "#FF9F43"
  solar-glass-base: "#17120E"
  # Ink, shared by every theme
  text: "#FAFAFA"
  text-secondary: "#8E8E93"
  text-tertiary: "rgba(250, 250, 250, 0.32)"
  separator: "#38383A"
  control-fill: "rgba(250, 250, 250, 0.10)"
  selected-fill: "rgba(250, 250, 250, 0.18)"
  pressed-fill: "rgba(250, 250, 250, 0.08)"
  artwork-outline: "rgba(250, 250, 250, 0.12)"
  glass-edge: "rgba(255, 255, 255, 0.10)"
  destructive: "#FF453A"
  # Light mode
  light-background: "#FFFFFF"
  light-surface-1: "#F7F7FA"
  light-surface-2: "#F2F2F7"
  light-surface-3: "#E5E5EA"
  light-surface-4: "#D1D1D6"
  light-text: "#111111"
  light-text-secondary: "#6E6E73"
  light-separator: "#D1D1D6"
  light-destructive: "#D70015"
typography:
  display:
    fontFamily: Inter
    fontSize: 38px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: "-0.6px"
  large-title:
    fontFamily: Inter
    fontSize: 34px
    fontWeight: 700
    lineHeight: 41px
    letterSpacing: "-0.4px"
  page-title:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: "-0.3px"
  section-title:
    fontFamily: Inter
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: "-0.25px"
  card-title:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: 700
    lineHeight: 25px
    letterSpacing: "-0.2px"
  row-title:
    fontFamily: Inter
    fontSize: 17px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: "-0.2px"
  label:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: "-0.1px"
  body:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: "-0.1px"
  body-small:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 400
    lineHeight: 19px
  meta:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
  caption:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
  badge:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: 600
    lineHeight: 13px
    letterSpacing: "0.1px"
  wordmark:
    fontFamily: Doto
    fontSize: 25px
    fontWeight: 700
    letterSpacing: "-0.5px"
rounded:
  tiny: 4px
  small: 6px
  artwork: 8px
  control: 10px
  card: 12px
  row: 14px
  tile: 16px
  group: 18px
  panel: 20px
  dock: 22px
  popup: 24px
  menu: 26px
  sheet: 28px
  pill: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  xxl: 24px
  section: 32px
  huge: 48px
  page-gutter: 16px
  page-gutter-wide: 32px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: 56px
    padding: 20px
  button-primary-pressed:
    backgroundColor: "{colors.glow}"
    textColor: "{colors.on-primary}"
  button-secondary:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: 48px
    padding: 16px
  button-text:
    textColor: "{colors.primary}"
    typography: "{typography.label}"
    height: 48px
  button-destructive:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.destructive}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: 48px
  icon-button:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.text}"
    rounded: "{rounded.pill}"
    size: 40px
  chip:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.text}"
    typography: "{typography.meta}"
    rounded: "{rounded.pill}"
    height: 34px
    padding: 14px
  chip-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
  card:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    rounded: "{rounded.card}"
    padding: 16px
  grouped-list:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    rounded: "{rounded.group}"
  list-row:
    textColor: "{colors.text}"
    typography: "{typography.row-title}"
    height: 72px
    padding: 16px
  list-row-secondary:
    textColor: "{colors.text-secondary}"
    typography: "{typography.body-small}"
  text-field:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.card}"
    height: 46px
    padding: 12px
  search-field:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    height: 40px
  switch-on:
    backgroundColor: "{colors.primary}"
    rounded: "{rounded.pill}"
    width: 64px
    height: 28px
  switch-off:
    backgroundColor: "{colors.surface-4}"
    rounded: "{rounded.pill}"
    width: 64px
    height: 28px
  segmented-control:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.text-secondary}"
    typography: "{typography.meta}"
    rounded: "{rounded.control}"
    height: 48px
  segmented-control-selected:
    backgroundColor: "{colors.text}"
    textColor: "{colors.background}"
    rounded: "{rounded.artwork}"
  menu:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.menu}"
    width: 240px
  menu-item:
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.row}"
    height: 44px
  dialog:
    backgroundColor: "{colors.surface-3}"
    textColor: "{colors.text}"
    typography: "{typography.row-title}"
    rounded: "{rounded.sheet}"
    width: 320px
    padding: 20px
  sheet:
    backgroundColor: "{colors.surface-1}"
    textColor: "{colors.text}"
    rounded: "{rounded.sheet}"
  snackbar:
    backgroundColor: "{colors.surface-4}"
    textColor: "{colors.text}"
    typography: "{typography.body-small}"
    rounded: "{rounded.group}"
    padding: 16px
  tab-bar:
    backgroundColor: "{colors.glass-base}"
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.pill}"
    height: 64px
    width: 440px
  tab-bar-selected:
    backgroundColor: "{colors.selected-fill}"
    textColor: "{colors.text}"
  artwork:
    rounded: "{rounded.artwork}"
    size: 56px
  artwork-hero:
    rounded: "{rounded.panel}"
    size: 64px
  badge:
    backgroundColor: "{colors.surface-4}"
    textColor: "{colors.text}"
    typography: "{typography.badge}"
    rounded: "{rounded.pill}"
  light-page:
    backgroundColor: "{colors.light-background}"
    textColor: "{colors.light-text}"
  light-card:
    backgroundColor: "{colors.light-surface-2}"
    textColor: "{colors.light-text}"
    rounded: "{rounded.card}"
  light-button-primary:
    backgroundColor: "{colors.primary-light-mode}"
    textColor: "{colors.light-background}"
    rounded: "{rounded.pill}"
    height: 56px
  light-secondary-text:
    backgroundColor: "{colors.light-background}"
    textColor: "{colors.light-text-secondary}"
  light-destructive-text:
    backgroundColor: "{colors.light-background}"
    textColor: "{colors.light-destructive}"
  light-divider:
    backgroundColor: "{colors.light-separator}"
  light-surfaces:
    backgroundColor: "{colors.light-surface-1}"
    textColor: "{colors.light-text}"
  light-surfaces-raised:
    backgroundColor: "{colors.light-surface-3}"
    textColor: "{colors.light-text}"
  light-surfaces-top:
    backgroundColor: "{colors.light-surface-4}"
    textColor: "{colors.light-text}"
  night-sky-button-primary:
    backgroundColor: "{colors.night-sky-primary}"
    textColor: "{colors.night-sky-background}"
    rounded: "{rounded.pill}"
  night-sky-page:
    backgroundColor: "{colors.night-sky-background}"
    textColor: "{colors.text}"
  night-sky-surfaces:
    backgroundColor: "{colors.night-sky-surface-1}"
    textColor: "{colors.text}"
  night-sky-card:
    backgroundColor: "{colors.night-sky-surface-2}"
    textColor: "{colors.text}"
  night-sky-raised:
    backgroundColor: "{colors.night-sky-surface-3}"
    textColor: "{colors.text}"
  night-sky-top:
    backgroundColor: "{colors.night-sky-surface-4}"
    textColor: "{colors.text}"
  night-sky-glass:
    backgroundColor: "{colors.night-sky-glass-base}"
    textColor: "{colors.text}"
  night-sky-glow:
    backgroundColor: "{colors.night-sky-glow}"
  night-sky-light-button:
    backgroundColor: "{colors.night-sky-primary-light-mode}"
    textColor: "{colors.light-background}"
  solar-button-primary:
    backgroundColor: "{colors.solar-primary}"
    textColor: "{colors.solar-background}"
    rounded: "{rounded.pill}"
  solar-page:
    backgroundColor: "{colors.solar-background}"
    textColor: "{colors.text}"
  solar-surfaces:
    backgroundColor: "{colors.solar-surface-1}"
    textColor: "{colors.text}"
  solar-card:
    backgroundColor: "{colors.solar-surface-2}"
    textColor: "{colors.text}"
  solar-raised:
    backgroundColor: "{colors.solar-surface-3}"
    textColor: "{colors.text}"
  solar-top:
    backgroundColor: "{colors.solar-surface-4}"
    textColor: "{colors.text}"
  solar-glass:
    backgroundColor: "{colors.solar-glass-base}"
    textColor: "{colors.text}"
  solar-glow:
    backgroundColor: "{colors.solar-glow}"
  solar-light-button:
    backgroundColor: "{colors.solar-primary-light-mode}"
    textColor: "{colors.light-background}"
  page:
    backgroundColor: "{colors.background}"
    textColor: "{colors.text}"
  page-secondary-text:
    backgroundColor: "{colors.background}"
    textColor: "{colors.text-secondary}"
  hint-text:
    textColor: "{colors.text-tertiary}"
  divider:
    backgroundColor: "{colors.separator}"
  control:
    backgroundColor: "{colors.control-fill}"
  control-pressed:
    backgroundColor: "{colors.pressed-fill}"
  artwork-ring:
    backgroundColor: "{colors.artwork-outline}"
  glass-rim:
    backgroundColor: "{colors.glass-edge}"
  ambient-glow:
    backgroundColor: "{colors.glow}"
---

# Zenith

The shared design for every Zenith app: **Zenith Music** (Android, a fork of Melo), **Zenith Tracker**, **Zenith Streaming** and the **Zenith website**. Zenith Music is the reference: its values were measured from the code in the December 2026 audit (`design/audit-2026-12/`). The other apps move toward this file.

Status: alpha. Decided by Salim on 2026-12-05: **Inter** is the family font, and **switches use the theme accent**. This file is the base of a new suite: Zenith Tracker and Zenith Streaming take on Zenith Music's design and UX features, and the website is rebuilt on it.

## Overview

Zenith feels like a quiet room at night with one lamp on. Pages are near-black with a hint of the theme's colour. One jewel accent carries every action. Surfaces are glass that takes its tint from what's playing or what's on screen. Big text is bold and tight, small text is calm and neutral. Motion has weight: things a finger moves use springs; fades and colour changes use three fixed durations.

Three themes, one choice: the theme follows the app icon the user picks (Zenith, Night Sky, Solar). There's no separate theme setting.

Principles:

1. **One accent, used for doing things.** Play, selected tab, progress, primary buttons, links. Never decoration.
2. **Content gives the colour.** A cover, poster or artwork tints its own page, with text kept at 4.5:1 contrast or better.
3. **Glass with a plain fallback.** Glass, then Frost, then Solid, chosen by what the device can do and what the user prefers.
4. **Calm by default, alive on contact.** Nothing moves by itself except the ambient glow. Touch gets a press, a haptic and a spring.
5. **Every token has a job.** Colours, sizes and durations are named by what they're for, never by what they look like.

## Colors

Each theme has the same nine slots: accent (dark), accent (light mode), page, four surface steps, glow, glass base.

| Slot | Zenith (default) | Night Sky | Solar | Job |
|---|---|---|---|---|
| primary | #4FD1C5 | #B9A6FF | #FFB86B | accent on dark pages: play, selected tab, progress, primary button |
| primary-light-mode | #0F766E | #5B3FD1 | #B45309 | the same accent deepened for white pages |
| background | #07090A | #0A0718 | #0D0A08 | the page |
| surface-1 | #0E1314 | #120D25 | #15110E | sheets, lowest raised surface |
| surface-2 | #151C1D | #1A1431 | #1D1915 | cards, grouped lists |
| surface-3 | #1F2829 | #251D40 | #29231D | controls, menus, dialogs |
| surface-4 | #2B3537 | #312851 | #352E26 | top layer, snackbars, switch tracks |
| glow | #2FB7AA | #7C5CFF | #FF9F43 | ambient light behind Home when nothing plays |
| glass-base | #0E1415 | #130E28 | #17120E | the near-black dark glass is laid in |

Every accent passes 4.5:1 on its page and its light-mode twin passes 4.5:1 on white (pinned by `ZenithPaletteTest` in Zenith Music).

**Ink is shared by all themes:**
- **text #FAFAFA:** main text. Secondary #8E8E93; tertiary is text at 32 %.
- **Fills are text-at-opacity**, so they work on any surface: control 10 %, selected 18 %, pressed 8 %, cover outline 12 %, glass rim white 10 %.
- **destructive #FF453A** (light #D70015): only for actions that delete. Errors are not red by default; they're written out.

**Light mode** uses neutral surfaces (#FFFFFF, #F7F7FA, #F2F2F7, #E5E5EA, #D1D1D6) with the deepened accent. Ink #111111, secondary #6E6E73.

**Colour from content:**
- Build the page palette from the artwork in HCT: page tone 10 (light 96), raised tone 20 (light 89), accent tone 80 (light 40).
- Then walk the text tone in steps of 2 until it reaches 4.5:1.
- Greyscale artwork (chroma under 8) uses the theme's neutral palette.
- Fade between palettes over 320 ms when the artwork is new, and snap when it's already known.
- The now-playing accent is clamped to lightness 0.62–0.78 on dark pages (0.30–0.44 on light) and to saturation of at least 0.55.

**Status and navigation bars:** transparent. Icon colour follows the page's luminance (dark icons above 0.55).

## Typography

**Inter** is the family font (decided 2026-12-05). It's free (OFL), close to SF Pro and works everywhere: Android, web and React Native. The fallback is `system-ui, -apple-system, Roboto, sans-serif`. It replaces Apple's SF Pro Display in Zenith Music, which isn't licensed for Android or the web, and the system font on the current website. Inter runs slightly wider than SF Pro, so keep the negative tracking in the table.

The wordmark is **Doto** (OFL) in capitals, as a dot-matrix "ZENITH MUSIC", "ZENITH TRACKER" and so on.

| Token | Size / line | Weight | Tracking | Job |
|---|---|---|---|---|
| display | 38 / 44 | 700 | -0.6 | the one big number or name |
| large-title | 34 / 41 | 700 | -0.4 | top of Home, Library, Search |
| page-title | 28 / 34 | 700 | -0.3 | page or sheet title |
| section-title | 22 / 28 | 700 | -0.25 | section header |
| card-title | 20 / 25 | 700 | -0.2 | heading inside a card |
| row-title | 17 / 22 | 600 | -0.2 | list row and card title |
| label | 15 / 20 | 600 | -0.1 | buttons, emphasised small text |
| body | 16 / 22 | 400 | -0.1 | running text |
| body-small | 14 / 19 | 400 | 0 | a row's second line |
| meta | 13 / 18 | 500 | 0 | metadata, chips, segmented labels |
| caption | 12 / 16 | 400 | 0 | captions |
| badge | 11 / 13 | 600 | +0.1 | badges |

Rules: big text is bold and tight, small text is neutral. Sizes scale with the system font size (`sp` on Android, `rem` on the web). Don't set text below 11. No uppercase except the wordmark and tiny badges.

## Layout

- **Spacing:** 4-point steps of 4, 8, 12, 16, 20, 24, 32 and 48. Nothing in between.
- **Page gutter** 16 (32 on screens ≥ 768 px wide). Gap between rows 8 (3 in compact lists), between sections 32.
- **Cover sizes:** 40 tiny, 48 compact, 56 list, 64 hero. Shelf card 150 wide, so two whole cards and the edge of a third show. Grid cards at least 140.
- **List rows:** at least 72 tall (56 art + 8 + 8). Art-to-text gap 12. Divider inset 84 (16 + 56 + 12).
- **Touch targets:** drawn 40, touchable 48, always. Primary buttons 56, others 48.
- **Floating bars** (tab bar, mini player) are at most 440 wide and centred on tablets. Their side gutter matches the page gutter.
- **Content width** on the web: 1120–1240 max.
- **Edge to edge:** pages run under the status and navigation bars. Only bars and sheets add insets. One shared "content bottom inset" token clears the floating bar and mini player; screens don't each guess it.
- **Icons:** 16, 20, 24 and 32.

## Elevation & Depth

Depth comes from **surface steps and glass**, not big shadows.

**Glass has three styles, picked by the user:**

| Style | Recipe | Web |
|---|---|---|
| Glass | blur 10, saturation 0.9, transparency 0.9, a slight lens (Android 13+), 0.5 rim at white 10 %, top sheen white 22 % → 4 % at 35 % → 0 | `backdrop-filter: blur(10px) saturate(.9)`, 0.5px inset border, linear-gradient sheen |
| Frost | blur 24, glass-base at 65 % (light #F7F7F9 at 60 %), +15 % where text sits | `backdrop-filter: blur(24px)` over glass-base at 0.65 |
| Solid | surface-2, 0.5 edge | plain background |

- **Fallback chain:** Glass needs blur (Android 12 / `backdrop-filter`); otherwise Frost; otherwise Solid. Wherever text sits on glass, the fill is raised, never the contrast lowered.
- **Glass tint:** the user can tint glass with the song colour (default), white, black, blue #3D7BFF, purple #9B5CFF, pink #FF4F9A, orange #FF8A3D or green #34C77B. The tint washes over the theme's glass-base.
- **Shadows:** only on popovers when they aren't frosted (24 blur, black 30 %), the glass default (24 blur, y 4, black 10 %), and the selection pill (12 blur, y 2, black 30 %). Never on cards.
- **Covers** always carry a 1-px ring at text 12 % so dark art doesn't melt into the page.

## Shapes

Corner ladder by job:
- **4 / 6:** tiny marks, small art
- **8:** cover art
- **10:** controls (segmented track)
- **12:** cards, fields
- **14:** menu rows
- **16:** tiles
- **18:** grouped lists, snackbars
- **20:** panels, hero art
- **22:** docked bars
- **24:** popups
- **26:** menus
- **28:** sheets (top corners only) and dialogs
- **pill:** buttons, chips, the tab bar

Nested corners: inner radius = outer radius − padding. Use smooth (squircle) corners where the platform allows.

## Components

All controls share one recipe: glass or surface-3 fill, no ripple, press = scale 0.96 plus pressed-fill, spring (damping 0.8, stiffness 650), and a haptic where it means something.

- **Buttons:** primary (accent fill, page-colour text, 56 tall), secondary (surface-3, 48), text (accent text), destructive (destructive text on surface-2, which keeps it at 4.5:1). One primary per screen.
- **Icon button:** drawn 40, touch 48.
- **Chip:** drawn 34, touch 48. Selected = accent fill. On artwork-tinted pages, chips use glass with the page accent at 86 %.
- **List row** (72) and **grouped list** (surface-2, radius 18, hairlines at the text edge, rows inside are flat). Long-press starts selection; a numbered badge shows the order.
- **Text field** 46 (radius 12) with a caption label above. **Search field** 40 pill with a clear button that fades in over 150 ms.
- **Switch** 64 × 28 track, 40 × 24 thumb. Press stretches the thumb ×1.18 from the edge it's leaving. "On" is the theme accent (decided 2026-12-05), so Night Sky and Solar get their own switches. Zenith Music's system green is to be replaced.
- **Segmented control:** surface-3 track (radius 10, padding 4), white thumb with black label. Touch height at least 48 (today's 36 is too small).
- **Selection pill** (tab bar and segmented control): it lifts while moving (+9 in height, a lens ×1.2), stretches with acceleration (±12 %), overshoots a little and lands flat. Travel spring stiffness 280, damping 31.4; lift stiffness 250, damping 19–22. Reduced motion makes it snap.
- **Menu:** hangs from its button, grows from the button's centre, 220–280 wide, radius 26, rows 44, icons trailing at 20. Taps between rows stay on the menu; tap outside closes it.
- **Dialog:** 320 wide, radius 28, centred title, side-by-side buttons under a hairline, each cell at least 52 tall.
- **Sheet:** surface-1, top radius 28, opens with a critically damped spring (stiffness 195) that carries the finger's speed. Drag down 72 or fling to close.
- **Snackbar / undo bar:** a capsule with the message, Undo and close; an accent fill drains over 4 s as the countdown. Prefer undo to "Are you sure?".
- **Empty / error state:** a 48 icon, a card-title, a body message up to 320 wide, and at most one action.
- **Loading:** skeletons shaped exactly like the final content (a square cover stays square), shimmering for 1.4 s. Shimmer stops under reduced motion.
- **Update card:** one card with phases (offer → downloading → ready / failed → notes); only the lower half cross-fades.
- **Logo:** the Z on a 120 grid (`M38,38H74L42,82H82`, stroke 8, round caps) inside the family ring (r46, stroke 4), with each app's sign at the top right: Tracker a dot, Streaming a play mark, Music a note. Every logo file is generated from one script (`design/zenith/gen_logo_drawables.py`).

## Do's and Don'ts

Do:
- Take every size, radius, colour and duration from this file.
- Let content tint its page, and check text contrast at 4.5:1.
- Give every animation a reduced-motion path (snap or a short fade).
- Send every vibration through the one haptics layer, so the setting can turn it off.
- Keep covers inside their outline ring, and placeholders the same shape as the final art.
- Put every visible word in the translation files.

Don't:
- Don't use one-off sizes or durations. Zenith Music has about 1,700 raw sizes and 25 stray durations; the new apps start clean.
- Don't hard-code iOS greys (#1C1C1E) or old Melo colours (plum, navy, crimson) in chrome. Use the theme's surfaces.
- Don't use more than one "disabled" opacity. It's 0.38.
- Don't delay an action to show a press (Zenith Music's song sheet waits 180 ms). Act at once and animate at the same time.
- Don't ship Apple fonts or SF Symbols outside Apple platforms.
- Don't use toasts. Use the snackbar.

## Motion

| Token | Value | Use |
|---|---|---|
| fast | 150 ms | small fades (clear button, chips) |
| standard | 220 ms | bars showing and hiding, content swaps |
| emphasised | 320 ms | page palette, larger changes |
| easing | cubic-bezier(0.25, 0.1, 0.25, 1) | every timed animation |
| spring-press | damping 0.8, stiffness 900 | press and release |
| spring-move | no bounce, stiffness 500 | things that travel and land |
| spring-bounce | damping 0.6, stiffness 420 | playful arrivals |

Signature moments:
- **Song or title change:** the new cover grows through the old one in soft patches while it sharpens (2.6 s). Page colours cross-fade over 1.4 s, and text colour over 0.9 s. Skipping never flashes the default colours. On the web: a mask-image noise reveal plus a filter blur.
- **Ambient glow:** three slow light blobs on a 36 s loop, stepped at 8 fps, paused while touching, hidden under reduced motion.
- **Popups:** grow from their anchor (spring 0.74 / 520, scale 0.5 → 1, opacity over the first 35 %); close in 150 ms.
- **Launch:** the logo draws itself (ring fades in, the Z traces, the sign appears, about 1 s), then the screen opens like an iris from the logo (700 ms).
- Animate in the draw step only (transform and opacity on the web), and step expensive effects such as blur in fixed increments.

## Haptics

There are 11 named feelings, never raw strengths: Tick, Tap, Select, ToggleOn (rises), ToggleOff (falls), SkipNext (speeds up), SkipPrevious (mirrors it), Resume (swells), Pause (lands then releases), Expand and Slam. Each one is under 65 ms, tuned per device, and off when the system or app setting says so. The web skips haptics.

## Platform mapping

| Token | Android (Compose) | Web (CSS) | React Native |
|---|---|---|---|
| colours | `ZenithPalette` + `MeloColors` roles | `--z-primary`, `--z-surface-2`, … per `[data-theme]` | theme object from this file |
| type | `Type.kt` styles in `sp` | `--z-text-*` in `rem` | `fontSize` × font scale |
| spacing / radius | `MeloLayout` | `--z-space-*`, `--z-radius-*` | same numbers |
| glass | `MeloGlass` (Glass / Frost / Solid) | `backdrop-filter` + `@supports` fallback | `expo-blur` + solid fallback |
| motion | `MeloMotion` + `LocalReducedMotion` | `--z-dur-*`, `@media (prefers-reduced-motion)` | Reanimated springs |

Export from this file with `npx @google/design.md export --format css-tailwind DESIGN.md` (or `dtcg` for a tokens.json).

## Migration notes

- **Zenith Music:** already on these colours. Still to do: switch to Inter, accent switches, menus and sheets taking theme surfaces, one disabled opacity, and routing raw sizes and durations through tokens over time (lightly, to keep Melo merges easy).
- **Zenith website** (Zenith app repo): today it uses teal #80CBC4 / #26A69A on #0E1111 with the system font. It moves to #4FD1C5 on #07090A, Inter, and these radii (its 8 / 12 / 16 / 22 become 8 / 12 / 16 / 22 from this ladder, so they already match).
- **Zenith Tracker and Streaming:** adopt the palette slots, the type scale and the component recipes, and keep their own logo sign (dot, play mark). They also take on these Zenith Music features:
  - the liquid selection pill (tab bar, segmented control)
  - pages tinted by their poster or cover, with the 4.5:1 text check
  - the cover-blend change between items
  - named haptics
  - swipes with resistance, and undo bars instead of confirmations
  - the grouped settings list with search across every page
  - the small control kit (buttons, fields, menu, snackbar, top bar) in glass
  - the Glass, Frost and Solid fallback chain
  - the logo generator
- **Zenith website:** rebuilt from scratch on this file, as the home of the whole suite.
