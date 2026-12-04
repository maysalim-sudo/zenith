# Zenith Music: three glass themes

Approved by Salim on 2026-12-04, from the mockup canvas "Zenith Music — glass looks" (https://claude.ai/artifact/GqGUQgdYVqLpJUeCpMXdqe).

## Why
Zenith Music should look like itself, not like Melo under a new name. Salim loves Melo's glass. That glass stays; it takes on Zenith's own colours and logo.

## What
- There are three themes. Each one is an app icon choice, because Melo already ties its theme to the icon you pick:
  - **Zenith**: the default. Teal `#4FD1C5` on near-black `#07090A`, matching Zenith Tracker and Zenith Streaming.
  - **Night Sky**: lavender `#B9A6FF` on deep indigo `#0A0718`, with violet and magenta glows.
  - **Solar**: amber `#FFB86B` on warm graphite `#0D0A08`.
- **Melo's five icons are removed** (Mint, Ice Blue, Amethyst, Emerald, Monochrome). This was Salim's option 1.
- **Picking a theme** in Settings › Appearance › App icon changes:
  - the launcher icon
  - the splash screen
  - the in-app logo and pull-to-refresh mark
  - the Home glow
  - the accent colour (primary role: play buttons, selected tab, sliders, progress)
  - the dark page and surface tones
  - the glass's base tint
- **New logo:** Zenith Tracker's Z stroke (`M38 38H74L42 82H82` on a 120 grid), inside the family's faint ring. Tracker has a dot and Streaming has a play mark in the same spot; Music has **a music note**. Each theme uses its own colours.
- **Notification icon:** the plain white Z with its note.

## Constraints
- Keep every feature, and keep light and system appearance. Light mode keeps Melo's light surfaces, with the theme's accent darkened enough to read on white.
- The option to colour the player from the album art stays.
- The glass options stay: transparency, tint, darkness, saturation, blur, and the Frost and Solid styles.
- Album artwork keeps its own colours.
- Touch as few Melo files as possible, so upstream merges stay manageable. The Kotlin package stays `in.melo`.
- Accent text has to stay readable: at least 4.5:1 contrast for text on its background.

## Approaches considered
1. **Map icon to theme (chosen).** Extend Melo's existing `AppIcon` enum with a palette and feed it into `MeloTheme` and the glass fill. Melo's own design already links icon and colour, so this is small.
2. **A separate theme setting, independent of the icon.** More flexible, but it means a new setting, a new screen and saved state. Salim asked for one choice that shows the three options.
3. **Per-screen restyling.** Huge, and it would break every upstream merge.

## Not in this round
- Fonts stay SF Pro. The mockups used Sora, but changing fonts is a later decision.
- Solar's sharper corners in the mockup stay at Melo's current radii.
- Screen layouts don't change.
- The Discord items are parked for the final task.

## Left to the builder
- The exact surface tones for each theme (tinted versions of Melo's grey ladder).
- The splash animation: the Z draws itself, then the note appears.
- Raster previews: use vector drawables wherever Android allows.
