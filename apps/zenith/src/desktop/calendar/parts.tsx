import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { itemKey } from '@zenith/api/lib/format';
import type { MediaType } from '@zenith/api/lib/types';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { openTitle } from '@/watch/nav';
import { pickTitle } from '../library/titleActions';
import { HAS, titleMenu, withoutKeys, type MenuItem } from '../menu/items';
import { openMenu } from '../menu/store';
import { T } from '../parts/T';
import { web } from '../parts/web';
import { dayMenu, planOn } from './planActions';
import type { Mine } from './plans';
import { inFull } from './say';
import { whenLabel, type DayRow } from './weeks';

// What the week, the month and the list share.

export const EDGE = 24;

export interface Title {
  mediaType: MediaType;
  tmdbId: number;
}
export const open = (t: Title) => openTitle(t.mediaType, t.tmdbId);
export const said = (r: DayRow, day: string, today: string) => [r.title, r.line, r.mark, r.name, inFull(day), whenLabel(day, today, r.watched)].filter(Boolean).join(', ');

/** A title's menu, as on a shelf, with the days it can be planned for. */
export function menuOf(title: Title, mine: Mine): { items: MenuItem[]; pick: (id: string) => void } | null {
  const item = mine.items.get(itemKey(title.mediaType, title.tmdbId));
  if (!item) return null;
  const items = withoutKeys(titleMenu([item], title.mediaType === 'tv' ? mine.entries.get(title.tmdbId) : undefined, HAS)).flatMap((i): MenuItem[] =>
    i.id === 'tonight' ? [i, { id: 'plan', label: 'Plan for', icon: 'calendar', sub: dayMenu(1) }] : [i]
  );
  return { items, pick: (id) => (id.startsWith('day:') ? planOn(mine, { mediaType: item.mediaType, tmdbId: item.tmdbId }, null, id.slice(4)) : pickTitle(id, [item])) };
}

/** Opens a title's menu on a right-click. */
export function WithMenu({ title, mine, children, style, ...rest }: { title: Title; mine: Mine; children: ReactNode; style?: object }) {
  const menu = (e: MouseEvent) => {
    const m = menuOf(title, mine);
    if (!m) return;
    e.preventDefault();
    openMenu(m.items, { x: e.clientX, y: e.clientY }, m.pick);
  };
  return (
    <View style={style} {...web({ onContextMenu: menu, ...rest })}>
      {children}
    </View>
  );
}

/** The day's number, in a box of the accent when it's today. */
export function DayNumber({ day, today, small }: { day: string; today: string; small?: boolean }) {
  const t = useTheme();
  const now = day === today;
  return (
    <View style={[small ? styles.small : styles.number, now && !small && styles.now, now && { backgroundColor: t.c.accent }]}>
      <T s={small ? 't12' : 't16'} w="600" c={now ? t.c.onAccent : 1}>
        {Number(day.slice(8))}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  number: { height: 27, borderRadius: desk.radius.row, alignItems: 'center', justifyContent: 'center' },
  now: { minWidth: 34, paddingHorizontal: 7 },
  small: { minWidth: 22, height: 20, paddingHorizontal: 5, borderRadius: desk.radius.key, alignItems: 'center', justifyContent: 'center' },
});
