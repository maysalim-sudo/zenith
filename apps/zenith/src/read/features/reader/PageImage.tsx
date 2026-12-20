import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { useSiteImage } from '@/read/features/titles/useSiteImage';
import { pageHeight, rememberRatio } from './pageRatios';

/** One page, drawn by the app at the given width; its height follows the picture once it's loaded. */
export function PageImage({ uri, referer, viaApp, width, fixedHeight, index }: { uri: string; referer: string; viaApp?: boolean; width: number; fixedHeight?: number; index: number }) {
  const t = useTheme();
  // Re-render once the real shape is known; the shape itself is remembered across rebuilds.
  const [, setKnown] = useState(0);
  const [viewFailed, setFailed] = useState(false);
  const picture = useSiteImage(uri, referer, !!viaApp);
  const failed = viewFailed || picture.failed;
  const height = pageHeight(uri, width, fixedHeight);
  return (
    <View style={{ width, height, backgroundColor: t.c.page, alignItems: 'center', justifyContent: 'center' }}>
      {failed ? (
        <Txt variant="caption" tone="tertiary">
          Page {index + 1} didn't load.
        </Txt>
      ) : !picture.source ? (
        <ActivityIndicator color={t.c.textTertiary} />
      ) : (
        <Image
          source={picture.source}
          style={{ width, height }}
          contentFit="contain"
          recyclingKey={uri}
          accessibilityLabel={`Page ${index + 1}`}
          onLoad={(e) => {
            if (e.source.width <= 0) return;
            rememberRatio(uri, e.source.height / e.source.width);
            setKnown((n) => n + 1);
          }}
          onError={() => setFailed(true)}
        />
      )}
    </View>
  );
}
