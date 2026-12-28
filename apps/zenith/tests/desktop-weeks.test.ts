import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CalendarEpisode, LibraryItem } from '@zenith/api/lib/types';
import { addDays, dayRows, filmsToAsk, firstDay, monthOf, rangeLabel, remember, stepBy, weekOf, whenLabel } from '../src/desktop/calendar/weeks.ts';
import { onStored } from '../src/desktop/windows/stored.ts';

const ep = (airDate: string, more: Partial<CalendarEpisode> = {}): CalendarEpisode => ({ tmdbId: 1, showName: 'Silo', posterPath: null, season: 1, episode: 1, name: '', airDate, stillPath: null, isPremiere: false, isFinale: false, ...more });
const item = (more: Partial<LibraryItem> = {}): LibraryItem => ({ tmdbId: 1, mediaType: 'tv', showName: 'Silo', posterPath: null, status: 'watching', progress: { season: 1, episode: 0 }, ...more });

test('a week across New Year has seven different days', () => {
  assert.deepEqual(weekOf('2027-01-01', 1), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
});

test('a week across a clock change has seven different days', () => {
  // Clocks change on 29 March and 25 October 2026 in Europe, 8 March and 1 November in America.
  for (const day of ['2026-03-29', '2026-10-25', '2026-03-08', '2026-11-01']) {
    const week = weekOf(day, 1);
    assert.equal(new Set(week).size, 7, day);
    assert.ok(week.includes(day), day);
    assert.equal(addDays(addDays(day, 1), -1), day);
  }
});

test('a week starts on the day the language starts it on', () => {
  assert.equal(weekOf('2026-12-26', 1)[0], '2026-12-21');
  assert.equal(weekOf('2026-12-26', 0)[0], '2026-12-20');
  assert.equal(weekOf('2026-12-26', 6)[0], '2026-12-26');
  assert.equal(firstDay({ firstDay: 7 }), 0); // Intl says 7 for Sunday
  assert.equal(firstDay({ firstDay: 6 }), 6);
  assert.equal(firstDay({ firstDay: 1 }), 1);
  assert.equal(firstDay(undefined), 1); // not known: Monday
  assert.equal(firstDay({ firstDay: 5 }), 1);
});

test('a month is shown in whole weeks', () => {
  const dec = monthOf('2026-12-26', 1);
  assert.equal(dec.length % 7, 0);
  assert.equal(dec[0], '2026-11-30');
  assert.equal(dec.at(-1), '2027-01-03');
  assert.equal(monthOf('2027-02-10', 1).length, 28); // 1 February 2027 is a Monday
});

test('a month on from the 31st is the next month, not the one after', () => {
  assert.equal(stepBy('month', '2026-01-31', 1), '2026-02-01');
  assert.equal(stepBy('month', '2026-12-26', 1), '2027-01-01');
  assert.equal(stepBy('month', '2026-03-31', -1), '2026-02-01');
  assert.equal(stepBy('week', '2026-12-28', 1), '2027-01-04');
  assert.equal(stepBy('week', '2026-12-28', -1), '2026-12-21');
});

test('the heading says the days, and the year only when it isn’t this one', () => {
  assert.equal(rangeLabel('week', '2026-12-23', 1, '2026-12-26', 'en-GB'), '21 to 27 December');
  assert.equal(rangeLabel('week', '2026-07-01', 1, '2026-12-26', 'en-GB'), '29 June to 5 July');
  assert.equal(rangeLabel('week', '2027-01-01', 1, '2026-12-26', 'en-GB'), '28 December 2026 to 3 January 2027');
  assert.equal(rangeLabel('week', '2027-02-10', 1, '2026-12-26', 'en-GB'), '8 to 14 February 2027');
  assert.equal(rangeLabel('month', '2026-12-26', 1, '2026-12-26', 'en-GB'), 'December');
  assert.equal(rangeLabel('month', '2027-01-01', 1, '2026-12-26', 'en-GB'), 'January 2027');
  assert.equal(rangeLabel('week', '2027-02-10', 1, '2026-12-26', 'en-GB', 'short'), '8 to 14 Feb 2027');
});

test('where the month is said first, the heading does too', () => {
  assert.equal(rangeLabel('week', '2026-12-23', 0, '2026-12-26', 'en-US'), 'December 20 to 26');
  assert.equal(rangeLabel('week', '2026-07-01', 1, '2026-12-26', 'en-US'), 'June 29 to July 5');
  assert.equal(rangeLabel('week', '2027-01-01', 1, '2026-12-26', 'en-US'), 'December 28, 2026 to January 3, 2027');
});

test('days that have passed stay, up to 60 of them; what comes is the fresh answer', () => {
  const saved = [ep('2026-10-26', { episode: 1 }), ep('2026-10-27', { episode: 2 }), ep('2026-12-25', { episode: 3 }), ep('2026-12-28', { episode: 4 })];
  const fresh = [ep('2026-12-26', { episode: 5 }), ep('2026-12-30', { episode: 6 })];
  assert.deepEqual(remember(saved, fresh, '2026-12-26').map((e) => e.episode), [2, 3, 5, 6]);
});

test('an empty answer keeps the past and empties what comes', () => {
  assert.deepEqual(remember([ep('2026-12-25'), ep('2026-12-28', { episode: 2 })], [], '2026-12-26'), [ep('2026-12-25')]);
});

test('today’s episode stays when the server stops sending it', () => {
  // After a show's last episode the server knows no next one, and its day ends at midnight UTC.
  assert.deepEqual(remember([ep('2026-12-26', { episode: 8 })], [], '2026-12-26').map((e) => e.episode), [8]);
});

test('an episode is there once, on the day the server says now', () => {
  assert.deepEqual(remember([ep('2026-12-25')], [ep('2026-12-25', { name: 'New name' })], '2026-12-26'), [ep('2026-12-25', { name: 'New name' })]);
  assert.deepEqual(remember([ep('2026-12-25')], [ep('2027-01-01')], '2026-12-26').map((e) => e.airDate), ['2027-01-01']);
});

const TODAY = '2026-12-26';
test('several episodes of a show on one day are one line', () => {
  const row = (episodes: number[], season = 1) => dayRows(TODAY, episodes.map((episode) => ep(TODAY, { episode, season })), [], [item()])[0].line;
  assert.equal(row([1]), 'S1 E1');
  assert.equal(row([3, 1, 2]), 'S1 E1–3');
  assert.equal(row([1, 3]), 'S1 E1, 3');
  assert.equal(dayRows(TODAY, [ep(TODAY), ep('2026-12-27', { episode: 2 })], [], [item()]).length, 1);
});

test('a first or last episode says so', () => {
  const row = (...more: Partial<CalendarEpisode>[]) => dayRows(TODAY, more.map((m) => ep(TODAY, m)), [], [item()])[0];
  assert.equal(row({ isPremiere: true }).mark, 'Series premiere');
  assert.equal(row({ isPremiere: true, season: 2 }).mark, 'Season premiere');
  assert.equal(row({ isFinale: true, episode: 10 }).mark, 'Season finale');
  assert.equal(row({ episode: 4, name: 'Truth' }).mark, null);
  assert.equal(row({ episode: 4, name: 'Truth' }).name, 'Truth');
  // The server marks the last episode it knows; one that goes on for hundreds has no season to end.
  assert.equal(row({ isFinale: true, episode: 1225 }).mark, null);
  // A whole season at once.
  const all = row({ isPremiere: true, season: 2, name: 'One' }, { episode: 2, season: 2 }, { episode: 3, season: 2, isFinale: true });
  assert.deepEqual([all.line, all.mark, all.name], ['S2 E1–3', 'Season premiere', '']);
});

test('watched when your place is at or past the last of them', () => {
  const seen = (progress: { season: number; episode: number }, episodes = [1, 2]) => dayRows(TODAY, episodes.map((episode) => ep(TODAY, { episode })), [], [item({ progress })])[0].watched;
  assert.equal(seen({ season: 1, episode: 1 }), false);
  assert.equal(seen({ season: 1, episode: 2 }), true);
  assert.equal(seen({ season: 2, episode: 0 }), true);
});

test('a show you took out or dropped isn’t on a past day any more', () => {
  assert.equal(dayRows(TODAY, [ep(TODAY)], [], []).length, 0);
  assert.equal(dayRows(TODAY, [ep(TODAY)], [], [item({ status: 'dropped' })]).length, 0);
});

test('films stand on the day they come out, after the shows', () => {
  const films = [{ tmdbId: 9, title: 'Dune', posterPath: null, releaseDate: TODAY }, { tmdbId: 8, title: 'Other', posterPath: null, releaseDate: '2026-12-30' }];
  const film = item({ tmdbId: 9, mediaType: 'movie', showName: 'Dune', status: 'plan_to_watch' });
  const rows = dayRows(TODAY, [ep(TODAY)], films, [item(), film]);
  assert.deepEqual(rows.map((r) => [r.key, r.line, r.watched]), [['tv:1:1', 'S1 E1', false], ['movie:9', 'Movie', false]]);
  // A show and a film can have the same number.
  assert.equal(dayRows(TODAY, [ep(TODAY, { tmdbId: 9 })], films, [film]).length, 1);
});

test('only films that may still come out are asked for', () => {
  const film = (tmdbId: number, more: Partial<LibraryItem>) => item({ tmdbId, mediaType: 'movie', status: 'plan_to_watch', ...more });
  const list = [film(1, { year: 2026 }), film(2, { year: 2027 }), film(3, { year: null }), film(4, { year: 2019 }), film(5, { year: 2026, status: 'completed' }), item({ tmdbId: 6, year: 2027, status: 'plan_to_watch' })];
  assert.deepEqual(filmsToAsk(list, TODAY), [1, 2, 3]);
});

test('what is said under a title', () => {
  assert.equal(whenLabel(TODAY, TODAY, true), 'Watched');
  assert.equal(whenLabel('2026-12-22', TODAY, false), 'Not watched yet');
  assert.equal(whenLabel(TODAY, TODAY, false), 'Out today');
  assert.equal(whenLabel('2026-12-27', TODAY, false), 'Tomorrow');
  assert.equal(whenLabel('2027-01-02', TODAY, false), 'In 7 days');
});

test('the days seen belong to a store that reads them again', () => {
  assert.equal(onStored('zenith-desktop:calendar:guest'), 'calendar');
});
