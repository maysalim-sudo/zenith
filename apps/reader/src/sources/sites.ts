import type { SourceId } from './types.ts';

// Salim's five sites, in his order. Four use the WordPress "Madara" template; Ravenscans uses the
// "mangareader" theme (checked 2026-12-17 from his phone, where it opens without a check).

export interface Site {
  id: SourceId;
  name: string;
  base: string;
  template: 'madara' | 'themesia';
  /** Genre names (or slugs) this site uses for adult titles. */
  adultGenres: string[];
  /** The site refuses pictures from the image viewer, so the app fetches them itself. */
  imagesViaApp?: boolean;
  /** Sorts this site's search gets wrong, and what to ask for instead. */
  sortFix?: Partial<Record<string, string>>;
}

export const ADULT_GENRES = ['19+', '18+', 'ecchi', 'smut', 'mature', 'adult', 'hentai', 'doujinshi', 'yaoi', 'yuri'];

export const SITES: Site[] = [
  { id: 'ravenscans', name: 'Ravenscans', base: 'https://ravenscans.org', template: 'themesia', adultGenres: ADULT_GENRES, imagesViaApp: true },
  { id: 'kissmanga', name: 'KissManga', base: 'https://kissmanga.in', template: 'madara', adultGenres: ADULT_GENRES },
  { id: 'mangagg', name: 'MangaGG', base: 'https://mangagg.com', template: 'madara', adultGenres: ADULT_GENRES },
  { id: 'manhwatop', name: 'ManhwaTop', base: 'https://manhwatop.com', template: 'madara', adultGenres: ADULT_GENRES },
  { id: 'mangaread', name: 'MangaRead', base: 'https://www.mangaread.org', template: 'madara', adultGenres: ADULT_GENRES, sortFix: { trending: 'views' } },
];

export const siteOf = (id: SourceId): Site => SITES.find((s) => s.id === id)!;
