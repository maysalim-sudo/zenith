import { useQueries } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { getGenres } from '@/read/sources';
import { DEFAULT_QUERY, filterGenreNames, SORTS, STATUSES, TYPES, type Query } from '@/read/sources/filters';
import { siteOf } from '@/read/sources/sites';
import type { SourceId } from '@/read/sources/types';
import { useReadingSettings } from '@/read/store/settings';
import { Button, Chip, Segmented, Sheet, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** Sort, type, status, genres and which sites to ask. Changes apply with "Show results". */
export function FilterSheet({ visible, value, mine, onClose, onApply }: { visible: boolean; value: Query; mine: SourceId[]; onClose: () => void; onApply: (q: Query) => void }) {
  const t = useTheme();
  const { height } = useWindowDimensions();
  const { adultTitles } = useReadingSettings();
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  // Genres come from the sites themselves; one that can't be reached just adds none.
  const lists = useQueries({
    queries: mine.map((id) => ({ queryKey: ['read', 'genres', id], staleTime: Infinity, enabled: visible, retry: 0, queryFn: () => getGenres(id) })),
  });
  const perSite = lists.map((l) => l.data?.map((g) => g.name) ?? []);
  const genres = useMemo(() => filterGenreNames(perSite, adultTitles), [perSite.map((l) => l.join('|')).join('/'), adultTitles]); // eslint-disable-line react-hooks/exhaustive-deps
  const loading = lists.some((l) => l.isPending && l.fetchStatus !== 'idle');

  const section = (title: string, body: React.ReactNode) => (
    <View style={{ gap: t.space.sm }}>
      <Txt variant="label" tone="secondary">
        {title}
      </Txt>
      {body}
    </View>
  );
  const chips = (children: React.ReactNode) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm }}>{children}</View>;

  return (
    <Sheet visible={visible} onClose={onClose} title="Filters">
      <ScrollView style={{ maxHeight: height * 0.62 }} contentContainerStyle={{ paddingHorizontal: t.space.lg, gap: t.space.xl, paddingBottom: t.space.lg }}>
        {section('Sort', chips(SORTS.map((s) => <Chip key={s.id} label={s.label} selected={draft.sort === s.id} onPress={() => setDraft({ ...draft, sort: s.id })} />)))}
        {section('Type', chips(TYPES.map((ty) => <Chip key={ty} label={ty} selected={draft.types.includes(ty)} onPress={() => setDraft({ ...draft, types: toggle(draft.types, ty) })} />)))}
        {section('Status', <Segmented label="Status" options={STATUSES.map((s) => ({ value: s.id, label: s.label }))} value={draft.status} onChange={(status) => setDraft({ ...draft, status })} />)}
        {section(
          draft.genres.length ? `Genres · ${draft.genres.length} chosen, titles need them all` : 'Genres',
          genres.length ? (
            chips(genres.map((g) => <Chip key={g} label={g} selected={draft.genres.includes(g)} onPress={() => setDraft({ ...draft, genres: toggle(draft.genres, g) })} />))
          ) : (
            <Txt variant="bodySmall" tone="secondary">
              {loading ? 'Loading genres…' : "Couldn't load the genres."}
            </Txt>
          )
        )}
        {section(
          'Sites · switch more on in Settings → Sources',
          chips(
            mine.map(siteOf).map((s) => (
              <Chip
                key={s.id}
                label={s.name}
                selected={draft.sites.includes(s.id)}
                // At least one site stays on.
                onPress={() => setDraft({ ...draft, sites: draft.sites.includes(s.id) && draft.sites.length === 1 ? draft.sites : toggle(draft.sites, s.id) })}
              />
            ))
          )
        )}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: t.space.md, paddingHorizontal: t.space.lg, paddingTop: t.space.md }}>
        <Button label="Reset" onPress={() => setDraft({ ...DEFAULT_QUERY, text: draft.text, sites: mine })} />
        <Button variant="primary" label="Show results" onPress={() => onApply(draft)} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}
