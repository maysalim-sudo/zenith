# Zenith themes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Melo's five icon colours with three Zenith themes (Zenith by default, Night Sky, Solar). Each theme recolours the launcher icon, splash screen, logo, accent, surfaces and glass.

**Architecture:** `AppIcon` (Melo's icon enum) gains a `ZenithPalette`. `MeloTheme` builds its colour scheme from the live icon's palette. The glass fill takes its base tint from a `LocalZenithPalette` composition local. All logo assets are vector drawables drawn from one Z-and-note geometry.

**Tech Stack:** Kotlin, Jetpack Compose Material 3, Android vector/animated-vector drawables, JUnit 4 unit tests.

**Spec:** `docs/superpowers/specs/2026-12-04-zenith-themes-design.md`

## Global Constraints
- Theme values:
  - Zenith: accent `#4FD1C5`, background `#07090A`
  - Night Sky: accent `#B9A6FF`, background `#0A0718`
  - Solar: accent `#FFB86B`, background `#0D0A08`
- Logo: the Z stroke `M38 38H74L42 82H82` on a 120 grid (stroke 8, round caps), the ring `r46` (stroke 4), and a music note at the top right.
- Light mode stays, with an accent darkened for white backgrounds. Contrast must be ≥ 4.5:1 for accent on background, in both dark and light.
- Every feature stays: the glass options, album-derived player colours, and light/dark/system appearance.
- New strings go in all six locales (`TranslationsTest`).
- Gradle runs inside `systemd-run --user --scope -p MemoryMax=12G -p MemorySwapMax=0`.

## Review Focus
1. **Upgrade from a Melo backup or install with an old icon alias enabled.** If none of the new aliases is enabled, the app falls back to Zenith, and the launcher always has an entry. Pinned by `defaultIsZenith`.
2. **Light mode accent legibility.** Accent text must stay readable on white. Pinned by the contrast test.
3. **Glass with the user's own tint.** The user tint still washes over the theme base. `glassFill` with a tint must still differ from the result without one.
4. **Android 8–11 starting window.** `launch_background*` must reference only drawables that exist. The build's resource linking catches this.
5. **Pull-to-refresh mark.** The animation still runs with the Z in place of the M (checked by eye on device later; noted as unverified).

---

### Task 1: Palette and icon enum

**Files:**
- Create: `app/src/main/java/in/melo/ui/theme/ZenithPalette.kt`
- Modify: `app/src/main/java/in/melo/data/AppIcon.kt`
- Modify: `app/src/main/res/values*/ui_strings.xml` (labels)
- Test: `app/src/test/java/in/melo/ui/theme/ZenithPaletteTest.kt`

**Interfaces:**
- Produces:
  - `data class ZenithPalette(accentDark: Color, accentLight: Color, background: Color, surfaceLadder: List<Color> /*4 steps*/, glow: Color, glassBase: Color)`
  - `fun contrast(a: Color, b: Color): Double`
  - `AppIcon.ZENITH / NIGHT_SKY / SOLAR`, each with `.palette`; `AppIcon.Default == ZENITH`
  - aliases `LauncherZenith`, `LauncherNightSky`, `LauncherSolar`
  - drawables `app_icon_preview_zenith|night_sky|solar`
  - strings `app_icon_zenith|night_sky|solar` ("Zenith", "Night Sky", "Solar"; theme names stay untranslated)

- [ ] Test: `defaultIsZenith`, `threeThemes` (entries are exactly the three), and `accentReadable` (for every palette, `contrast(accentDark, background) >= 4.5` and `contrast(accentLight, Color.White) >= 4.5`).
- [ ] Implement the palette and enum. Keep `markDark` and `markLight` as (Z colour, note colour). `ambient` is the palette glow.
- [ ] Run the test; it passes.

### Task 2: Logo assets

**Files:**
- Create:
  - `drawable/zm_launcher_fg_{zenith,night_sky,solar}.xml`
  - `drawable/zm_launcher_mono.xml`
  - `drawable/app_icon_preview_*.xml`
  - `drawable/splash_logo_*.xml` and `splash_logo_lit_*.xml`
  - `drawable/launch_background_*.xml`
- Rewrite:
  - `mipmap-anydpi/ic_launcher*.xml`
  - `ic_stat_melo.xml`
  - `ic_melo_mark.xml`
  - `values/launcher_colors.xml`
  - `values*/styles.xml` (`Theme.Melo.NightSky`, `Theme.Melo.Solar`)
  - the manifest aliases
- Delete: Melo's PNG foregrounds and previews, and the old splash/launch drawables.

- [ ] Write the vectors. Adaptive foreground: 108 dp canvas, mark inside the central 66 dp. The splash animates `trimPathEnd` on the Z over 700 ms, then fades the note in.
- [ ] Grep for references to the deleted names. No hits.

### Task 3: Wire the theme

**Files:**
- `ui/theme/Theme.kt`: `MeloTheme` reads `AppIcon.live` and builds a dark scheme from the palette (`primary` = accent, `background`/`surface*` from the ladder) and a light scheme (Melo's light, `primary` = `accentLight`). It provides `LocalZenithPalette`.
- `ui/glass/MeloGlass.kt`: `glassFill` and `frostFill` take `base: Color?`; the composable callers pass the palette's `glassBase` in dark mode.
- `presentation/components/MeloMark.kt`: draws the Z and note instead of the two peaks, keeping the pull stretch, the bounce and the gleam.
- `ui/launch/MeloLaunchIris.kt`: maps to the new drawables.
- `MainActivity.kt`: the window background is the palette background.

- [ ] Implement.
- [ ] Unit test `glassTintStillApplies`.

### Task 4: Build, test, commit
- [ ] `./gradlew :app:assemblePhoneDebug :app:testPhoneDebugUnitTest --tests '*ZenithPaletteTest' --tests '*TranslationsTest' --tests '*GitHubReleaseTest' --tests '*Glass*'` succeeds.
- [ ] Commit `Zenith themes: Zenith, Night Sky and Solar replace Melo's icon colours`.
