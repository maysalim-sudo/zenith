import Svg, { Rect } from 'react-native-svg';
import { MarkShape } from '@/ui/ZenithMark';
import { makeStyles, useTheme } from '@/ui/theme';

/**
 * The Zenith mark (source: assets/brand/zenith-logo.svg). `tile` draws the
 * rounded app-icon background; without it the mark sits on the screen.
 */
export function Logo({ size = 40, tile = true }: { size?: number; tile?: boolean }) {
  const t = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessibilityRole="image" accessibilityLabel="Zenith">
      {tile && <Rect width={120} height={120} rx={28} fill={t.c.surface2} />}
      <MarkShape ring={t.c.accentDeep} z={t.c.accent} />
    </Svg>
  );
}
