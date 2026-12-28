// Which pages the reader shows together, and where they are. Pure, so tests run it.

/** The usual shape of a page (height ÷ width), until the picture says otherwise. */
export const USUAL = 1.4;
const isWide = (ratio: number | undefined) => ratio !== undefined && ratio < 1;

/** The pages shown together, in reading order. A wide picture fills both places, and so does the first page. */
export function spreads(ratios: (number | undefined)[], two: boolean): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < ratios.length; i++) {
    const alone = !two || i === 0 || isWide(ratios[i]) || i + 1 === ratios.length || isWide(ratios[i + 1]);
    out.push(alone ? [i] : [i, ++i]);
  }
  return out;
}

/** Where a page is among them; one past the end is on the last. */
export function spreadOf(list: number[][], page: number): number {
  const at = list.findIndex((s) => s.includes(page));
  return at < 0 ? Math.max(0, list.length - 1) : at;
}

/** Whether an arrow goes on (1) or back (-1). */
export const turn = (key: 'left' | 'right', direction: 'rtl' | 'ltr'): 1 | -1 => ((key === 'left') === (direction === 'rtl') ? 1 : -1);

/** Where each page of a strip starts, and at the end how long the strip is. */
export function offsets(ratios: (number | undefined)[], width: number): number[] {
  const out = [0];
  for (const r of ratios) out.push(out[out.length - 1] + Math.round(width * (r ?? USUAL)));
  return out;
}

/** The page a strip is at: the one a third down the window, or the last once its end is on screen. */
export function pageAt(at: number[], y: number, height: number): number {
  const last = Math.max(0, at.length - 2);
  if (y + height >= at[at.length - 1]) return last;
  const line = y + height / 3;
  const i = at.findIndex((from, n) => n > 0 && from > line);
  return i < 0 ? last : i - 1;
}

/** Between two pages side by side. */
export const SEAM = 2;

/** How big the pages shown together are: as high as each other, as big as the room allows. */
export function fit(ratios: (number | undefined)[], width: number, height: number): { width: number; height: number }[] {
  const across = ratios.reduce<number>((sum, r) => sum + 1 / (r ?? USUAL), 0);
  const h = Math.min(height, (width - SEAM * (ratios.length - 1)) / across);
  return ratios.map((r) => ({ width: Math.round(h / (r ?? USUAL)), height: Math.round(h) }));
}

/** Where a strip has to stand to show the same thing after its pages' lengths changed. */
export function held(before: number[], after: number[], y: number): number {
  const i = before.findIndex((from, n) => n < before.length - 1 && y >= from && y < before[n + 1]);
  if (i < 0) return y;
  const through = (y - before[i]) / (before[i + 1] - before[i]);
  return Math.round(after[i] + through * (after[i + 1] - after[i]));
}

export function shownLabel(pages: number[], total: number): string {
  return pages.length > 1 ? `Pages ${pages[0] + 1} and ${pages[1] + 1} of ${total}` : `Page ${(pages[0] ?? 0) + 1} of ${total}`;
}
