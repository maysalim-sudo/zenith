import { Image } from 'expo-image';
import { View } from 'react-native';
import type { Card } from '@/read/sources/merge';
import { siteOf } from '@/read/sources/sites';
import { Press, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { useSiteImage } from '../titles/useSiteImage';

const RATIO = 1.45;

// Badges sit over cover pictures, so they keep white text and a small size whatever the theme.
const ON_PICTURE = '#fff'; // raw-ok: text over a picture
const BADGE_TEXT = { fontSize: 10, lineHeight: 14 }; // raw-ok: smaller than any type token

function Pill({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  const t = useTheme();
  return (
    <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: t.radius.pill, backgroundColor: bg }}>
      <Txt variant="caption" color={fg} style={BADGE_TEXT}>
        {label}
      </Txt>
    </View>
  );
}

/** A merged search card: cover, name, and badges for its sites, languages and 18+. */
export function MergedCover({ card, width, onPress, onLongPress }: { card: Card; width: number; onPress: () => void; onLongPress: () => void }) {
  const t = useTheme();
  const site = card.cover ? siteOf(card.cover.source) : null;
  const picture = useSiteImage(card.cover?.uri ?? null, site ? site.base + '/' : '', !!site?.imagesViaApp);
  const shown = card.sites.slice(0, 2).map((s) => siteOf(s.source).short);
  const more = card.sites.length - shown.length;
  const dark = 'rgba(0,0,0,0.62)';
  const label = `${card.name}. On ${card.sites.map((s) => siteOf(s.source).name).join(', ')}. ${card.langs.map((l) => (l === 'ar' ? 'Arabic' : 'English')).join(' and ')}${card.adult ? '. 18+' : ''}`;
  return (
    <Press onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={label} accessibilityHint="Long press to choose its shelf" style={{ width, gap: t.space.xs }}>
      <View style={{ width, height: width * RATIO, borderRadius: t.radius.art, overflow: 'hidden', backgroundColor: t.c.surface2 }}>
        {picture.source ? <Image source={picture.source} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} recyclingKey={card.key} /> : null}
        <View style={{ position: 'absolute', top: 4, left: 4, right: 4, flexDirection: 'row', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', gap: 3 }}>
            {card.langs.map((l) => (
              <Pill key={l} label={l.toUpperCase()} bg={dark} fg={ON_PICTURE} />
            ))}
          </View>
          {card.adult ? <Pill label="18+" bg={t.c.destructive} fg={ON_PICTURE} /> : null}
        </View>
        <View style={{ position: 'absolute', bottom: 4, left: 4, right: 4, flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>
          {shown.map((s) => (
            <Pill key={s} label={s} bg={dark} fg={ON_PICTURE} />
          ))}
          {more > 0 ? <Pill label={`+${more}`} bg={t.c.accent} fg={t.c.onAccent} /> : null}
        </View>
      </View>
      <Txt variant="meta" numberOfLines={2}>
        {card.name}
      </Txt>
    </Press>
  );
}
