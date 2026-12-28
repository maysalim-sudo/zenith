import { StyleSheet } from 'react-native';
import { desk } from '@/ui/theme/desktop';
import { Tap } from '../parts/Tap';
import { setLightsOff, useLightsOff } from './lights';

/** Over a part of the window while the lights are off; a click turns them on again. */
export function Dark() {
  return useLightsOff() ? <Tap label="Lights on" hover={null} onPress={() => setLightsOff(false)} style={styles.dark} /> : null;
}

const styles = StyleSheet.create({
  // One px further than its panel on every side: the panels' lines are dark too.
  dark: { position: 'absolute', top: -1, right: -1, bottom: -1, left: -1, zIndex: 10, backgroundColor: desk.dark },
});
