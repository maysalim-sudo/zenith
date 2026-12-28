import { useDesktop } from '@/ui/desktop';
import { Redirect, router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LANGUAGES, SITES } from '@/read/sources/sites';
import type { SourceId } from '@/read/sources/types';
import { setReadingSettings, useReadingSettings } from '@/read/store/settings';
import { Group, IconButton, Row, Switch, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

/** Every site the Reader can read, by language; Search asks the ones switched on. */
function SourcesScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { sources, adultTitles } = useReadingSettings();

  const toggle = (id: SourceId, on: boolean) => {
    const next = on ? [...sources, id] : sources.filter((s) => s !== id);
    // At least one site stays on.
    if (next.length) setReadingSettings({ sources: SITES.map((s) => s.id).filter((s) => next.includes(s)) });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page }} edges={['top']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm, paddingHorizontal: t.space.sm, paddingVertical: t.space.xs }}>
        <IconButton icon="arrow-back" label="Back" onPress={() => router.back()} />
        <Txt variant="rowTitle">Sources</Txt>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: t.space.lg, paddingTop: t.space.sm, paddingBottom: insets.bottom + t.space.xxl, gap: t.space.xxl }}>
        <Txt variant="bodySmall" tone="secondary">
          Search asks the sites switched on here, all at once. Fewer sites, faster search.
        </Txt>
        {LANGUAGES.map((lang) => {
          const sites = SITES.filter((s) => s.lang === lang.id);
          const on = sites.filter((s) => sources.includes(s.id)).length;
          return (
            <Group
              key={lang.id}
              title={`${lang.label} · ${on} of ${sites.length} on`}
              footer={sites.some((s) => s.adult) && !adultTitles ? 'Adult sites are hidden from Search while Adult titles is off in Settings.' : undefined}
            >
              {sites.map((site) => {
                const value = sources.includes(site.id);
                return (
                  <Row
                    key={site.id}
                    title={site.adult ? `${site.name} · 18+` : site.name}
                    subtitle={site.base.replace('https://', '')}
                    right={<Switch label={`${site.name} in Search`} value={value} onValueChange={(v) => toggle(site.id, v)} disabled={value && sources.length === 1} />}
                  />
                );
              })}
            </Group>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

/** On the desktop they're a part of Settings. */
export default function SourcesRoute() {
  return useDesktop() ? <Redirect href="/settings?at=sources" /> : <SourcesScreen />;
}
