import { useDesktop } from '@/ui/desktop';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { backgroundPass } from '@/read/features/cloudflare/backgroundPass';
import { requestPass } from '@/read/features/cloudflare/passStore';
import { ShelfSheet } from '@/read/features/library/ShelfSheet';
import { FilterSheet } from '@/read/features/search/FilterSheet';
import { MergedCover } from '@/read/features/search/MergedCover';
import { openTitle, SitePicker } from '@/read/features/search/SitePicker';
import { COVER_WIDTH } from '@/read/features/titles/Cover';
import { getTitle, MissingGenre, safeResults, search, searchAll } from '@/read/sources';
import { DEFAULT_QUERY, isFiltered, SORTS, STATUSES, type Query } from '@/read/sources/filters';
import { SiteBlocked } from '@/read/sources/http';
import { mergeResults, sortCards, type Card } from '@/read/sources/merge';
import { enabledSites, siteOf } from '@/read/sources/sites';
import type { SourceId, TitleRef } from '@/read/sources/types';
import { getReadingSettings, useReadingSettings } from '@/read/store/settings';
import { Chip, EmptyState, IconButton, SearchField, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

/** How each site is doing for the current search. */
type SiteState = 'loading' | 'checking' | 'blocked' | 'failed' | 'nogenre' | { count: number };

/**
 * One grid, one card per manhwa: every switched-on site is asked at once and matching titles merge
 * into one card with badges for its sites, languages and 18+. A site behind a Cloudflare check never
 * holds the grid up: it's passed in the background and its cards join when it opens.
 */
export default function SearchScreen() {
  const t = useTheme();
  const bottom = useSafeAreaInsets().bottom + t.space.xxl;
  const { width } = useWindowDimensions();
  const desktop = useDesktop();
  // Search's "See all" opens this with its words.
  const initial = String(useLocalSearchParams<{ q?: string }>().q ?? '').trim();
  const [text, setText] = useState(initial);
  const [query, setQuery] = useState<Query>({ ...DEFAULT_QUERY, text: initial });
  const [cards, setCards] = useState<Card[]>([]);
  const [sites, setSites] = useState<Partial<Record<SourceId, SiteState>>>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [picking, setPicking] = useState<TitleRef | null>(null);
  const [choosing, setChoosing] = useState<Card | null>(null);
  const run = useRef(0);
  const settings = useReadingSettings();
  // The sites switched on in Settings → Sources, without adult sites while Adult titles is off.
  const mine = enabledSites(settings.sources, settings.adultTitles).map((s) => s.id);
  const mineKey = mine.join(',');

  const setSite = (id: number, site: SourceId, state: SiteState) => {
    if (run.current === id) setSites((s) => ({ ...s, [site]: state }));
  };
  const add = (id: number, site: SourceId, results: TitleRef[]) => {
    if (run.current !== id) return;
    setCards((c) => mergeResults(c, results));
    setSite(id, site, { count: results.length });
  };

  /** One site on its own: after a pass, or Retry. */
  const searchOne = async (id: number, q: Query, site: SourceId, afterPass = false): Promise<void> => {
    setSite(id, site, 'loading');
    try {
      add(id, site, await safeResults(await search(site, q), getReadingSettings().adultTitles, getTitle));
    } catch (err) {
      if (err instanceof SiteBlocked && !afterPass) return passQuietly(id, q, site);
      setSite(id, site, err instanceof MissingGenre ? 'nogenre' : err instanceof SiteBlocked ? 'blocked' : 'failed');
    }
  };

  /** A blocked site: try the hidden pass first; only a box to tick needs Salim. */
  const passQuietly = async (id: number, q: Query, site: SourceId): Promise<void> => {
    setSite(id, site, 'checking');
    if (await backgroundPass(site)) return searchOne(id, q, site, true);
    setSite(id, site, 'blocked');
  };

  /** Salim tapped "needs a check": the visible check screen. */
  const passByHand = async (site: SourceId): Promise<void> => {
    const id = run.current;
    setSite(id, site, 'checking');
    if (await requestPass(site)) return searchOne(id, query, site, true);
    setSite(id, site, 'blocked');
  };

  const go = async (q: Query) => {
    const id = ++run.current;
    setCards([]);
    setSites(Object.fromEntries(q.sites.map((s) => [s, 'loading'])));
    for await (const r of searchAll(q, getReadingSettings().adultTitles)) {
      if (run.current !== id) return;
      if (r.status === 'ok') add(id, r.source, r.results);
      else if (r.status === 'blocked') void passQuietly(id, q, r.source);
      else setSite(id, r.source, r.status === 'nogenre' ? 'nogenre' : 'failed');
    }
  };

  // Something to browse straight away, and again when the switched-on sites change.
  useEffect(() => {
    const q = { ...query, sites: mine };
    setQuery(q);
    void go(q);
  }, [mineKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (patch: Partial<Query> = {}) => {
    const q = { ...query, text: text.trim(), ...patch };
    setQuery(q);
    void go(q);
  };

  const filtered = isFiltered(query, mine);
  const sortLabel = SORTS.find((s) => s.id === query.sort)?.label;
  const summary = [query.sort !== 'auto' ? sortLabel : null, ...query.types, query.status !== 'any' ? STATUSES.find((s) => s.id === query.status)?.label : null, ...query.genres]
    .filter(Boolean)
    .join(' · ');
  const sorted = useMemo(() => sortCards(cards), [cards]);
  const columns = Math.max(3, Math.floor((width - t.space.lg * 2 + t.space.md) / (COVER_WIDTH + t.space.md)));
  const cell = (width - t.space.lg * 2 - t.space.md * (columns - 1)) / columns;
  const asked = enabledSites(query.sites, settings.adultTitles);
  const stillLoading = asked.some((s) => sites[s.id] === 'loading' || sites[s.id] === 'checking');

  const siteChip = (id: SourceId) => {
    const st = sites[id] ?? 'loading';
    const name = siteOf(id).name;
    if (typeof st === 'object')
      return <Chip key={id} label={`${name} ${st.count}`} onPress={() => router.push({ pathname: '/manga/browse/[source]', params: { source: id, query: JSON.stringify(query) } })} />;
    if (st === 'blocked') return <Chip key={id} label={`${name} · needs a check`} accent={t.c.destructive} onAccent="#fff" selected onPress={() => void passByHand(id)} />; // raw-ok: white on the warning colour, as in Reader
    if (st === 'failed') return <Chip key={id} label={`${name} · retry`} onPress={() => void searchOne(run.current, query, id)} />;
    if (st === 'nogenre') return <Chip key={id} label={`${name} · no such genre`} />;
    return <Chip key={id} label={`${name} …`} />;
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page }} edges={['top']}>
      <FlatList
        key={columns}
        data={sorted}
        numColumns={columns}
        keyExtractor={(c) => c.key}
        keyboardShouldPersistTaps="handled"
        columnWrapperStyle={{ gap: t.space.md, paddingHorizontal: t.space.lg }}
        contentContainerStyle={{ gap: t.space.lg, paddingBottom: bottom }}
        ListHeaderComponent={
          <View style={{ gap: t.space.md, paddingTop: t.space.sm }}>
            <View style={{ paddingHorizontal: t.space.lg, gap: t.space.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm, marginLeft: -t.space.sm }}>
                <IconButton icon="arrow-back" label="Back" onPress={() => router.back()} />
                <Txt variant="largeTitle" accessibilityRole="header">
                  Search manga
                </Txt>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
                <View style={desktop ? { width: 560 } : { flex: 1 }}>
                  <SearchField
                    value={text}
                    onChangeText={(v) => {
                      setText(v);
                      // Clearing the box goes back to browsing.
                      if (!v && query.text) submit({ text: '' });
                    }}
                    onSubmitEditing={() => submit()}
                    returnKeyType="search"
                    placeholder="Manga, manhwa…"
                    accessibilityLabel="Search the sites"
                    autoCorrect={false}
                  />
                </View>
                <View>
                  <IconButton icon="options-outline" label={filtered ? `Filters: ${summary || 'on'}` : 'Filters'} onPress={() => setFiltersOpen(true)} color={filtered ? t.c.accent : undefined} />
                  {filtered ? <View pointerEvents="none" style={{ position: 'absolute', top: 6, right: 6, width: 8, height: 8, borderRadius: 4, backgroundColor: t.c.accent }} /> : null}
                </View>
              </View>
              <Txt variant="meta" tone="secondary" numberOfLines={1}>
                {query.text ? `Results for "${query.text}"` : query.sort === 'auto' ? 'Trending now' : 'Browsing'}
                {summary ? ` · ${summary}` : ''}
              </Txt>
            </View>
            {/* Each site's state; tap one to see all of its results, retry it, or pass its check. */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: t.space.sm, paddingHorizontal: t.space.lg }}>
              {asked.map((s) => siteChip(s.id))}
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => (
          <MergedCover
            card={item}
            width={cell}
            onPress={() => (item.sites.length === 1 ? openTitle(item.sites[0].title) : setChoosing(item))}
            onLongPress={() => setPicking(item.sites[0].title)}
          />
        )}
        ListEmptyComponent={stillLoading ? undefined : <EmptyState icon="search-outline" title="Nothing found" message="Try other words, fewer filters, or switch more sites on in Settings → Sources." />}
      />
      <FilterSheet
        visible={filtersOpen}
        value={query}
        mine={mine}
        onClose={() => setFiltersOpen(false)}
        onApply={(q) => {
          setFiltersOpen(false);
          submit({ ...q, text: text.trim() });
        }}
      />
      <SitePicker card={choosing} onClose={() => setChoosing(null)} />
      <ShelfSheet title={picking} chapters={0} visible={!!picking} onClose={() => setPicking(null)} />
    </SafeAreaView>
  );
}
