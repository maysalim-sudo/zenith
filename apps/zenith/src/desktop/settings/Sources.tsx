import { StyleSheet, View } from 'react-native';
import { LANGUAGES, SITES } from '@/read/sources/sites';
import type { SourceId } from '@/read/sources/types';
import { setReadingSettings, useReadingSettings } from '@/read/store/settings';
import { desk } from '@/ui/theme/desktop';
import { Switch } from '../parts/Switch';
import { T } from '../parts/T';

/** Every manga site by language; Discover asks the ones switched on. At least one stays on. */
export function Sources() {
  const { sources, adultTitles } = useReadingSettings();
  const toggle = (id: SourceId, on: boolean) => {
    const next = on ? [...sources, id] : sources.filter((s) => s !== id);
    if (next.length) setReadingSettings({ sources: SITES.map((s) => s.id).filter((s) => next.includes(s)) });
  };
  return LANGUAGES.map((lang) => {
    const sites = SITES.filter((s) => s.lang === lang.id);
    return (
      <View key={lang.id} style={styles.language}>
        <T s="t12" c={2} w="600">{`${lang.label} · ${sites.filter((s) => sources.includes(s.id)).length} of ${sites.length} on`}</T>
        <View style={styles.list}>
          {sites.map((site) => {
            const on = sources.includes(site.id);
            return (
              <View key={site.id} style={styles.row}>
                <T numberOfLines={1}>{site.adult ? `${site.name} · 18+` : site.name}</T>
                <T s="t12" c={2} numberOfLines={1} style={styles.address}>
                  {site.base.replace('https://', '')}
                </T>
                <Switch label={`${site.name} in Discover`} value={on} disabled={on && sources.length === 1} onChange={(v) => toggle(site.id, v)} />
              </View>
            );
          })}
        </View>
        {sites.some((s) => s.adult) && !adultTitles ? <T s="t12" c={2}>Adult sites aren’t asked while Adult titles is off.</T> : null}
      </View>
    );
  });
}

const styles = StyleSheet.create({
  language: { marginTop: 12, gap: 6 },
  list: { borderRadius: desk.radius.box, borderWidth: 1, borderColor: desk.line, paddingVertical: 4 },
  row: { height: 38, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  address: { flex: 1 },
});
