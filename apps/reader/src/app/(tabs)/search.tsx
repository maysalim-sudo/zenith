import { SearchX } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { requestPass } from '@/features/cloudflare/passStore';
import { SiteSection, type SiteState } from '@/features/search/SiteSection';
import { search, searchAll } from '@/sources';
import { SiteBlocked } from '@/sources/http';
import { canShow } from '@/sources/safety';
import { SITES } from '@/sources/sites';
import type { SourceId } from '@/sources/types';
import { getSettings } from '@/store/settings';
import { EmptyState, SearchField, Txt } from '@/ui/kit';
import { useContentBottomInset } from '@/ui/TabBar';
import { useTheme } from '@/ui/theme';

type Results = Partial<Record<SourceId, SiteState>>;

/** One search, every site at once; each site fills in as it answers. */
export default function SearchScreen() {
  const t = useTheme();
  const bottom = useContentBottomInset();
  const [text, setText] = useState('');
  const [results, setResults] = useState<Results | null>(null);
  const run = useRef(0);

  const put = (id: number, site: SourceId, value: SiteState) => {
    if (run.current === id) setResults((r) => ({ ...r, [site]: value }));
  };

  /** One site again: after a Cloudflare pass, or Retry. */
  const searchOne = async (id: number, q: string, site: SourceId) => {
    put(id, site, { state: 'loading' });
    try {
      const adult = getSettings().adultTitles;
      put(id, site, { state: 'ok', results: (await search(site, q)).filter((r) => canShow(r, adult)) });
    } catch (err) {
      if (err instanceof SiteBlocked) return pass(id, q, site);
      put(id, site, { state: 'failed' });
    }
  };

  const pass = async (id: number, q: string, site: SourceId) => {
    put(id, site, { state: 'checking' });
    const passed = await requestPass(site);
    if (!passed) return put(id, site, { state: 'failed' });
    // Once more after the pass; a second check in a row means it didn't take.
    try {
      const adult = getSettings().adultTitles;
      put(id, site, { state: 'ok', results: (await search(site, q)).filter((r) => canShow(r, adult)) });
    } catch {
      put(id, site, { state: 'failed' });
    }
  };

  const submit = async () => {
    const q = text.trim();
    if (!q) return;
    const id = ++run.current;
    setResults(Object.fromEntries(SITES.map((s) => [s.id, { state: 'loading' }])) as Results);
    for await (const r of searchAll(q, getSettings().adultTitles)) {
      if (run.current !== id) return;
      if (r.status === 'ok') put(id, r.source, { state: 'ok', results: r.results });
      else if (r.status === 'blocked') void pass(id, q, r.source);
      else put(id, r.source, { state: 'failed' });
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page }} edges={['top']}>
      <View style={{ paddingHorizontal: t.space.lg, paddingTop: t.space.sm, gap: t.space.md }}>
        <Txt variant="largeTitle" accessibilityRole="header">
          Search
        </Txt>
        <SearchField
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          returnKeyType="search"
          placeholder="Manga, manhwa…"
          accessibilityLabel="Search all sites"
          autoCorrect={false}
        />
      </View>
      {results ? (
        <ScrollView contentContainerStyle={{ paddingTop: t.space.lg, paddingBottom: bottom, gap: t.space.xxl }} keyboardShouldPersistTaps="handled">
          {SITES.map((site) => (
            <SiteSection key={site.id} site={site} value={results[site.id] ?? { state: 'loading' }} onRetry={() => void searchOne(run.current, text.trim(), site.id)} />
          ))}
        </ScrollView>
      ) : (
        <EmptyState icon={SearchX} title="Search your five sites" message="One search looks on Ravenscans, KissManga, MangaGG, ManhwaTop and MangaRead at once." />
      )}
    </SafeAreaView>
  );
}
