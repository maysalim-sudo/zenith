# Tracker to Expo 58: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Zenith Tracker (`apps/tracker`) runs on Expo 58 / React Native 0.88, the versions Streaming and Reader use, with nothing changing for its users.

**Architecture:** A dependency upgrade, aligned to `apps/streaming/package.json`, plus the code changes it forces. The only known breaking API is react-native-gesture-handler 2 → 3 (3 files); Streaming has already made that move and its `src/ui/kit/Sheet.tsx` is the pattern to follow.

**Tech Stack:** Expo 58, React Native 0.88.1, expo-router 58, react-native-gesture-handler 3, Reanimated 4.7, Worklets 0.13.

**Spec:** `docs/superpowers/specs/2026-12-18-zenith-all-in-one-design.md` (order of work, step 1)

## Global Constraints
- No change users can see: same screens, same data, same ads and consent (ads are dropped only in the new all-in-one app, not in this step).
- Versions match Streaming exactly where both apps use a package (list in Task 2).
- Tracker's application ID `com.salimmay.zenith` and its signing setup (`plugins/withReleaseSigning.js`) stay as they are.
- Nothing is committed until Salim says so; commit steps stage only this task's files when he does.
- On this machine Android builds run on Windows with the SDK at `%LOCALAPPDATA%\Android\Sdk`; the emulator is `vaultp_test`.

## Review Focus
1. **Data from the Expo 57 build survives the update** (sign-in, lists, cached queries in AsyncStorage): install today's build, sign in as guest and add a title, then install the Expo 58 build over it; the title is still there. (Task 3, Step 4.)
2. **Swipes and sheets still work** after the gesture-handler 3 change: swiping the Up Next card and dragging a sheet closed. (Task 3, Step 3.)
3. **Trakt sign-in deep link** (`trakt.tsx`, expo-web-browser + expo-linking) still returns to the app. (Task 3, Step 3: open the Trakt screen and reach the browser; the full sign-in needs Salim's account.)
4. **Ads and consent** still appear where they did (react-native-google-mobile-ads on RN 0.88). (Task 3, Step 3.)
5. **The keyboard** (react-native-keyboard-controller) still lifts the search box. (Task 3, Step 3.)

---

### Task 1: Baseline on Expo 57
**Files:** none changed.
- [ ] **Step 1:** In `apps/tracker`, run `npm test` and `npm run typecheck`; record the pass count and any typecheck errors in the ledger. Expected: 62 tests pass (count from 2026-12-11), typecheck clean. Anything already failing is recorded, not fixed here.
- [ ] **Step 2:** Build and install today's debug app on the emulator (`npx expo run:android`), open it, continue as guest, add one title to Watching. Keep the APK path in the ledger (Task 3 installs over it).

### Task 2: Upgrade the dependencies
**Files:** Modify `apps/tracker/package.json`, `apps/tracker/package-lock.json`.
- [ ] **Step 1:** Set these to Streaming's versions: `expo ~58.1.0`, `react 19.3.0`, `react-native 0.88.1`, `@types/react ~19.3.0`, `expo-blur ~58.0.6`, `expo-constants ~58.0.16`, `expo-font ~58.0.12`, `expo-haptics ~58.0.8`, `expo-image ~58.0.19`, `expo-linear-gradient ~58.0.4`, `expo-linking ~58.0.17`, `expo-router ~58.0.33`, `expo-splash-screen ~58.0.15`, `expo-status-bar ~58.0.5`, `expo-system-ui ~58.0.7`, `react-native-gesture-handler ~3.3.0`, `react-native-reanimated 4.7.1`, `react-native-safe-area-context ~5.11.1`, `react-native-screens ~4.30.1`, `react-native-svg 15.16.0`, `react-native-worklets 0.13.0`.
- [ ] **Step 2:** For Tracker-only packages, run `npx expo install --fix` so the Expo ones (`expo-tracking-transparency`, `expo-web-browser`, `@expo/vector-icons`, `react-dom`, `react-native-web`) get their SDK 58 versions. For the rest (`react-native-google-mobile-ads`, `react-native-keyboard-controller`, `@tanstack/*`), take the newest release whose peer range includes `react-native 0.88`; record each chosen version in the ledger.
- [ ] **Step 3:** `npm install`; then `npx expo-doctor`. Expected: no version mismatches reported.
- [ ] **Step 4:** `npm run typecheck`. Expected: only the gesture-handler errors in `src/components/UpNextCard.tsx` and `src/ui/kit/Sheet.tsx` (the RED for Task 2's code change). Anything else gets fixed here, with a ledger line per fix.
- [ ] **Step 5:** Move `UpNextCard.tsx` and `Sheet.tsx` from `Gesture.Pan()` to the v3 hook `usePanGesture({...})`, following `apps/streaming/src/ui/kit/Sheet.tsx` (same thresholds and callbacks as today; only the API changes).
- [ ] **Step 6:** `npm run typecheck` → clean; `npm test` → the Task 1 count passes.
- [ ] **Step 7:** Check the config plugins still load: `npx expo prebuild --platform android --no-install --clean` succeeds and `android/app/src/main/AndroidManifest.xml` still has the package `com.salimmay.zenith` and the AdMob app ID meta-data.

### Task 3: Run it on the emulator
**Files:** none beyond what the build regenerates.
- [ ] **Step 1:** `npx expo run:android` builds and installs over the Task 1 app. Expected: build succeeds; the app opens without a red screen; no errors in `adb logcat -s ReactNativeJS:E`.
- [ ] **Step 2:** Walk the tabs: Home, Library, Upcoming, Profile; open a title page, a season, an episode; open Search and type; open Settings.
- [ ] **Step 3:** Check the Review Focus items 2–5: swipe the Up Next card, drag a sheet closed, open the Trakt screen (reaches the browser), see an ad slot (or its consent prompt), and the keyboard lifting the search box.
- [ ] **Step 4:** Review Focus 1: the title added in Task 1 is still in Watching.
- [ ] **Step 5:** Screenshot Home, a title page, Search with the keyboard up, and Settings; send them to Salim.
