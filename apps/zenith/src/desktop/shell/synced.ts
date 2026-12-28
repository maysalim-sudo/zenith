/** The line under your name in the sidebar. `at`: when the library last arrived (0: not yet). */
export function syncedLine(o: { guest: boolean; offline: boolean; at: number; now: number }): string {
  if (o.offline) return 'Offline, showing what’s saved';
  if (o.guest) return 'Sign in to keep it safe';
  if (!o.at) return 'Syncing…';
  const minutes = Math.floor((o.now - o.at) / 60_000);
  if (minutes < 1) return 'Synced just now';
  if (minutes < 60) return `Synced ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Synced ${hours} h ago`;
  return hours < 48 ? 'Synced yesterday' : `Synced ${Math.floor(hours / 24)} days ago`;
}
