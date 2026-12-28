import { Image } from 'expo-image';
import { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLibrary, useUpNext } from '@zenith/api/data/library';
import { positionFor, useRecentPositions } from '@zenith/api/data/positions';
import { itemKey, still } from '@zenith/api/lib/format';
import type { LibraryItem, PlaybackPosition, UpNextEntry } from '@zenith/api/lib/types';
import { positionLabel, positionShare } from '@zenith/api/lib/watchLink';
import { isFilmUpNext, upNextRows } from '@/home/upNext';
import { usePendingRemovals } from '@/store/pendingRemoval';
import { UP_NEXT_SORTS, usePrefs, type UpNextKind, type UpNextSort } from '@/store/prefs';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { pickTitle, titleActions } from '../library/titleActions';
import { clock, minutesLeft } from '../library/view';
import { HAS, titleMenu, withoutKeys } from '../menu/items';
import { openMenu } from '../menu/store';
import { Button } from '../parts/Button';
import { Empty, Failed } from '../parts/Empty';
import { Segmented } from '../parts/Segmented';
import { Skeleton, StillLoading } from '../parts/Skeleton';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { Tick } from '../parts/Tick';
import { web } from '../parts/web';
import { go } from '../shell/go';
import { toItem } from './model';

type Show = 'all' | UpNextKind;
/** As it was left, until the app closes. */
let kept: Show = 'all';

/** What to watch next: the episode of each show you're on, and the films on your list. */
export function UpNext({ width, rows }: { width: number; rows: number }) {
  const upNext = useUpNext();
  const library = useLibrary();
  const positions = useRecentPositions();
  const hidden = usePendingRemovals();
  const sort = usePrefs((s) => s.upNextSort);
  const setSort = usePrefs((s) => s.setUpNextSort);
  const first = usePrefs((s) => s.upNextKind);
  const [kind, setKind] = useState<Show>(kept);

  const all = useMemo(() => {
    const seen = (i: LibraryItem) => !hidden.has(itemKey(i.mediaType, i.tmdbId));
    return upNextRows((upNext.data?.watching ?? []).filter((e) => seen(e.show)), (library.data ?? []).filter((i) => isFilmUpNext(i) && seen(i)), kind, sort, first);
  }, [upNext.data, library.data, hidden, kind, sort, first]);

  // Films known before the shows wait for them: a list that fills up under the mouse is worse.
  const loading = (kind !== 'movie' && !upNext.data && upNext.isLoading) || (!library.data && library.isLoading);
  // Films still show when only the episodes didn't load.
  const failed = kind !== 'movie' && !upNext.data && upNext.isError ? upNext : !library.data && library.isError ? library : null;
  const isNew = library.data?.length === 0;
  return (
    <View style={{ width }}>
      <View style={styles.head}>
        <T s="t16" w="600" accessibilityRole="header" style={styles.grow}>
          Up next
        </T>
        <Segmented<Show>
          label="Show"
          value={kind}
          options={[
            { value: 'all', label: 'All' },
            { value: 'tv', label: 'Shows' },
            { value: 'movie', label: 'Movies' },
          ]}
          onChange={(k) => setKind((kept = k))}
        />
        <Button label={UP_NEXT_SORTS.find((s) => s.value === sort)!.label} kind="quiet" menu={() => UP_NEXT_SORTS.map((s) => ({ id: s.value, label: s.label, checked: s.value === sort }))} menuWidth={230} onPick={(id) => setSort(id as UpNextSort)} />
      </View>
      {failed ? (
        <View style={styles.message}>
          <Failed what={failed === upNext ? 'your next episodes' : 'your library'} error={failed.error} onRetry={() => void failed.refetch()} />
        </View>
      ) : null}
      {loading ? (
        <View style={styles.loading}>
          {Array.from({ length: 6 }, (_, i) => (
            <View key={i} style={styles.loadingRow}>
              <Skeleton width={78} height={44} radius="key" />
              <Skeleton width="40%" height={14} radius="key" />
            </View>
          ))}
          <StillLoading />
        </View>
      ) : !all.length && !failed ? (
        <View style={styles.message}>
          {isNew ? (
            <Empty text="Your next episodes and films will be here." action={{ label: 'Find something to watch', onPress: () => go.to('/find') }} />
          ) : (
            <Empty text={kind === 'movie' ? 'No films lined up. The ones on Plan to watch stand here.' : 'You’re all caught up.'} action={{ label: 'Find something to watch', onPress: () => go.to('/find') }} />
          )}
        </View>
      ) : (
        all.slice(0, rows).map(({ item, entry }) => {
          const next = entry?.next;
          return <Row key={itemKey(item.mediaType, item.tmdbId)} item={item} entry={entry} wide={width > 560} position={positionFor(positions.data, item.mediaType, item.tmdbId, next?.season, next?.episode)} />;
        })
      )}
    </View>
  );
}

