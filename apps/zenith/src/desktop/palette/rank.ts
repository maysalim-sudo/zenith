// Finding by a few letters, the best match first. Pure, so tests run it.

/** Case, accents, punctuation and Arabic marks taken out; words with one space between them. */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}|ـ|['’‘`]/gu, '')
    .toLowerCase()
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const squash = (s: string) => s.replaceAll(' ', '');
const startsWord = (text: string, q: string) => ` ${text}`.includes(` ${q}`);

/** Lower is better; null when it doesn't match. */
function score(q: string, label: string, words: string): number | null {
  const l = fold(label);
  if (l === q || squash(l) === squash(q)) return 0;
  if (l.startsWith(q)) return 1;
  if (startsWord(l, q) || squash(l).startsWith(squash(q))) return 2;
  const parts = q.split(' ');
  if (parts.every((p) => startsWord(l, p))) return 3;
  const all = `${l} ${fold(words)}`;
  if (parts.every((p) => startsWord(all, p))) return 4;
  if (l.includes(q) || squash(l).includes(squash(q))) return 5;
  return null;
}

export function rank<T extends { label: string; words?: string }>(query: string, list: T[], max: number): T[] {
  const q = fold(query);
  if (!q) return [];
  return list
    .flatMap((item, n) => {
      const s = score(q, item.label, item.words ?? '');
      return s === null ? [] : [{ item, s, n }];
    })
    .sort((a, b) => a.s - b.s || a.item.label.length - b.item.label.length || a.n - b.n)
    .slice(0, max)
    .map(({ item }) => item);
}

/** A list that's in a good order already: only the better matches by name come first. */
export function bestFirst<T extends { label: string }>(query: string, list: T[]): T[] {
  const q = fold(query);
  return list
    .map((item, n) => ({ item, n, s: score(q, item.label, '') ?? 9 }))
    .sort((a, b) => a.s - b.s || a.n - b.n)
    .map(({ item }) => item);
}
