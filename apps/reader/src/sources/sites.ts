import type { SourceId } from './types.ts';

// Every site the Reader can read. Salim's five come first: four use the WordPress "Madara"
// template; Ravenscans uses the "mangareader" theme (checked 2026-12-17 from his phone).

export interface Site {
  id: SourceId;
  name: string;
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

export const ADULT_GENRES = ['19+', '18+', 'ecchi', 'smut', 'mature', 'adult', 'hentai', 'doujinshi', 'yaoi', 'yuri'];

const M = { template: 'madara' as const, adultGenres: ADULT_GENRES };
const T = { template: 'themesia' as const, adultGenres: ADULT_GENRES };

export const SITES: Site[] = [
  { ...T, id: 'ravenscans', name: 'Ravenscans', base: 'https://ravenscans.org', lang: 'en', imagesViaApp: true },
  { ...M, id: 'kissmanga', name: 'KissManga', base: 'https://kissmanga.in', lang: 'en' },
  { ...M, id: 'mangagg', name: 'MangaGG', base: 'https://mangagg.com', lang: 'en' },
  { ...M, id: 'manhwatop', name: 'ManhwaTop', base: 'https://manhwatop.com', lang: 'en' },
  { ...M, id: 'mangaread', name: 'MangaRead', base: 'https://www.mangaread.org', lang: 'en', sortFix: { trending: 'views' } },
  // Arabic sites (from Mihon's public list, checked online 2026-12-18). Left out: Starz Manga (a copy
  // of Spark Manga), Hizo Manga (novels), Anyone Manga (unusual layout), ArHentai (hides its pages).
  { ...M, id: 'sparkmanga', name: 'Spark Manga', base: 'https://sparkmanga.net', lang: 'ar' },
  { ...M, id: 'niji', name: 'Niji Translations', base: 'https://niji-translations.com', lang: 'ar' },
  { ...M, id: 'arbxcomix', name: 'ArbX Comix', base: 'https://arbxcomix.com', lang: 'ar', adult: true },
  { ...M, id: 'yonaber', name: 'Yonaber', base: 'https://yonaber.com', lang: 'ar', adult: true },
  { ...T, id: 'arabtaku', name: 'Arabtaku', base: 'https://arabtaku.com', lang: 'ar', adult: true },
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
