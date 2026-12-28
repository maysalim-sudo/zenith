import { Image } from 'expo-image';
import { ScrollView, StyleSheet, View } from 'react-native';
import { parseDay, profile } from '@zenith/api/lib/format';
import type { Episode, MovieDetails, TvDetails } from '@zenith/api/lib/types';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { openTitle } from '@/watch/nav';
import { clock } from '../library/view';
import type { MenuItem } from '../menu/items';
import { Button } from '../parts/Button';
import { Icon } from '../parts/Icon';
import { Skeleton } from '../parts/Skeleton';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';

interface AboutProps {
  details: TvDetails | MovieDetails | undefined;
  at: { season: number; episode: number } | null;
  episode: Episode | undefined;
  watched: boolean;
  /** Null: it can't be marked (not out yet). */
  onWatched: (() => void) | null;
  server: number;
  servers: string[];
  onServer: (i: number) => void;
  onLights: () => void;
  more: () => MenuItem[];
  onMore: (id: string) => void;
  width: number;
}

/** Under the picture: what it is, and the buttons that aren't on the picture. */
export function About({ details, at, episode, watched, onWatched, server, servers, onServer, onLights, more, onMore, width }: AboutProps) {
  const t = useTheme();
  const date = episode?.airDate ?? (details && 'releaseDate' in details ? (details as MovieDetails).releaseDate : null);
  const day = date ? parseDay(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  const small = width < 620;
  return (
    <ScrollView style={styles.fill} contentContainerStyle={styles.page}>
      <View style={[styles.head, small && styles.stack]}>
        <View style={small ? undefined : styles.words}>
          {details ? (
            <>
              <T s="t18" w="600" accessibilityRole="header" numberOfLines={2}>
                {at ? (episode?.name ?? `Episode ${at.episode}`) : details.title}
              </T>
              <View style={styles.line}>
                {at ? (
                  <Tap label={`Open ${details.title}`} accessibilityRole="link" onPress={() => openTitle('tv', details.tmdbId, { season: at.season })} style={styles.link}>
                    <T w="500" c={2}>
                      {details.title}
                    </T>
                  </Tap>
                ) : null}
                <T c={2} numberOfLines={1} style={styles.when}>{[at ? `· Season ${at.season}, episode ${at.episode}` : null, day, !at && details.runtime ? clock(details.runtime) : null].filter(Boolean).join(' · ')}</T>
              </View>
            </>
          ) : (
            <Skeleton width={260} height={44} radius="key" />
          )}
        </View>
        <View style={styles.buttons}>
          {onWatched ? <Button icon="check" on={watched} label={watched ? 'Watched' : 'Mark watched'} keys="W" onPress={onWatched} /> : null}
          <Button icon="server" label={`Server: ${servers[server]}`} menu={() => servers.map((s, i) => ({ id: String(i), label: s, checked: i === server }))} onPick={(id) => onServer(Number(id))} />
          <Button icon="lightbulb" label="Lights off" keys="L" onPress={onLights} />
          <Button iconOnly icon="ellipsis" label="More" menuWidth={250} menu={more} onPick={onMore} />
        </View>
      </View>
      <T style={styles.overview} selectable>
        {(at ? episode?.overview : details?.overview) || (episode || (details && !at) ? 'Nothing written about this one yet.' : '')}
      </T>
      {details?.cast.length ? (
        <>
          <View style={styles.rule} />
          <T s="t14" w="600" accessibilityRole="header">
            Cast
          </T>
          <View style={styles.cast}>
            {details.cast.map((c) => (
              <View key={c.id} style={styles.person}>
                <View style={[styles.face, { backgroundColor: t.c.surface3 }]}>
                  {c.profilePath ? <Image source={{ uri: profile(c.profilePath)! }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" /> : <Icon name="user" size={18} color={desk.text3} />}
                </View>
                <View style={styles.words}>
                  <T w="500" numberOfLines={1}>
                    {c.name}
                  </T>
                  <T s="t12" c={2} numberOfLines={1}>
                    {c.character}
                  </T>
                </View>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 28 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  stack: { flexDirection: 'column', gap: 12 },
  words: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center', marginTop: 1 },
  when: { flexShrink: 1 },
  link: { marginLeft: -5, paddingHorizontal: 5, paddingVertical: 2, borderRadius: desk.radius.key },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  overview: { maxWidth: 620, marginTop: 14 },
  rule: { height: 1, backgroundColor: desk.line, marginTop: 16, marginBottom: 14 },
  cast: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 14, marginTop: 10 },
  person: { width: 150, flexDirection: 'row', alignItems: 'center', gap: 10 },
  face: { width: 44, height: 44, borderRadius: desk.radius.round, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
