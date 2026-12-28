import React from 'react';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass } from '@/ui/kit/Glass';
import { Group, Row, StackRow } from '@/ui/kit/Grouped';
import { Icon, type IconName } from '@/ui/kit/Icon';
import { Menu } from '@/ui/kit/Menu';
import { Press } from '@/ui/kit/Press';
import { Segmented } from '@/ui/kit/Segmented';
import { Switch } from '@/ui/kit/Switch';
import { Txt } from '@/ui/kit/Text';
import { makeStyles, useTheme } from '@/ui/theme';
import { SUBTITLE_LANGUAGES } from '@/watch/lib/labels';
import { SUBTITLE_COLOURS, SUBTITLE_SIZES } from '@/watch/store/settingsModel';
import { boostLabel } from './controls';
import { WIDE } from './PlayerMenu';
import { setPlayerSettings, usePlayerSettings } from './playerSettingsStore';

// "All settings": the player's settings in one glass window (a full sheet on a narrow screen),
// tabs down the side. What changes here is kept, and the open player follows it.

export type SettingsTab = 'playback' | 'subtitles' | 'picture' | 'controls' | 'server';

const TABS: { key: SettingsTab; label: string; icon: IconName }[] = [
  { key: 'playback', label: 'Playback', icon: 'play-circle-outline' },
  { key: 'subtitles', label: 'Subtitles', icon: 'logo-closed-captioning' },
  { key: 'picture', label: 'Picture & sound', icon: 'scan-outline' },
  { key: 'controls', label: 'Controls', icon: 'hand-left-outline' },
  { key: 'server', label: 'Server & quality', icon: 'server-outline' },
];

// Subtitle ink, as cueCss draws it (controls.ts).
const INK = { white: '#FFFFFF', yellow: '#F6E05E', teal: '#4FD1C5', pink: '#FF8FB8' } as const; // raw-ok
const INK_NAME = { white: 'White', yellow: 'Yellow', teal: 'Teal', pink: 'Pink' } as const;
const PREVIEW_SIZE = { S: 15, M: 19, L: 23, XL: 28 } as const;

export const KEYS: [string, string][] = [
  ['Space', 'Play or pause'],
  ['← →', 'Skip back or forward'],
  ['↑ ↓', 'Volume'],
  ['F', 'Fullscreen'],
  ['M', 'Mute'],
  ['C', 'Next subtitles'],
  ['N', 'Next episode'],
  ['Esc', 'Close'],
];

export interface SettingsServers {
  servers: { name: string; selected: boolean }[];
  pickServer(index: number): void;
  serverControls: boolean;
  setServerControls(on: boolean): void;
  /** Volume boost works here (Zenith's own video, Linux). */
  canBoost: boolean;
}

