import { Text, type TextProps } from 'react-native';
import { INTER, useTheme } from '@/ui/theme';
import { desk, type DeskType } from '@/ui/theme/desktop';

export interface TProps extends TextProps {
  s?: DeskType;
  w?: keyof typeof INTER;
  /** Ink: 1 for what matters, 2 for facts, 3 for labels; or a colour. */
  c?: 1 | 2 | 3 | (string & {});
}

/** Every word on the desktop: Inter at one of its eight sizes, numbers lined up. */
export function T({ s = 't13', w = '400', c = 1, style, ...rest }: TProps) {
  const t = useTheme();
  const color = c === 1 ? t.c.text : c === 2 ? desk.text2 : c === 3 ? desk.text3 : c;
  return <Text {...rest} style={[desk.type[s], { fontFamily: INTER[w], color, fontVariant: ['tabular-nums'] }, style]} />;
}
