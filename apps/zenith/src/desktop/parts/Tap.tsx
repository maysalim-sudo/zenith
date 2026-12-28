import type { ReactNode } from 'react';
import { Pressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { desk } from '@/ui/theme/desktop';
import { web } from './web';

export interface TapProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  selected?: boolean;
  /** The fill under the mouse (null: none). */
  hover?: string | null;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode | ((state: { hovered: boolean }) => ReactNode);
}

/** Anything to click: a fill under the mouse at once, no movement. */
export function Tap({ label, selected, hover = desk.hover, style, children, disabled, ...rest }: TapProps) {
  // React Native Web leaves Enter on a link to the browser, which only knows real ones.
  const enter = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.repeat || e.ctrlKey || e.target !== e.currentTarget || disabled) return;
    e.preventDefault();
    rest.onPress?.(e as unknown as GestureResponderEvent);
  };
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      {...(rest.accessibilityRole === 'link' ? web({ onKeyDownCapture: enter }) : null)}
      {...((rest.accessibilityRole === 'link' ? { 'aria-current': selected ? 'page' : undefined } : { 'aria-pressed': selected }) as object)}
      aria-label={label}
      disabled={disabled}
      style={(state) => [style, selected ? { backgroundColor: desk.sel } : (state as { hovered?: boolean }).hovered && hover && !disabled ? { backgroundColor: hover } : null]}
    >
      {typeof children === 'function' ? (state) => children({ hovered: !!(state as { hovered?: boolean }).hovered }) : children}
    </Pressable>
  );
}
