# Releasing Zenith

Zenith for Windows, Linux and Android is downloaded from this repository's GitHub releases, and
updates itself from there.

## How updates work

- Every installed Zenith asks one place for its newest version: `windows.json`, `linux.json` or
  `android.json` in the release named **zenith-updates**. That release stays; only its files change.
- It looks 15 seconds after it starts, then every six hours, and when someone presses
  **Settings → Updates → Check for updates**.
- With **Update by itself** on (it is, until someone turns it off):
  - **Windows and the Linux AppImage** download the new version and install it when Zenith closes,
    or at once with **Restart now**.
  - **The Linux .deb** asks for the password, so it installs only with **Restart now**.
  - **Android** downloads over Wi-Fi only. Android itself always asks before it installs.
- The desktop takes only files signed with Zenith's update key. Android takes only files signed with
  the same key as the Zenith that is installed.

Code: `src/update/`, `src-tauri/src/update.rs`, `scripts/release.mjs`.

## The keys

| Key | For | Where |
| --- | --- | --- |
| Update key | Windows and Linux | `~/.tauri/zenith-updater.key`; its public half is in `src-tauri/tauri.conf.json` |
| Zenith's Android key | the phone | `ZENITH_UPLOAD_…` in `~/.gradle/gradle.properties` |

**Keep a copy of both somewhere else.** Without the update key no installed desktop Zenith can ever be
updated again; without the Android key no installed phone Zenith can. Neither may go into the repository.

## A release

1. The new number, in every file that has it:

   ```
   node scripts/release.mjs version 2.0.1
   ```

2. Build, on each kind of computer. `TAURI_SIGNING_PRIVATE_KEY_PATH` points at the update key.

   ```
   npx tauri build
   ```

   For Android:

   ```
   npx expo prebuild -p android
   cd android
   ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
   ```

   On Windows, React Native's C++ files get longer paths than Windows allows ("ninja: error: mkdir").
   Build in a very short folder (`E:\z\a\z`, with `packages` in `E:\z\packages`), with CMake 3.31.6 from
   Android's SDK manager, and add `-I ../scripts/windows-long-paths.gradle`. Point `ZENITH_APK` and
   `ZENITH_TARGET` at what was built elsewhere, so `pack` finds it.

3. Collect what was built, with a line about what is new (people read it in Settings):

   ```
   node scripts/release.mjs pack "Plan shows on the calendar."
   ```

4. See what would be sent, then send it:

   ```
   node scripts/release.mjs publish
   node scripts/release.mjs publish --yes
   ```

Linux can follow on another day: check out the same version there, then build, `pack` and `publish`. Its
files join the same release, and Windows and Android are left as they are.

The commit a release is made from has to be on GitHub first.
