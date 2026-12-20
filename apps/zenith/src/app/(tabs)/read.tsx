import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenHeader } from '@/components/Headers';
import { EmptyState } from '@/components/States';
import { useTheme } from '@/ui/theme';

const READER = 'zenithreader://';

/** Read: manga and manhwa move in here at step 4. Until then it opens Zenith Reader. */
export default function ReadScreen() {
  const t = useTheme();
  const [hasReader, setHasReader] = useState(false);
  useEffect(() => {
    Linking.canOpenURL(READER).then(setHasReader, () => setHasReader(false));
  }, []);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page }} edges={['top']}>
      <ScreenHeader title="Read" subtitle="Manga and manhwa" />
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <EmptyState
          icon="book-outline"
          title="Reading is moving in"
          body={hasReader ? 'Your manga and manhwa will live here soon. Until then, they are in Zenith Reader.' : 'Your manga and manhwa will live here soon.'}
          action={hasReader ? { label: 'Open Zenith Reader', onPress: () => Linking.openURL(READER) } : undefined}
        />
      </View>
    </SafeAreaView>
  );
}
