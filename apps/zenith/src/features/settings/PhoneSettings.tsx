import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GROUPS, filterSettings } from '@/lib/settingsIndex';
import { Button, Dialog, EmptyState, Group, SearchField, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { HomeRowsSheet } from '@/watch/features/settings/HomeRowsSheet';
import { SettingRow } from './SettingRow';
import { useSettingRows, type Question } from './useSettingRows';

/** Every setting, grouped, with search across all of them. */
export function PhoneSettings() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(q ?? '');
  useEffect(() => setQuery(q ?? ''), [q]);
  const [rowsOpen, setRowsOpen] = useState(false);
  // The last question's words stay while its window fades out.
  const [question, setQuestion] = useState<Question | null>(null);
  const [asking, setAsking] = useState(false);
  const rows = useSettingRows({
    device: 'phone',
    ask: (next) => {
      setQuestion(next);
      setAsking(true);
    },
    signedOut: () => router.back(),
  });

  const matches = useMemo(() => filterSettings(query), [query]);
  const groups = GROUPS.map((g) => ({ g, items: matches.filter((e) => e.group === g && rows[e.id]) })).filter((x) => x.items.length);

  return (
    <View style={{ flex: 1, backgroundColor: t.c.page }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: t.space.lg, paddingTop: insets.top + t.space.lg, paddingBottom: insets.bottom + t.space.xxxl, gap: t.space.xxl, width: '100%', maxWidth: 720, alignSelf: 'center' }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt variant="largeTitle" style={{ flex: 1 }} accessibilityRole="header">
            Settings
          </Txt>
          <Button variant="text" compact label="Done" onPress={() => router.back()} />
        </View>

        <SearchField value={query} onChangeText={setQuery} placeholder="Search settings" accessibilityLabel="Search settings" />

        {groups.length ? (
          groups.map(({ g, items }) => (
            <Group key={g} title={g}>
              {items.map((e) => (
                <SettingRow key={e.id} setting={rows[e.id]!} onRows={() => setRowsOpen(true)} />
              ))}
            </Group>
          ))
        ) : (
          <EmptyState icon="search-outline" title="No setting by that name" message={`Nothing matches “${query.trim()}”. Try another word.`} />
        )}

        <Txt variant="caption" tone="tertiary" center>
          Metadata and images from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.
        </Txt>
      </ScrollView>

      <HomeRowsSheet visible={rowsOpen} onClose={() => setRowsOpen(false)} />
      <Dialog
        visible={asking}
        title={question?.title ?? ''}
        body={question?.body}
        yes={question?.yes ?? ''}
        no="Cancel"
        destructive={question?.danger}
        onAnswer={(yes) => {
          setAsking(false);
          if (yes) question?.run();
        }}
      />
    </View>
  );
}
