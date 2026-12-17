import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

/** One page, drawn by the app at the given width; its height follows the picture once it's loaded. */
export function PageImage({ uri, referer, width, fixedHeight, index }: { uri: string; referer: string; width: number; fixedHeight?: number; index: number }) {
  const t = useTheme();
  const [ratio, setRatio] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const height = fixedHeight ?? (ratio ? width * ratio : width * 1.4);
  return (
    <View style={{ width, height, backgroundColor: t.c.page, alignItems: 'center', justifyContent: 'center' }}>
      {failed ? (
        <Txt variant="caption" tone="tertiary">
          Page {index + 1} didn't load.
        </Txt>
      ) : (
        <Image
          source={{ uri, headers: { Referer: referer } }}
          style={{ width, height }}
          contentFit="contain"
          recyclingKey={uri}
          accessibilityLabel={`Page ${index + 1}`}
          onLoad={(e) => e.source.width > 0 && setRatio(e.source.height / e.source.width)}
          onError={() => setFailed(true)}
        />
      )}
    </View>
  );
}
