export type Stored = 'guest' | 'session' | 'library' | 'progress' | 'outbox' | 'settings' | 'tonight' | 'calendar' | 'plans';

const EXACT: Record<string, Stored> = {
  'zenith-guest-library': 'guest',
  'zenith-session': 'session',
  'zenith-prefs': 'settings',
  'zenith-search': 'settings',
  'zenith-last-server': 'settings',
  'zenith-tracker:settings': 'settings',
  'zenith-watch:settings': 'settings',
  'zenith-read:settings': 'settings',
  'zenith-desktop:settings': 'settings',
};
const PER_PERSON: [string, Stored][] = [
  ['zenith-read:library:', 'library'],
  ['zenith-read:progress:', 'progress'],
  ['zenith-read:outbox:', 'outbox'],
  ['zenith-desktop:tonight:', 'tonight'],
  ['zenith-desktop:calendar:', 'calendar'],
  ['zenith-desktop:plans:', 'plans'],
];

/** Whose a saved key is; null: no other window needs to know (the saved pages, zenith-query-cache). */
export const onStored = (key: string): Stored | null => EXACT[key] ?? PER_PERSON.find(([start]) => key.startsWith(start))?.[1] ?? null;
