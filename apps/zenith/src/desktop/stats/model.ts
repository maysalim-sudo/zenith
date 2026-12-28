import { STATUS_LABEL } from '@zenith/api/lib/format';
import type { Status } from '@zenith/api/lib/types';

const NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export interface Month {
  /** 2026-03 */
  month: string;
  label: string;
  minutes: number;
}

/** The twelve months up to this one, oldest first; the server leaves out the empty ones. */
export function months(monthly: { month: string; minutes: number }[], today: string): Month[] {
  const have = new Map(monthly.map((m) => [m.month, m.minutes]));
  const [year, month] = today.split('-').map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const n = year * 12 + month - 1 - 11 + i;
    const key = `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
    return { month: key, label: NAMES[n % 12], minutes: have.get(key) ?? 0 };
  });
}

/** "2026" when they're all in one year, else from which month to which. */
export function monthsTitle(list: Month[]): string {
  const [a, b] = [list[0], list[list.length - 1]];
  const [from, to] = [a.month.slice(0, 4), b.month.slice(0, 4)];
  return `Hours each month, ${from === to ? from : `${a.label} ${from} to ${b.label} ${to}`}`;
}

/** The hours marked at the side, from 0: the smallest round step that needs at most five. */
export function axis(maxMinutes: number): number[] {
  const hours = maxMinutes / 60;
  for (let ten = 1; ; ten *= 10) {
    for (const n of [1, 2, 5]) {
      const step = n * ten;
      const marks = Math.max(1, Math.ceil(hours / step));
      if (marks <= 5) return Array.from({ length: marks + 1 }, (_, i) => i * step);
    }
  }
}

/** The library by status, the most first. */
export function ranked(statuses: Partial<Record<Status, number>>): { name: string; count: number }[] {
  return (Object.keys(STATUS_LABEL) as Status[])
    .map((s) => ({ name: STATUS_LABEL[s], count: statuses[s] ?? 0 }))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);
}
