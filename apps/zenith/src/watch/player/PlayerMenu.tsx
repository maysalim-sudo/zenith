import React, { useRef } from 'react';
import Animated, { FadeIn, FadeInLeft, FadeInRight, ZoomIn } from 'react-native-reanimated';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass } from '@/ui/kit/Glass';
import { Icon, type IconName } from '@/ui/kit/Icon';
import { Press } from '@/ui/kit/Press';
import { Segmented } from '@/ui/kit/Segmented';
import { Txt } from '@/ui/kit/Text';
import { ease, makeStyles, useTheme } from '@/ui/theme';
import { SUBTITLE_SIZES, type SubtitleSize } from '@/watch/store/settingsModel';
import { boostLabel, rateLabel, SLEEP_LABEL, type MenuKey, type SleepMode } from './controls';

// The gear menu: one glass box with the player's choices, each row opening its page in the same
// box (back arrow to return), and "All settings" at the bottom. Above the gear on a wide screen;
// a bottom sheet on a narrow one.

export type MenuPage = 'root' | MenuKey;

/** At this width and up the menu sits above the gear, and All settings is a window. */
export const WIDE = 700;

export interface MenuData {
  rows: { key: MenuKey; value: string }[];
  servers: { name: string; selected: boolean }[];
  tracks: { label: string; language?: string; selected: boolean }[];
  subtitlesOff: boolean;
  qualities: string[];
  quality: string;
  speeds: number[];
  rate: number;
  fit: 'fit' | 'fill' | 'stretch';
  boost: 1 | 1.5 | 2;
  sleep: SleepMode;
  subtitleSize: SubtitleSize;
  /** Subtitle timing for this video, seconds. */
  delay: number;
}

export interface MenuActions {
  pickServer(index: number): void;
  pickTrack(index: number): void;
  pickQuality(quality: string): void;
  pickSpeed(rate: number): void;
  setFit(fit: MenuData['fit']): void;
  setBoost(gain: MenuData['boost']): void;
  setSleep(mode: SleepMode): void;
  setSubtitleSize(size: SubtitleSize): void;
  setDelay(seconds: number): void;
  openFile(): void;
  openSettings(): void;
}

const TITLES: Record<MenuKey, string> = {
  subtitles: 'Subtitles',
  speed: 'Speed',
  quality: 'Quality',
  fit: 'Picture',
  boost: 'Volume boost',
  sleep: 'Sleep timer',
  server: 'Server',
};
const ICONS: Record<MenuKey, IconName> = {
  subtitles: 'logo-closed-captioning' as IconName,
  speed: 'speedometer-outline' as IconName,
  quality: 'tv-outline' as IconName,
  fit: 'scan-outline' as IconName,
  boost: 'volume-high-outline' as IconName,
  sleep: 'moon-outline' as IconName,
  server: 'server-outline' as IconName,
};

export default function PlayerMenu({
  open,
  page,
  onPage,
  onClose,
  data,
  actions,
  room,
}: {
  open: boolean;
  page: MenuPage;
  onPage: (page: MenuPage) => void;
  onClose: () => void;
  data: MenuData;
  actions: MenuActions;
  /** How high the picture is, when it's smaller than the window. */
  room?: number;
}) {
  const t = useTheme();
  const styles = useStyles();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width >= WIDE;
  // A page slides in from the side it comes from: forward from the right, back from the left.
  const last = useRef<MenuPage>(page);
  const entering = last.current === page ? FadeIn.duration(160) : (page === 'root' ? FadeInLeft : FadeInRight).duration(220).easing(ease.out);
  last.current = page;
  if (!open) return null;

  const body = (
    <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingVertical: t.space.xs }} bounces={false}>
      <Animated.View key={page} entering={entering}>
        {page === 'root' ? <Root data={data} onPage={onPage} onSettings={actions.openSettings} /> : <Page page={page} data={data} actions={actions} onBack={() => onPage('root')} />}
      </Animated.View>
    </ScrollView>
  );

  if (wide) {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close the menu" />
        <Glass raised style={[styles.box, { maxHeight: Math.max(240, room ? room - 92 : height - 160) }]}>
          {body}
        </Glass>
      </View>
    );
  }
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close the menu" />
      <Glass raised radius={t.radius.sheet} style={[styles.sheet, { maxHeight: height * 0.75, paddingBottom: insets.bottom + t.space.sm }]}>
        <View style={styles.handle} />
        {body}
      </Glass>
    </Modal>
  );
}

