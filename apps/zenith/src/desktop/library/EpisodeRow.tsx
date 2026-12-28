import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { relativeDay } from '@zenith/api/lib/format';
import type { Episode } from '@zenith/api/lib/types';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { openMenu } from '../menu/store';
import { Icon } from '../parts/Icon';
import { T } from '../parts/T';
import { Tick } from '../parts/Tick';
import { episodeMenu } from '../title/model';
import { web } from '../parts/web';
import type { EpisodeState } from './episodes';
import { epName } from './view';

export const EPISODE_ROW = 36;

interface Props {
  episode: Episode;
  season: number;
  state: EpisodeState;
  /** Whether its tick can be changed. */
  tickable: boolean;
  onTick: (episode: number, watched: boolean) => void;
  onPlay: (episode: number) => void;
  onOpen: (episode: number) => void;
}

/** One episode in the details pane. A click shows it; under the mouse its number is a play button. */
export const EpisodeRow = memo(function EpisodeRow({ episode, season, state, tickable, onTick, onPlay, onOpen }: Props) {
  const t = useTheme();
  const [hovered, setHovered] = useState(false);
  const n = episode.episodeNumber;
  const watched = state === 'watched';
  const aired = state !== 'unaired';
  const code = epName({ season, episode: n });
  const pick = (id: string) => (id === 'play' ? onPlay(n) : id === 'open' ? onOpen(n) : onTick(n, !watched));
  return (
    <View
      style={[styles.row, state === 'next' ? { backgroundColor: desk.sel } : hovered ? { backgroundColor: desk.hover } : null]}
      {...web({
        role: 'group',
        'aria-label': `${code}, ${episode.name}`,
        'aria-current': state === 'next' ? 'step' : undefined,
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
        onContextMenu: (e: MouseEvent) => {
          e.preventDefault();
          openMenu(episodeMenu(code, { aired, tickable, watched }), { x: e.clientX, y: e.clientY }, pick);
        },
      })}
    >
      <View style={styles.number} {...(aired ? web({ role: 'button', 'aria-label': `Play ${code}`, onClick: () => onPlay(n) }) : null)}>
        {hovered && aired ? (
          <Icon name="play" size={13} color={t.c.text} filled />
        ) : (
          <T c={3} w={state === 'next' ? '600' : '400'}>
            {n}
          </T>
        )}
      </View>
      <View style={styles.name} {...web({ role: 'button', 'aria-label': `About ${code}`, onClick: () => onOpen(n) })}>
        <T w={state === 'next' ? '600' : '400'} c={watched ? 2 : aired ? 1 : 3} numberOfLines={1}>
          {episode.name}
        </T>
      </View>
      <T s="t12" c={3}>
        {aired ? (episode.runtime ? `${episode.runtime} min` : '') : episode.airDate ? relativeDay(episode.airDate) : 'No date'}
      </T>
      <View style={styles.tick}>{tickable ? <Tick on={watched} label={watched ? `Unmark ${code}` : `Mark ${code} watched`} onToggle={() => onTick(n, !watched)} /> : null}</View>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { height: EPISODE_ROW - 2, marginBottom: 2, marginHorizontal: 10, borderRadius: desk.radius.row, flexDirection: 'row', alignItems: 'center', paddingRight: 6 },
  number: { width: 40, height: 34, alignItems: 'flex-end', justifyContent: 'center', paddingRight: 12, ...web({ cursor: 'pointer' }) },
  name: { flex: 1, minWidth: 0, height: 34, justifyContent: 'center', paddingRight: 8, ...web({ cursor: 'pointer' }) },
  tick: { width: 30, marginLeft: 6 },
});
