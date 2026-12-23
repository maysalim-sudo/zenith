import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SectionHeader } from '@/components/Headers';
import { PressableScale } from '@/components/PressableScale';
import { Text } from '@/components/Text';
import { MergedCover } from '@/read/features/search/MergedCover';
import { openTitle, SitePicker } from '@/read/features/search/SitePicker';
import { searchAll } from '@/read/sources';
import { DEFAULT_QUERY } from '@/read/sources/filters';
import { mergeResults, sortCards, type Card } from '@/read/sources/merge';
import { searchSafe } from '@/read/sources/safety';
import { enabledSites } from '@/read/sources/sites';
import { COVER_WIDTH } from '@/read/features/titles/Cover';
import { getReadingSettings } from '@/read/store/settings';
import { makeStyles, useTheme } from '@/ui/theme';

/** Manga asks every switched-on site, so it waits a little longer after typing than shows do. */
const WAIT_MS = 700;
const MAX = 12;

/**
 * Manga for the Search tab's words (Read's merged cards, sites that need a Cloudflare check are
 * left out here; Read's search handles those). Newer words replace older results.
 */
function useMangaSearch(text: string) {
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(false);
  const run = useRef(0);
  useEffect(() => {
    const q = text.trim();
    const id = ++run.current;
    setCards([]);
    if (q.length < 2) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const timer = setTimeout(async () => {
      const s = getReadingSettings();
      const sites = enabledSites(s.sources, s.adultTitles).map((x) => x.id);
      let merged: Card[] = [];
      for await (const r of searchAll({ ...DEFAULT_QUERY, text: q, sites }, s.adultTitles)) {
        if (run.current !== id) return;
        if (r.status !== 'ok') continue;
        merged = mergeResults(merged, r.results.filter((x) => searchSafe(x, s.adultTitles)));
        setCards(sortCards(merged));
      }
      if (run.current === id) setLoading(false);
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return { cards, loading };
}

/** The Manga part of Search: up to 12 cards and "See all" into Read's search. */
export function MangaResults({ text, alone }: { text: string; alone?: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  const { cards, loading } = useMangaSearch(text);
  const [choosing, setChoosing] = useState<Card | null>(null);
  if (!loading && cards.length === 0) return alone ? <Text variant="caption" tone="muted">No manga found.</Text> : null;
  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <SectionHeader
        title="Manga"
        count={cards.length || undefined}
        right={
          cards.length ? (
            <PressableScale onPress={() => router.push({ pathname: '/manga/search', params: { q: text.trim() } })} accessibilityRole="button" accessibilityLabel="See all manga results">
              <Text variant="caption" tone="teal">
                See all
              </Text>
            </PressableScale>
          ) : undefined
        }
      />
      </View>
      {cards.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.row}>
          {cards.slice(0, MAX).map((card) => (
            <MergedCover
              key={card.key}
              card={card}
              width={COVER_WIDTH}
              onPress={() => (card.sites.length === 1 ? openTitle(card.sites[0].title) : setChoosing(card))}
              onLongPress={() => (card.sites.length === 1 ? openTitle(card.sites[0].title) : setChoosing(card))}
            />
          ))}
          {loading ? <ActivityIndicator color={t.c.accent} style={{ alignSelf: 'center' }} /> : null}
        </ScrollView>
      ) : (
        <ActivityIndicator color={t.c.accent} style={{ alignSelf: 'flex-start', marginLeft: t.space.lg }} />
      )}
      {alone ? null : (
        <View style={styles.head}>
          <SectionHeader title="Shows & movies" />
        </View>
      )}
      <SitePicker card={choosing} onClose={() => setChoosing(null)} />
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    wrap: { gap: t.space.sm, marginBottom: t.space.sm, marginHorizontal: -t.space.lg },
    head: { paddingHorizontal: t.space.lg },
    row: { gap: t.space.md, paddingHorizontal: t.space.lg },
  })
);
