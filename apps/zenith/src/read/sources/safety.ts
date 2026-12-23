import { siteOf } from './sites.ts';
import type { SourceId } from './types.ts';

// Which titles may be shown. Pure, so tests pin it.

/** Never shown, on any site, whatever the Adult titles switch says. */
const BLOCKED = ['lolicon', 'shotacon'];

/** "smut-manga-genre", "Ecchi", "ecchi-genre-hot" → "smut", "ecchi", "ecchi". */
export function genreKey(genre: string): string {
  return genre
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/(-manga)?(-genres?)?(-new|-hot)?$/, '')
    .replace(/^-+|-+$/g, '');
}

export function isBlocked(genres: string[]): boolean {
  return genres.some((g) => BLOCKED.some((b) => genreKey(g).includes(b)));
}

export function isAdult(genres: string[], source: SourceId): boolean {
  const adult = siteOf(source).adultGenres.map(genreKey);
  return genres.some((g) => adult.includes(genreKey(g)));
}

/** Blocked titles never show; adult ones only with the switch on. */
export function canShow(t: { genres: string[]; source: SourceId }, adultOn: boolean): boolean {
  if (isBlocked(t.genres)) return false;
  if (adultOn) return true;
  return !siteOf(t.source).adult && !isAdult(t.genres, t.source);
}

/** The Search tab's manga row: nothing hentai, and no adult title set at school. */
export function searchSafe(t: { genres: string[]; source: SourceId }, adultOn: boolean): boolean {
  if (!canShow(t, adultOn)) return false;
  const keys = t.genres.map(genreKey);
  if (keys.some((g) => g.includes('hentai'))) return false;
  const adult = siteOf(t.source).adult || isAdult(t.genres, t.source);
  return !(adult && keys.some((g) => g.includes('school')));
}
