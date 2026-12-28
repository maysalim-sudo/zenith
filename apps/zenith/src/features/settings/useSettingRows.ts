import { router } from 'expo-router';
import { signOut, useIncludeSpecials } from '@zenith/api/data/account';
import { relativeDay } from '@zenith/api/lib/format';
import { useSession } from '@zenith/api/store/session';
import { openLink } from '@/lib/openLink';
import type { SettingId } from '@/lib/settingsIndex';
import { SITES } from '@/read/sources/sites';
import { setReadingSettings, useReadingSettings } from '@/read/store/settings';
import { UP_NEXT_SORTS, usePrefs } from '@/store/prefs';
import { setSettings, useSettings } from '@/store/settings';
import type { IconName } from '@/ui/kit';
import { updates, useUpdate } from '@/update';
import { SUBTITLE_LANGUAGES } from '@/watch/lib/labels';
import { setWatchSettings, useWatchSettings } from '@/watch/store/settings';

// What every setting says and does, once for both looks: the phone draws it in SettingRow.tsx, the
// desktop in src/desktop/settings.

type Value = string | null;
export interface Option {
  value: Value;
  label: string;
}
interface Words {
  title: string;
  line?: string;
}
export type Setting = Words &
  (
    | { kind: 'theme' }
    /** One of a few, side by side. */
    | { kind: 'choice'; value: Value; options: Option[]; onChange: (v: Value) => void }
    /** One of many, in a menu. */
    | { kind: 'menu'; value: Value; options: Option[]; onChange: (v: Value) => void }
    | { kind: 'switch'; value: boolean; disabled?: boolean; onChange: (v: boolean) => void }
    /** Leads somewhere, or does something. */
    | { kind: 'open'; icon: IconName; value?: string; danger?: boolean; button: string; onOpen: () => void }
    /** Says how something stands, with a button while there's something to do about it. */
    | { kind: 'do'; icon: IconName; button: string | null; onDo: () => void }
    /** Only says something. */
    | { kind: 'text'; icon: IconName }
    /** Drawn by each look by itself: which rows Browse has, and Trakt. */
    | { kind: 'rows' }
    | { kind: 'trakt' }
  );

/** A question before something that can't just be undone. */
export interface Question {
  title: string;
  body: string;
  yes: string;
  danger?: boolean;
  run: () => void;
}

export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL;

export const signOutQuestion = (after?: () => void): Question => ({
  title: 'Sign out?',
  body: 'Your library stays safe in your Zenith account.',
  yes: 'Sign out',
  danger: true,
  run: () => {
    signOut();
    after?.();
  },
});

const choice = <T extends Value>(c: Words & { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }): Setting => ({ ...c, kind: 'choice', onChange: c.onChange as (v: Value) => void });

interface Look {
  /** "phone" or "computer". */
  device: 'phone' | 'computer';
  ask: (q: Question) => void;
  /** After signing out. */
  signedOut?: () => void;
}

