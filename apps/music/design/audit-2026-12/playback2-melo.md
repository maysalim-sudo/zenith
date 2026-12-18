# playback2: Melo leftovers (Part A)

## Coverage
- 35 files, 10,086 lines. All paths are under `app/src/main/java/in/melo/playback/`.
- Every file was read with the Read tool to its last line (second pass completed after the first pass was only partial). This includes `TrackAnalyzer.kt` (1588 lines) and `TransitionPlanner.kt` (1869 lines), all `smart/`, `loopmix/`, `bitperfect/` (and `usb/`) files, and `bluetooth/BluetoothAudioTracker.kt`.
- Result: the only network code in the chunk is the AutoMix model download. There is no Firebase, Discord, stats endpoint, user-agent string, API key, deep link, notification channel, or user-visible "Melo" text.

## Findings

### 1. AutoMix model download comes from Melo's GitHub release (network, breaks-if-Melo-changes)
- Where: `smart/AutomixModels.kt:56-57`, a `RELEASE_URL` constant. The comment at `:50-54` also names the `automix-models` prerelease.
- What: `https://github.com/aarush-io/melo/releases/download/automix-models/model_` (appends `model_<file>`).
- Users see it? No. Only the Automix model download state in Settings uses it, and I did not check that UI text in this chunk.
- Details: two ONNX models, 23,138,816 and 9,054,206 bytes, about 31 MB. The code pins each one by size and SHA-256 (`:60-69`), so a swapped file is rejected. It uses a bare `OkHttpClient()` (`:29`) with no User-Agent header. No Melo identity is sent, but the user's IP does reach GitHub.
- Risk: breaks-if-Melo-changes. If Melo deletes the release or renames the asset, a fresh Zenith install can never get Automix. Already noted in CLAUDE.md as "for now".
- Action: Salim decides. Safest is to re-upload the two files to a `maysalim-sudo/zenith-music` release tagged `automix-models` (same `model_` names, same hashes) and change this one constant. Keep the URL if Salim is fine depending on Melo.

### 2. Third-party code with licences that must stay (legal-licence, keep)
- Where: 24 file headers.
  - Orchard (SFG5453), AGPL-3.0: the `smart/` files `BeatTracker`, `MelSpectrogram`, `TrackFeatures`, `TrackAnalysis`, `TransitionPlanner`, `TransitionPolicy`, `VocalTracker` (`:2-12` in each). Orchard is also cited as a model in `AudioDecoder.kt:10-13` and `TrackAnalyzer.kt:10`.
  - AutoMix by David Finnegan, AGPL-3.0, via Melo's web player: `smart/LoopMix.kt:3-12`.
  - Mornye (zarzet), LGPL-3.0-only: `bitperfect/ExclusiveTransport.kt`, `MixerTransport.kt`, `usb/UsbDescriptors.kt`, `usb/UsbDirectDevices.kt`, `usb/UsbDirectTransport.kt`, `usb/UsbVolume.kt` (`:5-9`).
  - BitChord Project, Apache-2.0: 13 `bitperfect/` and `bluetooth/` files (`:2-9`).
  - "Kushagra Singh (BitChord adaptation)" and "Melo Project" copyright lines.
- What: for example "Orchard's original source is licensed under the GNU Affero General Public License".
- Users see it? No.
- Risk: legal-licence if removed.
- Action: keep all of it unchanged. The Orchard files say they stay under AGPLv3 inside the GPL project. If Zenith is ever offered over a network or to people outside the group, AGPL section 13 asks for source access. For three friends this is fine. Make sure the README credits list Orchard, Mornye, BitChord and AutoMix (CLAUDE.md already says to keep third-party notices).
- Wording problem: "here into Melo" in the AGPL header of 7 `smart/` files (`BeatTracker:10`, `MelSpectrogram:10`, `TrackFeatures:10`, `TrackAnalysis:10`, `TransitionPolicy:10`, `VocalTracker:10`, `TransitionPlanner:11`). Leave it. It is a legal statement about the upstream combination.

