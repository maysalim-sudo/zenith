import { CUE_LINE_RAISED, cueCss, shifted } from './controls.ts';
import type { Cue, SubtitleStyle } from './types';

// How the video and its subtitles look: picture fit, the subtitle look, subtitle timing and the
// subtitle files the viewer opened. One copy for both players: frame.js has it compiled in
// (scripts/frame.mjs) for the server's <video>; ownVideo.web.ts uses it for Zenith's own.

type Fit = 'fit' | 'fill' | 'stretch';
const OBJECT_FIT: Record<Fit, string> = { fit: 'contain', fill: 'cover', stretch: 'fill' };

interface CueLike {
  startTime: number;
  endTime: number;
  line: number | string;
}
interface TrackLike {
  kind: string;
  label: string;
  mode: string;
  cues: ArrayLike<CueLike> | null;
  addCue(cue: CueLike): void;
}
interface VideoLike {
  style: { setProperty(name: string, value: string, priority: string): void };
  textTracks: ArrayLike<TrackLike>;
  addTextTrack(kind: string, label: string, language?: string): TrackLike;
}
interface DocLike {
  getElementById(id: string): { textContent: string | null } | null;
  createElement(tag: string): { id: string; textContent: string | null };
  head: { appendChild(el: unknown): void } | null;
}

export type MakeCue = (start: number, end: number, text: string) => CueLike;

export function createLooks(doc: DocLike, styleId: string, makeCue: MakeCue) {
  let fit: Fit = 'fit';
  let style: SubtitleStyle | null = null;
  let delay = 0;
  const opened: { label: string; cues: Cue[] }[] = [];
  /** Each line's times as its file put them, before any timing change. */
  const original = new WeakMap<CueLike, { start: number; end: number }>();
  /** Which opened files a video already has (a server may swap its <video>). */
  const given = new WeakMap<VideoLike, Set<number>>();

  function eachCue(v: VideoLike, fn: (c: CueLike) => void) {
    for (let i = 0; i < v.textTracks.length; i++) {
      const t = v.textTracks[i];
      if ((t.kind !== 'subtitles' && t.kind !== 'captions') || !t.cues) continue;
      for (let j = 0; j < t.cues.length; j++) fn(t.cues[j]);
    }
  }

  function placeCues(v: VideoLike) {
    eachCue(v, (c) => {
      let o = original.get(c);
      if (!o) {
        o = { start: c.startTime, end: c.endTime };
        original.set(c, o);
      }
      const at = shifted(o, delay);
      if (c.startTime !== at.start) c.startTime = at.start;
      if (c.endTime !== at.end) c.endTime = at.end;
      const line = style?.raise ? CUE_LINE_RAISED : 'auto';
      if (c.line !== line) c.line = line;
    });
  }

  function giveOpened(v: VideoLike) {
    let has = given.get(v);
    if (!has) {
      has = new Set();
      given.set(v, has);
    }
    opened.forEach((file, i) => {
      if (has!.has(i)) return;
      has!.add(i);
      const track = v.addTextTrack('subtitles', file.label, '');
      track.mode = 'disabled';
      for (const c of file.cues) track.addCue(makeCue(c.start, c.end, c.text));
    });
  }

  function writeStyle() {
    if (!style) return;
    let el = doc.getElementById(styleId);
    if (!el) {
      const made = doc.createElement('style');
      made.id = styleId;
      doc.head?.appendChild(made);
      el = made;
    }
    el.textContent = cueCss(style);
  }

  /** Everything again, for a new <video> or lines the server added since. */
  function apply(v: VideoLike | null) {
    if (!v) return;
    v.style.setProperty('object-fit', OBJECT_FIT[fit], 'important');
    giveOpened(v);
    placeCues(v);
  }

  return {
    apply,
    // A command can come before the server's <video> is found: kept, and applied when it is.
    setFit(v: VideoLike | null, f: Fit) {
      fit = f;
      v?.style.setProperty('object-fit', OBJECT_FIT[fit], 'important');
    },
    setStyle(v: VideoLike | null, s: SubtitleStyle) {
      style = s;
      writeStyle();
      if (v) placeCues(v);
    },
    setDelay(v: VideoLike | null, seconds: number) {
      delay = seconds;
      if (v) placeCues(v);
    },
    /** Adds an opened file as a track; returns its place among the video's subtitle tracks (-1 without a video). */
    add(v: VideoLike | null, label: string, cues: Cue[]): number {
      opened.push({ label, cues });
      if (!v) return -1;
      giveOpened(v);
      placeCues(v);
      let n = -1;
      for (let i = 0; i < v.textTracks.length; i++) {
        const t = v.textTracks[i];
        if (t.kind === 'subtitles' || t.kind === 'captions') n++;
        if (t.label === label && i === v.textTracks.length - 1) return n;
      }
      return n;
    },
  };
}