/** When Trakt last synced. */
export function syncedWhen(iso: string) {
  const d = new Date(iso);
  const day = relativeDay(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`);
  return day === 'Today' || day === 'Yesterday' ? day.toLowerCase() : `on ${day}`;
}

/** Every setting there is; null for one that has nothing to do here now. */
export function useSettingRows({ device, ask, signedOut }: Look): Record<SettingId, Setting | null> {
  const phone = device === 'phone';
  const user = useSession((s) => s.user);
  const s = useSettings();
  const specials = useIncludeSpecials();
  const { upNextKind, setUpNextKind, upNextSort, setUpNextSort } = usePrefs();
  const reading = useReadingSettings();
  const watch = useWatchSettings();
  const update = useUpdate();

  return {
    theme: { kind: 'theme', title: 'Theme', line: phone ? 'The app icon changes with it when you leave the app.' : 'The colours of the whole app.' },
    glass: choice({
      title: 'Glass style',
      line: phone ? 'How bars and buttons over pictures look.' : 'How buttons over pictures look.',
      value: s.glass,
      onChange: (glass) => setSettings({ glass }),
      options: [
        { value: 'glass', label: 'Glass' },
        { value: 'frost', label: 'Frost' },
        { value: 'solid', label: 'Solid' },
      ],
    }),
    posterColour: { kind: 'switch', title: 'Poster colour', line: 'Title pages take their colour from the poster.', value: s.posterColour, onChange: (posterColour) => setSettings({ posterColour }) },
    reduceMotion: choice({
      title: 'Reduce motion',
      line: phone ? "Fewer moving parts. System follows your device's setting." : 'System follows your computer’s setting.',
      value: s.reduceMotion,
      onChange: (reduceMotion) => setSettings({ reduceMotion }),
      options: [
        { value: 'system', label: 'System' },
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
      ],
    }),
    upNextKind: choice({
      title: 'Show first',
      line: phone ? 'Which list Up Next opens on.' : 'What stands on top in Up next.',
      value: upNextKind,
      onChange: setUpNextKind,
      options: [
        { value: 'tv', label: 'Shows' },
        { value: 'movie', label: 'Movies' },
      ],
    }),
    upNextSort: { kind: 'menu', title: phone ? 'Sort Up Next' : 'Sort Up next', value: upNextSort, options: UP_NEXT_SORTS, onChange: (v) => setUpNextSort(v as typeof upNextSort) },
    specials: { kind: 'switch', title: 'Include specials', line: phone ? 'Count Season 0 extras in Up Next and progress.' : 'Count Season 0 extras in Up next and progress.', value: specials.value, disabled: specials.pending, onChange: specials.set },
    librarySort: choice({
      title: phone ? 'Sort Library' : 'Sort shelves',
      line: phone ? undefined : 'The order a shelf opens in. Its own menu changes it until you close the app.',
      value: s.librarySort,
      onChange: (librarySort) => setSettings({ librarySort }),
      options: [
        { value: 'recent', label: 'Recent' },
        { value: 'title', label: 'A–Z' },
        { value: 'added', label: 'Added' },
      ],
    }),
    homeRows: { kind: 'rows', title: 'Rows', line: phone ? 'Choose what Watch → Browse shows, and in what order.' : 'What Discover shows, and in what order.' },
    hero: choice({
      title: 'Big poster at the top',
      value: watch.home.hero,
      onChange: (hero) => setWatchSettings({ home: { hero } }),
      options: [
        { value: 'pick', label: 'A pick' },
        { value: 'continue', label: 'Continue' },
        { value: 'hidden', label: 'None' },
      ],
    }),
    watchAdultTitles: {
      kind: 'switch',
      title: 'Adult shows and movies',
      line: `Shows titles marked 18+, like hentai, in ${phone ? 'Browse' : 'Discover'}. Only on this ${device}.`,
      value: watch.adultTitles,
      onChange: (on) =>
        on
          ? ask({
              title: 'Show adult titles?',
              body: `Shows and movies marked 18+ will show in ${phone ? 'Browse' : 'Discover'} on this ${device}. Only turn this on if you're 18 or older.`,
              yes: 'Show them',
              run: () => setWatchSettings({ adultTitles: true }),
            })
          : setWatchSettings({ adultTitles: false }),
    },
    autoplayNext: { kind: 'switch', title: 'Play next episode', line: 'Starts after a short countdown you can cancel.', value: watch.player.autoplayNext, onChange: (autoplayNext) => setWatchSettings({ player: { autoplayNext } }) },
    subtitleLanguage: {
      kind: 'menu',
      title: 'Subtitle language',
      line: 'Turned on by itself when a video has it.',
      value: watch.player.subtitleLanguage,
      options: SUBTITLE_LANGUAGES.map((l) => ({ value: l.code, label: l.label })),
      onChange: (subtitleLanguage) => setWatchSettings({ player: { subtitleLanguage } }),
    },
    resume: choice({
      title: 'Resume',
      line: 'When you open something you started before.',
      value: watch.player.resume,
      onChange: (resume) => setWatchSettings({ player: { resume } }),
      options: [
        { value: 'continue', label: 'Continue' },
        { value: 'ask', label: 'Ask me' },
      ],
    }),
    quality: choice({
      title: 'Video quality',
      line: phone ? 'Picked on servers that offer a choice. Lower saves mobile data.' : 'Picked on servers that offer a choice.',
      value: watch.player.quality,
      onChange: (quality) => setWatchSettings({ player: { quality } }),
      options: [
        { value: 'auto', label: 'Auto' },
        { value: '1080p', label: '1080p' },
        { value: '720p', label: '720p' },
        { value: '480p', label: '480p' },
      ],
    }),
    gestures: {
      kind: 'switch',
      title: 'Gestures',
      line: 'Double-tap the sides to skip 10 s; in fullscreen, swipe the left side for brightness, the right for volume.',
      value: watch.player.gestures,
      onChange: (gestures) => setWatchSettings({ player: { gestures } }),
    },
    mangaMode: choice({
      title: 'How chapters read',
      line: 'One long strip suits manhwa; page by page suits manga.',
      value: reading.mangaMode,
      onChange: (mangaMode) => setReadingSettings({ mangaMode }),
      options: [
        { value: 'strip', label: 'Strip' },
        { value: 'pages', label: 'Page by page' },
      ],
    }),
    pagesDirection: choice({
      title: 'Page by page goes',
      value: reading.pagesDirection,
      onChange: (pagesDirection) => setReadingSettings({ pagesDirection }),
      options: [
        { value: 'rtl', label: 'Right to left' },
        { value: 'ltr', label: 'Left to right' },
      ],
    }),
    adultTitles: {
      kind: 'switch',
      title: 'Adult titles',
      line: `Shows manga marked 18+, like ecchi and smut. Only on this ${device}. Lolicon and shotacon are never shown.`,
      value: reading.adultTitles,
      onChange: (on) =>
        on
          ? ask({
              title: 'Show adult titles?',
              body: `Manga marked 18+ will show in ${phone ? 'Read' : 'Read and Discover'} on this ${device}. Only turn this on if you're 18 or older.`,
              yes: 'Show them',
              run: () => setReadingSettings({ adultTitles: true }),
            })
          : setReadingSettings({ adultTitles: false }),
    },
    sources: {
      kind: 'open',
      icon: 'globe-outline',
      title: 'Sources',
      line: 'Which manga sites Search asks, in English and Arabic',
      value: `${reading.sources.length} of ${SITES.length} on`,
      button: 'Choose',
      onOpen: () => router.push('/manga/sources'),
    },
    account: user
      ? { kind: 'text', icon: 'person-circle-outline', title: user.username, line: user.email }
      : {
          kind: 'open',
          icon: 'person-circle-outline',
          title: 'Sign in or create an account',
          line: 'Back up your library and use it in every Zenith app.',
          button: 'Sign in',
          onOpen: () => router.push('/auth'),
        },
    trakt: user ? { kind: 'trakt', title: 'Trakt' } : { kind: 'text', icon: 'sync-outline', title: 'Trakt sync', line: 'Sign in to connect your Trakt account.' },
    signOut: user ? { kind: 'open', icon: 'log-out-outline', title: 'Sign out', danger: true, button: 'Sign out', onOpen: () => ask(signOutQuestion(signedOut)) } : null,
    privacyPolicy: PRIVACY_URL ? { kind: 'open', icon: 'document-text-outline', title: 'Privacy policy', button: 'Read it', onOpen: () => openLink(PRIVACY_URL) } : null,
    updates: updates ? { kind: 'do', icon: 'sync-outline', title: 'Version', line: update.line, button: update.button, onDo: () => void update.act?.() } : null,
    autoUpdate: updates
      ? {
          kind: 'switch',
          title: 'Update by itself',
          line: phone ? 'Downloads a new version over Wi-Fi. Android asks before it installs.' : 'Downloads a new version while you use Zenith, and installs it when you close it.',
          value: s.autoUpdate,
          onChange: (autoUpdate) => {
            setSettings({ autoUpdate });
            if (autoUpdate) void updates?.look();
          },
        }
      : null,
  };
}