function Root({ data, onPage, onSettings }: { data: MenuData; onPage: (p: MenuPage) => void; onSettings: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <View>
      {data.rows.map((r) => (
        <Line key={r.key} icon={ICONS[r.key]} title={TITLES[r.key]} value={r.value} chevron onPress={() => onPage(r.key)} />
      ))}
      <View style={styles.divider} />
      <Press onPress={onSettings} scaleTo={0.99} accessibilityRole="button" accessibilityLabel="All settings">
        <View style={styles.line}>
          <Icon name={'settings-outline' as IconName} size={t.size.icon.md} color={t.c.accent} />
          <Txt variant="label" tone="accent" style={{ flex: 1 }}>
            All settings
          </Txt>
          <Icon name="chevron-forward" size={t.size.icon.sm} color={t.c.accent} />
        </View>
      </Press>
    </View>
  );
}

function Page({ page, data, actions, onBack }: { page: MenuKey; data: MenuData; actions: MenuActions; onBack: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  // The check pops in on what you just picked.
  const pick = (selected: boolean) =>
    selected ? (
      <Animated.View entering={ZoomIn.springify().damping(14).stiffness(260)}>
        <Icon name="checkmark" size={t.size.icon.md} color={t.c.accent} />
      </Animated.View>
    ) : null;
  return (
    <View>
      <View style={styles.pageHead}>
        <Pressable onPress={onBack} hitSlop={8} style={styles.back} accessibilityRole="button" accessibilityLabel="Back to the menu">
          <Icon name="chevron-back" size={t.size.icon.md} color={t.c.text} />
        </Pressable>
        <Txt variant="rowTitle" accessibilityRole="header">
          {TITLES[page]}
        </Txt>
      </View>

      {page === 'subtitles' && (
        <>
          <Line title="Off" selected={data.subtitlesOff} right={pick(data.subtitlesOff)} onPress={() => actions.pickTrack(-1)} />
          {data.tracks.map((tr, i) => (
            <Line key={`${i}-${tr.label}`} title={tr.label} tag={tr.language} selected={tr.selected} right={pick(tr.selected)} onPress={() => actions.pickTrack(i)} />
          ))}
          <Line icon={'document-text-outline' as IconName} title="Open a file…" subtitle=".srt or .vtt from this device" onPress={actions.openFile} />
          <View style={styles.divider} />
          <View style={styles.block}>
            <Txt variant="label">Size</Txt>
            <Segmented label="Subtitle size" value={data.subtitleSize} onChange={actions.setSubtitleSize} options={SUBTITLE_SIZES.map((s) => ({ value: s, label: s }))} />
          </View>
          <View style={styles.block}>
            <Txt variant="label">Timing</Txt>
            <View style={styles.timing}>
              <Step label="−0.5 s" a11y="Subtitles earlier" disabled={data.delay <= -10} onPress={() => actions.setDelay(data.delay - 0.5)} />
              <Txt variant="bodySmall" tone="secondary" center style={{ flex: 1 }}>
                {data.delay === 0 ? 'On time' : `${data.delay > 0 ? '+' : ''}${data.delay} s`}
              </Txt>
              <Step label="+0.5 s" a11y="Subtitles later" disabled={data.delay >= 10} onPress={() => actions.setDelay(data.delay + 0.5)} />
            </View>
          </View>
        </>
      )}

      {page === 'speed' &&
        data.speeds.map((s) => <Line key={s} title={rateLabel(s)} selected={s === data.rate} right={pick(s === data.rate)} onPress={() => actions.pickSpeed(s)} />)}

      {page === 'quality' && (
        <>
          <Txt variant="caption" tone="secondary" style={styles.hint}>
            What this server offers. Auto changes with your connection.
          </Txt>
          <Line title="Auto" selected={data.quality === 'auto'} right={pick(data.quality === 'auto')} onPress={() => actions.pickQuality('auto')} />
          {data.qualities.map((q) => (
            <Line key={q} title={q} tag={Number.parseInt(q, 10) >= 720 ? 'HD' : undefined} selected={data.quality === q} right={pick(data.quality === q)} onPress={() => actions.pickQuality(q)} />
          ))}
        </>
      )}

      {page === 'fit' &&
        (
          [
            ['fit', 'Fit', 'The whole picture, black bars if needed'],
            ['fill', 'Fill', 'Fills the screen, edges cut off'],
            ['stretch', 'Stretch', 'Fills the screen, picture stretched'],
          ] as const
        ).map(([v, title, sub]) => <Line key={v} title={title} subtitle={sub} selected={data.fit === v} right={pick(data.fit === v)} onPress={() => actions.setFit(v)} />)}

      {page === 'boost' && (
        <>
          <Txt variant="caption" tone="secondary" style={styles.hint}>
            For quiet streams. Very loud sound can crackle.
          </Txt>
          {([1, 1.5, 2] as const).map((g) => (
            <Line key={g} title={boostLabel(g)} selected={data.boost === g} right={pick(data.boost === g)} onPress={() => actions.setBoost(g)} />
          ))}
        </>
      )}

      {page === 'sleep' &&
        (['off', 'episode', '30', '60'] as const).map((m) => (
          <Line key={m} title={m === '30' || m === '60' ? `In ${m} minutes` : SLEEP_LABEL[m]} selected={data.sleep === m} right={pick(data.sleep === m)} onPress={() => actions.setSleep(m)} />
        ))}

      {page === 'server' && (
        <>
          <Txt variant="caption" tone="secondary" style={styles.hint}>
            If it doesn’t play, another server usually does. Zenith also switches by itself.
          </Txt>
          {data.servers.map((s, i) => (
            <Line key={s.name} title={s.name} tag={s.selected ? 'Playing' : undefined} selected={s.selected} right={pick(s.selected)} onPress={() => actions.pickServer(i)} />
          ))}
        </>
      )}
    </View>
  );
}

/** One row of the menu: 48 tall, title (and a detail line), value, tag, check or chevron. */
function Line({
  title,
  subtitle,
  value,
  tag,
  icon,
  right,
  chevron,
  selected,
  onPress,
}: {
  title: string;
  subtitle?: string;
  value?: string;
  tag?: string;
  icon?: IconName;
  right?: React.ReactNode;
  chevron?: boolean;
  selected?: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  const styles = useStyles();
  return (
    <Press onPress={onPress} scaleTo={0.99} accessibilityRole="button" accessibilityLabel={value ? `${title}, ${value}` : title} accessibilityState={{ selected: !!selected }}>
      <View style={styles.line}>
        {icon ? <Icon name={icon} size={t.size.icon.md} color={t.c.textSecondary} /> : null}
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="label" tone={selected ? 'accent' : 'primary'} numberOfLines={1}>
            {title}
          </Txt>
          {subtitle ? (
            <Txt variant="caption" tone="secondary">
              {subtitle}
            </Txt>
          ) : null}
        </View>
        {tag ? (
          <View style={styles.tag}>
            <Txt variant="badge" tone="secondary">
              {tag}
            </Txt>
          </View>
        ) : null}
        {value ? (
          <Txt variant="bodySmall" tone="secondary" numberOfLines={1} style={{ maxWidth: 140 }}>
            {value}
          </Txt>
        ) : null}
        {right}
        {chevron ? <Icon name="chevron-forward" size={t.size.icon.sm} color={t.c.textTertiary} /> : null}
      </View>
    </Press>
  );
}

function Step({ label, a11y, onPress, disabled }: { label: string; a11y: string; onPress: () => void; disabled?: boolean }) {
  const styles = useStyles();
  return (
    <Press onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={a11y}>
      <View style={[styles.step, disabled && { opacity: 0.38 }]}>
        <Txt variant="meta">{label}</Txt>
      </View>
    </Press>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    box: { position: 'absolute', right: t.space.lg, bottom: 76, width: 340 },
    backdrop: { flex: 1, backgroundColor: t.c.scrim },
    sheet: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingTop: t.space.sm },
    handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: t.radius.mark, backgroundColor: t.c.fillControl, marginBottom: t.space.xs },
    line: { flexDirection: 'row', alignItems: 'center', gap: t.space.md, minHeight: t.size.touch, paddingHorizontal: t.space.lg, paddingVertical: t.space.sm },
    divider: { height: t.size.hairline, backgroundColor: t.c.outline, marginVertical: t.space.xs },
    pageHead: { flexDirection: 'row', alignItems: 'center', gap: t.space.xs, paddingHorizontal: t.space.sm, paddingBottom: t.space.xs },
    back: { width: t.size.touch, height: t.size.touch, alignItems: 'center', justifyContent: 'center' },
    hint: { paddingHorizontal: t.space.lg, paddingBottom: t.space.sm },
    tag: { paddingHorizontal: t.space.sm, paddingVertical: 2, borderRadius: t.radius.mark, backgroundColor: t.c.fillControl },
    block: { paddingHorizontal: t.space.lg, paddingVertical: t.space.sm, gap: t.space.sm },
    timing: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    step: { minWidth: 72, height: 40, borderRadius: t.radius.control, alignItems: 'center', justifyContent: 'center', backgroundColor: t.c.fillControl, paddingHorizontal: t.space.md },
  })
);
