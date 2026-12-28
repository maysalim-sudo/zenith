import { desktopIndex } from '../../lib/settingsIndex.ts';
import type { DeskIcon } from '../parts/icons.ts';
import { PAGES } from '../shell/pages.ts';

// What Ctrl K can do besides opening titles. Pure, so tests run it; Palette.tsx does it.

export interface Command {
  /** `page:<page>`, `setting:<setting>`, or a thing to do. */
  id: string;
  label: string;
  /** Other words people use for it. */
  words: string;
  icon: DeskIcon;
  /** Where it is, when the name alone doesn't say. */
  line?: string;
  keys?: string;
}

const RECENT = 8;
const GROUP = { top: '', watch: 'Watch', read: 'Read' };
const twice = (label: string) => PAGES.filter((p) => p.label === label).length > 1;

const pages: Command[] = PAGES.map((p, i) => ({
  id: `page:${p.id}`,
  label: twice(p.label) ? `${p.label} (${GROUP[p.group]})` : p.label,
  words: `${GROUP[p.group]} go to open page shelf`,
  icon: p.icon,
  keys: i < 4 ? `Ctrl ${i + 1}` : undefined,
}));

const actions: Command[] = [
  { id: 'settings', label: 'Settings', words: 'preferences options', icon: 'settings', keys: 'Ctrl ,' },
  { id: 'sidebar', label: 'Hide or show the sidebar', words: 'panel toggle', icon: 'panel-left', keys: 'Ctrl B' },
  { id: 'sync', label: 'Sync now', words: 'refresh reload update library', icon: 'refresh-cw' },
  { id: 'signIn', label: 'Sign in', words: 'log in login account create register', icon: 'user' },
];

const settings: Command[] = desktopIndex().map((s) => ({
  id: `setting:${s.id}`,
  label: s.title,
  words: [s.group, 'settings', ...s.keywords].join(' '),
  icon: 'settings',
  line: `Settings · ${s.group}`,
}));

export const COMMANDS: Command[] = [...pages, ...actions, ...settings];

/** The ones that do something for this person. */
export const commandsFor = ({ user, privacy }: { user: boolean; privacy: boolean }) =>
  COMMANDS.filter((c) => {
    if (c.id === 'signIn') return !user;
    if (c.id === 'sync' || c.id === 'setting:signOut') return user;
    return c.id !== 'setting:privacyPolicy' || privacy;
  });

export const nothingTyped = (recent: string[]) => ({ recent: recent.slice(0, RECENT), pages });
