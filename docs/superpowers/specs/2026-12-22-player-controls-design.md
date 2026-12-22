# Zenith player: controls and settings, design

Approved by Salim 2026-12-22, from the mockup "Zenith player controls layout"
(https://claude.ai/artifact/VXGpaRtxwhVzugLnn4KKyf, page "B with glass settings").

## Why

Salim wants thirteen new player controls, all of them. Putting each one on the player
screen would make it a mess. So the controls go behind one gear button, and the rarely
changed ones go into a settings window. The screen stays clean, and everything stays
within two taps.

## What the viewer sees

**The control bar** keeps what it has, apart from the Speed icon, which moves into the menu:
- Subtitles (a shortcut to the menu's Subtitles page);
- Lock (phone);
- Next episode;
- the gear;
- Fullscreen.

**The gear menu** is a glass box above the gear. Each row shows its current value:
- Subtitles · Speed · Quality · Picture · Volume boost · Sleep timer · Server;
- then **All settings** in the accent colour.

Tapping a row opens its choices in the same box, with a back arrow, as YouTube does. A row
that can't work on this screen's player is left out (see "Where each works").

**The menu's pages:**
- **Subtitles:** Off and the tracks; *Open a file…* (.srt or .vtt); size S/M/L/XL; timing in
  0.5 s steps, from −10 s to +10 s, showing "On time" at 0.
- **Speed:** today's speeds.
- **Quality:** Auto plus what the server offers (today's).
- **Picture:** Fit, Fill or Stretch.
- **Volume boost:** Off, 150 % or 200 %.
- **Sleep timer:** Off, after this episode, in 30 minutes, or in 60 minutes.
- **Server:** today's list.

**All settings** is a large glass window: the whole screen as a sheet on the phone, a centred
window on desktop. Tabs run down the left (along the top on a narrow phone):

| Tab | What it holds |
|---|---|
| **Playback** | Next episode: play it by itself (today's setting) and the countdown before it starts (Off, 5, 10 or 15 s). Watching: skip length (5, 10, 15 or 30 s, used by the ±buttons, double-tap and the arrow keys); the Skip intro button on or off; remember volume and speed; where to start (today's resume setting). |
| **Subtitles** | A live preview line; preferred language (today's); size; text colour (white, yellow, teal, pink); a dark box behind the text on or off; raise above the controls on or off. |
| **Picture & sound** | Picture fit; volume boost. |
| **Controls** | Gestures (today's); the server's own controls (today's); the keyboard shortcuts, listed (desktop). |
| **Server & quality** | Server; preferred quality (today's). |

**Skip intro:**
- a glass pill on the video, on episodes only, from 0:30 to 5:00;
- it jumps 85 s forward and then hides for that episode;
- the setting turns it off.

**Keyboard shortcuts, on desktop, always on:**
- Space: play or pause;
- ← / →: skip back or forward by the skip length;
- ↑ / ↓: volume;
- F: fullscreen; M: mute; C: next subtitle track; N: next episode; Esc: close the menu or window.

## The look: Zenith's fingerprint

Zenith's own kit (`src/ui/kit`):
- `Glass` (blur, rim, sheen) for the menu and the window;
- `Grouped` rows, radius 18, with inset hairlines;
- `Switch`;
- `Segmented` for the pill choices;
- the theme accent, and Inter.

The glass style follows the user's Glass / Frost / Solid setting, and Reduce Motion is respected.

## Where each works

The player plays in one of two ways:
- **in the server's frame:** on the phone, and on Windows;
- **in Zenith's own video:** on Linux desktop.

The frame script (`frame.js`) can reach the server's `<video>`. So most controls work in both:

| Control | Server's frame | Own video |
|---|---|---|
| Subtitle size, colour, box, raise | yes: a `::cue` style injected into the frame | yes |
| Subtitle timing | yes: shifts the cues of the frame's text tracks | yes |
| Open a subtitle file | yes: the frame adds a track with the cues Zenith sends | yes |
| Picture fit | yes: `object-fit` on the server's video | yes |
| Volume boost | no: row hidden | yes (Web Audio gain) |
| Speed, skip length, sleep timer, skip intro, countdown, remember volume/speed | yes (app side) | yes |
| Keyboard shortcuts | desktop only | desktop only |

## Rules
- **Every existing feature stays**, including lock, gestures, the server's own controls, quality and the server list.
- **New settings are kept with the others** (`player` in the settings store), with defaults that change nothing for today's users:
  - countdown 10 s;
  - skip length 10 s;
  - skip intro on;
  - remember on;
  - subtitles M, white, with the box, not raised;
  - fit;
  - boost off.
- **Not kept between sessions:** subtitle timing and the sleep timer (both are per video).
- **The frame's new commands** are checked in `protocol.ts` like today's: bounded numbers and known values only.
- **Out of scope:** skip intro that finds the real intro. There is no data source, so it's a fixed 85 s jump.

## Approaches considered
- **A:** small icons, each with its own menu, plus a settings window. It means more icons on the bar.
- **B (picked):** one gear menu with pages, plus All settings in a glass window.
- **C:** a side panel holding everything. It covers a third of the video.

Salim picked B: one clean bar, the familiar YouTube-style menu, and his settings window in glass.
