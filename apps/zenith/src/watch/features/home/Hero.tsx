import { useDesktop } from '@/ui/desktop';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { openTitle, play } from '@/watch/nav';
import { backdrop, poster } from '@zenith/api/lib/format';
import type { UpNextCardData } from '@/watch/lib/home';
import type { CatalogItem, Pick } from '@zenith/api/lib/types';
import { positionLabel, positionShare } from '@zenith/api/lib/watchLink';
import { Button, Glass, Press, Skeleton, Txt, hexAlpha } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { useCardDetails } from './ContinueRail';
import { Icon, type IconName } from '@/ui/kit/Icon';

function useHeroHeight() {
  const { width } = useWindowDimensions();
  return Math.min(560, Math.round(width * 1.2));
}

/** The big poster at the top of Home: a pick (or trending) title, full-bleed, fading into the page. */
export function PickHero({ item, label, reason, inList, onAdd }: { item: CatalogItem | Pick; label: string; reason?: string; inList: boolean; onAdd: () => void }) {
  const t = useTheme();
  const desktop = useDesktop();
  const height = useHeroHeight();
  const image = backdrop(item.backdropPath, 'w1280') ?? poster(item.posterPath, 'w500');
  return (
    <Press onPress={() => openTitle(item.mediaType, item.tmdbId)} pressedFill={null} scaleTo={1} accessibilityRole={Platform.OS === 'web' ? undefined : 'button'} accessibilityLabel={`${item.title}, open`} style={{ height }}>
      {image ? <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={t.reduceMotion ? 0 : t.motion.emphasised} /> : null}
      <Fade />
      <View style={styles(t).info}>
        <Txt variant="badge" tone="accent">
          {label}
        </Txt>
        <Txt variant="display" numberOfLines={2}>
          {item.title}
        </Txt>
        <Txt variant="bodySmall" tone="secondary" numberOfLines={1}>
          {[reason ? `Because you watched ${reason}` : null, item.year, item.rating ? `★ ${item.rating}` : null].filter(Boolean).join(' · ')}
        </Txt>
        <View style={{ flexDirection: 'row', gap: t.space.sm, marginTop: t.space.md }}>
          <Button variant="play" icon="play" label="Play" onPress={() => play(item.mediaType, item.tmdbId)} style={desktop ? { alignSelf: 'flex-start', minWidth: 200 } : { flex: 1 }} />
          <ListButton inList={inList} onAdd={onAdd} />
        </View>
      </View>
    </Press>
  );
}

/** The big poster as "pick up where you stopped". */
export function ContinueHero({ card }: { card: UpNextCardData }) {
  const t = useTheme();
  const desktop = useDesktop();
  const height = useHeroHeight();
  const { title, image, code } = useCardDetails(card);
  const p = card.position;
  return (
    <Press onPress={() => openTitle(card.mediaType, card.tmdbId)} pressedFill={null} scaleTo={1} accessibilityRole={Platform.OS === 'web' ? undefined : 'button'} accessibilityLabel={`${title}, open`} style={{ height }}>
      {image ? <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" transition={t.reduceMotion ? 0 : t.motion.emphasised} /> : null}
      <Fade />
      <View style={styles(t).info}>
        <Txt variant="badge" tone="accent">
          {p ? `Continue · ${code}` : `Up next · ${code}`}
        </Txt>
        <Txt variant="display" numberOfLines={2}>
          {title}
        </Txt>
        {p ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
            <View style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: t.c.fillSelected, overflow: 'hidden' }}>
              <View style={{ height: 4, width: `${positionShare(p.seconds, p.duration) * 100}%`, backgroundColor: t.c.accent }} />
            </View>
            <Txt variant="caption" tone="secondary">
              {positionLabel(p.seconds)}
            </Txt>
          </View>
        ) : null}
        <Button
          variant="play"
          icon="play"
          label={p ? 'Resume' : 'Play'}
          onPress={() => play(card.mediaType, card.tmdbId, card.season, card.episode)}
          style={[{ marginTop: t.space.md }, desktop && { alignSelf: 'flex-start', minWidth: 200 }]}
        />
      </View>
    </Press>
  );
}

export function HeroSkeleton() {
  const t = useTheme();
  const height = useHeroHeight();
  return (
    <View style={{ height, justifyContent: 'flex-end', padding: t.space.lg, gap: t.space.sm }}>
      <Skeleton width={90} height={12} />
      <Skeleton width="70%" height={38} />
      <Skeleton width="100%" height={t.size.primaryButton} radius={t.radius.pill} style={{ marginTop: t.space.md }} />
    </View>
  );
}

function ListButton({ inList, onAdd }: { inList: boolean; onAdd: () => void }) {
  const t = useTheme();
  const icon: IconName = inList ? 'checkmark' : 'add';
  return (
    <Press onPress={onAdd} disabled={inList} pressedFill={null} accessibilityRole="button" accessibilityLabel={inList ? 'In your Library' : 'Add to your Library'}>
      <Glass radius={t.size.primaryButton / 2} raised style={{ height: t.size.primaryButton, paddingHorizontal: t.space.xl, flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
        <Icon name={icon} size={t.size.icon.md} color={t.c.text} />
        <Txt variant="label">{inList ? 'In Library' : 'Library'}</Txt>
      </Glass>
    </Press>
  );
}

function Fade() {
  const t = useTheme();
  return (
    <LinearGradient
      colors={[hexAlpha(t.c.page, 0.5), 'transparent', hexAlpha(t.c.page, 0.55), hexAlpha(t.c.page, 0.9), t.c.page]}
      locations={[0, 0.22, 0.48, 0.72, 1]}
      style={StyleSheet.absoluteFill}
    />
  );
}

const styles = (t: ReturnType<typeof useTheme>) => ({
  info: { position: 'absolute' as const, left: t.space.lg, right: t.space.lg, bottom: t.space.lg, gap: t.space.xs },
});
