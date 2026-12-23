import { Platform, useWindowDimensions } from 'react-native';

/** The desktop app, wide enough to be laid out as one (a narrow window keeps the phone's look). */
export const DESKTOP_MIN = 900;

export function useDesktop(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= DESKTOP_MIN;
}
