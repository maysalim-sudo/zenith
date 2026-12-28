import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLibrary, useUpNext } from '@zenith/api/data/library';
import { backdrop, itemKey, poster, STATUS_LABEL } from '@zenith/api/lib/format';
import type { CatalogItem, LibraryItem, UpNextEntry } from '@zenith/api/lib/types';
import { usePendingRemovals } from '@/store/pendingRemoval';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { pickTitle } from '../library/titleActions';
import { HAS, titleMenu, withoutKeys } from '../menu/items';
import { openMenu } from '../menu/store';
import { Button } from '../parts/Button';
import { Skeleton } from '../parts/Skeleton';
import { T } from '../parts/T';
import { openTitle } from '@/watch/nav';
import { keepFound, pickFound } from './found';
import { foundLine, foundMenu } from './model';
import { Tile, TILE_WORDS } from './Tile';

/** Your own titles, to say so on the ones that are found. */
export interface Mine {
  items: Map<string, LibraryItem>;
  entries: Map<number, UpNextEntry>;
}

export function useMine(): Mine & { list: LibraryItem[] | undefined } {
  const { data } = useLibrary();
  const upNext = useUpNext().data;
  const hidden = usePendingRemovals();
  return useMemo(
    () => ({
      list: data,
      items: new Map((data ?? []).map((i) => [itemKey(i.mediaType, i.tmdbId), i] as const).filter(([k]) => !hidden.has(k))),
      entries: new Map([...(upNext?.watching ?? []), ...(upNext?.waiting ?? [])].map((e) => [e.show.tmdbId, e])),
    }),
    [data, upNext, hidden]
  );
}

/** A film or show that was found. `wide`: its scene, with its name and what it's about on it. */
export const FoundTile = memo(function FoundTile({ item, mine, width, wide }: { item: CatalogItem; mine: Mine; width: number; wide?: boolean }) {
  const t = useTheme();
  const own = mine.items.get(itemKey(item.mediaType, item.tmdbId));
  const height = Math.round(width * (wide ? 212 / 376 : 1.5));
  const uri = wide ? backdrop(item.backdropPath) : poster(item.posterPath);
  const label = (s: LibraryItem['status']) => (item.mediaType === 'movie' && s === 'completed' ? 'Watched' : STATUS_LABEL[s]);
  const menu = (at: { x: number; y: number }) =>
    own
      ? openMenu(withoutKeys(titleMenu([own], item.mediaType === 'tv' ? mine.entries.get(item.tmdbId) : undefined, HAS)), at, (id) => pickTitle(id, [own]))
      : openMenu(foundMenu(item, new Date().getFullYear()), at, (id) => void pickFound(id, item, label));
  return (
    <Tile
      title={item.title}
      line={wide ? item.overview : foundLine(item, own?.status)}
      width={width}
      height={height}
      wide={wide}
      onOpen={() => openTitle(item.mediaType, item.tmdbId)}
      onMenu={menu}
      plus={own ? undefined : { label: 'Add to Plan to watch', run: () => void keepFound(item, 'plan_to_watch', STATUS_LABEL.plan_to_watch) }}
      art={
        <>
          {uri ? (
            <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={itemKey(item.mediaType, item.tmdbId)} pointerEvents="none" />
          ) : (
            <T w="600" c={2} style={styles.noArt} numberOfLines={4}>
              {item.title}
            </T>
          )}
          {wide ? (
            <>
              <LinearGradient colors={['transparent', desk.shadeDeep]} locations={[0.35, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
              <View style={styles.on} pointerEvents="none">
                <T s="t16" w="600" c={t.c.text} numberOfLines={1}>
                  {item.title}
                </T>
                <T s="t12" c={desk.onArtText} numberOfLines={1}>
                  {item.overview}
                </T>
              </View>
            </>
          ) : null}
        </>
      }
    />
  );
});

interface RowProps {
  title: string;
  items: CatalogItem[];
  mine: Mine;
  /** How many beside each other, how wide each, and how far apart. */
  fit: { columns: number; gap: number; poster: number };
  wide?: boolean;
  loading?: boolean;
  /** Gets the next ones, when there are more. */
  more?: () => void;
  onAll?: () => void;
}

/** One line of titles; the arrows show the next ones in their place. */
export function FoundRow({ title, items, mine, fit, wide, loading, more, onAll }: RowProps) {
  const [page, setPage] = useState(0);
  const { columns, gap, poster: width } = fit;
  const last = Math.max(0, Math.ceil(items.length / columns) - 1);
  const at = Math.min(page, last);
  const shown = items.slice(at * columns, (at + 1) * columns);
  const short = items.length < (at + 2) * columns;
  // The next line is there before it's asked for.
  useEffect(() => {
    if (short) more?.();
  }, [short, more]);
  if (!loading && !items.length) return null;
  return (
    <View style={styles.row} accessibilityLabel={title} role="group">
      <View style={styles.head}>
        <T s="t16" w="600" accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {title}
        </T>
        {onAll ? <Button label="Show all" kind="quiet" onPress={onAll} /> : null}
        <View style={styles.grow} />
        {last > 0 ? (
          <>
            <Button label={`${title}: the ones before`} iconOnly icon="chevron-left" kind="quiet" disabled={at === 0} onPress={() => setPage(at - 1)} />
            <Button label={`${title}: the next ones`} iconOnly icon="chevron-right" kind="quiet" disabled={at === last} onPress={() => setPage(at + 1)} />
          </>
        ) : null}
      </View>
      <View style={[styles.line, { gap }]}>
        {loading && !items.length
          ? Array.from({ length: columns }, (_, i) => <Ghost key={i} width={width} wide={wide} />)
          : shown.map((i) => <FoundTile key={itemKey(i.mediaType, i.tmdbId)} item={i} mine={mine} width={width} wide={wide} />)}
      </View>
    </View>
  );
}

export function Ghost({ width, wide }: { width: number; wide?: boolean }) {
  const height = Math.round(width * (wide ? 212 / 376 : 1.5));
  return (
    <View style={{ height: height + (wide ? 0 : TILE_WORDS) }}>
      <Skeleton width={width} height={height} radius={wide ? 'menu' : 'poster'} />
    </View>
  );
}

const styles = StyleSheet.create({
  noArt: { padding: 10, textAlign: 'center', marginTop: 24 },
  on: { position: 'absolute', left: 16, right: 16, bottom: 14, gap: 2 },
  row: { marginBottom: 22 },
  head: { height: 30, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { flexShrink: 1 },
  grow: { flex: 1 },
  line: { flexDirection: 'row' },
});
