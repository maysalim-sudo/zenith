import { parseDay } from '@zenith/api/lib/format';

export const say = (day: string, options: Intl.DateTimeFormatOptions) => parseDay(day).toLocaleDateString(undefined, options);
export const inFull = (day: string) => say(day, { weekday: 'long', day: 'numeric', month: 'long' });
