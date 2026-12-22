import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createLooks } from '../src/watch/player/looks.ts';
import { FRAME_SCRIPT } from '../src/watch/player/bridge.generated.ts';

// A page and a <video> just real enough for the looks: styles, text tracks and their cues.
function fakeCue(start: number, end: number, text = '') {
  return { startTime: start, endTime: end, text, line: 'auto' as number | string };
}
function fakeTrack(kind: string, label: string) {
  const cues: ReturnType<typeof fakeCue>[] = [];
  return { kind, label, language: '', mode: 'disabled', cues, addCue: (c: ReturnType<typeof fakeCue>) => cues.push(c) };
}
function page() {
  const elements: Record<string, { id: string; textContent: string }> = {};
  let created = 0;
  const doc = {
    getElementById: (id: string) => elements[id] ?? null,
    createElement: () => ({ id: '', textContent: '' }),
    head: {
      appendChild: (el: { id: string; textContent: string }) => {
        created++;
        elements[el.id] = el;
      },
    },
  };
  const props: Record<string, string> = {};
  const textTracks: ReturnType<typeof fakeTrack>[] = [];
  const video = {
    style: { setProperty: (k: string, v: string, p: string) => (props[k] = `${v} ${p}`) },
    textTracks,
    addTextTrack: (kind: string, label: string) => {
      const t = fakeTrack(kind, label);
      textTracks.push(t);
      return t;
    },
  };
  return { doc, video, props, textTracks, created: () => created, elements };
}
const make = (s: number, e: number, t: string) => fakeCue(s, e, t);

test('picture fit sets the video, over the clean mode', () => {
  const p = page();
  const looks = createLooks(p.doc as never, 'zp-cue', make as never);
  looks.setFit(p.video as never, 'fill');
  assert.equal(p.props['object-fit'], 'cover important');
  looks.setFit(p.video as never, 'stretch');
  assert.equal(p.props['object-fit'], 'fill important');
  looks.setFit(p.video as never, 'fit');
  assert.equal(p.props['object-fit'], 'contain important');
});

test('the subtitle look is one style, raised as a whole', () => {
  const p = page();
  const t = p.video.addTextTrack('subtitles', 'Español');
  t.mode = 'showing';
  t.addCue(fakeCue(1, 2));
  const looks = createLooks(p.doc as never, 'zp-cue', make as never);
  looks.setStyle(p.video as never, { size: 'L', colour: 'yellow', box: true, raise: true });
  looks.setStyle(p.video as never, { size: 'L', colour: 'yellow', box: true, raise: true });
  assert.equal(p.created(), 1);
  assert.match(p.elements['zp-cue'].textContent, /5\.5vh/);
  assert.match(p.elements['zp-cue'].textContent, /translateY/);
  looks.setStyle(p.video as never, { size: 'L', colour: 'yellow', box: true, raise: false });
  assert.doesNotMatch(p.elements['zp-cue'].textContent, /translateY/);
});

test('timing moves every line from where the file put it', () => {
  const p = page();
  const t = p.video.addTextTrack('captions', 'English');
  t.mode = 'showing';
  t.addCue(fakeCue(10, 12));
  const looks = createLooks(p.doc as never, 'zp-cue', make as never);
  looks.setDelay(p.video as never, 0.5);
  looks.setDelay(p.video as never, 1);
  assert.equal(t.cues[0].startTime, 11);
  assert.equal(t.cues[0].endTime, 13);
  // A line the server adds later is moved on the next pass.
  t.addCue(fakeCue(20, 21));
  looks.apply(p.video as never);
  assert.equal(t.cues[1].startTime, 21);
  looks.setDelay(p.video as never, 0);
  assert.equal(t.cues[0].startTime, 10);
});

test("an opened file becomes a track and stays, even when the server adds its own", () => {
  const p = page();
  const looks = createLooks(p.doc as never, 'zp-cue', make as never);
  const index = looks.add(p.video as never, 'my.srt', [{ start: 1, end: 2, text: 'Hi' }]);
  assert.equal(index, 0);
  p.video.addTextTrack('subtitles', 'Server track');
  looks.apply(p.video as never);
  assert.deepEqual(p.textTracks.map((t) => t.label), ['my.srt', 'Server track']);
  assert.equal(p.textTracks[0].cues[0].text, 'Hi');
  // A new <video> (the server swapped its player) gets it again.
  const q = page();
  looks.apply(q.video as never);
  assert.deepEqual(q.textTracks.map((t) => t.label), ['my.srt']);
});

test('the frame script carries the looks', () => {
  assert.ok(FRAME_SCRIPT.includes('createLooks'));
  assert.ok(!FRAME_SCRIPT.includes('__LOOKS__'));
  assert.doesNotThrow(() => new vm.Script(FRAME_SCRIPT));
});
