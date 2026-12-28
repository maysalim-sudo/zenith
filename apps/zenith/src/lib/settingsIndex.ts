// Every row on the settings page, so search can find it by its name or by
// words people use for it. Pure, so tests run it.

export type SettingGroup = 'Look' | 'Up Next' | 'Library' | 'Browse' | 'Player' | 'Reading' | 'Account' | 'Privacy' | 'Updates';
export type SettingId =
  | 'theme'
  | 'glass'
  | 'posterColour'
  | 'reduceMotion'
  | 'upNextKind'
  | 'upNextSort'
  | 'specials'
  | 'librarySort'
  | 'homeRows'
  | 'hero'
  | 'watchAdultTitles'
  | 'autoplayNext'
  | 'subtitleLanguage'
  | 'resume'
  | 'quality'
  | 'gestures'
  | 'mangaMode'
  | 'pagesDirection'
  | 'adultTitles'
  | 'sources'
  | 'account'
  | 'trakt'
  | 'signOut'
  | 'privacyPolicy'
  | 'updates'
  | 'autoUpdate';

/** Only the desktop has these. */
export type DesktopSettingId = 'posterSize' | 'rowHeight' | 'detailsPane' | 'twoPages';
export type DesktopGroup = 'Look' | 'Up next' | 'Library' | 'Discover' | 'Player' | 'Reading' | 'Account' | 'Privacy' | 'Updates';

export interface SettingEntry<Id = SettingId, Group = SettingGroup> {
  id: Id;
  group: Group;
  title: string;
  keywords: string[];
}

export const GROUPS: SettingGroup[] = ['Look', 'Up Next', 'Library', 'Browse', 'Player', 'Reading', 'Account', 'Privacy', 'Updates'];

export const SETTINGS_INDEX: SettingEntry[] = [
  { id: 'theme', group: 'Look', title: 'Theme', keywords: ['colour', 'color', 'icon', 'zenith', 'ink', 'moss', 'sakura', 'lamplight', 'slate', 'appearance', 'look'] },
  { id: 'glass', group: 'Look', title: 'Glass style', keywords: ['blur', 'frost', 'solid', 'transparency', 'bar'] },
  { id: 'posterColour', group: 'Look', title: 'Poster colour', keywords: ['colour', 'color', 'tint', 'title page', 'background'] },
  { id: 'reduceMotion', group: 'Look', title: 'Reduce motion', keywords: ['animation', 'motion', 'accessibility', 'movement'] },
  { id: 'upNextKind', group: 'Up Next', title: 'Show first', keywords: ['shows', 'movies', 'tab', 'default'] },
  { id: 'upNextSort', group: 'Up Next', title: 'Sort Up Next', keywords: ['order', 'sort', 'recent', 'alphabetical', 'episodes left'] },
  { id: 'specials', group: 'Up Next', title: 'Include specials', keywords: ['season 0', 'extras', 'specials', 'progress'] },
  { id: 'librarySort', group: 'Library', title: 'Sort Library', keywords: ['order', 'sort', 'alphabetical', 'recent', 'added', 'my list'] },
  { id: 'homeRows', group: 'Browse', title: 'Rows', keywords: ['order', 'rows', 'hide', 'show', 'trending', 'anime', 'continue', 'arrange', 'home', 'pinned'] },
  { id: 'hero', group: 'Browse', title: 'Big poster at the top', keywords: ['hero', 'banner', 'header', 'pick'] },
  { id: 'watchAdultTitles', group: 'Browse', title: 'Adult shows and movies', keywords: ['18+', 'nsfw', 'hentai', 'ecchi', 'mature', 'explicit', 'browse', 'search', 'adult'] },
  { id: 'autoplayNext', group: 'Player', title: 'Play next episode', keywords: ['autoplay', 'next', 'countdown', 'binge'] },
  { id: 'subtitleLanguage', group: 'Player', title: 'Subtitle language', keywords: ['subtitles', 'captions', 'language', 'cc'] },
  { id: 'resume', group: 'Player', title: 'Resume', keywords: ['continue', 'where you stopped', 'start over', 'position'] },
  { id: 'quality', group: 'Player', title: 'Video quality', keywords: ['1080p', '720p', '480p', 'hd', 'resolution', 'data', 'quality'] },
  { id: 'gestures', group: 'Player', title: 'Gestures', keywords: ['double tap', 'swipe', 'brightness', 'volume', 'skip'] },
  { id: 'mangaMode', group: 'Reading', title: 'How chapters read', keywords: ['manga', 'manhwa', 'strip', 'scroll', 'page by page', 'reader', 'mode'] },
  { id: 'pagesDirection', group: 'Reading', title: 'Page by page goes', keywords: ['direction', 'right to left', 'left to right', 'rtl', 'ltr', 'manga'] },
  { id: 'adultTitles', group: 'Reading', title: 'Adult titles', keywords: ['18', '18+', 'adult', 'ecchi', 'smut', 'nsfw', 'mature'] },
  { id: 'sources', group: 'Reading', title: 'Sources', keywords: ['sites', 'sources', 'arabic', 'english', 'manga sites', 'cloudflare'] },
  { id: 'account', group: 'Account', title: 'Your account', keywords: ['profile', 'email', 'name', 'user', 'sign in', 'create account'] },
  { id: 'trakt', group: 'Account', title: 'Trakt', keywords: ['trakt', 'sync', 'history', 'import'] },
  { id: 'signOut', group: 'Account', title: 'Sign out', keywords: ['log out', 'logout', 'leave'] },
  { id: 'privacyPolicy', group: 'Privacy', title: 'Privacy policy', keywords: ['privacy', 'policy', 'data'] },
  { id: 'updates', group: 'Updates', title: 'Version', keywords: ['check for updates', 'newest', 'new', 'latest', 'upgrade', 'about', 'install'] },
  { id: 'autoUpdate', group: 'Updates', title: 'Update by itself', keywords: ['automatic', 'auto update', 'download', 'version'] },
];

