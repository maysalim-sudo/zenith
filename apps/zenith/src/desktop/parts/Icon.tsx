import Svg, { Path } from 'react-native-svg';
import { ICONS, type DeskIcon } from './icons';

/** One of the desktop's line icons; `filled` for play. */
export function Icon({ name, size = 16, color, filled, weight = 1.5 }: { name: DeskIcon; size?: number; color: string; filled?: boolean; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color} strokeWidth={weight * (24 / size)} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
      <Path d={ICONS[name]} />
    </Svg>
  );
}
