import { convertFileSrc } from '@tauri-apps/api/core';
import Hls from 'hls.js';
import { chrome } from './chrome';
import { createLooks } from './looks';
import { levelFor, ownState, proxied, qualityList } from './ownStream';
import { decodeSubtitle, parseCues, trackList } from './ownSubtitles';
import type { StreamSource, SubtitleList } from './protocol';
import type { PlayerCommand } from './types';

/** A server's subtitle file added as a track of the own video; read when first shown. */
interface Added {
  url: string;
  referer: string;
  hint: string;
  state: 'waiting' | 'loading' | 'loaded' | 'failed';
}

const EVENTS = ['play', 'pause', 'playing', 'waiting', 'timeupdate', 'durationchange', 'progress', 'ratechange', 'volumechange', 'seeked', 'ended'];

/**
 * Linux desktop: a found stream played in Zenith's own video element (hls.js), over the server's
 * frame. Its pieces come through Rust's `zstream:` proxy with the server's Referer. It reports
 * like a frame (`report` gets the same JSON a frame sends), and `failed` is called once if the
 * stream can't be played this way.
 */
export class OwnVideo {
  private readonly video: HTMLVideoElement;
  private readonly hls: Hls;
  private heights: number[] = [];
  private quality = 'auto';
  private stopped = false;
  private recovered = false;
  /** The server's subtitle files, by address, and the tracks they became. */
  private added = new Map<string, TextTrack>();
  private files = new Map<TextTrack, Added>();
  /** Picture fit, subtitle look and timing, opened files: the same code the server's frame runs. */
  private looks = createLooks(document, 'zp-own-cue', (start, end, text) => new VTTCue(start, end, text));
  private lastLooks = 0;
  /** Volume boost: Web Audio, made on the first boost above 100 %. */
  private audio: { context: AudioContext; gain: GainNode } | null = null;

  constructor(
    box: HTMLElement,
    source: StreamSource,
    private readonly report: (data: string) => void,
    private readonly failed: () => void
  ) {
    // Added after the server's frame, so it covers it; Zenith's controls stay above both.
    const v = document.createElement('video');
    v.playsInline = true;
    Object.assign(v.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', background: chrome.black });
    box.appendChild(v);
    this.video = v;

    this.hls = new Hls({
      xhrSetup(xhr, url) {
        xhr.open('GET', proxied(convertFileSrc, url, source.referer), true);
        // hls.js finds a playlist's pieces from the address it got the playlist from: the real one.
        Object.defineProperty(xhr, 'responseURL', { value: url });
      },
    });
    this.hls.on(Hls.Events.MANIFEST_PARSED, (_e, data) => {
      this.heights = data.levels.map((l) => l.height);
      void v.play().catch(() => this.send());
      this.send();
    });
    this.hls.on(Hls.Events.ERROR, (_e, data) => {
      if (!data.fatal || this.stopped) return;
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !this.recovered) {
        this.recovered = true;
        this.hls.recoverMediaError();
        return;
      }
      this.failed();
    });
    this.hls.loadSource(source.url);
    this.hls.attachMedia(v);
    for (const e of EVENTS) v.addEventListener(e, this.send);
    // Tracks hls.js finds in the stream, and those shown or hidden.
    v.textTracks.addEventListener('addtrack', this.send);
    v.textTracks.addEventListener('change', this.send);
  }

  /** The server's subtitle files, as tracks of the video (each read when first shown). */
  addSubtitles(subs: SubtitleList) {
    if (this.stopped) return;
    for (const s of subs.list) {
      if (this.added.has(s.url)) continue;
      const track = this.video.addTextTrack('subtitles', s.label, s.language ?? '');
      track.mode = 'disabled';
      this.added.set(s.url, track);
      this.files.set(track, { url: s.url, referer: subs.referer, hint: `${s.label} ${s.language ?? ''}`, state: 'waiting' });
    }
    this.send();
  }

  private subtitleTracks(): TextTrack[] {
    return Array.from(this.video.textTracks).filter((t) => t.kind === 'subtitles' || t.kind === 'captions');
  }

  private setTrack(index: number) {
    this.subtitleTracks().forEach((t, i) => {
      t.mode = i === index ? 'showing' : 'disabled';
      if (i === index) this.read(t);
    });
    this.send();
  }