### 3. References to Melo's "web player" (cosmetic, internal)
- Where: `smart/LoopMix.kt:3-4` (ported from the web player's `loopMix.ts`, "see that folder's NOTICE.md"), `smart/TransitionPolicy.kt:67` ("The web player uses the...").
- Users see it? No. Only code comments.
- Risk: cosmetic.
- Action: keep. They are credit and history, and the web player is Melo's.

### 4. Internal identity names (internal only, low priority, keep per CLAUDE.md)
- Native libraries, loaded by name:
  - `melo_exclusive` (`bitperfect/ExclusiveTransport.kt:23`)
  - `melo_usb` (`bitperfect/usb/UsbDirectTransport.kt:24`)
  - `melo_loopmix` (`loopmix/LoopMixRenderer.kt:87`)
  - `melo_analysis` (`smart/NativeAnalysisLibrary.kt:30`)
  - Renaming needs a matching change in the CMake or `native/` files. Leave it.
- SharedPreferences: `melo_usb_volume` (`usb/UsbDirectDevices.kt:82`). Renaming would reset saved per-DAC volume, so keep it.
- Disk names: `smart_analysis` folder in `filesDir` (`AnalysisStore.kt:334`). The model file names come from `BeatTracker.MODEL_ASSET` and `VocalTracker.MODEL_ASSET` (not shown in this chunk). Neutral, keep.
- Thread names: `melo-smart-analysis` (`TrackAnalyzer.kt:213`), `Melo-USB-volume` (`BitPerfectOutput.kt`, outside the chunk, noted in passing).
- Log tags: 7 in this chunk: `MeloLoopMix` (`LoopMixSession:112`, `LoopMixRenderer:88`), `MeloLocalAudio` (`LocalAudioSource:62`), `MeloBeatTracker` (`BeatTracker:232`), `MeloVocalTracker` (`VocalTracker:281`), `MeloAudioDecoder` (`AudioDecoder:43`), `MeloTrackAnalyzer` (`TrackAnalyzer:1506`).
- Package `in.melo` on every file, and prose mentions such as `AudioDecoder.kt:13`, `VocalTracker.kt:90`. Keep.

### 5. Hard-coded English user-visible strings, not Melo-branded (cosmetic, FYI only)
- Where: `audio/bluetooth/BluetoothAudioTracker.kt:40,58,218-225,247-249,271-272,291-300,374,432,509`.
- What: "Not exposed by Android", "System Managed", "Bluetooth Device", "Disconnected".
- Users see it? Probably yes, in the Bluetooth or output info screen. I did not check where it is shown.
- Risk: cosmetic. They are not translated, while Zenith has six locales.
- Action: Salim decides. Low priority, and a Melo-originated issue, not a rename issue.

### 6. Added after the full read (all low priority, no action needed)
- Model and library licences (legal-licence, keep): `smart/BeatTracker.kt:43` says Beat This! weights and code are MIT, and `smart/VocalTracker.kt:85` says the open-unmix weights are MIT. `loopmix/LoopMixRenderer.kt:14` names Signalsmith Stretch for the native decks. These need credit lines in the README or `native/third_party/` (CLAUDE.md already says to keep those). Salim should check that the MIT notices for the two models are there, since the models are downloaded, not in the APK.
- A test-track name in a comment: `smart/TransitionPolicy.kt:91` ("Hymn for the Weekend, 2026-10-23"). Cosmetic, code comment only, keep.
- `smart/AutomixAnalysisSource.kt` and `AutomixAudioCache.kt` describe an internal URI `ytm://track/<id>?automix_opus=1` and mention JioSaavn as a playback source. Internal, not Melo-owned. Keep.
- USB permission action is built from `app.packageName` (`usb/UsbDirectDevices.kt:83`), so it already follows the `app.zenith.music` ID. Nothing to rename.
- Android's real action strings in `BluetoothAudioTracker.kt:442-443` (`android.bluetooth...`) are the system's, not Melo's. Keep.
- Reasons passed in exceptions are plain codes (`no_usb`, `exclusive_unavailable`, `volume_unavailable`) and fallback labels ("USB audio", "AAudio"). Not Melo-branded.

## Clean (nothing found in this chunk)
- No other URLs than the ones above (the other `http` matches are the Apache and GPL licence links in headers).
- No user-agent strings, headers, API keys, tokens, client IDs, analytics, Firebase, Discord, stats or Melo domain names.
- No deep links, intent actions, notification channels or content-provider authorities.
- No Melo-branded assets or exported file names.

## Count by risk
- breaks-if-Melo-changes: 1 (AutoMix model URL)
- legal-licence: 1 group (keep; 24 file headers)
- privacy: 0 (the model download reveals only the user's IP to GitHub)
- cosmetic: 2 groups (web player comments; Bluetooth hard-coded English)
- internal-only: 1 group (native library names, prefs, log tags, thread names)
