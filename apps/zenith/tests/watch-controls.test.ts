import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkCommand } from '../src/watch/player/protocol.ts';
import { DEFAULT_SETTINGS } from '../src/watch/store/settingsModel.ts';
import { toPress, INTRO_JUMP, cueCss, keyAction, menuRows, nextSubtitle, rememberedCommands, shifted, showSkipIntro, sleepDue } from '../src/watch/player/controls.ts';
import type { PlayerState } from '../src/watch/player/types.ts';

const style = { size: 'M', colour: 'white', box: true, raise: false } as const;

test('subtitle look: size, colour and box', () => {
  assert.match(cueCss(style), /font-size: 4\.5vh/);
  assert.match(cueCss({ ...style, size: 'S' }), /font-size: 3\.5vh/);
  assert.match(cueCss({ ...style, size: 'L' }), /font-size: 5\.5vh/);
  assert.match(cueCss({ ...style, size: 'XL' }), /font-size: 7vh/);
  assert.match(cueCss(style), /color: #FFFFFF/);
  assert.match(cueCss({ ...style, colour: 'yellow' }), /color: #F6E05E/);
  assert.match(cueCss({ ...style, colour: 'teal' }), /color: #4FD1C5/);
  assert.match(cueCss({ ...style, colour: 'pink' }), /color: #FF8FB8/);
  assert.match(cueCss(style), /background-color: rgba\(0,0,0,0\.6\)/);
  const bare = cueCss({ ...style, box: false });
  assert.match(bare, /background-color: transparent/);
  assert.match(bare, /text-shadow/);
  // Raised: the whole subtitle layer moves up, clear of the control bar.
  assert.doesNotMatch(cueCss(style), /translateY/);
  assert.match(cueCss({ ...style, raise: true }), /text-track-container \{[^}]*transform: translateY\(-18%\) !important/);
  // A server's player that hides the video's own subtitle layer doesn't hide ours.
  assert.match(cueCss(style), /::-webkit-media-text-track-container \{ display: flex !important; visibility: visible !important/);
});

test('timing moves lines from where the file put them, never before 0', () => {
  assert.deepEqual(shifted({ start: 10, end: 12 }, 0.5), { start: 10.5, end: 12.5 });
  assert.deepEqual(shifted({ start: 0.2, end: 1 }, -1), { start: 0, end: 0 });
  const original = { start: 10, end: 12 };
  shifted(original, 0.5);
  assert.deepEqual(shifted(original, 1), { start: 11, end: 13 });
});

test('skip intro shows from 0:30 to 5:00 on episodes, until used', () => {
  const on = { isEpisode: true, time: 30, used: false, enabled: true };
  assert.equal(showSkipIntro(on), true);
  assert.equal(showSkipIntro({ ...on, time: 300 }), true);
  assert.equal(showSkipIntro({ ...on, time: 29 }), false);
  assert.equal(showSkipIntro({ ...on, time: 301 }), false);
  assert.equal(showSkipIntro({ ...on, used: true }), false);
  assert.equal(showSkipIntro({ ...on, isEpisode: false }), false);
  assert.equal(showSkipIntro({ ...on, enabled: false }), false);
  assert.equal(INTRO_JUMP, 85);
});

test('sleep timer: after this episode, or after 30 or 60 minutes', () => {
  assert.equal(sleepDue({ mode: 'episode', startedAt: 0 }, 1e9, false), false);
  assert.equal(sleepDue({ mode: 'episode', startedAt: 0 }, 1e9, true), true);
  assert.equal(sleepDue({ mode: '30', startedAt: 1000 }, 1000 + 30 * 60000 - 1, false), false);
  assert.equal(sleepDue({ mode: '30', startedAt: 1000 }, 1000 + 30 * 60000, false), true);
  assert.equal(sleepDue({ mode: '60', startedAt: 0 }, 60 * 60000, false), true);
  assert.equal(sleepDue({ mode: 'off', startedAt: 0 }, 1e12, true), false);
});

test('keys, but never while typing', () => {
  const k = (key: string, tagName = 'BODY', isContentEditable = false) => keyAction({ key, target: { tagName, isContentEditable } });
  assert.equal(k(' '), 'toggle');
  assert.equal(k('ArrowLeft'), 'back');
  assert.equal(k('ArrowRight'), 'forward');
  assert.equal(k('ArrowUp'), 'volUp');
  assert.equal(k('ArrowDown'), 'volDown');
  assert.equal(k('f'), 'fullscreen');
  assert.equal(k('F'), 'fullscreen');
  assert.equal(k('m'), 'mute');
  assert.equal(k('c'), 'subtitle');
  assert.equal(k('n'), 'next');
  assert.equal(k('Escape'), 'close');
  assert.equal(k('x'), null);
  assert.equal(k(' ', 'INPUT'), null);
  assert.equal(k('f', 'TEXTAREA'), null);
  assert.equal(k('m', 'DIV', true), null);
});

test('the desktop’s own keys, by letter or by the key’s place', () => {
  const k = (key: string, code = '') => keyAction({ key, code, target: null });
  assert.deepEqual(['s', 'l', 'p', 't', 'w'].map((l) => k(l)), ['intro', 'lights', 'pip', 'theater', 'watched']);
  assert.equal(k('T'), 'theater');
  // An Arabic keyboard prints another letter on the same key.
  assert.equal(k('ف', 'KeyT'), 'theater');
  assert.equal(k('ن', 'KeyF'), 'fullscreen');
  // A key that prints a letter goes by it, wherever it is.
  assert.equal(k('q', 'KeyA'), null);
});

test('C goes through the tracks, then off', () => {
  assert.equal(nextSubtitle(2, -1), 0);
  assert.equal(nextSubtitle(2, 0), 1);
  assert.equal(nextSubtitle(2, 1), -1);
  assert.equal(nextSubtitle(0, -1), -1);
});

test('remembered volume and speed become commands the player accepts', () => {
  const cs = rememberedCommands({ volume: 0.4, rate: 1.5 });
  assert.deepEqual(cs, [
    { action: 'setVolume', volume: 0.4 },
    { action: 'setRate', rate: 1.5 },
  ]);
  for (const c of cs) assert.deepEqual(checkCommand(c), c);
  assert.deepEqual(rememberedCommands(null), []);
});

const state = (over: Partial<PlayerState> = {}): PlayerState => ({
  event: 'state',
  playing: true,
  buffering: false,
  time: 1,
  duration: 100,
  buffered: 2,
  rate: 1,
  volume: 1,
  muted: false,
  tracks: [{ label: 'Español' }],
  track: 0,
  qualities: ['1080p', '720p'],
  quality: '720p',
  ...over,
});

test("the gear menu's rows and their values", () => {
  const s = DEFAULT_SETTINGS.player;
  const rows = menuRows({ state: state(), s, server: 'vidlink', sleep: 'off' });
  assert.deepEqual(rows, [
    { key: 'subtitles', value: 'Español' },
    { key: 'speed', value: 'Normal' },
    { key: 'quality', value: '720p' },
    { key: 'fit', value: 'Fit' },
    { key: 'sleep', value: 'Off' },
    { key: 'server', value: 'vidlink' },
  ]);
  const own = menuRows({ state: state({ track: -1, rate: 1.5, ownVideo: true, qualities: [] }), s: { ...s, fit: 'stretch', boost: 1.5 }, server: 'vidlink', sleep: '30' });
  assert.deepEqual(own, [
    { key: 'subtitles', value: 'Off' },
    { key: 'speed', value: '1.5×' },
    { key: 'fit', value: 'Stretch' },
    { key: 'boost', value: '150 %' },
    { key: 'sleep', value: '30 min' },
    { key: 'server', value: 'vidlink' },
  ]);
  assert.equal(menuRows({ state: null, s, server: 'x', sleep: 'episode' }).find((r) => r.key === 'sleep')?.value, 'After this episode');
});

test('starting by itself presses the middle of the server’s page, and in a frame inside it only a play button', () => {
  type El = Record<string, unknown>;
  // `inside`: what it stands in, by selector.
  const el = (o: El, inside: { button?: El; link?: El } = {}): El => ({ tagName: 'DIV', id: '', className: '', click() {}, getAttribute: () => null, closest: (q: string) => (q === 'a[href]' ? inside.link : inside.button) ?? null, ...o });
  const button = (o: El) => el({ tagName: 'BUTTON', ...o });
  const attr = (name: string, value: string) => ({ getAttribute: (n: string) => (n === name ? value : null) });
  const drawing = (b: El) => el({ tagName: 'path', click: undefined }, { button: b });
  const press = (els: El[], embed: boolean, hidden: El[] = []) => toPress(els as never, embed, (e) => !hidden.includes(e as never));
  const picture = el({ id: 'poster', className: 'play' });
  assert.equal(press([picture], true), picture);
  assert.equal(press([el({ tagName: 'IFRAME' }), picture], true), null);
  // A drawing in a button has no click of its own.
  const big = button({ id: 'bigPlay', className: 'jw-bigplay' });
  assert.equal(press([drawing(big)], true), big);
  assert.equal(press([drawing(big)], false), big);
  const named = button(attr('aria-label', 'Play'));
  assert.equal(press([drawing(named)], false), named);
  // An ad's frame: nothing there is pressed.
  assert.equal(press([picture], false), null);
  assert.equal(press([drawing(button({ id: 'download' }))], false), null);
  assert.equal(press([drawing(button(attr('aria-label', 'Play now and win')))], false), null);
  assert.equal(press([], false), null);
  // 2embed: a link to an ad, in a layer nobody can see, over the play button.
  const ad = el({ tagName: 'A' }, { link: el(attr('href', 'https://ad.example/')) });
  const layer = el({});
  assert.equal(press([ad, layer, picture], true, [layer]), picture);
  // A link that only runs the page's own button is fine.
  const own = el({ tagName: 'A' }, { link: el(attr('href', '#')) });
  assert.equal(press([own], true), own);
});
