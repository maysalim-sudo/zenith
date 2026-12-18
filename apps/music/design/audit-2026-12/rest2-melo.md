# rest2 chunk: Melo leftovers (Part A)

Repository: /home/torinou/Desktop/zenith-music. Chunk file list: rest2.txt. Part B does not apply (no UI code).

## Coverage
- 41 files, 6,014 lines read (wc -l), every file to the last line. Nothing was left unfinished.
- Files shown in full with line numbers: all except `stats-api/package-lock.json` (2,165 lines). I read its first 1,100 lines with only the integrity/licence/engine noise lines filtered out. For the rest (1,100-2,165) I listed every package key and `resolved` URL, and grepped for melo/aarush. The lockfile has no Melo content except `"name": "melo-live"` at lines 2 and 7. All `resolved` URLs are registry.npmjs.org.
- Read-only: nothing in the repository was changed.
- Bash `cat -n` was used to read (the output was complete). One large output was read back from a saved file.

## Findings

Risk key: cosmetic / privacy / breaks-if-Melo-changes / legal-licence. "Users see it?" means the app's end users (no user-facing UI is in this chunk; every entry below is developer-side unless stated).

### 1. package-release.ps1 is still entirely Melo and now contradicts the build (HIGH priority)
- Where: `scripts/package-release.ps1:6` (`'in.melo.tv'` / `'in.melo'`), `:9` ("requested Melo release"), `:26` (`Melo-TV-v$Version.apk` / `Melo-v$Version.apk`), `:31` (`Melo-SIGNING-CERTIFICATE.txt`).
- What: the script checks `metadata.applicationId -ne 'in.melo'`, but the app is now `app.zenith.music` / `app.zenith.music.tv`, so it will always throw "Build metadata does not match". It also names the output `Melo-v1.0.0.apk`, while CLAUDE.md says the release assets must be `Zenith-Music-v<version>.apk` / `Zenith-Music-TV-v<version>.apk`. The updater looks for those names.
- Users see it? Indirectly. A wrong asset name breaks the in-app update check.
- Risk: breaks-if-Melo-changes (self-inflicted: breaks release/update).
- Action: rename to Zenith (the application IDs, the asset names, the certificate file name and the message). Make this change before the first release.

### 2. create-signing-key.ps1 would mint a key labelled Melo
- Where: `scripts/create-signing-key.ps1:5-6` (`melo-release.jks`, `melo-release.properties`), `:14` and `:27` (`MELO_SIGNING_PASSWORD`), `:17` (`-alias melo`), `:19` (`-dname 'CN=Melo, OU=Android, O=Melo'`), `:22-24` (`storeFile=.signing/melo-release.jks`, `keyAlias=melo`).
- What: the signing certificate's subject name would read "CN=Melo, O=Melo". The properties file name matches what Gradle reads (CLAUDE.md: `.signing/melo-release.properties`), so renaming the files means changing the Gradle code too.
- Users see it? Mildly. The certificate subject appears in "app info"/`apksigner` output and in the SHA fingerprint note shipped with a release. A signing key's identity can never be changed after the first release, because updates must be signed by the same key.
- Risk: cosmetic, but permanent once used.
- Action: Salim decides. Per CLAUDE.md, do not run it without asking. If Zenith gets its own key, use `CN=Zenith Music`, alias `zenith`, and keep the file name `melo-release.properties` (internal) or rename it together with the Gradle reference.

### 3. stats-api: the whole directory is Melo's live-listener backend (the endpoint is already off in the app)
- Where and what:
  - `stats-api/README.md:1` ("Melo live API"), `:3`, `:9`, `:42`, `:44`, `:56`, `:58`
  - `stats-api/wrangler.toml:1` (`name = "melo-live"`)
  - `stats-api/package.json:2` and `package-lock.json:2,7` (`melo-live`)
  - `stats-api/vercel.json:8` (rewrite to `https://melo-live.melo-live.workers.dev`)
  - `stats-api/public/about.txt:1` ("Melo live API: https://api.melo.aarushsagar.com/api/stats/live")
  - `stats-api/src/index.ts:166` (`name: "Melo live"`)
  - `stats-api/src/tracker.ts:1` (comment "Melo ships on Android")
