# @zenith/api

The code every Zenith app uses to talk to the Zenith server: sign-in (`store/session`),
the library and guest library, the catalog, playback positions, and the shared types.

Apps use it as a local dependency (`"@zenith/api": "file:../../packages/api"`) and import
`@zenith/api/data/library` and so on. Its own dependencies (React Query, zustand…) come
from the app using it, so each app keeps its own React and Expo versions.

Each app provides **`@zenith/host`** (its `src/host.ts`): its `toast` and the name it saves
its sign-in under (`SESSION_STORE`).