export type DesktopEntry = SettingEntry<SettingId | DesktopSettingId, DesktopGroup>;

export const DESKTOP_GROUPS: DesktopGroup[] = ['Look', 'Up next', 'Library', 'Discover', 'Player', 'Reading', 'Account', 'Privacy', 'Updates'];

export const DESKTOP_SETTINGS: DesktopEntry[] = [
  { id: 'posterSize', group: 'Look', title: 'Poster size', keywords: ['library', 'bigger', 'smaller', 'covers', 'grid', 'zoom'] },
  { id: 'rowHeight', group: 'Look', title: 'Rows in lists', keywords: ['library', 'compact', 'comfortable', 'height', 'density', 'list'] },
  { id: 'detailsPane', group: 'Look', title: 'Details pane', keywords: ['library', 'side', 'panel', 'preview'] },
  { id: 'twoPages', group: 'Reading', title: 'Two pages side by side', keywords: ['two pages', 'double', 'spread', 'reader', 'manga'] },
];

/** The phone's big poster and gestures have nothing to do here. */
const PHONE_ONLY: SettingId[] = ['hero', 'gestures'];
const GROUP_NAMES: Record<SettingGroup, DesktopGroup> = { Look: 'Look', 'Up Next': 'Up next', Library: 'Library', Browse: 'Discover', Player: 'Player', Reading: 'Reading', Account: 'Account', Privacy: 'Privacy', Updates: 'Updates' };
/** Where the desktop's own rows stand between the others. */
const LOOK: DesktopEntry['id'][] = ['theme', 'posterColour', 'glass', 'posterSize', 'rowHeight', 'reduceMotion', 'detailsPane'];
const READING: DesktopEntry['id'][] = ['mangaMode', 'twoPages'];
const DESKTOP_INDEX: DesktopEntry[] = [
  ...SETTINGS_INDEX.filter((e) => !PHONE_ONLY.includes(e.id)).map((e): DesktopEntry => ({ ...e, group: GROUP_NAMES[e.group], keywords: e.group === 'Browse' ? [...e.keywords, 'browse'] : e.keywords })),
  ...DESKTOP_SETTINGS,
];

/** Every row of the desktop's Settings, group by group. */
export function desktopIndex(): DesktopEntry[] {
  const place = (e: DesktopEntry) => {
    const at = [...LOOK, ...READING].indexOf(e.id);
    return at < 0 ? LOOK.length + READING.length : at;
  };
  return DESKTOP_GROUPS.flatMap((g) => DESKTOP_INDEX.filter((e) => e.group === g).sort((a, b) => place(a) - place(b)));
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/** Rows whose title or keywords contain every word typed (any case, any accents), in page order. */
export function filterSettings(query: string): SettingEntry[];
export function filterSettings(query: string, index: DesktopEntry[]): DesktopEntry[];
export function filterSettings(query: string, index: (SettingEntry | DesktopEntry)[] = SETTINGS_INDEX) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return index.filter((e) => {
    const hay = fold([e.title, e.group, ...e.keywords].join(' '));
    return words.every((w) => hay.includes(w));
  });
}
