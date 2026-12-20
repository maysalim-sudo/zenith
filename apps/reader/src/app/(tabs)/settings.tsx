import { useState } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Globe } from 'lucide-react-native';
import { SITES } from '@/sources/sites';
import { setSettings, useSettings } from '@/store/settings';
import { Dialog, Group, Row, Segmented, StackRow, Switch, Txt } from '@/ui/kit';
import { useContentBottomInset } from '@/ui/TabBar';
import { useTheme } from '@/ui/theme';

export default function SettingsScreen() {
  const t = useTheme();
  const bottom = useContentBottomInset();
  const s = useSettings();
  const [askAdult, setAskAdult] = useState(false);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page }} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: t.space.lg, paddingTop: t.space.sm, paddingBottom: bottom, gap: t.space.xxl }}>
        <Txt variant="largeTitle" accessibilityRole="header">
          Settings
        </Txt>
        <Group title="Reading">
          <StackRow title="How chapters read" subtitle="One long strip suits manhwa; page by page suits manga.">
            <Segmented
              label="How chapters read"
              value={s.mangaMode}
              onChange={(mangaMode) => setSettings({ mangaMode })}
              options={[
                { value: 'strip', label: 'Strip' },
                { value: 'pages', label: 'Page by page' },
              ]}
            />
          </StackRow>
          <StackRow title="Page by page goes">
            <Segmented
              label="Page by page goes"
              value={s.pagesDirection}
              onChange={(pagesDirection) => setSettings({ pagesDirection })}
              options={[
                { value: 'rtl', label: 'Right to left' },
                { value: 'ltr', label: 'Left to right' },
              ]}
            />
          </StackRow>
        </Group>
        <Group title="Search" footer="Lolicon and shotacon titles are never shown, whatever this says.">
          <Row
            title="Adult titles"
            subtitle="Shows titles marked 18+, like ecchi and smut. Only on this phone."
            right={<Switch label="Adult titles" value={s.adultTitles} onValueChange={(on) => (on ? setAskAdult(true) : setSettings({ adultTitles: false }))} />}
          />
        </Group>
        <Group title="Sites">
          <Row
            title="Sources"
            subtitle="Which sites Search asks, in English and Arabic"
            icon={Globe}
            value={`${s.sources.length} of ${SITES.length} on`}
            chevron
            onPress={() => router.push('/sources')}
          />
        </Group>
        <Txt variant="caption" tone="tertiary" center>
          Zenith Reader
        </Txt>
      </ScrollView>
      <Dialog
        visible={askAdult}
        title="Show adult titles?"
        body="Titles marked 18+ will show in Search on this phone. Only turn this on if you're 18 or older."
        yes="Show them"
        no="Cancel"
        onAnswer={(yes) => {
          setAskAdult(false);
          if (yes) setSettings({ adultTitles: true });
        }}
      />
    </SafeAreaView>
  );
}
