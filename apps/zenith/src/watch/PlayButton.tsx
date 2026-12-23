import { StyleSheet, View } from 'react-native';
import { positionFor, useTitlePositions } from '@zenith/api/data/positions';
import type { MediaType } from '@zenith/api/lib/types';
import { positionShare } from '@zenith/api/lib/watchLink';
import { Button } from '@/components/Button';
import { ProgressBar } from '@/components/ProgressBar';
import { makeStyles } from '@/ui/theme';
import { playLabel } from './lib/playLabel';
import { play } from './nav';

/**
 * Play or Resume an episode (or a movie) in Zenith's player; when you've started it, the button
 * says how far in ("Resume S01E02 · 32 min in") and a bar shows it.
 */
export function PlayButton({
  mediaType,
  tmdbId,
  season,
  episode,
  primary = true,
  style,
  onPress,
}: {
  mediaType: MediaType;
  tmdbId: number;
  season?: number;
  episode?: number;
  primary?: boolean;
  style?: object;
  /** Instead of opening the full-screen player (the title page plays on the page). */
  onPress?: () => void;
}) {
  const styles = useStyles();
  const { data } = useTitlePositions(mediaType, tmdbId);
  const at = positionFor(data, mediaType, tmdbId, season, episode);
  const ep = mediaType === 'tv' && season != null && episode != null ? { season, episode } : null;
  return (
    <View style={[styles.wrap, style]}>
      {at ? <ProgressBar value={positionShare(at.seconds, at.duration)} height={3} tone="teal" /> : null}
      <Button label={playLabel(mediaType, ep, at)} icon="play" variant={primary ? 'primary' : 'secondary'} onPress={onPress ?? (() => play(mediaType, tmdbId, season, episode))} />
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    wrap: { gap: t.space.sm },
  })
);
