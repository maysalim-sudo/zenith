import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LibraryItem, UpNextEntry } from '@zenith/api/lib/types';
import { comingUp, evenings, undated } from '../src/desktop/calendar/coming.ts';
import { due, move, readPlans, resolve, takeOff, type Mine, type Plans, type State } from '../src/desktop/calendar/plans.ts';
import type { DayRow } from '../src/desktop/calendar/weeks.ts';
import type { TonightItem } from '../src/desktop/tonight/model.ts';
import { onStored } from '../src/desktop/windows/stored.ts';

const MON = '2027-01-11';
const [TUE, WED, THU] = ['2027-01-12', '2027-01-13', '2027-01-14'];
const show = (tmdbId: number, showName: string, more: Partial<LibraryItem> = {}): LibraryItem => ({ tmdbId, mediaType: 'tv', showName, posterPath: null, status: 'watching', runtime: 55, progress: { season: 6, episode: 2 }, ...more });
const film = (tmdbId: number, showName: string, more: Partial<LibraryItem> = {}): LibraryItem => ({ tmdbId, mediaType: 'movie', showName, posterPath: null, status: 'plan_to_watch', runtime: 106, year: 2023, progress: { season: 0, episode: 0 }, ...more });
const entry = (item: LibraryItem, more: Partial<UpNextEntry> = {}): UpNextEntry => ({ show: item, status: item.status, progress: item.progress, next: { season: 6, episode: 3, name: 'Gold', runtime: 58, aired: true }, nextToAir: null, remaining: 4, totalEpisodes: 36, seasonEpisodeCount: 6, ...more });
const peaky = show(1, 'Peaky Blinders');
const past = film(9, 'Past Lives');
const know = (items: LibraryItem[], entries: UpNextEntry[] = []): Mine => ({ items: new Map(items.map((i) => [`${i.mediaType}:${i.tmdbId}`, i])), entries: new Map(entries.map((e) => [e.show.tmdbId, e])) });
const mine = know([peaky, past], [entry(peaky)]);
const empty: State = { plans: {}, tonight: [] };
const PEAKY = { mediaType: 'tv', tmdbId: 1 } as const;
const PAST = { mediaType: 'movie', tmdbId: 9 } as const;
const plan = (s: State, to: string, what: typeof PEAKY | typeof PAST = PEAKY, know = mine) => move(s, know, MON, what, null, to) as State;
const lines = (s: State, know = mine) => Object.fromEntries([...resolve(s.plans, s.tonight, know, MON)].map(([d, rows]) => [d, rows.map((r) => r.item.line)]));

test('a planned show stands with its next episode', () => {
  assert.deepEqual(lines(plan(empty, THU)), { [THU]: ['S6 E3 · Gold'] });
});

test('the same show on more days goes on from day to day, whichever was planned first', () => {
  const s = plan(plan(empty, THU), TUE);
  assert.deepEqual(lines(s), { [TUE]: ['S6 E3 · Gold'], [THU]: ['S6 E4'] });
});

test('what is in Tonight comes before the other days', () => {
  const s = plan(plan(empty, MON), THU);
  assert.deepEqual(s.tonight.map((i) => i.id), ['tv:1:6:3']);
  assert.deepEqual(lines(s), { [THU]: ['S6 E4'] });
});

test('two on the same evening are two episodes, and a season runs into the next', () => {
  const s = [0, 1, 2, 3].reduce((x) => plan(x, TUE, PEAKY, know([peaky], [entry(peaky, { next: { season: 6, episode: 5, aired: true } })])), empty);
  assert.deepEqual(lines(s, know([peaky], [entry(peaky, { next: { season: 6, episode: 5, aired: true } })]))[TUE], ['S6 E5', 'S6 E6', 'S7 E1', 'S7 E2']);
});

test('no more than there is to watch', () => {
  const two = know([peaky], [entry(peaky, { remaining: 2 })]);
  const s = plan(plan(empty, MON, PEAKY, two), TUE, PEAKY, two);
  assert.equal(move(s, two, MON, PEAKY, null, WED), 'none');
  assert.equal(move(s, two, MON, PEAKY, null, MON), 'none');
});

test('watching ahead moves the plan on; watching all of it empties the plan', () => {
  const s = plan(empty, THU);
  const on = { ...peaky, progress: { season: 6, episode: 3 } };
  assert.deepEqual(lines(s, know([on], [entry(on, { remaining: 3, next: { season: 6, episode: 4, name: 'Sapphire', aired: true } })])), { [THU]: ['S6 E4 · Sapphire'] });
  assert.deepEqual(lines(s, know([{ ...peaky, status: 'completed' }], [])), {});
  assert.deepEqual(lines(s, know([], [])), {});
});

