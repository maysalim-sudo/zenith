import { useRef, type ComponentRef } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import type { MenuItem } from '../menu/items';
import { openMenu } from '../menu/store';
import { Icon } from './Icon';
import type { DeskIcon } from './icons';
import { Key } from './Key';
import { T } from './T';
import { Tap } from './Tap';
import { element } from './web';

interface ButtonProps {
  label: string;
  /** Says it in words only to a screen reader; the icon stands for it. */
  iconOnly?: boolean;
  icon?: DeskIcon;
  /** main: the one thing to do here, ink on white. plain: on a surface. quiet: words only. title: a page's name. */
  kind?: 'main' | 'plain' | 'quiet' | 'title';
  /** The key that does the same. */
  keys?: string;
  /** What is picked, or a filter that's on. */
  on?: boolean;
  danger?: boolean;
  /** Opens a menu under it instead of `onPress`. */
  menu?: () => MenuItem[];
  menuWidth?: number;
  onPick?: (id: string) => void;
  /** Opens a panel of its own at this point under it (Popover.tsx). */
  panel?: (at: { x: number; y: number }) => void;
  onPress?: () => void;
  disabled?: boolean;
  /** A quiet button that stands as a heading. */
  strong?: boolean;
  /** 34 high instead of 30, and in the page's own colour: what a title's page is for. */
  tall?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, iconOnly, icon, keys, kind = 'plain', on, danger, menu, menuWidth = 200, onPick, panel, onPress, disabled, strong, tall, style }: ButtonProps) {
  const t = useTheme();
  const box = useRef<ComponentRef<typeof View>>(null);
  const ink = kind === 'main' ? desk.ink : danger ? desk.danger : kind === 'quiet' && !on && !strong ? desk.text2 : t.c.text;
  const press = () => {
    if (!menu && !panel) return onPress?.();
    const r = element(box.current)!.getBoundingClientRect();
    const at = { x: r.left, y: r.bottom + 4 };
    if (menu) openMenu(menu(), at, (id) => onPick?.(id), menuWidth);
    else panel?.(at);
  };
  const fill = kind === 'main' ? desk.onInk : kind === 'plain' ? (tall ? desk.sel : t.c.surface3) : on ? desk.sel : undefined;
  return (
    <View ref={box} style={style}>
      <Tap
        label={label}
        onPress={press}
        disabled={disabled}
        hover={kind === 'main' ? desk.onInkHover : kind === 'plain' ? (tall ? desk.selHover : t.c.surface4) : undefined}
        {...(menu || panel ? ({ 'aria-haspopup': menu ? 'menu' : 'dialog' } as object) : null)}
        style={[styles.button, iconOnly ? styles.square : icon ? styles.withIcon : null, tall && (iconOnly ? styles.tallSquare : styles.tall), fill ? { backgroundColor: fill } : null]}
      >
        {icon ? <Icon name={icon} size={15} color={disabled ? desk.text3 : ink} filled={icon === 'play'} /> : null}
        {iconOnly ? null : (
          <T s={kind === 'title' ? 't18' : 't13'} w={kind === 'title' || strong ? '600' : '500'} c={disabled ? desk.text3 : ink} numberOfLines={1}>
            {label}
          </T>
        )}
        {keys ? <Key onInk={kind === 'main'}>{keys}</Key> : null}
        {(menu || panel) && !iconOnly ? <Icon name="chevron-down" size={13} color={desk.text2} /> : null}
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { height: 30, borderRadius: desk.radius.row, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12 },
  withIcon: { paddingLeft: 10, paddingRight: 13 },
  square: { width: 30, paddingHorizontal: 0, justifyContent: 'center' },
  tall: { height: 34 },
  tallSquare: { height: 34, width: 34 },
});
