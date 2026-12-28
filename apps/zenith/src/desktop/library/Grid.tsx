import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { poster } from '@zenith/api/lib/format';
import type { LibraryItem, UpNextEntry } from '@zenith/api/lib/types';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { Icon } from '../parts/Icon';
import type { DeskIcon } from '../parts/icons';
import { useOnArt } from '../parts/onArt';
import { T } from '../parts/T';
import { Tick } from '../parts/Tick';
import { web } from '../parts/web';
import { canPlan } from '../tonight/model';
import { canMark } from './bulk';
import { cardLine, isNew, seenPart } from './view';

/** What a title on a shelf can be asked to do. The same object as long as the shelf is there. */
export interface TitleHandlers {
  click: (key: string, e: MouseEvent) => void;
  menu: (key: string, at: { x: number; y: number }) => void;
  play: (key: string) => void;
  watched: (key: string) => void;
  tonight: (key: string) => void;
}

export interface TitleProps {
  id: string;
  item: LibraryItem;
  entry: UpNextEntry | undefined;
  picked: boolean;
  on: TitleHandlers;
}

/** Under the poster: the title and one line. */
export const CARD_WORDS = 48;
const ROW_GAP = 23;
export const gridRow = (posterWidth: number) => Math.round(posterWidth * 1.5) + CARD_WORDS + ROW_GAP;

/** Says the title, what it's about, and whether it's picked, to a screen reader. */
export const optionProps = ({ id, picked, on }: { id: string; picked: boolean; on: Pick<TitleHandlers, 'click' | 'menu'> }, label: string) =>
  web({
    id: `title-${id}`,
    role: 'option',
    'aria-selected': picked,
    'aria-label': label,
    onClick: (e: MouseEvent) => on.click(id, e),
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      on.menu(id, { x: e.clientX, y: e.clientY });
    },
  });

/** A round or bare button on a picture; the click isn't also a click on the picture. */
function OnArt({ label, onPress, style, children }: { label: string; onPress: (e: MouseEvent) => void; style: object; children: React.ReactNode }) {
  return (
    <View
      style={[styles.press, style]}
      {...web({
        role: 'button',
        'aria-label': label,
        onClick: (e: MouseEvent) => {
          e.stopPropagation();
          onPress(e);
        },
        onDoubleClick: (e: MouseEvent) => e.stopPropagation(),
      })}
    >
      {children}
    </View>
  );
}

interface CardProps {
  id: string;
  name: string;
  line: string;
  picked: boolean;
  on: Pick<TitleHandlers, 'click' | 'menu'>;
  width: number;
  picture: { uri: string } | null;
  /** How much of it is behind you, 0 to 1. */
  part: number | null;
  badge: string | null;
  /** The round button in the middle: what the title is for. */
  start: { label: string; icon: DeskIcon; onPress: () => void };
  tick: { label: string; onPress: () => void } | null;
  plan?: () => void;
}