test('a film is planned once: on another day it moves', () => {
  const s = plan(plan(empty, TUE, PAST), THU, PAST);
  assert.deepEqual(s.plans, { [THU]: [PAST] });
  assert.equal(move(s, mine, MON, PAST, null, THU), 'same');
  const tonight = plan(s, MON, PAST);
  assert.deepEqual([tonight.plans, tonight.tonight.map((i) => i.id)], [{}, ['movie:9']]);
  assert.deepEqual(plan(tonight, WED, PAST), { plans: { [WED]: [PAST] }, tonight: [] });
});

test('a film you’ve seen since isn’t planned any more', () => {
  assert.deepEqual(lines(plan(empty, TUE, PAST), know([{ ...past, isWatched: true }])), {});
});

test('moving a plan takes it from where it was, also to and from Tonight', () => {
  const s = plan(plan(empty, TUE), WED, PAST);
  const later = move(s, mine, MON, PEAKY, { day: TUE, at: 0 }, WED) as State;
  assert.deepEqual(later.plans, { [WED]: [PAST, PEAKY] });
  const now = move(later, mine, MON, PEAKY, { day: WED, at: 1 }, MON) as State;
  assert.deepEqual([now.plans, now.tonight.map((i) => i.id)], [{ [WED]: [PAST] }, ['tv:1:6:3']]);
  assert.deepEqual(move(now, mine, MON, PEAKY, { day: MON, at: 0 }, THU), { plans: { [WED]: [PAST], [THU]: [PEAKY] }, tonight: [] });
  assert.equal(move(s, mine, MON, PEAKY, { day: TUE, at: 0 }, TUE), 'same');
});

test('nothing goes on a day that has passed', () => {
  assert.equal(move(empty, mine, MON, PEAKY, null, '2027-01-10'), 'same');
});

test('a plan is taken off, and the ones after it move up', () => {
  const s = plan(plan(empty, TUE), THU);
  assert.deepEqual(lines(takeOff(s, MON, { day: TUE, at: 0 })), { [THU]: ['S6 E3 · Gold'] });
  assert.deepEqual(takeOff(plan(empty, MON), MON, { day: MON, at: 0 }), empty);
});

test('when its day comes a plan is in Tonight, and so is one whose day was missed', () => {
  const plans: Plans = { '2027-01-09': [PAST], [MON]: [PEAKY], [THU]: [PEAKY] };
  const s = due({ plans, tonight: [] }, mine, MON)!;
  assert.deepEqual(s.tonight.map((i) => i.id), ['movie:9', 'tv:1:6:3']);
  assert.deepEqual(s.plans, { [THU]: [PEAKY] });
  assert.equal(due(s, mine, MON), null);
  // Not in the library any more, or nothing left: it just goes.
  assert.deepEqual(due({ plans: { [MON]: [PEAKY] }, tonight: [] }, know([], []), MON), empty);
});

test('what was saved is read, and what can’t be is left out', () => {
  assert.deepEqual(readPlans(JSON.stringify({ [TUE]: [PEAKY, { tmdbId: 'x' }, null], soon: [PEAKY], [WED]: 3, [THU]: [] })), { [TUE]: [PEAKY] });
  for (const bad of [null, 'x', '[]', '3', 'null']) assert.deepEqual(readPlans(bad), {});
  assert.equal(onStored('zenith-desktop:plans:guest'), 'plans');
});

const row = (tmdbId: number, title: string, more: Partial<DayRow> = {}): DayRow => ({ key: `tv:${tmdbId}:2`, mediaType: 'tv', tmdbId, title, posterPath: null, line: 'S2 E1', mark: null, name: '', watched: false, ...more });
test('coming up: each title once, on its next day, with what makes that day special', () => {
  const byDay = new Map([
    ['2027-01-09', [row(5, 'One-Punch Man', { mark: 'Season finale' })]],
    [MON, [row(4, 'Silo', { line: 'S2 E5' })]],
    [WED, [row(2, 'Assassin', { mark: 'Season premiere' })]],
    ['2027-01-16', [row(3, 'Black Clover', { line: 'S2 E16' })]],
    ['2027-01-20', [row(2, 'Assassin')]],
    ['2027-01-23', [row(3, 'Black Clover')]],
    ['2027-01-30', [row(3, 'Black Clover'), row(6, 'MASHLE', { mark: 'Season finale' }), row(9, 'Dune', { mediaType: 'movie', key: 'movie:9', line: 'Movie' })]],
  ]);
  assert.deepEqual(
    comingUp(byDay, [], MON, 'en-US').map((c) => [c.title, c.when, c.line]),
    [
      ['Silo', 'Out today', 'Monday, S2 E5'],
      ['Assassin', 'In 2 days', 'Wednesday, new season'],
      ['Black Clover', 'In 5 days', 'Saturday, then every week'],
      ['MASHLE', 'In 19 days', 'Jan 30, season finale'],
      ['Dune', 'In 19 days', 'Jan 30, movie'],
    ]
  );
});

