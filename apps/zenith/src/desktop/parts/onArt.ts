import type { ViewStyle } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { web } from './web';

/** What a button that lies on a picture stands on: Settings → Look → Glass style. */
export function useOnArt(): ViewStyle {
  const t = useTheme();
  if (t.glass === 'solid') return { backgroundColor: t.c.surface3 };
  return t.glass === 'frost' ? { backgroundColor: desk.shade, ...web({ backdropFilter: 'blur(24px)' }) } : { backgroundColor: desk.shadeMid, ...web({ backdropFilter: 'blur(8px)' }) };
}