const Row = memo(function Row({ item, entry, wide, position }: { item: LibraryItem; entry?: UpNextEntry; wide: boolean; position?: PlaybackPosition }) {
  const t = useTheme();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const next = toItem(item, entry);
  const uri = still(entry?.next?.stillPath ?? item.backdropPath ?? item.posterPath);
  const left = entry ? minutesLeft(entry) : (item.runtime ?? null);
  const share = position ? positionShare(position.seconds, position.duration) : 0;
  const items = () => withoutKeys(titleMenu([item], entry, HAS));
  const menu = (at: { x: number; y: number }) => openMenu(items(), at, (id) => pickTitle(id, [item]));
  const watched = () => void titleActions.watched([item]);
  const open = hovered || focused;
  return (
    <View
      {...web({
        role: 'group',
        'aria-label': item.showName,
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
        // Reached with Tab it shows its buttons as under the mouse; a click doesn't leave them there.
        onFocus: (e: FocusEvent) => setFocused((e.target as HTMLElement).matches(':focus-visible')),
        onBlur: (e: FocusEvent) => !(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null) && setFocused(false),
        onContextMenu: (e: MouseEvent) => {
          e.preventDefault();
          menu({ x: e.clientX, y: e.clientY });
        },
      })}
      style={[styles.row, hovered && { backgroundColor: desk.hover }]}
    >
      <Tap label={`Open ${item.showName}`} hover={null} onPress={() => titleActions.open(item)} style={styles.title}>
        <View style={[styles.art, { backgroundColor: t.c.surface3 }]}>
          {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" pointerEvents="none" /> : null}
          {share ? (
            <View style={styles.bar}>
              <View style={[styles.done, { width: `${share * 100}%`, backgroundColor: t.c.accent }]} />
            </View>
          ) : null}
        </View>
        <View style={styles.words}>
          <T w="500" numberOfLines={1}>
            {item.showName}
          </T>
          <T s="t12" c={2} numberOfLines={1}>
            {next.line}
            {position ? ` · ${positionLabel(position.seconds)}` : ''}
          </T>
        </View>
      </Tap>
      {open ? (
        <View style={styles.actions}>
          <Button label={wide ? 'Tonight' : 'Add to Tonight'} iconOnly={!wide} icon="plus" onPress={() => void titleActions.tonight([item])} />
          <Button label="More" iconOnly icon="ellipsis" menu={items} menuWidth={262} onPick={(id) => pickTitle(id, [item])} />
          <Button label="Mark watched" iconOnly icon="check" onPress={watched} />
          <Button label="Play" icon="play" kind="main" onPress={() => void titleActions.play(item)} />
        </View>
      ) : (
        <>
          {entry ? (
            <T c={2} style={styles.left}>
              {entry.remaining} left
            </T>
          ) : null}
          <T c={2} style={styles.time}>
            {left ? clock(left) : ''}
          </T>
          <Tick on={false} label={`Mark ${item.showName} watched`} onToggle={watched} />
        </>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  head: { height: 30, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8, marginBottom: 8 },
  grow: { flex: 1 },
  row: { height: 56, marginBottom: 2, flexDirection: 'row', alignItems: 'center', borderRadius: desk.radius.box, paddingRight: 12 },
  title: { flex: 1, minWidth: 0, height: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 8, borderRadius: desk.radius.box },
  art: { width: 78, height: 44, borderRadius: 5, overflow: 'hidden' },
  bar: { position: 'absolute', left: 4, right: 4, bottom: 4, height: 3, borderRadius: 2, backgroundColor: desk.onArt, overflow: 'hidden' },
  done: { height: 3 },
  words: { flex: 1, minWidth: 0, gap: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 12 },
  left: { width: 80, textAlign: 'right' },
  time: { width: 104, textAlign: 'right', marginRight: 18 },
  message: { height: 220 },
  loading: { gap: 14, paddingLeft: 8, paddingTop: 6 },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
