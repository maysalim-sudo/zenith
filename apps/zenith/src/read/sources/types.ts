// What a source (one manga site) gives the app. Pure types.

export type SourceId =
  | 'kissmanga'
  | 'mangagg'
  | 'manhwatop'
  | 'mangaread'
  | 'ravenscans'
  | 'sparkmanga'
  | 'niji'
  | 'arbxcomix'
  | 'yonaber'
  | 'arabtaku'
  | 'toongod'
  | 'detectiveconan';

/** A title as it appears in search results. */
export interface TitleRef {
  source: SourceId;
  url: string;
  name: string;
  cover: string | null;
  /** Empty when the search page doesn't show them; the title page always does. */
  genres: string[];
  /** Manga, Manhwa or Manhua, when the search page says. */
  type?: string;
}

export interface TitleDetails extends TitleRef {
  description: string;
  /** As the site writes them; left out when it doesn't say. */
  author?: string;
  status?: string;
}

export interface ChapterRef {
  url: string;
  name: string;
  /** As the site writes it ("2 days ago", "March 3, 2026"), or null. */
  date: string | null;
}
