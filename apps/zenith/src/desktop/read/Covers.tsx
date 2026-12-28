import { Image } from 'expo-image';
import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSiteImage } from '@/read/features/titles/useSiteImage';
import { siteOf } from '@/read/sources/sites';
import type { ChapterRef, SourceId } from '@/read/sources/types';
import { newChapters, type SavedTitle } from '@/read/store/library';
import type { TitleProgress } from '@/read/store/progress';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { addedLabel } from '../library/view';
import { Card, optionProps, type TitleHandlers } from '../library/Grid';
import { Check, styles as list } from '../library/List';
import { Icon } from '../parts/Icon';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { web } from '../parts/web';
import { kindOf, mangaLine, readPart, type MangaSort, type MangaView } from './view';

export type MangaHandlers = Pick<TitleHandlers, 'click' | 'menu'> & { read: (key: string) => void; next: (key: string) => void };

/** A cover, fetched the way its site wants it. */
export function useCover(source: SourceId, cover: string | null) {
  const site = siteOf(source);
  return useSiteImage(cover, `${site.base}/`, !!site.imagesViaApp).source;
}

interface MangaProps {
  item: SavedTitle;
  entry: TitleProgress | undefined;
  chapters: ChapterRef[] | undefined;
  picked: boolean;
  on: MangaHandlers;
}

const fresh = (item: SavedTitle, chapters: ChapterRef[] | undefined) => {
  const n = chapters && item.knownChapters ? newChapters(item, chapters.length) : 0;
  return n ? `${n} new` : null;
};

export const MangaCard = memo(function MangaCard({ item, entry, chapters, picked, on, width }: MangaProps & { width: number }) {
  const picture = useCover(item.source, item.cover);
  const line = mangaLine(entry, chapters, item.knownChapters);
  return (
    <Card
      id={item.url}
      name={item.name}
      line={line}
      picked={picked}
      on={on}
      width={width}
      picture={picture}
      part={readPart(entry, chapters)}
      badge={fresh(item, chapters)}
      start={{ label: `Read ${item.name}`, icon: 'book-open', onPress: () => on.read(item.url) }}
      tick={line === 'Up to date' ? null : { label: 'Mark the next chapter read', onPress: () => on.next(item.url) }}
    />
  );
});

interface Column {
  key: string;
  label: string;
  width: number;
  /** Sorts by this when pressed. */
  sort?: MangaSort;
  /** Left out when the shelf is narrower than this. */
  from?: number;
}
const COLUMNS: Column[] = [
  { key: 'kind', label: 'Kind', width: 100, from: 760 },
  { key: 'source', label: 'Source', width: 130, from: 640 },
  { key: 'read', label: 'Last read', width: 120, sort: 'read' },
  { key: 'added', label: 'Added', width: 120, sort: 'added', from: 880 },
];
const shown = (width: number) => COLUMNS.filter((c) => width >= (c.from ?? 0));

export function MangaListHead({ width, view, all, some, onSort, onAll }: { width: number; view: MangaView; all: boolean; some: boolean; onSort: (k: MangaSort) => void; onAll: () => void }) {
  const head = (label: string, sort: MangaSort | undefined, style: object) => {
    const on = !!sort && view.sort === sort;
    // Names run up from A, days down from the newest.
    const up = (view.sort === 'title') !== !!view.turned;
    return (
      <View key={label} style={style} {...web({ role: 'columnheader', 'aria-sort': on ? (up ? 'ascending' : 'descending') : undefined })}>
        {sort ? (
          <Tap label={`Sort by ${label.toLowerCase()}`} onPress={() => onSort(sort)} hover={null} style={list.head}>
            {({ hovered }) => (
              <>
                <T s="t12" w={on ? '600' : '500'} c={on || hovered ? 1 : 2}>
                  {label}
                </T>
                {on ? <Icon name={up ? 'arrow-up' : 'arrow-down'} size={13} color={desk.text2} /> : null}
              </>
            )}
          </Tap>
        ) : (
          <T s="t12" w="500" c={2} style={styles.plainHead}>
            {label}
          </T>
        )}
      </View>
    );
  };
  return (
    <View style={list.heads}>
      <Check on={all} some={some} label={all ? 'Pick none' : 'Pick all'} onPress={onAll} />
      {head('Title', 'title', list.first)}
      {shown(width).map((c) => head(c.label, c.sort, { width: c.width }))}
    </View>
  );
}

const KIND = { manga: 'Manga', manhwa: 'Manhwa' };

export const MangaRow = memo(function MangaRow({ item, entry, chapters, picked, on, width, height, onCheck }: MangaProps & { width: number; height: number; onCheck: (key: string) => void }) {
  const t = useTheme();
  const [hovered, setHovered] = useState(false);
  const picture = useCover(item.source, item.cover);
  const line = mangaLine(entry, chapters, item.knownChapters);
  const badge = fresh(item, chapters);
  const kind = kindOf(item);
  const cell: Record<string, string> = {
    kind: kind ? KIND[kind] : '',
    source: siteOf(item.source).name,
    read: entry ? addedLabel(new Date(entry.at).toISOString()) : '',
    added: addedLabel(new Date(item.savedAt).toISOString()),
  };
  return (
    <View
      {...optionProps({ id: item.url, picked, on }, badge ? `${item.name}, ${line}, ${badge}` : `${item.name}, ${line}`)}
      {...web({ onMouseEnter: () => setHovered(true), onMouseLeave: () => setHovered(false) })}
      style={[list.row, { height: height - 2 }, picked ? { backgroundColor: desk.sel } : hovered ? { backgroundColor: desk.hover } : null]}
    >
      <Check on={picked} onPress={() => onCheck(item.url)} />
      <View style={[list.art, height > 40 ? styles.cover : styles.small, { backgroundColor: t.c.surface2 }]}>
        {picture ? <Image source={picture} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={item.url} pointerEvents="none" /> : null}
      </View>
      <View style={list.name}>
        <T w="500" numberOfLines={1} style={list.shrink}>
          {item.name}
        </T>
        <T s="t12" c={3} numberOfLines={1} style={list.place}>
          {line}
        </T>
        {badge ? (
          <T s="t12" w="600" c={t.c.accent} numberOfLines={1} style={list.place}>
            {badge}
          </T>
        ) : null}
      </View>
      {shown(width).map((c) => (
        <T key={c.key} c={2} numberOfLines={1} style={[list.cell, { width: c.width }]}>
          {cell[c.key]}
        </T>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  plainHead: { paddingTop: 6, height: 28 },
  cover: { width: 26, height: 39 },
  small: { width: 20, height: 30 },
});
