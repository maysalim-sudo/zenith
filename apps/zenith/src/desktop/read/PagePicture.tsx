import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type ImageStyle } from 'react-native';
import { rememberRatio } from '@/read/features/reader/pageRatios';
import { useSiteImage } from '@/read/features/titles/useSiteImage';
import { siteOf } from '@/read/sources/sites';
import type { SourceId } from '@/read/sources/types';
import { useTheme } from '@/ui/theme';
import { Button } from '../parts/Button';
import { T } from '../parts/T';

/** Height ÷ width. */
export type OnShape = (uri: string, ratio: number) => void;

interface PagePictureProps {
  uri: string;
  source: SourceId;
  index: number;
  width: number;
  height: number;
  /** A small one in the column: its top, and no words when it fails. */
  small?: boolean;
  /** Its real shape is known now. */
  onShape?: OnShape;
}

/** One page of a chapter, drawn by the app at the size it's given. */
export function PagePicture({ uri, source, index, width, height, small, onShape }: PagePictureProps) {
  const [tried, setTried] = useState(0);
  return <Picture key={tried} uri={uri} source={source} index={index} width={width} height={height} small={small} onShape={onShape} onAgain={() => setTried((n) => n + 1)} />;
}

function Picture({ uri, source, index, width, height, small, onShape, onAgain }: PagePictureProps & { onAgain: () => void }) {
  const t = useTheme();
  const site = siteOf(source);
  const picture = useSiteImage(uri, `${site.base}/`, !!site.imagesViaApp);
  const [state, setState] = useState<'loading' | 'there' | 'failed'>('loading');
  const failed = state === 'failed' || picture.failed;
  return (
    <View style={[styles.page, { width, height }, state !== 'there' && { backgroundColor: t.c.surface1 }]}>
      {failed ? (
        small ? null : (
          <>
            <T c={2}>Page {index + 1} didn’t load.</T>
            <Button label="Try again" onPress={onAgain} />
          </>
        )
      ) : picture.source ? (
        <Image
          source={picture.source}
          style={{ width, height } as ImageStyle}
          contentFit={small ? 'cover' : 'contain'}
          contentPosition={small ? 'top' : 'center'}
          accessibilityLabel={small ? undefined : `Page ${index + 1}`}
          pointerEvents="none"
          onLoad={(e) => {
            setState('there');
            if (e.source.width <= 0) return;
            const ratio = e.source.height / e.source.width;
            rememberRatio(uri, ratio);
            onShape?.(uri, ratio);
          }}
          onError={() => setState('failed')}
        />
      ) : null}
      {state === 'loading' && !failed && !small ? (
        <T s="t12" c={3} style={styles.number}>
          {index + 1}
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { alignItems: 'center', justifyContent: 'center', gap: 10, overflow: 'hidden' },
  number: { position: 'absolute' },
});
