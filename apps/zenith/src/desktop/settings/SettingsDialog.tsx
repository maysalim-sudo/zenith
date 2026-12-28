import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTraktDisconnect, useTraktStatus, useTraktSync } from '@zenith/api/data/account';
import { syncedWhen, useSettingRows, type Setting } from '@/features/settings/useSettingRows';
import { DESKTOP_GROUPS, desktopIndex, filterSettings, type DesktopEntry, type DesktopGroup, type SettingId } from '@/lib/settingsIndex';
import { setSettings, useSettings } from '@/store/settings';
import { INTER, THEME_LABELS, THEME_NAMES, THEMES, useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { ask } from '../parts/ask';
import { Button } from '../parts/Button';
import { Dialog } from '../parts/Dialog';
import { Icon } from '../parts/Icon';
import type { DeskIcon } from '../parts/icons';
import { Segmented } from '../parts/Segmented';
import { Slider } from '../parts/Slider';
import { Switch } from '../parts/Switch';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { web } from '../parts/web';
import { DiscoverRows } from './DiscoverRows';
import { Sources } from './Sources';
import { POSTER_MAX, POSTER_MIN, setDesktopSettings, useDesktopSettings } from './store';

const ICONS: Record<DesktopGroup, DeskIcon> = { Look: 'palette', 'Up next': 'play', Library: 'library', Discover: 'compass', Player: 'monitor-play', Reading: 'book-open', Account: 'user', Privacy: 'lock', Updates: 'refresh-cw' };
const INDEX = desktopIndex();
const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Every setting, a group at a time; each changes something at once. `?at=` opens at one. */
export function SettingsDialog() {
  const t = useTheme();
  const { at } = useLocalSearchParams<{ at?: string }>();
  const [picked, setPicked] = useState<DesktopGroup | null>(null);
  const [query, setQuery] = useState('');
  const rows = useSettingRows({ device: 'computer', ask });
  const has = (e: DesktopEntry) => !(e.id in rows) || !!rows[e.id as SettingId];
  const group = picked ?? INDEX.find((e) => e.id === at)?.group ?? 'Look';
  // Ctrl K leads to one, also while this is open.
  useEffect(() => {
    setPicked(null);
    setQuery('');
    if (at) document.getElementById(`setting-${at}`)?.scrollIntoView({ block: 'nearest' });
  }, [at]);
  const words = query.trim();
  const shown = (words ? filterSettings(words, INDEX) : INDEX.filter((e) => e.group === group)).filter(has);
  const groups = DESKTOP_GROUPS.filter((g) => shown.some((e) => e.group === g));

  return (
    <Dialog label="Settings" width={940} height={680} onClose={close} onEscape={() => !!query && (setQuery(''), true)}>
      <View style={styles.body}>
        <View style={[styles.side, { backgroundColor: t.c.page }]}>
          <T s="t18" w="600" accessibilityRole="header" style={styles.name}>
            Settings
          </T>
          <View style={[styles.find, { backgroundColor: t.c.surface2 }]}>
            <Icon name="search" size={14} color={desk.text2} />
            <TextInput value={query} onChangeText={setQuery} placeholder="Find a setting" placeholderTextColor={desk.text3} aria-label="Find a setting" style={[styles.input, desk.type.t13, { color: t.c.text, fontFamily: INTER['400'] }]} />
          </View>
          {DESKTOP_GROUPS.filter((g) => INDEX.some((e) => e.group === g && has(e))).map((g) => {
            const on = !words && g === group;
            return (
              <Tap
                key={g}
                label={g}
                selected={on}
                onPress={() => {
                  setQuery('');
                  setPicked(g);
                }}
                style={styles.group}
              >
                <Icon name={ICONS[g]} size={16} color={on ? t.c.text : desk.text2} />
                <T w={on ? '600' : '400'} c={on ? 1 : 2}>
                  {g}
                </T>
              </Tap>
            );
          })}
        </View>
        <ScrollView key={words ? 'found' : group} style={styles.main} contentContainerStyle={styles.content}>
          {groups.map((g) => (
            <View key={g} style={styles.section}>
              <T s="t18" w="600" accessibilityRole="header" style={styles.heading}>
                {g}
              </T>
              {shown.filter((e) => e.group === g).map((e) => (
                <View key={e.id} {...web({ id: `setting-${e.id}` })}>
                  <Item entry={e} setting={rows[e.id as SettingId] ?? null} />
                </View>
              ))}
            </View>
          ))}
          {groups.length ? null : <T c={2} style={styles.none}>{`No setting matches “${words}”.`}</T>}
          <T s="t12" c={3} style={styles.notice}>
            Metadata and images from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.
          </T>
        </ScrollView>
        <Button iconOnly kind="quiet" icon="x" label="Close" onPress={close} style={styles.close} />
      </View>
    </Dialog>
  );
}

function Line({ title, line, children, under }: { title: string; line?: string; children?: ReactNode; under?: ReactNode }) {
  return (
    <View style={styles.line}>
      <View style={styles.row}>
        <View style={styles.words}>
          <T w="600">{title}</T>
          {line ? <T s="t12" c={2}>{line}</T> : null}
        </View>
        {children}
      </View>
      {under}
    </View>
  );
}

function Item({ entry, setting: s }: { entry: DesktopEntry; setting: Setting | null }) {
  const d = useDesktopSettings();
  switch (entry.id) {
    case 'posterSize':
      return (
        <Line title={entry.title} line="You can also hold Ctrl and scroll in the library.">
          <Slider label={entry.title} value={d.posterSize} min={POSTER_MIN} max={POSTER_MAX} step={2} text={`${d.posterSize} pixels wide`} onChange={(posterSize) => setDesktopSettings({ posterSize })} />
        </Line>
      );
    case 'rowHeight':
      return (
        <Line title={entry.title} line="Compact fits about 6 more titles in the window.">
          <Segmented label={entry.title} value={d.rows} onChange={(rows) => setDesktopSettings({ rows })} options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]} />
        </Line>
      );
    case 'detailsPane':
      return (
        <Line title={entry.title} line="Shows the title you clicked beside the library.">
          <Switch label={entry.title} value={d.details} onChange={(details) => setDesktopSettings({ details })} />
        </Line>
      );
    case 'twoPages':
      return (
        <Line title={entry.title} line="When chapters are read page by page and the window is wide enough.">
          <Switch label={entry.title} value={d.twoPages} onChange={(twoPages) => setDesktopSettings({ twoPages })} />
        </Line>
      );
  }
  if (!s) return null;
  if (entry.id === 'sources') return <Line title={s.title} line="Discover asks the sites switched on here, all at once. Fewer sites, faster search." under={<Sources />} />;
  switch (s.kind) {
    case 'theme':
      return <Line title={s.title} line={s.line} under={<Themes />} />;
    case 'choice':
      return (
        <Line title={s.title} line={s.line}>
          <Segmented label={s.title} value={s.value as string} onChange={s.onChange} options={s.options as { value: string; label: string }[]} />
        </Line>
      );
    case 'menu':
      return (
        <Line title={s.title} line={s.line}>
          <Button
            label={(s.options.find((o) => o.value === s.value) ?? s.options[0]).label}
            menu={() => s.options.map((o) => ({ id: String(o.value), label: o.label, checked: o.value === s.value }))}
            onPick={(id) => s.onChange(s.options.find((o) => String(o.value) === id)!.value)}
          />
        </Line>
      );
    case 'switch':
      return (
        <Line title={s.title} line={s.line}>
          <Switch label={s.title} value={s.value} disabled={s.disabled} onChange={s.onChange} />
        </Line>
      );
    case 'open':
      return (
        <Line title={s.title} line={s.line}>
          <Button label={s.button} danger={s.danger} onPress={s.onOpen} />
        </Line>
      );
    case 'do':
      return (
        <Line title={s.title} line={s.line}>
          {s.button ? <Button label={s.button} onPress={s.onDo} /> : null}
        </Line>
      );
    case 'text':
      return <Line title={s.title} line={s.line} />;
    case 'rows':
      return <Line title={s.title} line={s.line} under={<DiscoverRows />} />;
    case 'trakt':
      return <Trakt />;
  }
}

