import { useDesktop } from '@/ui/desktop';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { mangaHref } from '@/desktop/discover/model';
import { ToDiscover } from '@/desktop/discover/ToDiscover';
import { ShelfSheet } from '@/read/features/library/ShelfSheet';
import { FilterSheet } from '@/read/features/search/FilterSheet';
import { MergedCover } from '@/read/features/search/MergedCover';
import { openTitle, SitePicker } from '@/read/features/search/SitePicker';
import { useMangaSearch, useMySites } from '@/read/features/search/useMangaSearch';
import { COVER_WIDTH } from '@/read/features/titles/Cover';
import { DEFAULT_QUERY, isFiltered, SORTS, STATUSES, type Query } from '@/read/sources/filters';
import type { Card } from '@/read/sources/merge';
import { siteOf } from '@/read/sources/sites';
import type { SourceId, TitleRef } from '@/read/sources/types';
import { Chip, EmptyState, IconButton, SearchField, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

/**
 * One grid, one card per manhwa: every switched-on site is asked at once and matching titles merge
 * into one card with badges for its sites, languages and 18+. A site behind a Cloudflare check never
 * holds the grid up: it's passed in the background and its cards join when it opens.
 */
function PhoneSearch() {
  const t = useTheme();
  const bottom = useSafeAreaInsets().bottom + t.space.xxl;
  const { width } = useWindowDimensions();
  // Search's "See all" opens this with its words.
  const initial = String(useLocalSearchParams<{ q?: string }>().q ?? '').trim();
  const mine = useMySites();
  const [text, setText] = useState(initial);
  const [query, setQuery] = useState<Query>({ ...DEFAULT_QUERY, text: initial, sites: mine });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [picking, setPicking] = useState<TitleRef | null>(null);
  const [choosing, setChoosing] = useState<Card | null>(null);
  const { cards: sorted, sites, asked, loading: stillLoading, again, retry, pass } = useMangaSearch(query);

  // Again when the switched-on sites change.
  useEffect(() => setQuery((q) => ({ ...q, sites: mine })), [mine]);

  const submit = (patch: Partial<Query> = {}) => {
    const q = { ...query, text: text.trim(), ...patch };
    if (JSON.stringify(q) === JSON.stringify(query)) again();
    else setQuery(q);
  };

  const filtered = isFiltered(query, mine);
  const sortLabel = SORTS.find((s) => s.id === query.sort)?.label;
  const summary = [query.sort !== 'auto' ? sortLabel : null, ...query.types, query.status !== 'any' ? STATUSES.find((s) => s.id === query.status)?.label : null, ...query.genres]
    .filter(Boolean)
    .join(' · ');
  const columns = Math.max(3, Math.floor((width - t.space.lg * 2 + t.space.md) / (COVER_WIDTH + t.space.md)));
  const cell = (width - t.space.lg * 2 - t.space.md * (columns - 1)) / columns;

  const siteChip = (id: SourceId) => {
    const st = sites[id] ?? 'loading';
    const name = siteOf(id).name;
    if (typeof st === 'object')
      return <Chip key={id} label={`${name} ${st.count}`} onPress={() => router.push({ pathname: '/manga/browse/[source]', params: { source: id, query: JSON.stringify(query) } })} />;
    if (st === 'blocked') return <Chip key={id} label={`${name} · needs a check`} accent={t.c.destructive} onAccent="#fff" selected onPress={() => void pass(id)} />; // raw-ok: white on the warning colour, as in Reader
    if (st === 'failed') return <Chip key={id} label={`${name} · retry`} onPress={() => retry(id)} />;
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
                <View style={{ flex: 1 }}>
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
              {asked.map(siteChip)}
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

/** On the desktop, manga is a part of Discover. */
export default function SearchScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  return useDesktop() ? <ToDiscover href={mangaHref({ ...DEFAULT_QUERY, text: q ?? '' }, DEFAULT_QUERY.sites)} /> : <PhoneSearch />;
}