test('coming up passes over what you’ve seen, and knows a date beyond the calendar’s days', () => {
  const byDay = new Map([[MON, [row(4, 'Silo', { watched: true })]], ['2027-01-18', [row(4, 'Silo', { line: 'S2 E6' })]]]);
  const far = show(7, 'Frieren', { status: 'waiting' });
  const got = comingUp(byDay, [entry(far, { next: null, nextToAir: { season: 3, episode: 1, airDate: '2027-10-02' } }), entry(show(4, 'Silo'), { nextToAir: { season: 2, episode: 6, airDate: '2027-01-18' } })], MON, 'en-US');
  assert.deepEqual(got.map((c) => [c.title, c.line]), [['Silo', 'Jan 18, S2 E6'], ['Frieren', 'Oct 2, new season']]);
});

test('no date yet: shows you’re up to date with that go on, and films still to come', () => {
  const items = [show(1, 'Dated', { status: 'waiting' }), show(2, 'Slime', { status: 'waiting', tmdbStatus: 'Returning Series', lastWatchedAt: '2026-01-01' }), show(3, 'Frieren', { status: 'waiting', lastWatchedAt: '2026-05-01' }), show(4, 'Over', { status: 'waiting', tmdbStatus: 'Ended' }), show(5, 'Watching'), film(9, 'Avengers')];
  assert.deepEqual(undated(items, [{ mediaType: 'tv', tmdbId: 1 }], [9], 'all').map((i) => i.showName), ['Frieren', 'Slime', 'Avengers']);
  assert.deepEqual(undated(items, [], [9], 'movie').map((i) => i.showName), ['Avengers']);
  assert.deepEqual(undated(items, [], [9], 'tv').map((i) => i.showName), ['Frieren', 'Slime', 'Dated']);
});

test('for the free evenings: what’s closest to its end first, with the episode a plan would get', () => {
  const [a, b, c] = [show(2, 'The Boys'), show(3, 'Caught up', { status: 'waiting' }), show(4, 'Tomorrow')];
  const know2 = know([peaky, a, b, c, past, film(8, 'Not out', { year: 2028 }), film(7, 'Asked')], [entry(a, { remaining: 24 }), entry(peaky), entry(b, { next: null, remaining: 0 }), entry(c, { next: { season: 1, episode: 2, aired: false }, remaining: 0 })]);
  assert.deepEqual(evenings(know2, empty, MON, 'all', new Set([7])).map((e) => [e.item.showName, e.next.line]), [['Peaky Blinders', 'S6 E3 · Gold'], ['The Boys', 'S6 E3 · Gold']]);
  assert.equal(evenings(know2, plan(empty, THU, PEAKY, know2), MON, 'tv', new Set())[0].next.line, 'S6 E4');
  // Only films, and only ones that are out and not planned already.
  assert.deepEqual(evenings(know2, empty, MON, 'movie', new Set([7])).map((e) => e.item.showName), ['Past Lives']);
  assert.deepEqual(evenings(know2, plan(empty, THU, PAST, know2), MON, 'movie', new Set([7])), []);
  // No shows left: the films.
  assert.deepEqual(evenings(know([past]), empty, MON, 'all', new Set()).map((e) => e.item.showName), ['Past Lives']);
});

const tonightItem = (id: string): TonightItem => ({ id, mediaType: 'tv', tmdbId: 1, season: 6, episode: 5, title: 'Peaky Blinders', line: 'S6 E5', art: null, minutes: 55, about: false });
test('an episode picked for Tonight out of turn isn’t planned twice', () => {
  const s = { plans: { [TUE]: [PEAKY, PEAKY, PEAKY] }, tonight: [tonightItem('tv:1:6:5')] };
  assert.deepEqual(lines(s)[TUE], ['S6 E3 · Gold', 'S6 E4', 'S6 E6']);
});