/** A poster or a cover. Under the mouse: its buttons, all of them also in the right-click menu. */
export function Card({ id, name, line, picked, on, width, picture, part, badge, start, tick, plan }: CardProps) {
  const t = useTheme();
  const [hovered, setHovered] = useState(false);
  const [lost, setLost] = useState<string | null>(null);
  const height = Math.round(width * 1.5);
  const onArt = useOnArt();
  return (
    <View style={[styles.card, { width, height: height + CARD_WORDS }]} {...optionProps({ id, picked, on }, badge ? `${name}, ${line}, ${badge}` : `${name}, ${line}`)} {...web({ onMouseEnter: () => setHovered(true), onMouseLeave: () => setHovered(false) })}>
      <View style={[styles.art, { height, backgroundColor: t.c.surface2 }]}>
        {picture && lost !== picture.uri ? (
          <Image source={picture} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={id} pointerEvents="none" onError={() => setLost(picture.uri)} />
        ) : (
          <T w="600" c={2} style={styles.noArt} numberOfLines={5}>
            {name}
          </T>
        )}
        {hovered ? (
          <>
            <LinearGradient colors={[desk.shadeLight, desk.shade]} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <OnArt label={start.label} onPress={start.onPress} style={[styles.play, start.icon === 'play' && styles.nudge, { left: width / 2 - 20, top: height / 2 - 20 }]}>
              <Icon name={start.icon} color={desk.ink} filled={start.icon === 'play'} />
            </OnArt>
            {tick ? (
              <View style={styles.tick}>
                <Tick on={false} onArt size={20} label={tick.label} onToggle={tick.onPress} />
              </View>
            ) : null}
            {plan ? (
              <OnArt label="Add to Tonight" onPress={plan} style={[styles.plan, onArt]}>
                <Icon name="plus" size={18} color={t.c.text} weight={2} />
              </OnArt>
            ) : null}
            <OnArt label="More" onPress={(e) => on.menu(id, { x: e.clientX, y: e.clientY })} style={[styles.more, onArt]}>
              <Icon name="ellipsis" size={18} color={t.c.text} weight={2} />
            </OnArt>
          </>
        ) : part !== null ? (
          <>
            <LinearGradient colors={['transparent', desk.shade]} style={styles.foot} pointerEvents="none" />
            <View style={styles.bar}>
              <View style={[styles.done, { width: `${part * 100}%`, backgroundColor: t.c.accent }]} />
            </View>
          </>
        ) : null}
        {badge ? (
          <View style={[styles.badge, { backgroundColor: t.c.accent }]}>
            <T s="t11" w="600" c={t.c.onAccent}>
              {badge}
            </T>
          </View>
        ) : null}
      </View>
      {picked ? <View pointerEvents="none" style={[styles.ring, { height: height + 8, borderColor: t.c.accent }]} /> : null}
      <T w="500" numberOfLines={1} style={styles.title}>
        {name}
      </T>
      <T s="t12" c={2} numberOfLines={1}>
        {line}
      </T>
    </View>
  );
}

/** A film or a show on a shelf. */
export const PosterCard = memo(function PosterCard({ id, item, entry, picked, on, width }: TitleProps & { width: number }) {
  const uri = poster(item.posterPath, width > 170 ? 'w500' : 'w342');
  return (
    <Card
      id={id}
      name={item.showName}
      line={cardLine(item, entry)}
      picked={picked}
      on={on}
      width={width}
      picture={uri ? { uri } : null}
      part={seenPart(item)}
      badge={isNew(entry) ? 'New' : null}
      start={{ label: `Play ${item.showName}`, icon: 'play', onPress: () => on.play(id) }}
      tick={canMark(item) ? { label: 'Mark watched', onPress: () => on.watched(id) } : null}
      plan={canPlan(item) ? () => on.tonight(id) : undefined}
    />
  );
});

const styles = StyleSheet.create({
  card: { ...web({ userSelect: 'none', cursor: 'default' }) },
  art: { borderRadius: desk.radius.poster, overflow: 'hidden' },
  noArt: { padding: 10, textAlign: 'center', marginTop: 24 },
  press: { alignItems: 'center', justifyContent: 'center', ...web({ cursor: 'pointer' }) },
  play: { position: 'absolute', width: 40, height: 40, borderRadius: desk.radius.round, backgroundColor: desk.onInk },
  // The triangle looks centred a little to the right.
  nudge: { paddingLeft: 2 },
  tick: { position: 'absolute', right: 3, top: 5 },
  plan: { position: 'absolute', left: 6, bottom: 6, width: 28, height: 28, borderRadius: desk.radius.row },
  more: { position: 'absolute', right: 6, bottom: 6, width: 28, height: 28, borderRadius: desk.radius.row },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 40 },
  bar: { position: 'absolute', left: 6, right: 6, bottom: 6, height: 3, borderRadius: 2, backgroundColor: desk.onArt, overflow: 'hidden' },
  done: { height: 3, borderRadius: 2 },
  badge: { position: 'absolute', left: 6, top: 6, height: 20, paddingHorizontal: 7, borderRadius: 5, justifyContent: 'center' },
  ring: { position: 'absolute', left: -4, right: -4, top: -4, borderRadius: 9, borderWidth: 2 },
  title: { marginTop: 8, marginBottom: 1 },
});
