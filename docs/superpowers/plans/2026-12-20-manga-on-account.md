# Zenith all-in-one, step 3: manga on the account — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Zenith server keeps each user's manga library (shelves) and reading progress, `@zenith/api/data/manga` reads and writes it, and Reader's local data can be uploaded to the account without losing anything.

**Architecture:** Two collections mirroring Reader's own models (`apps/reader/src/store/libraryModel.ts`, `progressModel.ts`): `MangaTitle` (one per saved title) and `MangaProgress` (one per title you've opened, saved or not). Routes under `/api/manga`, behind sign-in. The upload is one `POST /api/manga/import` per batch, merging into what the account already has. Shared types and the pure batching live in `packages/api/src/lib/manga.ts`; hooks and calls in `packages/api/src/data/manga.ts`.

**Tech Stack:** Express 5, Mongoose 9, zod 4 (server); @tanstack/react-query 5 (api package). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-18-zenith-all-in-one-design.md` (step 3, "Decided by Salim" 1)

## Global Constraints
- Nothing is deployed: the server runs locally in tests. Deploying waits for Salim.
- Salim's uncommitted `server/package.json`, `package-lock.json`, `vercel.json` are not touched.
- Field names match Reader's models exactly (`source`, `url`, `name`, `cover`, `genres`, `shelf`, `savedAt`, `knownChapters`; `chapterUrl`, `chapterName`, `page`, `readChapters`, `at`, `title`).
- Shelves: `reading`, `planned`, `onhold`, `completed`, `dropped`.
- Deleting an account deletes its manga too.

## Merge rules (the decisions)
- **Import, titles:** a title not on the account is added; one already there keeps the account's shelf and `savedAt`, and `knownChapters` takes the larger of the two.
- **Import, progress:** the newer `at` decides the place (chapter, page); `readChapters` is the union of both.
- **Saving progress (PUT):** an entry older than the one stored (smaller `at`) is ignored, so a slow phone can't move you back; otherwise it replaces the stored one, `readChapters` included (so "mark unread" works).
- **Batch size:** an import request carries at most 100 titles and 100 progress entries; the client splits Reader's data into batches that stay under the server's 1 MB body limit.

## Review Focus
1. Uploading twice gives the same result as once (no duplicates, nothing moved back).
2. One user never sees or changes another's manga.
3. A title with hundreds of read chapters still uploads (batches by size, not just count).
4. Progress for a title that isn't saved (Continue reading only) survives the upload.
5. Bad input (unknown shelf, non-http URL, huge arrays) is refused with a clear 400.

---

### Task 1: Server — models, routes, import
**Files:** Create `server/src/models/MangaTitle.js`, `server/src/models/MangaProgress.js`, `server/src/services/manga.js` (merge rules), `server/src/routes/manga.js`; Modify `server/src/app.js` (mount `/api/manga`), `server/src/routes/auth.js` (account delete). Test: `server/test/manga.test.js`.
- [ ] Tests (in-memory Mongo, like `positions.test.js`): save/list/move shelf/remove a title; save progress, older `at` ignored, unmark works; import into an empty account; import twice = once; import merges (account shelf kept, larger `knownChapters`, newer place, union of read chapters); unsaved-title progress kept; other users can't see it; bad shelf / bad URL / too many items → 400; account delete removes manga. Run → fail.
- [ ] Routes: `GET /manga` → `{ titles, progress }`; `PUT /manga/titles` (upsert by url); `DELETE /manga/titles?url=`; `PUT /manga/progress` (body `{ titleUrl, ...entry }`); `DELETE /manga/progress?titleUrl=`; `POST /manga/import` `{ titles, progress }` → `{ titles: added, progress: merged }`.
- [ ] `npm test` → all pass.

### Task 2: `@zenith/api` — types, batching, data calls
**Files:** Create `packages/api/src/lib/manga.ts`, `packages/api/src/data/manga.ts`. Test: `packages/api/tests/manga.test.ts`.
- [ ] Tests: `toImport(library, progress)` turns Reader's progress record into a list with `titleUrl`; `importBatches(...)` keeps every item, at most 100 of each kind per batch, and each batch's JSON under 900 000 bytes even with one huge `readChapters`. Run → fail.
- [ ] `lib/manga.ts`: types `MangaShelf`, `MangaTitleRef`, `MangaTitle`, `MangaProgress`, `MangaImport`; `toImport`, `importBatches`.
- [ ] `data/manga.ts`: `useMangaAccount()` (query `['manga', scope]`), `saveMangaTitle`, `removeMangaTitle`, `saveMangaProgress`, `removeMangaProgress`, `uploadLocalManga(library, progress)` (sends the batches in order, returns totals).
- [ ] `npm test` and the Zenith app's `tsc --noEmit` → pass.

### Task 3: Check against a local server
- [ ] Start the server on an in-memory Mongo, register, upload a Reader-shaped library and progress with `uploadLocalManga`'s batches, read it back with `GET /api/manga`, upload again: same result. Report to Salim.

Reader's own sign-in and its "upload to your account" prompt are its final update (step 8 in the spec); the new app's one-time import comes with step 4. This step gives both the server and the calls they use.
