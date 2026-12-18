// Each page's real shape (height ÷ width), remembered once its picture has loaded. The reader drops
// pages far from view and rebuilds them as you scroll; a rebuilt page that forgot its height would
// come back at a guessed size and shift everything below it.

const PLACEHOLDER_RATIO = 1.4;
const MAX = 2000;
const ratios = new Map<string, number>();

export function rememberRatio(uri: string, ratio: number) {
  if (!Number.isFinite(ratio) || ratio <= 0) return;
  ratios.set(uri, ratio);
  if (ratios.size > MAX) ratios.delete(ratios.keys().next().value!);
}

export const ratioOf = (uri: string): number | undefined => ratios.get(uri);

/** The page's height: the screen's in page-by-page mode, else its real shape, else a guess. */
export function pageHeight(uri: string, width: number, fixedHeight?: number): number {
  return fixedHeight ?? width * (ratios.get(uri) ?? PLACEHOLDER_RATIO);
}