  /** Reads a server's subtitle file into its track, through the same proxy as the stream. */
  private read(track: TextTrack) {
    const file = this.files.get(track);
    if (!file || file.state !== 'waiting') return;
    file.state = 'loading';
    const xhr = new XMLHttpRequest();
    xhr.open('GET', proxied(convertFileSrc, file.url, file.referer), true);
    xhr.responseType = 'arraybuffer';
    xhr.timeout = 30000;
    const failed = () => {
      file.state = 'failed';
    };
    xhr.onerror = failed;
    xhr.ontimeout = failed;
    xhr.onload = () => {
      if (this.stopped) return;
      if (xhr.status < 200 || xhr.status >= 300) return failed();
      try {
        const cues = parseCues(decodeSubtitle(new Uint8Array(xhr.response as ArrayBuffer), file.hint));
        for (const c of cues) track.addCue(new VTTCue(c.start, c.end, c.text));
        file.state = cues.length ? 'loaded' : 'failed';
      } catch {
        failed();
      }
    };
    xhr.send();
  }

  private send = () => {
    if (this.stopped) return;
    const v = this.video;
    // Lines added since (a file being read, hls.js's own) get the timing and look, once a second.
    if (Date.now() - this.lastLooks > 1000) {
      this.lastLooks = Date.now();
      this.looks.apply(v as never);
    }
    const b = v.buffered;
    const state = ownState(
      {
        paused: v.paused,
        ended: v.ended,
        readyState: v.readyState,
        currentTime: v.currentTime,
        duration: v.duration,
        bufferedEnd: b.length ? b.end(b.length - 1) : 0,
        playbackRate: v.playbackRate,
        volume: v.volume,
        muted: v.muted,
      },
      qualityList(this.heights),
      this.quality,
      trackList(this.subtitleTracks().map((t) => ({ kind: t.kind, label: t.label, language: t.language, mode: t.mode })))
    );
    this.report(JSON.stringify({ c: 'state', p: state }));
  };

  command(c: PlayerCommand) {
    const v = this.video;
    switch (c.action) {
      case 'play':
        void v.play().catch(() => this.send());
        break;
      case 'pause':
        v.pause();
        break;
      case 'toggle':
        if (v.paused) void v.play().catch(() => this.send());
        else v.pause();
        break;
      case 'report':
        this.send();
        break;
      case 'seek':
        v.currentTime = c.time;
        break;
      case 'seekBy':
        v.currentTime = Math.max(0, Math.min(v.currentTime + c.delta, Number.isFinite(v.duration) ? v.duration : v.currentTime + c.delta));
        break;
      case 'setRate':
        v.playbackRate = c.rate;
        break;
      case 'setVolume':
        v.volume = c.volume;
        break;
      case 'setMuted':
        v.muted = c.muted;
        break;
      case 'setQuality':
        this.quality = c.quality;
        this.hls.currentLevel = levelFor(c.quality, this.heights);
        this.send();
        break;
      case 'setTrack':
        this.setTrack(c.index);
        break;
      case 'clean':
        // Nothing of the server's page to clean.
        break;
      case 'setFit':
        this.looks.setFit(v as never, c.fit);
        break;
      case 'setSubtitleStyle':
        this.looks.setStyle(v as never, c.style);
        break;
      case 'setSubtitleDelay':
        this.looks.setDelay(v as never, c.seconds);
        break;
      case 'addSubtitles': {
        const at = this.looks.add(v as never, c.label, c.cues);
        if (at >= 0) this.setTrack(at);
        break;
      }
      case 'setBoost':
        this.boost(c.gain);
        break;
    }
  }

  private boost(gain: number) {
    if (!this.audio) {
      if (gain <= 1) return;
      try {
        const context = new AudioContext();
        const node = context.createGain();
        context.createMediaElementSource(this.video).connect(node).connect(context.destination);
        this.audio = { context, gain: node };
      } catch {
        return;
      }
    }
    this.audio.gain.gain.value = gain;
    void this.audio.context.resume().catch(() => {});
  }

  stop() {
    this.stopped = true;
    void this.audio?.context.close().catch(() => {});
    for (const e of EVENTS) this.video.removeEventListener(e, this.send);
    this.video.textTracks.removeEventListener('addtrack', this.send);
    this.video.textTracks.removeEventListener('change', this.send);
    this.hls.destroy();
    this.video.remove();
  }
}
