import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSeason } from '@zenith/api/data/catalog';
import { parseDay, plural, poster, profile, relativeDay } from '@zenith/api/lib/format';
import type { CastMember, CatalogItem, LibraryItem, MovieDetails, TvDetails } from '@zenith/api/lib/types';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { openTitle } from '@/watch/nav';
import { titleActions } from '../library/titleActions';
import { clock, epName } from '../library/view';
import { Button } from '../parts/Button';
import { Icon } from '../parts/Icon';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { showStatus } from './model';

const longDay = (date: string) => parseDay(date).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

function Heading({ children, more }: { children: string; more?: { label: string; onPress: () => void } | null }) {
  return (
    <View style={styles.head}>
      <T s="t14" w="600" accessibilityRole="header" style={styles.grow}>
        {children}
      </T>
      {more ? <Button label={more.label} kind="quiet" onPress={more.onPress} style={styles.more} /> : null}
    </View>
  );
}

/** Who's in it: the first few, and all of them when asked. */
export function Cast({ cast, width, across, first }: { cast: CastMember[]; width: number; across: number; first: number }) {
  const t = useTheme();
  const [all, setAll] = useState(false);
  if (!cast.length) return null;
  const each = Math.floor((width - (across - 1) * 10) / across);
  return (
    <View>
      <Heading more={cast.length > first ? { label: all ? 'Show fewer' : `Show all ${cast.length}`, onPress: () => setAll(!all) } : null}>Cast</Heading>
      <View style={styles.people}>
        {(all ? cast : cast.slice(0, first)).map((c) => (
          <View key={c.id} style={[styles.person, { width: each }]}>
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
    </View>
  );
}

/** Your rating as a row of stars; the star you gave takes it off again. */
function Stars({ item }: { item: LibraryItem }) {
  const t = useTheme();
  const [over, setOver] = useState(0);
  const given = (item.rating ?? 0) / 2;
  return (
    <View style={styles.stars} role="group" accessibilityLabel="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <Tap
          key={n}
          label={given === n ? 'Take your rating off' : plural(n, 'star')}
          hover={null}
          onHoverIn={() => setOver(n)}
          onHoverOut={() => setOver(0)}
          onPress={() => void titleActions.rate(item, given === n ? null : n * 2)}
          style={styles.star}
        >
          <Icon name="star" size={16} color={(over || given) >= n - 0.5 ? t.c.text : desk.text3} filled={(over || given) >= n - 0.5} />
        </Tap>
      ))}
    </View>
  );
}

function Facts({ details, entry, wide }: { details: TvDetails | MovieDetails; entry: LibraryItem | null; wide: boolean }) {
  const show = details.mediaType === 'tv' ? (details as TvDetails) : null;
  const film = show ? null : (details as MovieDetails);
  const last = show?.lastAired ?? null;
  // The date of the newest episode is in its season's list (the one most often open anyway).
  const season = useSeason(details.tmdbId, last?.season ?? 0, !!last);
  const lastDate = last && season.data?.episodes.find((e) => e.episodeNumber === last.episode)?.airDate;
  const next = show?.nextToAir;
  const lines: [string, string | null | undefined][] = [
    ['Status', show ? showStatus(show) : null],
    ['Next episode', next?.airDate ? `${epName(next)}, ${relativeDay(next.airDate)}` : null],
    ['Last aired', last ? (lastDate ? longDay(lastDate) : epName(last)) : null],
    ['Released', film?.releaseDate ? longDay(film.releaseDate) : null],
    ['Length', details.runtime ? (show ? `About ${details.runtime} min each` : clock(details.runtime)) : null],
    ['Genres', details.genres.join(', ')],
    ['On', show?.networks.join(', ')],
  ];
  return (
    <View>
      <Heading>Details</Heading>
      {entry ? (
        <View style={styles.fact}>
          <T c={2} style={styles.name}>
            Your rating
          </T>
          <Stars item={entry} />
        </View>
      ) : null}
      {lines.map(([name, value]) =>
        value ? (
          <View key={name} style={styles.fact}>
            <T c={2} style={styles.name}>
              {name}
            </T>
            <T style={styles.grow} numberOfLines={wide ? 1 : 3} selectable>
              {value}
            </T>
          </View>
        ) : null
      )}
    </View>
  );
}

function More({ items, width, across }: { items: CatalogItem[]; width: number; across: number }) {
  const t = useTheme();
  const first = across * (across > 3 ? 1 : 2);
  const [all, setAll] = useState(false);
  if (!items.length) return null;
  const each = Math.floor((width - (across - 1) * 11) / across);
  return (
    <View>
      <Heading more={items.length > first ? { label: all ? 'Show fewer' : `Show all ${items.length}`, onPress: () => setAll(!all) } : null}>More like this</Heading>
      <View style={styles.posters}>
        {(all ? items : items.slice(0, first)).map((i) => (
          <Tap key={`${i.mediaType}:${i.tmdbId}`} label={[i.title, i.year].filter(Boolean).join(', ')} hover={null} onPress={() => openTitle(i.mediaType, i.tmdbId)} style={[styles.poster, { width: each, height: Math.round(each * 1.5), backgroundColor: t.c.surface3 }]}>
            {({ hovered }) => (
              <>
                {i.posterPath ? (
                  <Image source={{ uri: poster(i.posterPath, 'w185')! }} style={StyleSheet.absoluteFill} contentFit="cover" />
                ) : (
                  <T s="t12" c={2} style={styles.noPoster} numberOfLines={4}>
                    {i.title}
                  </T>
                )}
                {hovered ? (
                  <View style={styles.over}>
                    <T s="t12" w="500" c={desk.onInk} numberOfLines={3}>
                      {i.title}
                    </T>
                    <T s="t11" c={desk.onArtText}>
                      {[i.year, i.rating ? `★ ${i.rating.toFixed(1)}` : null].filter(Boolean).join(' · ')}
                    </T>
                  </View>
                ) : null}
              </>
            )}
          </Tap>
        ))}
      </View>
    </View>
  );
}

/** Beside the episodes, or under them in a small window (`wide`): who, what, and what else. */
export function Aside({ details, entry, width, wide, cast }: { details: TvDetails | MovieDetails; entry: LibraryItem | null; width: number; wide: boolean; cast: boolean }) {
  return (
    <View style={{ width, gap: 26 }}>
      {cast ? <Cast cast={details.cast} width={width} across={wide ? 4 : 2} first={wide ? 8 : 6} /> : null}
      <Facts details={details} entry={entry} wide={wide} />
      <More items={details.recommendations} width={width} across={wide ? 6 : 3} />
    </View>
  );
}

const styles = StyleSheet.create({
  head: { height: 32, flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  more: { marginRight: -12 },
  grow: { flex: 1 },
  people: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, rowGap: 14 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  face: { width: 40, height: 40, borderRadius: desk.radius.round, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, minWidth: 0 },
  fact: { minHeight: 22, flexDirection: 'row', alignItems: 'flex-start', marginBottom: 2 },
  name: { width: 90 },
  stars: { flexDirection: 'row', marginLeft: -4, marginTop: -3 },
  star: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  posters: { flexDirection: 'row', flexWrap: 'wrap', gap: 11 },
  poster: { borderRadius: desk.radius.poster, overflow: 'hidden' },
  noPoster: { padding: 8 },
  over: { ...StyleSheet.absoluteFill, backgroundColor: desk.shade, padding: 8, justifyContent: 'flex-end' },
});