function Trakt() {
  const status = useTraktStatus();
  const sync = useTraktSync();
  const disconnect = useTraktDisconnect();
  const tk = status.data;
  if (!tk?.available) return <Line title="Trakt" line={status.isLoading ? 'Checking…' : tk ? 'Not configured on the server.' : 'Couldn’t reach the server.'} />;
  if (!tk.connected) {
    return (
      <Line title="Trakt" line="Two-way sync of your watch history.">
        <Button label="Connect" onPress={() => router.push('/trakt')} />
      </Line>
    );
  }
  return (
    <Line title={`Trakt · ${tk.username ?? 'connected'}`} line={tk.lastSyncedAt ? `Last synced ${syncedWhen(tk.lastSyncedAt)}` : 'Not synced yet'}>
      <Button label={sync.isPending ? 'Syncing…' : 'Sync now'} disabled={sync.isPending} onPress={() => sync.mutate()} />
      <Button label="Disconnect" kind="quiet" disabled={disconnect.isPending} onPress={() => disconnect.mutate()} />
    </Line>
  );
}

/** The six themes, each a small window in its own colours. */
function Themes() {
  const { theme } = useSettings();
  return (
    <View {...web({ role: 'radiogroup', 'aria-label': 'Theme' })} style={styles.themes}>
      {THEME_NAMES.map((name) => {
        const c = THEMES[name];
        const on = name === theme;
        return (
          <Tap key={name} label={THEME_LABELS[name]} accessibilityRole="radio" aria-checked={on} hover={null} onPress={() => setSettings({ theme: name })} style={styles.theme}>
            <View style={[styles.card, { backgroundColor: c.page, borderColor: on ? c.accent : desk.line, borderWidth: on ? 2 : 1, padding: on ? 7 : 8 }]}>
              <View style={[styles.cardSide, { backgroundColor: c.surface3 }]} />
              <View style={styles.cardMain}>
                <View style={[styles.cardArt, { backgroundColor: c.surface4 }]} />
                <View style={[styles.cardAccent, { backgroundColor: c.accent }]} />
                <View style={[styles.cardLine, { backgroundColor: c.surface3 }]} />
              </View>
            </View>
            <T s="t12" w={on ? '600' : '400'} c={on ? 1 : 2}>
              {THEME_LABELS[name]}
            </T>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, flexDirection: 'row' },
  side: { width: 220, padding: 10, gap: 2, borderRightWidth: 1, borderRightColor: desk.line },
  name: { marginLeft: 10, marginTop: 8, marginBottom: 8 },
  find: { height: 30, marginHorizontal: 2, marginBottom: 12, borderRadius: desk.radius.row, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 9 },
  input: { flex: 1, minWidth: 0, height: 28, ...web({ outlineStyle: 'none' }) },
  group: { height: 31, borderRadius: desk.radius.row, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10 },
  main: { flex: 1 },
  content: { paddingHorizontal: 28, paddingTop: 19, paddingBottom: 24 },
  section: { marginBottom: 12 },
  heading: { marginBottom: 12, marginRight: 40 },
  line: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: desk.line },
  row: { minHeight: 39, flexDirection: 'row', alignItems: 'center', gap: 8 },
  words: { flex: 1, gap: 2, marginRight: 12 },
  none: { paddingTop: 40, textAlign: 'center' },
  notice: { marginTop: 8 },
  close: { position: 'absolute', top: 12, right: 12 },
  themes: { flexDirection: 'row', gap: 11, marginTop: 10 },
  theme: { flex: 1, maxWidth: 100, alignItems: 'center', gap: 7, borderRadius: desk.radius.box },
  card: { width: '100%', height: 66, borderRadius: desk.radius.box, flexDirection: 'row', gap: 6 },
  cardSide: { width: 20, borderRadius: desk.radius.key },
  cardMain: { flex: 1, gap: 5 },
  cardArt: { flex: 1, borderRadius: desk.radius.key },
  cardAccent: { width: '62%', height: 5, borderRadius: desk.radius.key },
  cardLine: { height: 5, borderRadius: desk.radius.key },
});
