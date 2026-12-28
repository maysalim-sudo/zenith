import { Image } from 'expo-image';
import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { backdrop, poster } from '@zenith/api/lib/format';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { Icon } from '../parts/Icon';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { web } from '../parts/web';
import { optionProps, type TitleProps } from './Grid';
import { addedLabel, cardLine, kindName, lengthLabel, type ShelfView, type SortKey } from './view';

interface Column {
  key: SortKey;
  label: string;
  width: number;
  /** Left out when the shelf is narrower than this. */
  from?: number;
}

const COLUMNS: Column[] = [
  { key: 'kind', label: 'Kind', width: 90, from: 700 },
  { key: 'length', label: 'Length', width: 130 },
  { key: 'year', label: 'Year', width: 70 },
  { key: 'rating', label: 'Your rating', width: 100 },
  { key: 'genre', label: 'Genre', width: 180, from: 1000 },
  { key: 'added', label: 'Added', width: 130, from: 820 },
];
const shown = (width: number) => COLUMNS.filter((c) => width >= (c.from ?? 0));

export function ListHead({ width, view, all, some, onSort, onAll }: { width: number; view: ShelfView; all: boolean; some: boolean; onSort: (k: SortKey) => void; onAll: () => void }) {
  const head = (key: SortKey, label: string, style: object) => {
    const on = view.sort === key;
    return (
      <View key={key} style={style} {...web({ role: 'columnheader', 'aria-sort': on ? (view.desc ? 'descending' : 'ascending') : undefined })}>
        <Tap label={`Sort by ${label.toLowerCase()}`} onPress={() => onSort(key)} hover={null} style={styles.head}>
          {({ hovered }) => (
            <>
              <T s="t12" w={on ? '600' : '500'} c={on || hovered ? 1 : 2}>
                {label}
              </T>
              {on ? <Icon name={view.desc ? 'arrow-down' : 'arrow-up'} size={13} color={desk.text2} /> : null}
            </>
          )}
        </Tap>
      </View>
    );
  };
  return (
    <View style={styles.heads}>
      <Check on={all} some={some} label={all ? 'Pick none' : 'Pick all'} onPress={onAll} />
      {head('title', 'Title', styles.first)}
      {shown(width).map((c) => head(c.key, c.label, { width: c.width }))}
    </View>
  );
}

export function Check({ on, some, label, onPress }: { on: boolean; some?: boolean; label?: string; onPress: (e: MouseEvent) => void }) {
  const t = useTheme();
  return (
    <View
      style={styles.checkRoom}
      {...web({
        // In a row the row itself says whether it's picked.
        ...(label ? { role: 'checkbox', tabIndex: 0, 'aria-label': label, 'aria-checked': on ? true : some ? 'mixed' : false } : { 'aria-hidden': true }),
        onClick: (e: MouseEvent) => {
          e.stopPropagation();
          onPress(e);
        },
        onKeyDown: (e: KeyboardEvent & MouseEvent) => {
          if (e.key !== ' ' && e.key !== 'Enter') return;
          e.preventDefault();
          onPress(e);
        },
      })}
    >
      <View style={[styles.check, on || some ? { backgroundColor: t.c.text, borderWidth: 0 } : { borderColor: desk.text3 }]}>{on || some ? <Icon name={on ? 'check' : 'minus'} size={12} color={desk.ink} weight={2.4} /> : null}</View>
    </View>
  );
}

export const ListRow = memo(function ListRow(props: TitleProps & { width: number; height: number; onCheck: (key: string) => void }) {
  const { id, item, entry, picked, width, height, onCheck } = props;
  const t = useTheme();
  const [hovered, setHovered] = useState(false);
  const art = height > 40 ? { width: 58, height: 33 } : { width: 44, height: 25 };
  const uri = backdrop(item.backdropPath) ?? poster(item.posterPath, 'w185');
  const line = cardLine(item, entry);
  // Where you are, on the shelves where that's the question.
  const place = item.mediaType === 'tv' && ['watching', 'waiting', 'paused'].includes(item.status) ? line : null;
  const cell: Record<SortKey, string> = {
    title: '',
    watched: '',
    left: '',
    kind: kindName(item),
    length: lengthLabel(item),
    year: item.year ? String(item.year) : '',
    rating: item.rating ? `${item.rating / 2} ★` : '',
    genre: (item.genres ?? []).slice(0, 2).join(', '),
    added: addedLabel(item.createdAt),
  };
  return (
    <View
      {...optionProps(props, `${item.showName}, ${line}`)}
      {...web({ onMouseEnter: () => setHovered(true), onMouseLeave: () => setHovered(false) })}
      style={[styles.row, { height: height - 2 }, picked ? { backgroundColor: desk.sel } : hovered ? { backgroundColor: desk.hover } : null]}
    >
      <Check on={picked} onPress={() => onCheck(id)} />
      <View style={[styles.art, art, { backgroundColor: t.c.surface2 }]}>{uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={id} pointerEvents="none" /> : null}</View>
      <View style={styles.name}>
        <T w="500" numberOfLines={1} style={styles.shrink}>
          {item.showName}
        </T>
        {place ? (
          <T s="t12" c={3} numberOfLines={1} style={styles.place}>
            {place}
          </T>
        ) : null}
      </View>
      {shown(width).map((c) => (
        <T key={c.key} c={2} numberOfLines={1} style={[styles.cell, { width: c.width }]}>
          {cell[c.key]}
        </T>
      ))}
    </View>
  );
});

export const styles = StyleSheet.create({
  heads: { height: 36, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 24, borderBottomWidth: 1, borderColor: desk.line },
  head: { height: 28, flexDirection: 'row', alignItems: 'center', gap: 5 },
  first: { flex: 1, paddingLeft: 6 },
  checkRoom: { width: 48, height: 32, alignItems: 'center', justifyContent: 'center' },
  check: { width: 16, height: 16, borderRadius: desk.radius.key, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  row: { marginLeft: 12, marginRight: 12, marginBottom: 2, borderRadius: desk.radius.row, flexDirection: 'row', alignItems: 'center', paddingRight: 12, ...web({ userSelect: 'none', cursor: 'default' }) },
  art: { marginLeft: 6, borderRadius: desk.radius.key, overflow: 'hidden' },
  name: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingLeft: 12, paddingRight: 16 },
  shrink: { flexShrink: 1 },
  place: { flexShrink: 0 },
  cell: { paddingRight: 12 },
});
