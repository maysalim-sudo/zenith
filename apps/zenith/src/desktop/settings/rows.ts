import { needsAdult } from '../../watch/lib/browse.ts';
import type { HomeRowKey, Settings } from '../../watch/store/settingsModel.ts';

// Discover's rows as Settings lists them. Pure, so tests run it; DiscoverRows.tsx draws it.

type Home = Pick<Settings['home'], 'rows' | 'pinned'>;
const BUILT_IN: HomeRowKey[] = ['picks', 'trending', 'airing', 'anime'];

/** The rows Discover can show, in their order: the phone has a few more (discover/model.ts says why). */
export const discoverRows = (home: Home, adult: boolean): HomeRowKey[] =>
  home.rows.filter((id) => {
    const pin = home.pinned.find((p) => `pin:${p.id}` === id);
    return pin ? adult || !needsAdult(pin.filter) : BUILT_IN.includes(id);
  });

/** All the rows after moving one of the listed ones; the others keep their places. */
export function moveRow(all: HomeRowKey[], listed: HomeRowKey[], from: number, to: number): HomeRowKey[] {
  if (to < 0 || to >= listed.length || from === to) return all;
  const next = [...listed];
  next.splice(to, 0, ...next.splice(from, 1));
  return all.map((id) => (listed.includes(id) ? next.shift()! : id));
}
