import { FlatList, View } from 'react-native';
import type { Site } from '@/sources/sites';
import type { TitleRef } from '@/sources/types';
import { Button, Skeleton, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { Cover, COVER_WIDTH } from '../titles/Cover';

export type SiteState = { state: 'loading' } | { state: 'checking' } | { state: 'failed' } | { state: 'ok'; results: TitleRef[] };

/** One site's answer to a search: covers, "Nothing found", a check in progress, or "Couldn't reach". */
export function SiteSection({ site, value, onRetry }: { site: Site; value: SiteState; onRetry: () => void }) {
  const t = useTheme();
  const count = value.state === 'ok' ? value.results.length : null;
  return (
    <View style={{ gap: t.space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: t.space.sm, paddingHorizontal: t.space.lg }}>
        <Txt variant="rowTitle">{site.name}</Txt>
        {count ? (
          <Txt variant="meta" tone="secondary">
            {count}
          </Txt>
        ) : null}
      </View>
      {value.state === 'loading' ? (
        <View style={{ flexDirection: 'row', gap: t.space.md, paddingHorizontal: t.space.lg }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} width={COVER_WIDTH} height={COVER_WIDTH * 1.45} radius={t.radius.art} />
          ))}
        </View>
      ) : value.state === 'checking' ? (
        <Txt variant="bodySmall" tone="secondary" style={{ paddingHorizontal: t.space.lg }}>
          Checking {site.name}…
        </Txt>
      ) : value.state === 'failed' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md, paddingHorizontal: t.space.lg }}>
          <Txt variant="bodySmall" tone="secondary" style={{ flex: 1 }}>
            Couldn't reach {site.name}.
          </Txt>
          <Button label="Retry" onPress={onRetry} compact />
        </View>
      ) : value.results.length === 0 ? (
        <Txt variant="bodySmall" tone="secondary" style={{ paddingHorizontal: t.space.lg }}>
          Nothing found.
        </Txt>
      ) : (
        <FlatList
          horizontal
          data={value.results}
          keyExtractor={(r) => r.url}
          renderItem={({ item }) => <Cover title={item} />}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: t.space.md, paddingHorizontal: t.space.lg }}
        />
      )}
    </View>
  );
}
