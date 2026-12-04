@AGENTS.md

# Zenith Music: decisions on top of Melo

Zenith Music is Salim's fork of Melo (https://github.com/aarush-io/melo, GPL-3.0). It is a free app for Salim and a few friends. Melo's conventions in `AGENTS.md` apply unless something below overrides them.

## Repository
- The `upstream` remote is Melo. Pull their fixes from it, and keep merges easy by touching Melo's files as little as possible.
- Zenith-only strings live in `app/src/main/res/values*/zenith_strings.xml`, all six locales.
- `~/Desktop/melo` is a clean reference clone. Never edit it.
- Branch: `main`. There is no Zenith GitHub repository yet, so don't push or create one without asking.

## Identity
- App name: **Zenith Music**.
- Application IDs: `app.zenith.music` (phone) and `app.zenith.music.tv` (TV).
- The Kotlin package and Gradle `namespace` stay `in.melo` on purpose. Renaming them would touch every file and make every upstream merge conflict. That rename would be its own step, and only if Salim asks.
- The internal names `Theme.Melo*`, `Melo*` classes, `melo_*` resource names and log tags stay as they are. Only what users see is renamed.

## Melo infrastructure
- Live listener counter (`stats-api`, `meloStatsEndpoint`): **off**. The default endpoint is empty.
- Firebase Analytics and Crashlytics: **off**. `app/google-services.json` was removed, and the code runs without it. Don't add Melo's file back. Use our own Firebase project only if Salim asks.
- Update checker: points to **`maysalim-sudo/zenith-music`** (`meloUpdateRepository`). Release assets must be named `Zenith-Music-v<version>.apk` and `Zenith-Music-TV-v<version>.apk`.
- AutoMix models: still downloaded from Melo's `automix-models` release, for now.
- Discord Rich Presence application ID: still Melo's. The card's name and icon come from Melo's Discord app.
- The Discord community row, the community invite after an update, and the privacy-policy link still point to Melo. Pending Salim's decision.
- Scrobbling API keys come from `local.properties`; they aren't in the repo.
- Release signing: `.signing/melo-release.properties`, not in the repo. Zenith has no release key yet. Ask before creating or changing signing keys.

## Licence
- Keep `LICENSE`, every copyright header, and the third-party notices in `native/third_party/` and the README credits.
- The fork notice "Zenith Music is a fork of Melo by aarush-io, licensed under GPL-3.0" sits at the top of the README and on Settings › About.

## Rules from Salim
- Keep every Melo feature: Spotify, YouTube Music, local files, add-ons, AutoMix, bit-perfect output, Android Auto, Cast, TV, widgets, scrobbling and Discord. A rename or redesign never removes a feature.
- Ask before anything hard to undo: deleting features, pushing, publishing, or signing keys.
- Phase 2 (Zenith's own design and features) is designed together with Salim. Don't redesign on your own.
- A full build takes about 25 minutes, so don't rebuild without a reason. On this machine, run Gradle inside `systemd-run --user --scope -p MemoryMax=12G -p MemorySwapMax=0` so a build can't take down the desktop.
- Explain decisions in plain words and keep reports short. Salim isn't a deep Android expert.