export default function PlayerSettings({
  open,
  tab,
  onTab,
  onClose,
  server,
}: {
  open: boolean;
  tab: SettingsTab;
  onTab: (tab: SettingsTab) => void;
  onClose: () => void;
  server: SettingsServers;
}) {
  const t = useTheme();
  const styles = useStyles();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= WIDE;
  if (!open) return null;

  const tabs = (
    <ScrollView
      horizontal={!wide}
      showsHorizontalScrollIndicator={false}
      style={wide ? styles.sideTabs : styles.topTabs}
      contentContainerStyle={wide ? { gap: t.space.xs } : { gap: t.space.xs, paddingHorizontal: t.space.lg }}
    >
      {TABS.map((tb) => {
        const on = tb.key === tab;
        return (
          <Press key={tb.key} onPress={() => onTab(tb.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tb.label}>
            <View style={[styles.tab, on && styles.tabOn]}>
              <Icon name={tb.icon} size={t.size.icon.md} color={on ? t.c.accent : t.c.textSecondary} />
              <Txt variant="label" tone={on ? 'accent' : 'primary'}>
                {tb.label}
              </Txt>
            </View>
          </Press>
        );
      })}
    </ScrollView>
  );

  const content = (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
      <Animated.View key={tab} entering={FadeIn.duration(180)} style={{ gap: t.space.lg }}>
        <Body tab={tab} server={server} />
      </Animated.View>
    </ScrollView>
  );

  const head = (
    <View style={styles.head}>
      <Txt variant="pageTitle" style={{ flex: 1 }} accessibilityRole="header">
        Player settings
      </Txt>
      <Pressable onPress={onClose} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel="Close settings">
        <Icon name="close" size={t.size.icon.md} color={t.c.text} />
      </Pressable>
    </View>
  );

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent supportedOrientations={['portrait', 'landscape']}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close settings" />
      {wide ? (
        <View style={styles.center} pointerEvents="box-none">
          <Glass raised radius={t.radius.panel} style={{ width: Math.min(880, width - 48), height: Math.min(640, height - 48) }}>
            {head}
            <View style={{ flex: 1, flexDirection: 'row' }}>
              {tabs}
              {content}
            </View>
          </Glass>
        </View>
      ) : (
        <Glass raised radius={0} style={[StyleSheet.absoluteFill, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          {head}
          {tabs}
          {content}
        </Glass>
      )}
    </Modal>
  );
}

function Body({ tab, server }: { tab: SettingsTab; server: SettingsServers }) {
  const t = useTheme();
  const styles = useStyles();
  const p = usePlayerSettings();
  const language = SUBTITLE_LANGUAGES.find((l) => l.code === p.subtitleLanguage) ?? SUBTITLE_LANGUAGES[0];

  if (tab === 'playback')
    return (
      <>
        <Group title="Next episode">
          <Row
            title="Play the next episode by itself"
            right={<Switch label="Play the next episode by itself" value={p.autoplayNext} onValueChange={(autoplayNext) => setPlayerSettings({ autoplayNext })} />}
          />
          <StackRow title="Countdown before it starts">
            <Segmented
              label="Countdown"
              value={String(p.countdown)}
              onChange={(v) => setPlayerSettings({ countdown: Number(v) as typeof p.countdown })}
              options={[
                { value: '0', label: 'Off' },
                { value: '5', label: '5 s' },
                { value: '10', label: '10 s' },
                { value: '15', label: '15 s' },
              ]}
            />
          </StackRow>
        </Group>
        <Group title="Watching">
          <StackRow title="Skip length" subtitle="The skip buttons, double-taps and arrow keys.">
            <Segmented
              label="Skip length"
              value={String(p.skipSeconds)}
              onChange={(v) => setPlayerSettings({ skipSeconds: Number(v) as typeof p.skipSeconds })}
              options={['5', '10', '15', '30'].map((v) => ({ value: v, label: `${v} s` }))}
            />
          </StackRow>
          <Row
            title="Skip intro button"
            subtitle="Shows in the first minutes of an episode."
            right={<Switch label="Skip intro button" value={p.skipIntro} onValueChange={(skipIntro) => setPlayerSettings({ skipIntro })} />}
          />
          <Row
            title="Remember volume and speed"
            subtitle="Between episodes and titles."
            right={<Switch label="Remember volume and speed" value={p.remember} onValueChange={(remember) => setPlayerSettings({ remember })} />}
          />
          <StackRow title="Where to start" subtitle="When you open something you started before.">
            <Segmented
              label="Where to start"
              value={p.resume}
              onChange={(resume) => setPlayerSettings({ resume })}
              options={[
                { value: 'continue', label: 'Where I left off' },
                { value: 'ask', label: 'Ask me' },
              ]}
            />
          </StackRow>
        </Group>
      </>
    );

  if (tab === 'subtitles')
    return (
      <>
        <View style={styles.preview} accessibilityLabel="Subtitle preview">
          <View style={{ paddingHorizontal: t.space.sm, paddingVertical: 2, borderRadius: t.radius.mark, backgroundColor: p.subtitleBox ? 'rgba(0,0,0,0.6)' : 'transparent', marginBottom: p.subtitleRaise ? 36 : 12 }}>
            <Txt style={{ color: INK[p.subtitleColour], fontSize: PREVIEW_SIZE[p.subtitleSize], lineHeight: PREVIEW_SIZE[p.subtitleSize] * 1.3, textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: p.subtitleBox ? 0 : 4 }}>
              ¿Quién eres?
            </Txt>
          </View>
        </View>
        <Group title="Look">
          <Menu
            items={SUBTITLE_LANGUAGES.map((l) => ({ label: l.label, selected: l.code === p.subtitleLanguage, onPress: () => setPlayerSettings({ subtitleLanguage: l.code }) }))}
            trigger={(openMenu) => <Row title="Preferred language" subtitle="Turned on by itself when a video has it." value={language.label} chevron onPress={openMenu} />}
          />
          <StackRow title="Size">
            <Segmented label="Subtitle size" value={p.subtitleSize} onChange={(subtitleSize) => setPlayerSettings({ subtitleSize })} options={SUBTITLE_SIZES.map((s) => ({ value: s, label: s }))} />
          </StackRow>
          <StackRow title="Text colour">
            <View style={{ flexDirection: 'row', gap: t.space.md }}>
              {SUBTITLE_COLOURS.map((c) => {
                const on = c === p.subtitleColour;
                return (
                  <Pressable
                    key={c}
                    onPress={() => setPlayerSettings({ subtitleColour: c })}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={INK_NAME[c]}
                    style={[styles.swatch, { backgroundColor: INK[c] }, on && { borderColor: t.c.accent, borderWidth: 3 }]}
                  />
                );
              })}
            </View>
          </StackRow>
        </Group>
        <Group>
          <Row title="Dark box behind the text" right={<Switch label="Dark box behind the text" value={p.subtitleBox} onValueChange={(subtitleBox) => setPlayerSettings({ subtitleBox })} />} />
          <Row
            title="Raise above the controls"
            subtitle="Never hidden by the control bar."
            right={<Switch label="Raise above the controls" value={p.subtitleRaise} onValueChange={(subtitleRaise) => setPlayerSettings({ subtitleRaise })} />}
          />
        </Group>
      </>
    );

  if (tab === 'picture')
    return (
      <>
        <Group title="Picture">
          <StackRow title="Picture fit" subtitle="Fit shows it all; Fill and Stretch fill the screen.">
            <Segmented
              label="Picture fit"
              value={p.fit}
              onChange={(fit) => setPlayerSettings({ fit })}
              options={[
                { value: 'fit', label: 'Fit' },
                { value: 'fill', label: 'Fill' },
                { value: 'stretch', label: 'Stretch' },
              ]}
            />
          </StackRow>
        </Group>
        <Group title="Sound" footer={server.canBoost ? undefined : 'Volume boost works when Zenith plays the video itself (the Linux app).'}>
          <StackRow title="Volume boost" subtitle="For quiet streams.">
            <Segmented
              label="Volume boost"
              value={String(p.boost)}
              onChange={(v) => setPlayerSettings({ boost: Number(v) as typeof p.boost })}
              options={['1', '1.5', '2'].map((v) => ({ value: v, label: boostLabel(Number(v)) }))}
            />
          </StackRow>
        </Group>
      </>
    );

  if (tab === 'controls')
    return (
      <>
        <Group>
          <Row
            title="Gestures"
            subtitle="Double-tap the sides to skip; in fullscreen, swipe up and down on the left for brightness, on the right for volume."
            right={<Switch label="Gestures" value={p.gestures} onValueChange={(gestures) => setPlayerSettings({ gestures })} />}
          />
          <Row
            title="Server’s own controls"
            subtitle="Shows the server’s menus instead of Zenith’s — for its qualities or its own subtitles. Its ads can come with them."
            right={<Switch label="Server’s own controls" value={server.serverControls} onValueChange={server.setServerControls} />}
          />
        </Group>
        {Platform.OS === 'web' ? (
          <Group title="Keyboard">
            {KEYS.map(([key, what]) => (
              <Row key={key} title={what} value={key} />
            ))}
          </Group>
        ) : null}
      </>
    );

  return (
    <>
      <Group title="Server" footer="If it doesn’t play, another server usually does. Zenith also switches by itself.">
        {server.servers.map((s, i) => (
          <Row
            key={s.name}
            title={s.name}
            value={s.selected ? 'Playing' : undefined}
            right={s.selected ? <Icon name="checkmark" size={t.size.icon.md} color={t.c.accent} /> : undefined}
            onPress={() => server.pickServer(i)}
          />
        ))}
      </Group>
      <Group title="Quality">
        <StackRow title="Preferred quality" subtitle="Picked on servers that offer a choice. Lower saves mobile data.">
          <Segmented
            label="Preferred quality"
            value={p.quality}
            onChange={(quality) => setPlayerSettings({ quality })}
            options={[
              { value: 'auto', label: 'Auto' },
              { value: '1080p', label: '1080p' },
              { value: '720p', label: '720p' },
              { value: '480p', label: '480p' },
            ]}
          />
        </StackRow>
      </Group>
    </>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: t.c.scrim },
    center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
    head: { flexDirection: 'row', alignItems: 'center', paddingLeft: t.space.xl, paddingRight: t.space.sm, paddingVertical: t.space.sm },
    close: { width: t.size.touch, height: t.size.touch, alignItems: 'center', justifyContent: 'center' },
    sideTabs: { width: 220, flexGrow: 0, paddingHorizontal: t.space.md },
    topTabs: { flexGrow: 0, paddingBottom: t.space.sm },
    tab: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm, minHeight: 44, paddingHorizontal: t.space.md, borderRadius: t.radius.card },
    tabOn: { backgroundColor: t.c.fillSelected },
    content: { gap: t.space.lg, padding: t.space.lg, paddingTop: t.space.xs },
    preview: { height: 110, borderRadius: t.radius.group, backgroundColor: t.c.surface1, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
    swatch: { width: 36, height: 36, borderRadius: t.radius.pill, borderWidth: 1, borderColor: t.c.outline },
  })
);
