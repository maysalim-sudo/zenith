import { Redirect } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Segmented } from '@/ui/kit';
import { useDesktop } from '@/ui/desktop';
import { useTheme } from '@/ui/theme';
import { LibraryView } from './library';
import { UpcomingView } from './upcoming';
import { BrowseView } from '@/watch/BrowseView';

type Part = 'library' | 'upcoming' | 'browse';

/** Watch: your shows and movies (Library), what's airing (Upcoming), and what to watch next (Browse). */
export default function WatchScreen() {
  const t = useTheme();
  const [part, setPart] = useState<Part>('library');
  // On the desktop its three parts are pages of the sidebar.
  const desktop = useDesktop();
  const switcher = (
    <View style={{ paddingHorizontal: t.space.lg, marginBottom: t.space.md }}>
      <Segmented
        label="Watch"
        value={part}
        onChange={setPart}
        options={[
          { value: 'library', label: 'Library' },
          { value: 'upcoming', label: 'Upcoming' },
          { value: 'browse', label: 'Browse' },
        ]}
      />
    </View>
  );
  if (desktop) return <Redirect href="/library?shelf=watching" />;
  if (part === 'browse') return <BrowseView switcher={switcher} />;
  return part === 'library' ? <LibraryView switcher={switcher} /> : <UpcomingView switcher={switcher} />;
}
