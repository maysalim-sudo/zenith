import { SafeAreaView } from 'react-native-safe-area-context';
import { Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

// Placeholder until its task builds it.
export default function LibraryScreen() {
  const t = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page, padding: t.space.lg }} edges={['top']}>
      <Txt variant="largeTitle" accessibilityRole="header">
        Library
      </Txt>
    </SafeAreaView>
  );
}
