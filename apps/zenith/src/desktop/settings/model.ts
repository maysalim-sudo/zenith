// The desktop's own settings, their defaults, and how saved values are read back.
// Pure (no storage), so tests run it; store.ts keeps them on the device.

export interface DesktopSettings {
  /** Poster width on the shelves, in px. */
  posterSize: number;
  rows: 'comfortable' | 'compact';
  /** The details pane beside a shelf. */
  details: boolean;
  /** The sidebar (off: the narrow rail). */
  sidebar: boolean;
  view: 'grid' | 'list';
  /** The reader shows two pages at once, when pages are turned one by one. */
  twoPages: boolean;
}

export const POSTER_MIN = 100;
export const POSTER_MAX = 200;
export const ROW_HEIGHT: Record<DesktopSettings['rows'], number> = { comfortable: 47, compact: 36 };

export const DEFAULT_DESKTOP: DesktopSettings = { posterSize: 122, rows: 'comfortable', details: true, sidebar: true, view: 'grid', twoPages: true };

export function mergeDesktopSettings(saved: string | null): DesktopSettings {
  let v: Partial<Record<keyof DesktopSettings, unknown>> = {};
  try {
    v = JSON.parse(saved ?? '{}') ?? {};
  } catch {}
  const d = DEFAULT_DESKTOP;
  const bool = (key: 'details' | 'sidebar' | 'twoPages') => (typeof v[key] === 'boolean' ? (v[key] as boolean) : d[key]);
  return {
    posterSize: typeof v.posterSize === 'number' && Number.isFinite(v.posterSize) ? Math.min(POSTER_MAX, Math.max(POSTER_MIN, Math.round(v.posterSize))) : d.posterSize,
    rows: v.rows === 'compact' ? 'compact' : 'comfortable',
    details: bool('details'),
    sidebar: bool('sidebar'),
    view: v.view === 'list' ? 'list' : 'grid',
    twoPages: bool('twoPages'),
  };
}
