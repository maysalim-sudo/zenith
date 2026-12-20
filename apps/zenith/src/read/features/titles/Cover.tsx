import { Image } from 'expo-image';
import { router } from 'expo-router';
import { View } from 'react-native';
import { siteOf } from '@/read/sources/sites';
import type { TitleRef } from '@/read/sources/types';
import { Press, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { useSiteImage } from './useSiteImage';

export const COVER_WIDTH = 112;
const COVER_RATIO = 1.45;

/** A title's cover and name; opens its title page. A long press can open its shelf picker. */
export function Cover({ title, width = COVER_WIDTH, badge, caption, onLongPress }: { title: TitleRef; width?: number; badge?: string; caption?: string; onLongPress?: () => void }) {
  const t = useTheme();
  const site = siteOf(title.source);
  const picture = useSiteImage(title.cover, site.base + '/', !!site.imagesViaApp);
  const open = () => router.push({ pathname: '/manga/title/[source]/[url]', params: { source: title.source, url: title.url } });
  return (
    <Press onPress={open} onLongPress={onLongPress} accessibilityHint={onLongPress ? 'Long press to choose its shelf' : undefined} accessibilityRole="button" accessibilityLabel={title.name} style={{ width, gap: t.space.xs }}>
      <View style={{ width, height: width * COVER_RATIO, borderRadius: t.radius.art, overflow: 'hidden', backgroundColor: t.c.surface2 }}>
        {picture.source ? (
          <Image
            source={picture.source}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            transition={150}
            recyclingKey={title.url}
          />
        ) : null}
        {badge ? (
          <View style={{ position: 'absolute', top: t.space.xs, right: t.space.xs, paddingHorizontal: t.space.sm, paddingVertical: 2, borderRadius: t.radius.pill, backgroundColor: t.c.accent }}>
            <Txt variant="caption" color={t.c.onAccent}>
              {badge}
            </Txt>
          </View>
        ) : null}
      </View>
      <Txt variant="meta" numberOfLines={2}>
        {title.name}
      </Txt>
      {caption ? (
        <Txt variant="caption" tone="secondary" numberOfLines={1}>
          {caption}
        </Txt>
      ) : null}
    </Press>
  );
}
