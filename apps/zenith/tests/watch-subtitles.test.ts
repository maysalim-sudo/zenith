import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { checkAppMessage, checkSubs } from '../src/watch/player/protocol.ts';
import { subtitleFromAddress, subtitlesIn } from '../src/watch/player/subtitleFind.ts';
import { decodeSubtitle, parseCues, trackList } from '../src/watch/player/ownSubtitles.ts';
import { FRAME_SCRIPT } from '../src/watch/player/bridge.generated.ts';

const BASE = 'https://vidlink.pro/tv/95396/1/1';

// ---- finding them in a server's answers (frame side) ----

test("a server's caption list is found, with its labels and languages", () => {
  const answer = {
    sourceId: 'x',
    stream: {
      playlist: 'https://cdn.example/a.m3u8',
      captions: [
        { id: '1', url: 'https://subs.example/c99.srt?Policy=abc', language: 'Español', type: 'srt' },
        { id: '2', url: 'https://subs.example/8eb.srt', language: 'हिन्दी', type: 'srt' },
      ],
    },
  };
  assert.deepEqual(subtitlesIn(answer, BASE), [
    { url: 'https://subs.example/c99.srt?Policy=abc', label: 'Español' },
    { url: 'https://subs.example/8eb.srt', label: 'हिन्दी' },
  ]);
});

test('other shapes: file/label/lang, relative addresses, kind=captions', () => {
  const answer = { tracks: [{ file: '/subs/en.vtt', label: 'English', kind: 'captions', lang: 'en' }], subtitles: [{ src: 'https://s.example/fr', name: 'Français', srclang: 'fr' }] };
  assert.deepEqual(subtitlesIn(answer, BASE), [
    { url: 'https://vidlink.pro/subs/en.vtt', label: 'English', language: 'en' },
    { url: 'https://s.example/fr', label: 'Français', language: 'fr' },
  ]);
});

test('streams, pictures and odd addresses are not subtitles; each file counts once', () => {
  const answer = {
    sources: [{ file: 'https://cdn.example/a.m3u8' }, { url: 'https://cdn.example/poster.jpg' }],
    tracks: [{ file: 'https://cdn.example/thumbs.vtt', kind: 'thumbnails' }, { file: 'javascript:alert(1).vtt' }, { file: 'https://s.example/x.srt', label: 'A' }, { file: 'https://s.example/x.srt', label: 'A' }],
  };
  assert.deepEqual(subtitlesIn(answer, BASE), [{ url: 'https://s.example/x.srt', label: 'A' }]);
});

test('a track without a name gets a numbered one', () => {
  assert.deepEqual(subtitlesIn({ captions: [{ url: 'https://s.example/1.vtt' }] }, BASE), [{ url: 'https://s.example/1.vtt', label: 'Subtitles 1' }]);
});

test('a subtitle file the page asks for directly', () => {
  assert.deepEqual(subtitleFromAddress('/s/eng.vtt?x=1', BASE), { url: 'https://vidlink.pro/s/eng.vtt?x=1', label: 'eng' });
  assert.equal(subtitleFromAddress('https://cdn.example/a.m3u8', BASE), null);
});

test('the frame script carries the finder, the same on the phone and the desktop', () => {
  assert.ok(FRAME_SCRIPT.includes('subtitlesIn'));
  assert.ok(!FRAME_SCRIPT.includes('__SUBTITLE_FIND__'));
  const desktop = readFileSync(new URL('../src/watch/player/frame.generated.js', import.meta.url), 'utf8');
  assert.ok(desktop.endsWith(FRAME_SCRIPT));
  assert.doesNotThrow(() => new vm.Script(FRAME_SCRIPT));
});

// ---- what may cross to the app ----

test('subtitle lists are checked: web addresses only, labels cut, at most 50', () => {
  const list = [
    { url: 'https://s.example/a.srt', label: 'x'.repeat(200), language: 'en' },
    { url: 'file:///etc/passwd', label: 'bad' },
    { url: 'https://s.example/b.srt', label: 7 },
  ];
  const checked = checkSubs({ referer: BASE, list });
  assert.deepEqual(checked, { referer: BASE, list: [{ url: 'https://s.example/a.srt', label: 'x'.repeat(80), language: 'en' }] });
  assert.equal(checkSubs({ referer: 'javascript:1', list }), null);
  const many = Array.from({ length: 80 }, (_, i) => ({ url: `https://s.example/${i}.vtt`, label: `${i}` }));
  assert.equal(checkSubs({ referer: BASE, list: many })?.list.length, 50);
});

test('the app accepts a subtitle message from the wrapper', () => {
  const data = JSON.stringify({ c: 'subs', p: { referer: BASE, list: [{ url: 'https://s.example/a.vtt', label: 'English' }] } });
  assert.deepEqual(checkAppMessage(data, 'https://localhost/'), { c: 'subs', p: { referer: BASE, list: [{ url: 'https://s.example/a.vtt', label: 'English' }] } });
});

// ---- reading them (own video) ----

test('SRT: times, lines, numbers, Windows line ends and a BOM', () => {
  const srt = '﻿1\r\n00:00:01,500 --> 00:00:03,000\r\nHello\r\nthere\r\n\r\n2\r\n00:01:02,000 --> 01:00:00,250\r\n<i>Bye</i>\r\n';
  assert.deepEqual(parseCues(srt), [
    { start: 1.5, end: 3, text: 'Hello\nthere' },
    { start: 62, end: 3600.25, text: '<i>Bye</i>' },
  ]);
});

test('WebVTT: header, notes, cue settings, short times', () => {
  const vtt = 'WEBVTT\n\nNOTE made by hand\n\nintro\n00:01.000 --> 00:02.500 align:start line:90%\nOne\n\n00:00:03.000 --> 00:00:04.000\nTwo';
  assert.deepEqual(parseCues(vtt), [
    { start: 1, end: 2.5, text: 'One' },
    { start: 3, end: 4, text: 'Two' },
  ]);
});

test('style tags the player cannot show are dropped; broken blocks are skipped', () => {
  const srt = '1\n00:00:01,000 --> 00:00:02,000\n{\\an8}<font color="#ff0">Top</font> <b>bold</b>\n\n2\nnot a time\nJunk\n\n3\n00:00:05,000 --> 00:00:04,000\nBackwards';
  assert.deepEqual(parseCues(srt), [{ start: 1, end: 2, text: 'Top <b>bold</b>' }]);
});

test('files that are not UTF-8 are read with the old encoding of their language', () => {
  const utf8 = new TextEncoder().encode('café');
  assert.equal(decodeSubtitle(utf8, 'Français'), 'café');
  // "café" in Windows-1252, "مرحبا" in Windows-1256
  assert.equal(decodeSubtitle(new Uint8Array([0x63, 0x61, 0x66, 0xe9]), 'Français'), 'café');
  assert.equal(decodeSubtitle(new Uint8Array([0xe3, 0xd1, 0xcd, 0xc8, 0xc7]), 'Arabic'), 'مرحبا');
  assert.equal(decodeSubtitle(new Uint8Array([0xe3, 0xd1, 0xcd, 0xc8, 0xc7]), 'العربية'), 'مرحبا');
});

test("the video's subtitle tracks as the player screen sees them", () => {
  const tracks = [
    { kind: 'metadata', label: 'id3', language: '', mode: 'hidden' },
    { kind: 'subtitles', label: 'Español', language: '', mode: 'disabled' },
    { kind: 'captions', label: '', language: 'en', mode: 'showing' },
  ];
  assert.deepEqual(trackList(tracks), { list: [{ label: 'Español' }, { label: 'en', language: 'en' }], showing: 1 });
});
