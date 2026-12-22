# Player controls and settings: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The thirteen new player controls behind one glass gear menu (pages, like YouTube) and an "All settings" glass window, on the phone and the desktop.

**Architecture:**
- New settings live in the `player` slice of the settings store.
- The app turns them into player commands: new `PlayerCommand` variants, checked in `protocol.ts`.
- Both players carry the commands out:
  - `frame.js`, in the server's frame (phone, Windows);
  - `OwnVideo`, Zenith's own video (Linux).
- Pure logic sits in `controls.ts`, so the screens stay thin.
- `PlayerMenu.tsx` and `PlayerSettings.tsx` replace `PlayerPanel.tsx`, keeping every row it had.

**Tech Stack:**
- Expo 58 and react-native-web;
- Zenith's kit (`src/ui/kit`: `Glass`, `Group`/`Row`, `Switch`, `Segmented`, `IconButton`);
- `expo-document-picker` (new: the phone's subtitle file);
- Web Audio (volume boost, Linux own video);
- `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-22-player-controls-design.md`

## Global Constraints
- **Every existing feature stays**, including lock, gestures, the server's own controls, quality and the server list.
- **Defaults:**
  - countdown 10 s;
  - skip length 10 s;
  - skip intro on;
  - remember volume and speed on;
  - subtitles M, white, with the box, not raised;
  - fit;
  - boost off.
- **Not kept:** subtitle timing and the sleep timer (per video).
- **Choices:**
  - countdown Off/5/10/15 s; skip 5/10/15/30 s;
  - subtitle sizes S/M/L/XL; colours white/yellow/teal/pink;
  - timing −10…+10 s in 0.5 s steps;
  - fit Fit/Fill/Stretch; boost Off/150 %/200 %;
  - sleep Off / after this episode / 30 min / 60 min.
- **Skip intro:** episodes only, shown from 0:30 to 5:00, jumps 85 s, then hidden for that episode.
- **Keys (desktop):** Space, ←/→ (skip length), ↑/↓ volume ±0.1, F, M, C (next subtitle track, then off), N, Esc.
- **Look:** glass follows the Glass/Frost/Solid setting; Reduce Motion is respected; Inter, theme accent.
- **Bounds:** every frame command is bounded in `checkCommand`. An added subtitle file holds at most 20000 cues, with cue text at most 500 characters.
- **No subagents.** Gradle and cargo run only under `systemd-run --user --scope -p MemoryMax=12G -p MemorySwapMax=0`.

## Review Focus
1. **Subtitle timing on a server's track:** shifting twice (+0.5, +0.5) must land at +1.0, not +1.5 from a stale base. The shift is applied relative to the original cue times, kept per cue.
2. **A track added from a file while the server's player replaces its own tracks:** it stays in the list and stays selectable.
3. **The sleep timer "after this episode" with autoplay on:** playback stops at the end, and the next episode does not start.
4. **Remember volume and speed:** a saved speed from a server that offers 2× still applies, clamped by `checkCommand`, on a player that just started. It applies once per video, not on every state report.
5. **Keyboard shortcuts while typing:** keys typed in a text field (Search) must not control the player.

Each line has its test in the owning task (Task 3 covers 1, 3, 4 and 5; Task 4 covers 2).

---

### Task 0: Commit the subtitle work already done
- [ ] `npm test` → expect 282 pass. Commit the subtitle files by path:
  - `frame.js`, `frame.generated.js`, `subtitleFind.ts`, `ownSubtitles.ts`, `ownVideo.web.ts`, `ownStream.ts`, `protocol.ts`, `wrapper.html`;
  - `PlayerSurface.web.tsx`, `bridge.generated.ts`, `scripts/frame.mjs`;
  - `src-tauri/src/lib.rs`, `src-tauri/src/player.rs`;
  - `tests/watch-subtitles.test.ts`, `tests/watch-own-stream.test.ts`, and the desktop plan doc.

  Message: `desktop: subtitles in Zenith's own player`.

### Task 1: The new settings

**Files:** Modify `src/watch/store/settingsModel.ts`. Test `tests/watch-settings.test.ts`.

**Interfaces — Produces:** these fields on `Settings['player']`:

```ts
countdown: 0 | 5 | 10 | 15;
skipSeconds: 5 | 10 | 15 | 30;
skipIntro: boolean;
remember: boolean;
remembered: { volume: number; rate: number } | null;
subtitleSize: 'S' | 'M' | 'L' | 'XL';
subtitleColour: 'white' | 'yellow' | 'teal' | 'pink';
subtitleBox: boolean;
subtitleRaise: boolean;
fit: 'fit' | 'fill' | 'stretch';
boost: 1 | 1.5 | 2;
```

- [ ] **Tests:**
  - `old saved settings get the new defaults`: `mergeSettings({player:{gestures:false}}).player` deep-equals the defaults above, with `gestures:false`.
  - `odd values fall back`:
    - `countdown:7` → 10; `skipSeconds:'x'` → 10; `boost:3` → 1;
    - `remembered:{volume:2, rate:9}` → `{volume:1, rate:4}` (clamped);
    - `remembered:'x'` → null.
- [ ] Run `node --test tests/watch-settings.test.ts`: FAIL.
- [ ] Implement it in `DEFAULT_SETTINGS` and `mergeSettings`, using the existing `oneOf`/`bool`.
- [ ] Run it again: PASS. Commit `player: settings for the new controls`.

### Task 2: The new commands

**Files:** Modify `src/watch/player/types.ts` and `protocol.ts`. Test `tests/watch-protocol.test.ts`.

**Interfaces — Produces:**

```ts
type SubtitleStyle = { size: 'S'|'M'|'L'|'XL'; colour: 'white'|'yellow'|'teal'|'pink'; box: boolean; raise: boolean };
// new PlayerCommand variants:
{ action: 'setFit'; fit: 'fit'|'fill'|'stretch' }
{ action: 'setBoost'; gain: 1|1.5|2 }
{ action: 'setSubtitleStyle'; style: SubtitleStyle }
{ action: 'setSubtitleDelay'; seconds: number }          // −10..10, a multiple of 0.5
{ action: 'addSubtitles'; label: string; cues: Cue[] }   // Cue from ownSubtitles.ts
// PlayerState gains:
ownVideo?: true  // set by OwnVideo; checkState keeps it only when === true
```

- [ ] **Tests:** each new command round-trips through `checkCommand`. Each of these is null:
  - `seconds: 0.3`, `seconds: 11`;
  - `gain: 3`, `fit: 'zoom'`;
  - `style` with `size: 'XXL'`;
  - more than 20000 cues; a cue with `end <= start`.

  Cue text longer than 500 characters is cut, and the label is cut to 80. `checkState({...valid, ownVideo: true}).ownVideo === true`, and `ownVideo: 'yes'` is dropped.
- [ ] FAIL → implement → PASS → `npm run frame` (the wrapper gets the new checks). Commit `player: commands for fit, boost, subtitle look, timing and files`.

### Task 3: Pure control logic

**Files:** Create `src/watch/player/controls.ts`. Test `tests/watch-controls.test.ts`.

**Interfaces — Produces:**

```ts
cueCss(style: SubtitleStyle): string        // the ::cue rule text
CUE_LINE_RAISED = -4                        // cue.line when raised; 'auto' otherwise
shifted(original: {start:number;end:number}, seconds: number): {start:number;end:number}  // never below 0
showSkipIntro(o: {isEpisode:boolean; time:number; used:boolean; enabled:boolean}): boolean
INTRO_JUMP = 85
type Sleep = { mode: 'off'|'episode'|'30'|'60'; startedAt: number }
sleepDue(s: Sleep, now: number, ended: boolean): boolean
keyAction(e: {key:string; target:{tagName?:string; isContentEditable?:boolean}}):
  'toggle'|'back'|'forward'|'volUp'|'volDown'|'fullscreen'|'mute'|'subtitle'|'next'|'close'|null
nextSubtitle(tracks: number, current: number): number   // 0..n-1 then -1
rememberedCommands(r: {volume:number;rate:number}|null): PlayerCommand[]
menuRows(o: {state: PlayerState|null; s: Settings['player']; server: string}): {key:'subtitles'|'speed'|'quality'|'fit'|'boost'|'sleep'|'server'; value:string}[]
```

- [ ] **Tests (spec values):**
  - `cueCss`: contains `font-size: 4.5vh` for M (S 3.5vh, L 5.5vh, XL 7vh); `color: #F6E05E` for yellow (white `#FFFFFF`, teal `#4FD1C5`, pink `#FF8FB8`); `background-color: rgba(0,0,0,0.6)` with the box, `transparent` plus a text shadow without it.
  - `shifted({start:10,end:12}, 0.5)` → `{10.5, 12.5}`; `shifted({start:0.2,end:1}, -1)` → start 0. Review Focus 1: applying `shifted(orig, 1)` after `shifted(orig, 0.5)` gives 11, not 11.5.
  - `showSkipIntro`: true at 30 and 300, false at 29, 301, when used, for a movie, or when the setting is off.
  - `sleepDue`:
    - 'episode' is due only when `ended`; Review Focus 3: it is true when ended, even with autoplay.
    - '30' is due at `startedAt + 30*60000` and not 1 ms before.
    - 'off' is never due.
  - `keyAction`:
    - `' '`→toggle, `ArrowLeft`→back, `f`/`F`→fullscreen, `Escape`→close, `x`→null.
    - Review Focus 5: any key with target `INPUT`, `TEXTAREA` or contentEditable → null.
  - `nextSubtitle(2,-1)`=0, `(2,0)`=1, `(2,1)`=-1, `(0,-1)`=-1.
  - `rememberedCommands({volume:0.4, rate:1.5})` → `[setVolume 0.4, setRate 1.5]`; null → `[]`. Review Focus 4: each command passes `checkCommand`.
  - `menuRows`:
    - has no `boost` row unless `state.ownVideo`;
    - values: `Español` (showing track) or `Off`; `Normal` for rate 1, else `1.5×`; quality as reported; `Fit`/`Fill`/`Stretch`; `150 %`; sleep `Off`/`After this episode`/`30 min`/`60 min`; the server name.
- [ ] FAIL → implement → PASS. Commit `player: control logic`.

### Task 4: The server's frame carries out the commands

**Files:** Modify `src/watch/player/frame.js`. Test `tests/watch-frame-commands.test.ts` runs `FRAME_SCRIPT` in `vm`, with a fake document holding one `<video>` whose `textTracks` is a fake list. Follow the fake-window pattern in `tests/watch-wrapper.test.ts`.

**Interfaces:**
- **Consumes:** Task 2's commands and Task 3's rules, mirrored in plain JS. frame.js can't import, so the test pins the same values.
- **Produces:** frame behaviour:
  - `setFit`: `video.style.objectFit` set to contain, cover or fill.
  - `setSubtitleStyle`: one `<style id="zp-cue">` in the frame's head holding `cueCss`'s rule, and every cue's `line` set (−4 raised, 'auto' otherwise).
  - `setSubtitleDelay`: each cue's original times are kept in a WeakMap, and the cues are set to original + seconds.
  - `addSubtitles`: `video.addTextTrack('subtitles', label)` with its cues. It is shown in the state's `tracks`.
  - `setBoost`: ignored.
- [ ] **Tests:**
  - `setFit fill` → `objectFit === 'cover'`.
  - `setSubtitleStyle` twice → one style element.
  - `setSubtitleDelay 0.5` then `1` → a 10–12 cue sits at 11–13.
  - `addSubtitles` → the next state report lists the label. Review Focus 2: after the page adds another track of its own, ours is still listed and `setTrack` to its index shows it.
- [ ] FAIL → implement → `npm run frame` → PASS. Commit `player: the frame applies fit, subtitle look, timing and added files`.

### Task 5: Zenith's own video carries out the commands (Linux)

**Files:** Modify `src/watch/player/ownVideo.web.ts`, `ownStream.ts` (`ownState` sets `ownVideo: true`), and `tests/watch-own-stream.test.ts`.

- [ ] **Test:** the `ownState` report has `ownVideo === true` and passes `checkState`. FAIL → PASS.
- [ ] **Implement:**
  - the same four commands as Task 4, on the own `<video>`;
  - its `::cue` style goes in a `<style id="zp-own-cue">` in Zenith's page;
  - `setBoost`: create the `AudioContext`, `createMediaElementSource` and `GainNode` once, on the first gain above 1, then set `gain.value`;
  - `stop()` closes the context.
- [ ] Commit `desktop: own video applies fit, boost, subtitle look, timing and files`.

### Task 6: The gear menu and the All settings window

**Files:**
- Create `src/watch/player/PlayerMenu.tsx` and `PlayerSettings.tsx`.
- Delete `PlayerPanel.tsx`.
- Modify `PlayerView.tsx`.

**Interfaces:**
- **Consumes:** `menuRows` (Task 3); settings (Task 1); `Glass`, `Group`, `Row`, `Switch`, `Segmented`, `IconButton`, `Icon`.
- **Produces:**
  - `PlayerMenu({ open, page, onPage, onClose, data, actions })`: `page` is `'root' | 'subtitles' | 'speed' | 'quality' | 'fit' | 'boost' | 'sleep' | 'server'`. Desktop: a glass box above the gear, width 340. Phone: a bottom sheet. Root rows come from `menuRows`; the last row is **All settings**.
  - `PlayerSettings({ open, onClose, tab })`: tabs Playback, Subtitles, Picture & sound, Controls, Server & quality, holding the spec's table. It writes settings with `setPlayerSettings`. The Subtitles tab has a live preview line.
- [ ] **Keep everything from `PlayerPanel`:**
  - the server hint text and "Playing" tag;
  - the quality hint text and "HD" tag;
  - the subtitles "Off" row;
  - the speed choices;
  - the Gestures and Server's own controls switches with their detail text (now in Controls).
- [ ] **The bar:** the Speed icon goes (Speed is in the menu). Subtitles opens the menu on `subtitles`; the gear opens `root`; lock, Next and Fullscreen stay. `preTop`'s settings button opens `root`.
- [ ] **Check:** `npx tsc --noEmit`, `npm test`, then the menu and window in the web build (`npx expo start --web`, opened on `/play/tv/95396?season=1&episode=1`). Screenshot: root, a page, and both windows. Commit `player: gear menu and All settings window`.

### Task 7: The behaviours

**Files:**
- Modify `PlayerView.tsx`, `src/app/play/[type]/[id].tsx` and `gestures.ts` (`SKIP` becomes a parameter).
- Create `src/watch/player/subtitleFile.ts` (phone: `expo-document-picker` plus a read) and `subtitleFile.web.ts` (an `<input type=file accept=".srt,.vtt">`). Each exports `pickSubtitleFile(): Promise<{ name: string; text: string } | null>`.

- [ ] `npx expo install expo-document-picker`.
- [ ] **Wire it up:**
  - skip length → the ±buttons and double-tap;
  - `countdown` → `nextCountdown(endedAt, now, countdown*1000)`, with 0 meaning no countdown;
  - the skip-intro pill (glass), using `showSkipIntro`, jumping `INTRO_JUMP`;
  - the sleep timer state (per video), using `sleepDue`: when due, pause and cancel autoplay;
  - remember: save `{volume, rate}` on change, and send `rememberedCommands` once per video when the first state arrives;
  - on `ready` and on every settings change, send `setFit`, `setBoost` and `setSubtitleStyle`;
  - subtitle timing per video, ±0.5 → `setSubtitleDelay`;
  - Open a file → `parseCues` → `addSubtitles` with the file name as the label, then `setTrack` to it.
- [ ] **Tests:** `tests/watch-gestures.test.ts` gains `double-tap uses the skip length` (15 s → +15, +30). Run `npm test`: PASS.
- [ ] Commit `player: skip length, countdown, skip intro, sleep timer, remember, subtitle files`.

### Task 8: Keyboard shortcuts (desktop)

**Files:**
- Create `src/watch/player/usePlayerKeys.web.ts` (a `keydown` listener on `window` while the player is open, using `keyAction`) and `usePlayerKeys.ts` (does nothing).
- Modify `PlayerView.tsx`; list the keys in Settings › Controls.

- [ ] Wire each action:
  - toggle, back and forward (skip length);
  - volUp/volDown ±0.1, clamped;
  - fullscreen, mute;
  - subtitle (`nextSubtitle`);
  - next (`onNext`);
  - close (the menu or window, else fullscreen off).
- [ ] Run `npm test`. Commit `desktop: player keyboard shortcuts`.

### Task 9: Checks
- [ ] **Linux desktop (dev app, `ZENITH_DEV_EVAL` probes, results through the local log sink):**
  - Severance through vidlink: the menu opens, and Spanish shows at L, yellow, raised;
  - timing +1 s moves the cues;
  - Fill and Stretch;
  - boost 200 % sets the gain;
  - an .srt from disk shows;
  - the keys work.
- [ ] **Phone (the `emulator-5554` virtual phone):** build under `systemd-run`, then:
  - the menu and window look right;
  - a server's subtitles change size and colour;
  - timing works;
  - Volume boost is hidden.
- [ ] `npm test`, `npx tsc --noEmit`, and `cargo test`, all green. Update the desktop plan's notes, and report to Salim.
