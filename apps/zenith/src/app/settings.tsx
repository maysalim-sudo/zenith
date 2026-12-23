import { useDesktop } from '@/ui/desktop';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ActivityIndicator, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemePicker } from '@/features/settings/ThemePicker';
import { signOut, useIncludeSpecials, useTraktDisconnect, useTraktStatus, useTraktSync } from '@zenith/api/data/account';
import { relativeDay } from '@zenith/api/lib/format';
import { GROUPS, filterSettings, type SettingId } from '@/lib/settingsIndex';
import { UP_NEXT_SORTS, usePrefs } from '@/store/prefs';
import { useSession } from '@zenith/api/store/session';
import { SITES } from '@/read/sources/sites';
import { setReadingSettings, useReadingSettings } from '@/read/store/settings';
import { HomeRowsSheet } from '@/watch/features/settings/HomeRowsSheet';
import { SUBTITLE_LANGUAGES } from '@/watch/lib/labels';
import { setWatchSettings, useWatchSettings } from '@/watch/store/settings';
import { setSettings, useSettings } from '@/store/settings';
import { Button, Dialog, EmptyState, Group, Menu, Row, SearchField, Segmented, StackRow, Switch, Txt, Icon } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL;

/** Every setting, grouped, with search across all of them. */
export default function SettingsScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const user = useSession((s) => s.user);
  const s = useSettings();
  const specials = useIncludeSpecials();
  const upNextKind = usePrefs((p) => p.upNextKind);
  const setUpNextKind = usePrefs((p) => p.setUpNextKind);
  const upNextSort = usePrefs((p) => p.upNextSort);
  const setUpNextSort = usePrefs((p) => p.setUpNextSort);
  const [query, setQuery] = useState('');
  const [askSignOut, setAskSignOut] = useState(false);
  const reading = useReadingSettings();
  const watch = useWatchSettings();
  const subtitle = SUBTITLE_LANGUAGES.find((l) => l.code === watch.player.subtitleLanguage) ?? SUBTITLE_LANGUAGES[0];
  const [askWatchAdult, setAskWatchAdult] = useState(false);
  const [rowsOpen, setRowsOpen] = useState(false);
  const [askAdult, setAskAdult] = useState(false);

  const sortLabel = UP_NEXT_SORTS.find((o) => o.value === upNextSort)?.label ?? '';
  const available: Partial<Record<SettingId, boolean>> = {
    signOut: !!user,
    privacyPolicy: !!PRIVACY_URL,
  };

  const rows: Record<SettingId, ReactNode> = {
    theme: (
      <StackRow key="theme" title="Theme" subtitle="The app icon changes with it when you leave the app.">
        <ThemePicker />
      </StackRow>
    ),
    glass: (
      <StackRow key="glass" title="Glass style" subtitle="How bars and buttons over pictures look.">
        <Segmented
          label="Glass style"
          value={s.glass}
          onChange={(glass) => setSettings({ glass })}
          options={[
            { value: 'glass', label: 'Glass' },
            { value: 'frost', label: 'Frost' },
            { value: 'solid', label: 'Solid' },
          ]}
        />
      </StackRow>
    ),
    posterColour: (
      <Row
        key="posterColour"
        title="Poster colour"
        subtitle="Title pages take their colour from the poster."
        right={<Switch label="Poster colour" value={s.posterColour} onValueChange={(posterColour) => setSettings({ posterColour })} />}
      />
    ),
    reduceMotion: (
      <StackRow key="reduceMotion" title="Reduce motion" subtitle="Fewer moving parts. System follows your device's setting.">
        <Segmented
          label="Reduce motion"
          value={s.reduceMotion}
          onChange={(reduceMotion) => setSettings({ reduceMotion })}
          options={[
            { value: 'system', label: 'System' },
            { value: 'on', label: 'On' },
            { value: 'off', label: 'Off' },
          ]}
        />
      </StackRow>
    ),
    upNextKind: (
      <StackRow key="upNextKind" title="Show first" subtitle="Which list Up Next opens on.">
        <Segmented
          label="Show first"
          value={upNextKind}
          onChange={setUpNextKind}
          options={[
            { value: 'tv', label: 'Shows' },
            { value: 'movie', label: 'Movies' },
          ]}
        />
      </StackRow>
    ),
    upNextSort: (
      <Menu
        key="upNextSort"
        items={UP_NEXT_SORTS.map((o) => ({ label: o.label, selected: o.value === upNextSort, onPress: () => setUpNextSort(o.value) }))}
        trigger={(open) => (
          <Row
            title="Sort Up Next"
            onPress={open}
            right={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.xs }}>
                <Txt variant="bodySmall" tone="secondary">
                  {sortLabel}
                </Txt>
                <Icon name="chevron-down" size={t.size.icon.sm} color={t.c.textTertiary} />
              </View>
            }
          />
        )}
      />
    ),
    specials: (
      <Row
        key="specials"
        title="Include specials"
        subtitle="Count Season 0 extras in Up Next and progress."
        right={<Switch label="Include specials" value={specials.value} disabled={specials.pending} onValueChange={specials.set} />}
      />
    ),
    librarySort: (
      <StackRow key="librarySort" title="Sort Library">
        <Segmented
          label="Sort Library"
          value={s.librarySort}
          onChange={(librarySort) => setSettings({ librarySort })}
          options={[
            { value: 'recent', label: 'Recent' },
            { value: 'title', label: 'A–Z' },
            { value: 'added', label: 'Added' },
          ]}
        />
      </StackRow>
    ),
    homeRows: <Row key="homeRows" icon="reorder-three-outline" title="Rows" subtitle="Choose what Watch → Browse shows, and in what order." onPress={() => setRowsOpen(true)} chevron />,
    hero: (
      <StackRow key="hero" title="Big poster at the top">
        <Segmented
          label="Big poster at the top"
          value={watch.home.hero}
          onChange={(hero) => setWatchSettings({ home: { hero } })}
          options={[
            { value: 'pick', label: 'A pick' },
            { value: 'continue', label: 'Continue' },
            { value: 'hidden', label: 'None' },
          ]}
        />
      </StackRow>
    ),
    watchAdultTitles: (
      <Row
        key="watchAdultTitles"
        title="Adult shows and movies"
        subtitle="Shows titles marked 18+, like hentai, in Browse. Only on this phone."
        right={<Switch label="Adult shows and movies" value={watch.adultTitles} onValueChange={(on) => (on ? setAskWatchAdult(true) : setWatchSettings({ adultTitles: false }))} />}
      />
    ),
    autoplayNext: (
      <Row
        key="autoplayNext"
        title="Play next episode"
        subtitle="Starts after a short countdown you can cancel."
        right={<Switch label="Play next episode" value={watch.player.autoplayNext} onValueChange={(autoplayNext) => setWatchSettings({ player: { autoplayNext } })} />}
      />
    ),
    subtitleLanguage: (
      <Menu
        key="subtitleLanguage"
        items={SUBTITLE_LANGUAGES.map((l) => ({
          label: l.label,
          selected: l.code === watch.player.subtitleLanguage,
          onPress: () => setWatchSettings({ player: { subtitleLanguage: l.code } }),
        }))}
        trigger={(open) => (
          <Row
            title="Subtitle language"
            subtitle="Turned on by itself when a video has it."
            onPress={open}
            right={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.xs }}>
                <Txt variant="bodySmall" tone="secondary">
                  {subtitle.label}
                </Txt>
                <Icon name="chevron-down" size={t.size.icon.sm} color={t.c.textTertiary} />
              </View>
            }
          />
        )}
      />
    ),
    resume: (
      <StackRow key="resume" title="Resume" subtitle="When you open something you started before.">
        <Segmented
          label="Resume"
          value={watch.player.resume}
          onChange={(resume) => setWatchSettings({ player: { resume } })}
          options={[
            { value: 'continue', label: 'Continue' },
            { value: 'ask', label: 'Ask me' },
          ]}
        />
      </StackRow>
    ),
    quality: (
      <StackRow key="quality" title="Video quality" subtitle="Picked on servers that offer a choice. Lower saves mobile data.">
        <Segmented
          label="Video quality"
          value={watch.player.quality}
          onChange={(quality) => setWatchSettings({ player: { quality } })}
          options={[
            { value: 'auto', label: 'Auto' },
            { value: '1080p', label: '1080p' },
            { value: '720p', label: '720p' },
            { value: '480p', label: '480p' },
          ]}
        />
      </StackRow>
    ),
    gestures: (
      <Row
        key="gestures"
        title="Gestures"
        subtitle="Double-tap the sides to skip 10 s; in fullscreen, swipe the left side for brightness, the right for volume."
        right={<Switch label="Gestures" value={watch.player.gestures} onValueChange={(gestures) => setWatchSettings({ player: { gestures } })} />}
      />
    ),
    mangaMode: (
      <StackRow key="mangaMode" title="How chapters read" subtitle="One long strip suits manhwa; page by page suits manga.">
        <Segmented
          label="How chapters read"
          value={reading.mangaMode}
          onChange={(mangaMode) => setReadingSettings({ mangaMode })}
          options={[
            { value: 'strip', label: 'Strip' },
            { value: 'pages', label: 'Page by page' },
          ]}
        />
      </StackRow>
    ),
    pagesDirection: (
      <StackRow key="pagesDirection" title="Page by page goes">
        <Segmented
          label="Page by page goes"
          value={reading.pagesDirection}
          onChange={(pagesDirection) => setReadingSettings({ pagesDirection })}
          options={[
            { value: 'rtl', label: 'Right to left' },
            { value: 'ltr', label: 'Left to right' },
          ]}
        />
      </StackRow>
    ),
    adultTitles: (
      <Row
        key="adultTitles"
        title="Adult titles"
        subtitle="Shows manga marked 18+, like ecchi and smut. Only on this phone. Lolicon and shotacon are never shown."
        right={<Switch label="Adult titles" value={reading.adultTitles} onValueChange={(on) => (on ? setAskAdult(true) : setReadingSettings({ adultTitles: false }))} />}
      />
    ),
    sources: (
      <Row
        key="sources"
        icon="globe-outline"
        title="Sources"
        subtitle="Which manga sites Search asks, in English and Arabic"
        value={`${reading.sources.length} of ${SITES.length} on`}
        chevron
        onPress={() => router.push('/manga/sources')}
      />
    ),
    account: user ? (
      <Row key="account" icon="person-circle-outline" title={user.username} subtitle={user.email} />
    ) : (
      <Row
        key="account"
        icon="person-circle-outline"
        title="Sign in or create an account"
        subtitle="Back up your library and use it in every Zenith app."
        onPress={() => router.push('/auth')}
        chevron
      />
    ),
    trakt: user ? <TraktRow key="trakt" /> : <Row key="trakt" icon="sync-outline" title="Trakt sync" subtitle="Sign in to connect your Trakt account." />,
    signOut: <Row key="signOut" icon="log-out-outline" title="Sign out" destructive onPress={() => setAskSignOut(true)} />,
    privacyPolicy: PRIVACY_URL ? (
      <Row key="privacyPolicy" icon="document-text-outline" title="Privacy policy" onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)} chevron />
    ) : null,
  };

  const desktop = useDesktop();
  // The desktop: the groups listed on the left, one at a time (a search shows every match).
  const [section, setSection] = useState<string>(GROUPS[0]);
  const matches = useMemo(() => filterSettings(query), [query]);
  const groups = GROUPS.map((g) => ({
    g,
    items: matches.filter((e) => e.group === g && available[e.id] !== false && rows[e.id]).map((e) => rows[e.id]),
  })).filter((x) => x.items.length);

  const byList = desktop && !query.trim();
  const current = groups.some((x) => x.g === section) ? section : groups[0]?.g;

  return (
    <View style={{ flex: 1, backgroundColor: t.c.page, flexDirection: desktop ? 'row' : 'column' }}>
      {desktop ? (
        <View style={{ width: 220, padding: t.space.lg, gap: t.space.xs, borderRightWidth: t.size.hairline, borderRightColor: t.c.outline }}>
          {GROUPS.filter((g) => !query.trim() && groups.some((x) => x.g === g)).map((g) => (
            <Pressable
              key={g}
              onPress={() => setSection(g)}
              accessibilityRole="tab"
              accessibilityState={{ selected: current === g }}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: t.space.md, borderRadius: t.radius.card, backgroundColor: current === g ? t.c.fillSelected : 'transparent' }}
            >
              <Txt variant="label" tone={current === g ? 'accent' : 'primary'}>
                {g}
              </Txt>
            </Pressable>
          ))}
        </View>
      ) : null}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: t.space.lg, paddingTop: insets.top + t.space.lg, paddingBottom: insets.bottom + t.space.xxxl, gap: t.space.xxl, width: '100%', maxWidth: 720, alignSelf: desktop ? 'flex-start' : 'center' }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt variant="largeTitle" style={{ flex: 1 }} accessibilityRole="header">
            Settings
          </Txt>
          <Button variant="text" compact label="Done" onPress={() => router.back()} />
        </View>

        <SearchField value={query} onChangeText={setQuery} placeholder="Search settings" accessibilityLabel="Search settings" />

        {groups.length ? (
          groups.filter((x) => !byList || x.g === current).map(({ g, items }) => (
            <Group key={g} title={g}>
              {items}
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
        visible={askWatchAdult}
        title="Show adult titles?"
        body="Shows and movies marked 18+ will show in Browse on this phone. Only turn this on if you're 18 or older."
        yes="Show them"
        no="Cancel"
        onAnswer={(yes) => {
          setAskWatchAdult(false);
          if (yes) setWatchSettings({ adultTitles: true });
        }}
      />
      <Dialog
        visible={askAdult}
        title="Show adult titles?"
        body="Manga marked 18+ will show in Read on this phone. Only turn this on if you're 18 or older."
        yes="Show them"
        no="Cancel"
        onAnswer={(yes) => {
          setAskAdult(false);
          if (yes) setReadingSettings({ adultTitles: true });
        }}
      />
      <Dialog
        visible={askSignOut}
        title="Sign out?"
        body="Your library stays safe in your Zenith account."
        yes="Sign out"
        no="Cancel"
        destructive
        onAnswer={(yes) => {
          setAskSignOut(false);
          if (yes) {
            signOut();
            router.back();
          }
        }}
      />
    </View>
  );
}

function syncedWhen(iso: string) {
  const d = new Date(iso);
  const day = relativeDay(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`);
  return day === 'Today' || day === 'Yesterday' ? day.toLowerCase() : `on ${day}`;
}

function TraktRow() {
  const t = useTheme();
  const status = useTraktStatus();
  const sync = useTraktSync();
  const disconnect = useTraktDisconnect();
  const tk = status.data;

  if (status.isLoading) return <Row icon="sync-outline" title="Trakt" right={<ActivityIndicator color={t.c.accent} />} />;
  if (!tk?.available) return <Row icon="sync-outline" title="Trakt" subtitle="Not configured on the server." />;
  if (!tk.connected) {
    return <Row icon="sync-outline" title="Connect Trakt" subtitle="Two-way sync of your watch history." onPress={() => router.push('/trakt')} chevron />;
  }
  return (
    <>
      <Row
        icon="sync-outline"
        title={`Trakt · ${tk.username ?? 'connected'}`}
        subtitle={tk.lastSyncedAt ? `Last synced ${syncedWhen(tk.lastSyncedAt)}` : 'Not synced yet'}
        right={<Button compact label="Sync now" loading={sync.isPending} onPress={() => sync.mutate()} />}
      />
      <Row
        icon="unlink-outline"
        title="Disconnect Trakt"
        onPress={() => disconnect.mutate()}
        right={disconnect.isPending ? <ActivityIndicator color={t.c.accent} /> : undefined}
      />
    </>
  );
}
