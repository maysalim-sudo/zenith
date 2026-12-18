import { router } from 'expo-router';
import { SlidersHorizontal } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { requestPass } from '@/features/cloudflare/passStore';
import { ShelfSheet } from '@/features/library/ShelfSheet';
import { FilterSheet } from '@/features/search/FilterSheet';
import { SiteSection, type SiteState } from '@/features/search/SiteSection';
import { getTitle, MissingGenre, safeResults, search, searchAll } from '@/sources';
import { DEFAULT_QUERY, isFiltered, SORTS, STATUSES, type Query } from '@/sources/filters';
import { SiteBlocked } from '@/sources/http';
import { enabledSites } from '@/sources/sites';
import type { SourceId, TitleRef } from '@/sources/types';
import { getSettings, useSettings } from '@/store/settings';
import { IconButton, SearchField, Txt } from '@/ui/kit';
import { useContentBottomInset } from '@/ui/TabBar';
import { useTheme } from '@/ui/theme';

type Results = Partial<Record<SourceId, SiteState>>;

/**
 * Every chosen site at once; each fills in as it answers. With nothing typed it browses what's
 * trending. The filter button picks sort, type, status, genres and sites.
 */
export default function SearchScreen() {
  const t = useTheme();
  const bottom = useContentBottomInset();
  const [text, setText] = useState('');
  const [query, setQuery] = useState<Query>(DEFAULT_QUERY);
  const [results, setResults] = useState<Results>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [picking, setPicking] = useState<TitleRef | null>(null);
  const run = useRef(0);
  const settings = useSettings();
  // The sites switched on in Settings → Sources, without adult sites while Adult titles is off.
  const mine = enabledSites(settings.sources, settings.adultTitles).map((s) => s.id);
  const mineKey = mine.join(',');

  const put = (id: number, site: SourceId, value: SiteState) => {
    if (run.current === id) setResults((r) => ({ ...r, [site]: value }));
  };

  /** One site again: after a Cloudflare pass, or Retry. A second check in a row means it didn't take. */
  const searchOne = async (id: number, q: Query, site: SourceId, afterPass = false) => {
    put(id, site, { state: 'loading' });
    try {
      put(id, site, { state: 'ok', results: await safeResults(await search(site, q), getSettings().adultTitles, getTitle) });
    } catch (err) {
      if (err instanceof SiteBlocked && !afterPass) return put(id, site, { state: 'blocked' });
      put(id, site, { state: err instanceof MissingGenre ? 'nogenre' : 'failed' });
    }
  };

  const pass = async (id: number, q: Query, site: SourceId) => {
    put(id, site, { state: 'checking' });
    if (!(await requestPass(site))) return put(id, site, { state: 'failed' });
    await searchOne(id, q, site, true);
  };

  const go = async (q: Query) => {
    const id = ++run.current;
    setResults(Object.fromEntries(q.sites.map((s) => [s, { state: 'loading' }])) as Results);
    for await (const r of searchAll(q, getSettings().adultTitles)) {
      if (run.current !== id) return;
      if (r.status === 'ok') put(id, r.source, { state: 'ok', results: r.results });
      // The check opens only when asked for: it would pop up every time Search opens.
      else if (r.status === 'blocked') put(id, r.source, { state: 'blocked' });
      else put(id, r.source, { state: r.status === 'nogenre' ? 'nogenre' : 'failed' });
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
  const summary = [query.sort !== 'auto' ? sortLabel : null, ...query.types, query.status !== 'any' ? STATUSES.find((s) => s.id === query.status)?.label : null, ...query.genres].filter(Boolean).join(' · ');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page }} edges={['top']}>
      <View style={{ paddingHorizontal: t.space.lg, paddingTop: t.space.sm, gap: t.space.md }}>
        <Txt variant="largeTitle" accessibilityRole="header">
          Search
        </Txt>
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
            <IconButton icon={SlidersHorizontal} label={filtered ? `Filters: ${summary || 'on'}` : 'Filters'} onPress={() => setFiltersOpen(true)} color={filtered ? t.c.accent : undefined} />
            {filtered ? <View pointerEvents="none" style={{ position: 'absolute', top: 6, right: 6, width: 8, height: 8, borderRadius: 4, backgroundColor: t.c.accent }} /> : null}
          </View>
        </View>
        <Txt variant="meta" tone="secondary" numberOfLines={1}>
          {query.text ? `Results for "${query.text}"` : query.sort === 'auto' ? 'Trending now' : 'Browsing'}
          {summary ? ` · ${summary}` : ''}
        </Txt>
      </View>
      <ScrollView contentContainerStyle={{ paddingTop: t.space.lg, paddingBottom: bottom, gap: t.space.xxl }} keyboardShouldPersistTaps="handled">
        {enabledSites(query.sites, settings.adultTitles).map((site) => (
          <SiteSection
            key={site.id}
            site={site}
            value={results[site.id] ?? { state: 'loading' }}
            onRetry={() => void searchOne(run.current, query, site.id)}
            onPass={() => void pass(run.current, query, site.id)}
            onSeeAll={() => router.push({ pathname: '/browse/[source]', params: { source: site.id, query: JSON.stringify(query) } })}
            onLongPress={setPicking}
          />
        ))}
      </ScrollView>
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
      <ShelfSheet title={picking} chapters={0} visible={!!picking} onClose={() => setPicking(null)} />
    </SafeAreaView>
  );
}
