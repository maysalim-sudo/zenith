/** From this window width on, a browser gets the desktop layout. */
export const DESKTOP_MIN = 900;

/** The desktop app is always laid out as one, however narrow its window; a browser needs the room. */
export function isDesktopLayout(o: { web: boolean; app: boolean; width: number }): boolean {
  return o.web && (o.app || o.width >= DESKTOP_MIN);
}
