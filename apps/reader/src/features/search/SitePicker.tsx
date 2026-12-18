import { useQueries } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';
import { getChapters } from '@/sources';
import type { Card } from '@/sources/merge';
import { siteOf } from '@/sources/sites';
import type { TitleRef } from '@/sources/types';
import { Row, Sheet } from '@/ui/kit';

export const openTitle = (t: TitleRef) => router.push({ pathname: '/title/[source]/[url]', params: { source: t.source, url: t.url } });

/** A card on several sites: pick one, seeing how many chapters each has. */
export function SitePicker({ card, onClose }: { card: Card | null; onClose: () => void }) {
  const counts = useQueries({
    queries: (card?.sites ?? []).map((s) => ({ queryKey: ['chapters', s.title.url], staleTime: 10 * 60_000, retry: 0, queryFn: () => getChapters(s.title) })),
  });
  return (
    <Sheet visible={!!card} onClose={onClose} title={card?.name}>
      <View>
        {(card?.sites ?? []).map((s, i) => {
          const q = counts[i];
          const value = q?.data ? `${q.data.length} chapters` : q?.isError ? "Couldn't count" : 'Counting…';
          return (
            <Row
              key={s.source}
              title={siteOf(s.source).name}
              subtitle={s.title.name}
              value={value}
              chevron
              onPress={() => {
                onClose();
                openTitle(s.title);
              }}
            />
          );
        })}
      </View>
    </Sheet>
  );
}
