import { ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Text } from '@/components/Text';
import { LANGUAGES, SEARCH_GENRES, type GenreKey, type SearchFilters, type SearchSort } from '@/lib/searchFilters';
import { Sheet } from '@/ui/kit/Sheet';
import { makeStyles } from '@/ui/theme';
import { COUNTRIES } from '@/watch/lib/browse';

const SORTS: [SearchSort, string][] = [['best', 'Best match'], ['popular', 'Popular'], ['rating', 'Top rated'], ['newest', 'Newest']];
const YEARS = Array.from({ length: 8 }, (_, i) => new Date().getFullYear() - i);
const RATINGS = [6, 7, 8];

/** Every way to narrow a search. Tapping a chosen chip again clears it. */
type FilterProps = { filters: SearchFilters; onChange: (p: Partial<SearchFilters>) => void; onReset: () => void };

/** Every way to narrow a search. Tapping a chosen chip again clears it. */
function Groups({ filters, onChange }: Omit<FilterProps, 'onReset'>) {
  const styles = useStyles();
  const group = <T extends string | number>(title: string, options: [T, string][], value: T | null, pick: (v: T | null) => void, hint?: string) => (
    <View style={styles.group}>
      <Text variant="bodyStrong">{title}</Text>
      {hint ? (
        <Text variant="caption" tone="muted">
          {hint}
        </Text>
      ) : null}
      <View style={styles.chips}>
        {options.map(([v, label]) => (
          <Chip key={String(v)} label={label} active={value === v} onPress={() => pick(value === v ? null : v)} />
        ))}
      </View>
    </View>
  );
  return (
    <>
        {group('Sort by', SORTS, filters.sort, (v) => onChange({ sort: v ?? 'best' }))}
        {group('Genre', (Object.keys(SEARCH_GENRES) as GenreKey[]).map((k) => [k, SEARCH_GENRES[k].label]), filters.genre, (genre) => onChange({ genre }))}
        {group('Original language', LANGUAGES.map((l) => [l.code, l.label]), filters.language, (language) => onChange({ language }))}
        {group('Year', YEARS.map((y) => [y, String(y)]), filters.year, (year) => onChange({ year }))}
        {group('Rating at least', RATINGS.map((r) => [r, `★ ${r}`]), filters.rating, (rating) => onChange({ rating }))}
        {group('Country', COUNTRIES.map((c) => [c.code, c.label]), filters.country, (country) => onChange({ country }), 'Used while browsing, not while typing.')}
        {group('Shows', [['airing', 'Still airing'], ['ended', 'Ended']], filters.status, (status) => onChange({ status }), 'Used while browsing, not while typing.')}
    </>
  );
}

/** The desktop's filters: a column beside the results, always in view. */
export function FilterColumn({ filters, onChange, onReset }: FilterProps) {
  const styles = useStyles();
  return (
    <ScrollView style={styles.column} contentContainerStyle={styles.body}>
      <Groups filters={filters} onChange={onChange} />
      <Button label="Clear all" variant="secondary" onPress={onReset} />
    </ScrollView>
  );
}

export function FilterSheet({ visible, onClose, filters, onChange, onReset }: FilterProps & { visible: boolean; onClose: () => void }) {
  const styles = useStyles();
  return (
    <Sheet visible={visible} onClose={onClose} title="Filters">
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
        <Groups filters={filters} onChange={onChange} />
      </ScrollView>
      <View style={styles.actions}>
        <Button label="Clear all" variant="secondary" onPress={onReset} style={{ flex: 1 }} />
        <Button label="Done" onPress={onClose} style={{ flex: 1 }} />
      </View>
    </Sheet>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    scroll: { maxHeight: 440 },
    column: { width: 280, flexGrow: 0, borderRightWidth: t.size.hairline, borderRightColor: t.c.outline },
    body: { gap: t.space.lg, paddingBottom: t.space.md, paddingHorizontal: t.space.lg },
    group: { gap: t.space.sm },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm },
    actions: { flexDirection: 'row', gap: t.space.sm, paddingTop: t.space.sm, paddingHorizontal: t.space.lg },
  })
);
