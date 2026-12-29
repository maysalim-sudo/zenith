import type { SourceId } from './types.ts';

// Every site the Reader can read. Salim's five come first: four use the WordPress "Madara"
// template; Ravenscans uses the "mangareader" theme (checked 2026-12-17 from his phone).

export interface Site {
  id: SourceId;
  name: string;
  /** A few letters for the badges on search cards. */
  short: string;
  base: string;
  template: 'madara' | 'themesia';
  /** The language its titles are translated into. */
  lang: 'en' | 'ar';
  /** The whole site is adult: hidden, with all its titles, while Adult titles is off. */
  adult?: boolean;
  /** Genre names (or slugs) this site uses for adult titles. */
  adultGenres: string[];
  /** The site refuses pictures from the image viewer, so the app fetches them itself. */
  imagesViaApp?: boolean;
  /** Sorts this site's search gets wrong, and what to ask for instead. */
  sortFix?: Partial<Record<string, string>>;
}

export const ADULT_GENRES = ['19+', '18+', '+19', '+18', 'r-18', 'ecchi', 'smut', 'mature', 'adult', 'hentai', 'doujinshi', 'yaoi', 'yuri'];

const M = { template: 'madara' as const, adultGenres: ADULT_GENRES };
const T = { template: 'themesia' as const, adultGenres: ADULT_GENRES };

export const SITES: Site[] = [
  { ...T, id: 'ravenscans', short: 'Raven', name: 'Ravenscans', base: 'https://ravenscans.org', lang: 'en', imagesViaApp: true },
  { ...M, id: 'kissmanga', short: 'Kiss', name: 'KissManga', base: 'https://kissmanga.in', lang: 'en' },
  { ...M, id: 'mangagg', short: 'GG', name: 'MangaGG', base: 'https://mangagg.com', lang: 'en' },
  { ...M, id: 'manhwatop', short: 'Top', name: 'ManhwaTop', base: 'https://manhwatop.com', lang: 'en' },
  { ...M, id: 'mangaread', short: 'Read', name: 'MangaRead', base: 'https://www.mangaread.org', lang: 'en', sortFix: { trending: 'views' } },
  // Passes Cloudflare by itself on Salim's phone; the PC is refused (checked 2026-12-18).
  { ...M, id: 'toongod', short: 'TG', name: 'ToonGod', base: 'https://www.toongod.org', lang: 'en', adult: true, imagesViaApp: true },
  // Arabic sites (from Mihon's public list, checked online 2026-12-18). Left out: Starz Manga (a copy
  // of Spark Manga), Hizo Manga (novels), Anyone Manga (unusual layout), ArHentai (hides its pages).
  // Paradise BL (search returns nothing) and Area Manga (list built by scripts) need more work.
  { ...M, id: 'sparkmanga', short: 'Spark', name: 'Spark Manga', base: 'https://sparkmanga.net', lang: 'ar' },
  { ...M, id: 'niji', short: 'Niji', name: 'Niji Translations', base: 'https://niji-translations.com', lang: 'ar' },
  { ...M, id: 'arbxcomix', short: 'ArbX', name: 'ArbX Comix', base: 'https://arbxcomix.com', lang: 'ar', adult: true },
  { ...M, id: 'yonaber', short: 'Yona', name: 'Yonaber', base: 'https://yonaber.com', lang: 'ar', adult: true },
  { ...M, id: 'detectiveconan', short: 'Conan', name: 'Detective Conan AR', base: 'https://manga.detectiveconanar.com', lang: 'ar', imagesViaApp: true },
  { ...T, id: 'arabtaku', short: 'Taku', name: 'Arabtaku', base: 'https://arabtaku.com', lang: 'ar', adult: true },
];

export const LANGUAGES: { id: Site['lang']; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'ar', label: 'Arabic' },
];

/** Your five sites; the rest start switched off. */
export const DEFAULT_SOURCES: SourceId[] = ['ravenscans', 'kissmanga', 'mangagg', 'manhwatop', 'mangaread'];

/** The switched-on sites, in list order, without adult sites while Adult titles is off. */
export function enabledSites(on: SourceId[], adultOn: boolean): Site[] {
  return SITES.filter((s) => on.includes(s.id) && (adultOn || !s.adult));
}

export const siteOf = (id: SourceId): Site => SITES.find((s) => s.id === id)!;
