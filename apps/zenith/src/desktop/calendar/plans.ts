import type { LibraryItem, MediaType, UpNextEntry } from '@zenith/api/lib/types';
import { canPlan, drop, toItem, type TonightItem } from '../tonight/model.ts';

// What you mean to watch on which day. Only the title is saved: which episode it is follows from
// where you are, so a plan stays right when you watch ahead. Today's plan is Tonight's own list.
// Pure, so tests run it.

export interface Planned {
  mediaType: MediaType;
  tmdbId: number;
  /** A film seen before it was planned. */
  again?: true;
}
/** By day ('YYYY-MM-DD'), each in the order it was put there. */
export type Plans = Record<string, Planned[]>;

export interface State {
  plans: Plans;
  tonight: TonightItem[];
}

/** What is known of your titles. */
export interface Mine {
  items: Map<string, LibraryItem>;
  entries: Map<number, UpNextEntry>;
}

/** A plan's place: its day, and which one on it. */
export interface Place {
  day: string;
  at: number;
}

const idsOf = (list: TonightItem[]) => new Set(list.map((i) => i.id));

/** The first thing to watch of this title that isn't taken yet; null when there's none. */
export function nextFree(what: Planned, mine: Mine, taken: Set<string>): TonightItem | null {
  const item = mine.items.get(`${what.mediaType}:${what.tmdbId}`);
  if (!item || !canPlan(item)) return null;
  if (item.mediaType === 'movie') {
    const film = toItem(item, undefined);
    return taken.has(film.id) || (item.isWatched && !what.again) ? null : film;
  }
  const entry = mine.entries.get(item.tmdbId);
  let ep = toItem(item, entry);
  // Without its entry how many are left isn't known; past the ones already taken it stops.
  const left = entry ? entry.remaining : taken.size + 1;
  const seasonEnd = entry?.seasonEpisodeCount || Infinity;
  for (let n = 0, first = ep.season; n < left; n++) {
    if (!taken.has(ep.id)) return ep;
    const over = ep.season === first && ep.episode! >= seasonEnd;
    ep = toItem(item, { next: { season: ep.season! + (over ? 1 : 0), episode: over ? 1 : ep.episode! + 1, aired: true } } as UpNextEntry);
  }
  return null;
}

export interface PlanRow {
  place: Place;
  what: Planned;
  item: TonightItem;
}

/** What stands on the days after today; a show goes on from day to day. */
export function resolve(plans: Plans, tonight: TonightItem[], mine: Mine, today: string): Map<string, PlanRow[]> {
  const taken = idsOf(tonight);
  const out = new Map<string, PlanRow[]>();
  for (const day of Object.keys(plans).sort()) {
    if (day <= today) continue;
    const rows = plans[day].flatMap((what, at): PlanRow[] => {
      const item = nextFree(what, mine, taken);
      if (!item) return [];
      taken.add(item.id);
      return [{ place: { day, at }, what, item }];
    });
    if (rows.length) out.set(day, rows);
  }
  return out;
}

const withDay = (plans: Plans, day: string, list: Planned[]): Plans => {
  const { [day]: _, ...rest } = plans;
  return list.length ? { ...rest, [day]: list } : rest;
};

export function takeOff({ plans, tonight }: State, today: string, { day, at }: Place): State {
  if (day === today) return { plans, tonight: tonight.filter((_, i) => i !== at) };
  return { plans: withDay(plans, day, (plans[day] ?? []).filter((_, i) => i !== at)), tonight };
}

const count = (s: State, mine: Mine, today: string) => s.tonight.length + [...resolve(s.plans, s.tonight, mine, today).values()].flat().length;

/** Puts a title on a day, from another day or as a new plan. 'same': it's there already; 'none': nothing left to watch. */
export function move(state: State, mine: Mine, today: string, what: Planned, from: Place | null, to: string): State | 'same' | 'none' {
  if (to < today || from?.day === to) return 'same';
  let base = from ? takeOff(state, today, from) : state;
  if (what.mediaType === 'movie' && !from) {
    const film = (p: Planned) => p.mediaType === 'movie' && p.tmdbId === what.tmdbId;
    if (to === today ? state.tonight.some(film) : state.plans[to]?.some(film)) return 'same';
    base = {
      plans: Object.keys(state.plans).reduce((p, d) => (p[d].some(film) ? withDay(p, d, p[d].filter((x) => !film(x))) : p), state.plans),
      tonight: drop(state.tonight, `movie:${what.tmdbId}`),
    };
  }
  let next: State;
  if (to === today) {
    const item = nextFree(what, mine, idsOf(base.tonight));
    if (!item) return 'none';
    next = { ...base, tonight: [...base.tonight, item] };
  } else next = { ...base, plans: withDay(base.plans, to, [...(base.plans[to] ?? []), what]) };
  // It must not push another one of the same show off its end.
  return count(next, mine, today) > count(base, mine, today) ? next : 'none';
}

/** Days that have come: what was planned goes into Tonight. Null when there's nothing to move. */
export function due({ plans, tonight }: State, mine: Mine, today: string): State | null {
  const days = Object.keys(plans).filter((d) => d <= today).sort();
  if (!days.length) return null;
  const list = [...tonight];
  for (const what of days.flatMap((d) => plans[d])) {
    const item = nextFree(what, mine, idsOf(list));
    if (item) list.push(item);
  }
  return { plans: Object.fromEntries(Object.entries(plans).filter(([d]) => d > today)), tonight: list };
}

const isPlanned = (v: unknown): v is Planned => {
  const p = v as Planned | null;
  return !!p && (p.mediaType === 'tv' || p.mediaType === 'movie') && Number.isFinite(p.tmdbId);
};

/** The saved plans; what can't be read is left out. */
export function readPlans(saved: string | null): Plans {
  try {
    const raw: unknown = JSON.parse(saved ?? '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    return Object.fromEntries(
      Object.entries(raw)
        .filter(([day, list]) => /^\d{4}-\d\d-\d\d$/.test(day) && Array.isArray(list))
        .map(([day, list]): [string, Planned[]] => [day, (list as unknown[]).filter(isPlanned)])
        .filter(([, list]) => list.length > 0)
    );
  } catch {
    return {};
  }
}