- Melo-owned infrastructure named: the Cloudflare Worker `melo-live.melo-live.workers.dev`, the Vercel forwarding project, and the personal domain `api.melo.aarushsagar.com` (the README at `:42` says the app's default pings go there). All of it is Melo's owner's account and domain.
- README `:42` is stale: it still says the app sends pings to `api.melo.aarushsagar.com` "by default", but CLAUDE.md says the default is now empty. `README.md:54-58` documents Firebase Analytics events (`melo_player_playing_time`, `melo_buffering`, a "Share usage analytics" setting), but Firebase is off in the Zenith build.
- The README badge (`src/tracker.ts:340-353`) is an SVG labelled "LISTENING NOW" in colours `#0b0b0c` / `#8fe3bc`. Nothing in it names Melo.
- Privacy as designed: the install ID is a random UUID, HMAC-hashed with `HASH_SECRET`; nothing else is sent. The endpoints are public with `Access-Control-Allow-Origin: *` (`src/index.ts:100`). That is fine.
- Users see it? No (the endpoint is empty). Phones home? Only if someone sets `-PmeloStatsEndpoint`.
- Risk: privacy only if the endpoint is ever re-enabled pointing at Melo's server (users' pings would go to a third party). Otherwise cosmetic.
- Action: keep the directory (merge-friendly, and it is Salim's right to reuse it). Do not deploy under Melo's names. If Salim ever wants a counter, deploy it on his own Cloudflare account and rename (`zenith-live`). Otherwise leave it dormant and update README lines 42, 44 and 54-58 to say so. Salim decides.

### 4. The README showcase generator makes Melo marketing art and uses Apple's SF Pro font
- Where: `scripts/generate-readme-showcase.py:8` (output `melo-product-showcase.png`), `:35-49` (draws a dot-matrix M-E-L-O wordmark), `:96` ("ANDROID MUSIC · 1.1.0"), `:99-101` ("A LISTENING SPACE FOR ALL YOUR MUSIC", "Your music. Your space."), `:128-129` ("MELO / OPEN SOURCE / ANDROID 8+", "V1.1.0"), and `:17-19` (reads `res/font/sf_pro_display_{heavy,medium,regular}.otf`). The captions at `:113-118` are Melo feature copy.
- Users see it? Only if the generated PNG is shown in a README. It is not used by the app.
- Risk: cosmetic (brand). Legal-licence: the SF Pro Display `.otf` files are Apple's. Apple's licence allows use in design mockups for Apple platforms, and does not clearly allow redistributing the font inside an Android app or a public repo. It is a private app, so the risk is small, but the files are shipped in `res/font`.
- Action: this script is a doc tool, so either delete it or re-skin it for Zenith, using the Zenith logo and strings (all captions are Melo's). Salim decides. The SF Pro licence is a separate decision for the font readers.

### 5. check-ui-tokens: a "MeloIdentity" dot-matrix mark exists in the app
- Where: `scripts/check-ui-tokens.allowlist:2` (`MeloIdentity.kt|The dot-matrix identity mark uses fixed glyph metrics.`), `:3` (`MeloSurfaces.kt|... keep Melo's own colors`). The script itself only scans `in/melo/presentation` and `in/melo/ui` (`check-ui-tokens.sh:94-95`), which is correct internally.
- Why it matters: this allowlist, together with the dot-matrix wordmark in item 4, suggests `presentation/components/MeloIdentity.kt` draws a dot-matrix "MELO" logo in the app. I did not read that file (it is in another chunk). If it renders the word MELO anywhere on screen (About, splash, empty states), users would see it.
- Users see it? Possibly (to be checked by the reader of `presentation/components`).
- Risk: cosmetic.
- Action: ask the presentation reader to confirm what MeloIdentity.kt draws. The allowlist text is internal and can stay.

### 6. Orchard (AGPLv3) code in native/analyzer, and what private distribution means
- Where: `native/analyzer/tempo_analysis.cpp:1-21`, `vocal_spectrogram.cpp:1-22`, `vocal_spectrogram.h:1-25`.
- What: three files carry "Ported from Orchard ... AGPL" headers: "Copyright (C) 2026 SFG545 (original Orchard implementation)", "Kushagra Singh (BitChord adaptation)", "Melo Project". Under AGPL section 13 the combined file stays AGPL. The Melo-notice wording is "combined here into Melo".
- Users see it? No.
- Risk: legal-licence. It is fine to keep the headers (CLAUDE.md says to keep every copyright header). Note for Salim: handing the APK to two friends is distribution, so they are entitled to the source (GPL / AGPL). With no public Zenith repo, the simplest compliance is to give them the source on request, or a link to the repo. This is not a blocker for a private app, but it is not "nothing". The AGPL network clause (section 13) applies only if a modified version is run as a network service, which is not the case here.
- Action: keep headers as they are. Optionally add a "Copyright (C) 2026 Salim May (Zenith Music changes)" line only if these files are changed. Salim decides how to offer the source.

### 7. Other copyright headers naming "Melo Project" (keep)
- Where: `native/loopmix/loop_mix_renderer.cpp:2`, `loop_mix_renderer.h:2`, `native/onnxruntime/parity.c:2`.
- What: "Copyright (C) 2026 Melo Project", GPL-3.0-or-later.
- Users see it? No. Risk: legal-licence (must stay).
- Action: keep.

### 8. Protocol docs written in Melo's voice (internal, no user effect)
- Where: `protocol/03-login5.md:71,81`; `04-catalog.md:50,52,79`; `05-library-and-playlists.md:95,99,111`; `06-playlist-writes.md:3`; `07-audio-delivery.md:29,43,83,169`; `08-native-engine.md:74`; `10-spotify-connect.md:40`; `12-public-apis.md:23`; `reproduce.md:88-125`.
- What: "Melo opens Google's authorization page", "Melo uses this path", "Melo keeps its pins on the device", and, in `reproduce.md`, test targets such as `-PmeloTestApplicationId=in.melo.freecheck`, `in.melo.freecheck/in.melo.MainActivity` and the `in.melo.test` runner. All are internal Gradle/test identifiers that still exist (the package stays `in.melo` on purpose).
- Users see it? No. Risk: cosmetic.
- Action: keep. These are technical notes, and reading "Melo" there is accurate for the upstream code. Do not rewrite.
- Doc inconsistency (not a leftover, but worth a mention): `06-playlist-writes.md:3` says "Melo no longer loads the native engine", while `08-native-engine.md` and `09-offline.md` still describe loading it. A grep of `app/src` finds no `liborbit` or `DexClassLoader`, so 08/09 describe an earlier or optional path. Docs could mislead a future reader. Action: Salim decides (keep as history, or add a note at the top of 08/09).

### 9. The Spotify identity the app presents (legal / breaks-if-Spotify-changes; not Melo-owned)
- Where: `protocol/01-hosts-and-headers.md:25-27` (client ID `9a8d2f0ce77a4e248bb71fefcb557637`, client version `9.2.0.26`), `:31-39` (User-Agent `Spotify/9.2.0.26 Android/...`), `:47-52` (`Spotify-App-Version`, `X-Client-Id`, `App-Platform` headers). The same client ID is in code at `app/src/main/java/in/melo/data/SpotifyAndroid.kt:15`. `protocol/03-login5.md:69` names a Google OAuth client ID `1046568431490-ij1gi5shcp2gtorls09frkc56d4mjbe2.apps.googleusercontent.com`. `protocol/02-client-token.md:80-85` describes Play Integrity / root checks that the official client does and Melo does not pass.
- What: the app talks to Spotify's private services while pretending to be the official Spotify Android app (version, client ID, user agent). These keys belong to Spotify and Google, not to Melo's developer, so they are not a Melo leftover. They do tie the app to Spotify's private API.
- `protocol/07-audio-delivery.md:50` and `08-native-engine.md:3-14` also describe loading Spotify's proprietary `liborbit-jni-spotify.so` from the official APK (not in the repo; the notes say "No binaries ... are included").
- Users see it? No. Risk: legal-licence (Spotify terms of service) and breaks-if-Melo-changes (every Spotify app update can invalidate the hard-coded version/headers; Melo's upstream fixes them).
- Action: keep (it is how Spotify playback works), and accept that Salim and friends use it at their own risk; Salim decides whether to tell his friends.

### 10. Melo-hosted AutoMix model host (infrastructure, as already decided)
- Where in my chunk: `native/onnxruntime/build.sh:3-9,24` (names the models and the output `onnxruntime-android-<version>-automix.aar`), `parity.sh:42` (`beat_this_final0_q8.onnx`, `vocals_umxhq_int8.onnx` under `app/src/main/assets`), `required_operators.config:1-2`.
- What: the AutoMix models are not hosted by anything in this chunk. CLAUDE.md says they still download from Melo's `automix-models` release. Nothing else new here.
- Licence note (from memory, not checked): the two ONNX models are open-source model weights (Beat This and open-unmix `umxhq`). I believe the open-unmix `umxhq` weights are CC BY-NC-SA 4.0 (non-commercial). Salim's app is non-commercial, so this is fine. Worth one line in the third-party notices if not already there.
- Users see it? No (they download silently). Risk: breaks-if-Melo-changes (if the Melo release is deleted, AutoMix model download fails).
- Action: keep for now, as decided. Suggest later mirroring the two models in Salim's own release.

### 11. Build/ORT scripts: internal Melo mentions
- Where: `native/onnxruntime/build.sh:9` ("Melo runs two fixed models"), `:24` (`/mnt/c/path/to/melo/native/onnxruntime/build.sh`), `:76` ("Melo never enables the provider"); `required_operators.config:1`; `opconfig.py:62` (writes a comment pointing to `native/onnxruntime/README.md`, which does not exist in the repo).
- Users see it? No. Risk: cosmetic.
- Action: keep.

### 12. settings.gradle.kts
- Already `rootProject.name = "ZenithMusic"` (`:25`). JitPack groups: `com.github.racra`, `com.github.MetrolistGroup.innertubex`, `com.github.TeamNewPipe`, `com.github.cosmictaserdev-creator.Jetpack_SF_Symbols` (`:16-19`). All third-party, none Melo's. `Jetpack_SF_Symbols` is a port of Apple's SF Symbols, so it has the same Apple-licence caveat as SF Pro (private use is low risk).
- Action: keep.

## Counts by risk (distinct findings; repeats grouped)
- cosmetic: 5 (items 2, 3 [privacy only if re-enabled], 5, 8, 11) 
- privacy: 1 conditional (item 3, only if the stats endpoint is re-enabled to Melo)
- breaks-if-Melo-changes: 3 (items 1, 9, 10)
- legal-licence: 4 (items 4 [SF Pro], 6 [AGPL / source for friends], 7 [keep headers], 9 [Spotify]; item 12 shares the Apple note with 4)

Internal-only mention counts (case-insensitive "melo", excluding the above): native/analyzer 12; native/loopmix 6; native/onnxruntime 5; protocol/*.md 20 (+8 in reproduce.md); scripts 21; stats-api 12.

## Not found in this chunk (checked)
- No Discord, Firebase, google-services, privacy-policy, sponsor/donation, issue-tracker, or aarush-io GitHub links. The only owner-identifying string is the personal domain `aarushsagar.com` in `stats-api/README.md:42` and `stats-api/public/about.txt:1`.
- No remote flags, no model-download URLs, no user-agent that says Melo, no API keys of Melo's developer. The only client ID is Spotify's (and Spotify's Google OAuth ID), not Melo's.
- No Melo images, Lottie files or fonts in this chunk (SF Pro is only referenced, by `generate-readme-showcase.py`).
