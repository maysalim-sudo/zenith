import type { MenuItem } from '../menu/items.ts';

/** What the name at the sidebar's foot opens. Pure, so tests run it; Foot.tsx does it. */
export function accountMenu({ user, offline }: { user: boolean; offline: boolean }): MenuItem[] {
  const settings: MenuItem = { id: 'settings', label: 'Settings', icon: 'settings', keys: 'Ctrl ,', line: true };
  if (!user) return [{ id: 'signIn', label: 'Sign in', icon: 'user', disabled: offline }, settings];
  return [
    { id: 'account', label: 'Your account', icon: 'user' },
    { id: 'sync', label: 'Sync now', icon: 'refresh-cw', disabled: offline },
    { id: 'trakt', label: 'Trakt', icon: 'arrow-up-down' },
    settings,
    { id: 'signOut', label: 'Sign out', icon: 'log-out', line: true },
  ];
}
