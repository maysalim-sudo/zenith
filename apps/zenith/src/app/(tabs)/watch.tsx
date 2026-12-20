import { useState } from 'react';
import { View } from 'react-native';
import { Segmented } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { LibraryView } from './library';
import { UpcomingView } from './upcoming';

type Part = 'library' | 'upcoming';

/**
 * Watch: your shows and movies. For now Tracker's Library and Upcoming under one switch; the merged
 * title page and Streaming's player join in step 5.
 */
export default function WatchScreen() {
  const t = useTheme();
  const [part, setPart] = useState<Part>('library');
  const switcher = (
    <View style={{ paddingHorizontal: t.space.lg, marginBottom: t.space.md }}>
      <Segmented
        label="Watch"
        value={part}
        onChange={setPart}
        options={[
          { value: 'library', label: 'Library' },
          { value: 'upcoming', label: 'Upcoming' },
        ]}
      />
    </View>
  );
  return part === 'library' ? <LibraryView switcher={switcher} /> : <UpcomingView switcher={switcher} />;
}
