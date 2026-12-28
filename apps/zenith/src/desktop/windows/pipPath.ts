import type { MediaType } from '@zenith/api/lib/types';

export interface PipSpot {
  type: MediaType;
  id: number;
  season?: number;
  episode?: number;
  /** undefined: it hadn't started; the saved place counts. */
  seconds: number | undefined;
  /** The evening goes on after it. */
  tonight?: boolean;
}

/** Where the small window opens. `by`: the window it comes from, when that isn't the main one. */
export function pipPath(o: PipSpot, by = 'main'): string {
  const q = [
    ...(o.type === 'tv' ? [`season=${o.season}`, `episode=${o.episode}`] : []),
    ...(o.tonight ? ['from=tonight'] : []),
    ...(o.seconds === undefined ? [] : [`at=${Math.max(0, Math.floor(o.seconds || 0))}`]),
    'pip=1',
    ...(by === 'main' ? [] : [`by=${by}`]),
  ];
  return `/play/${o.type}/${o.id}?${q.join('&')}`;
}

/** The same video in a window of the usual size. */
export const fullPath = (path: string) => path.replace(/[?&]pip=1.*$/, '');

/** Where a video is. In its first seconds it may still be on its way to the place it was `asked` for, or to the saved one (undefined). */
export const secondsNow = (o: { time: number | undefined; asked: number | undefined }): number | undefined => (o.time !== undefined && o.time >= 5 ? o.time : o.asked);
