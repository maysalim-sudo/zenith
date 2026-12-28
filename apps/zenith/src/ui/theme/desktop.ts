// The desktop's own greys, type sizes and corners (docs/superpowers/specs/2026-12-26-desktop-ux-design.md).
// Surfaces, text and accent come from the theme; these are the same in all six.

const t = (fontSize: number, lineHeight: number, letterSpacing = 0) => ({ fontSize, lineHeight, letterSpacing });

export const desk = {
  text2: '#A3A9AA',
  text3: '#95989B',
  line: '#FFFFFF17',
  hover: '#FFFFFF0D',
  sel: '#FFFFFF1C',
  /** A button that takes the page's own colour, under the mouse. */
  selHover: '#FFFFFF30',
  /** The main button: ink on white. */
  ink: '#0B0D0E',
  onInk: '#FFFFFF',
  onInkHover: '#E4E7E7',
  /** A key's cap on the main button, and what it says. */
  keyOnInk: '#0000001A',
  keyInk: '#4A4F51',
  /** Windows' own red for a close button. */
  close: '#C42B1C',
  danger: '#FF6A61',
  /** Behind words on a picture. */
  shade: '#000000B3',
  shadeMid: '#00000080',
  shadeLight: '#00000033',
  /** Behind the search window. */
  scrim: '#000000A6',
  /** The foot of a block, and the second line on it. */
  shadeDeep: '#000000E0',
  /** Round the picture with the lights off. */
  dark: '#000000F0',
  onArtText: '#FFFFFFCC',
  onArtLine: '#FFFFFF66',
  /** The rest of a progress line on a picture. */
  onArt: '#FFFFFF55',
  shadow: '0 16px 48px rgba(0,0,0,0.6)',
  type: {
    /** A title's own page only. */
    t44: t(44, 50, -1.4),
    t26: t(26, 31, -0.4),
    t22: t(22, 26, -0.4),
    t18: t(18, 25, -0.2),
    t16: t(16, 22, -0.2),
    t14: t(14, 20),
    t13: t(13, 18),
    t12: t(12, 17),
    t11: t(11, 15),
  },
  radius: { key: 4, poster: 6, row: 7, box: 8, menu: 10, bar: 12, dialog: 14, round: 99 },
} as const;

export type DeskType = keyof typeof desk.type;
