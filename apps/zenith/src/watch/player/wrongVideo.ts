// Some servers play an unrelated video when they don't have a title (vidcore plays a film where a
// new anime episode should be). Such a video is far longer than the episode or movie should be:
// that's treated like "this server can't play it", and the next server is tried. Pure, so tests run it.

/**
 * Whether a video of `durationSeconds` can't be the title, given TMDB's runtime in minutes: more
 * than 2½ times as long and over half an hour longer (the half hour keeps a short runtime that's
 * just wrong on TMDB from counting). Shorter videos are never judged (ads can come first), nor
 * titles without a runtime.
 */
export function isWrongVideo(durationSeconds: number, runtimeMinutes: number | null | undefined): boolean {
  if (!(runtimeMinutes && runtimeMinutes > 0) || !(durationSeconds > 0)) return false;
  const expected = runtimeMinutes * 60;
  return durationSeconds > expected * 2.5 && durationSeconds > expected + 30 * 60;
}
