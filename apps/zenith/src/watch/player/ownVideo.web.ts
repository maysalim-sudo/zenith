import { convertFileSrc } from '@tauri-apps/api/core';
import Hls from 'hls.js';
import { chrome } from './chrome';
import { levelFor, ownState, proxied, qualityList } from './ownStream';
import type { StreamSource } from './protocol';
import type { PlayerCommand } from './types';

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
  }

  private send = () => {
    if (this.stopped) return;
    const v = this.video;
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
      this.quality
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
      case 'clean':
        // No subtitle tracks in the stream itself; nothing of the server's page to clean.
        break;
    }
  }

  stop() {
    this.stopped = true;
    for (const e of EVENTS) this.video.removeEventListener(e, this.send);
    this.hls.destroy();
    this.video.remove();
  }
}
