import { View, type DimensionValue } from 'react-native';
import { useSlow } from '@zenith/api/lib/network';
import { desk } from '@/ui/theme/desktop';
import { T } from './T';

/** A grey shape as big as what will be there. */
export function Skeleton({ width, height, radius = 'poster' }: { width: DimensionValue; height: number; radius?: keyof typeof desk.radius }) {
  return <View style={{ width, height, borderRadius: desk.radius[radius], backgroundColor: desk.hover }} />;
}

/** Says so when it takes long. */
export function StillLoading() {
  const slow = useSlow(true, 5000);
  return slow ? (
    <T s="t12" c={2} accessibilityLiveRegion="polite">
      Still loading…
    </T>
  ) : null;
}
