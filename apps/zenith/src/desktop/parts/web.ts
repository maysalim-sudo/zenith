/** What only a browser's views have (mouse events, ARIA, tabIndex); React Native Web passes them on. */
export const web = (props: Record<string, unknown>) => props as object;

/** The element behind a view. */
export const element = (view: unknown) => view as HTMLElement | null;
