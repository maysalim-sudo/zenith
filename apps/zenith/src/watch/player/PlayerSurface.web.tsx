import { invoke, isTauri } from '@tauri-apps/api/core';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { WebViewMessageEvent } from 'react-native-webview';
import { js, makeToken, wrapperFor, WRAPPER_BASE_URL } from './bridge';
import type { PlayerSurfaceProps } from './PlayerSurface';
import { chrome } from './chrome';
import { OwnVideo } from './ownVideo.web';
import { checkAppMessage, checkCommand, type StreamSource, type SubtitleList } from './protocol';

// The desktop app's player surface. On the phone the wrapper page (wrapper.html) is the WebView's
// top frame; here Zenith's own page is the top frame, so the wrapper's script runs in it, once per
// session, around one <iframe> kept for the session (moved into whichever player is open).
// frame.js reaches every frame through Tauri (src-tauri/src/lib.rs), with the session's token.
//
// Linux: WebKitGTK won't start a video inside a server's frame. When the frame finds its stream,
// it plays in Zenith's own video over the frame (ownVideo.web.ts), which takes the commands and
// reports as the frame would; the screen can't tell. If that fails, the frame is back and the
// screen gets the stream (its "Play in VLC" button).

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage(data: string): void };
  }
}

const frame = typeof document !== 'undefined' ? document.createElement('iframe') : null;
let installed: Promise<void> | null = null;
let deliver: ((data: string) => void) | null = null;
let box: HTMLElement | null = null;
let own: OwnVideo | null = null;
/** The stream that couldn't play in the own video (until the next page loads). */
let ownFailed = false;
/** The subtitle files the server's frames found for this page (they often come before the stream). */
let subtitles: SubtitleList[] = [];

type Wrapper = { __zpCommand?: (command: unknown) => void; __zpLoad?: (url: string) => void };
let frameCommand: Wrapper['__zpCommand'];

const playsOwn = () => isTauri() && /Linux/.test(navigator.userAgent);

function stopOwn() {
  own?.stop();
  own = null;
}

function startOwn(source: StreamSource) {
  if (!box) return;
  // The server's player stays quiet underneath.
  frameCommand?.({ action: 'pause' });
  frameCommand?.({ action: 'setMuted', muted: true });
  own = new OwnVideo(
    box,
    source,
    (data) => deliver?.(data),
    () => {
      stopOwn();
      ownFailed = true;
      deliver?.(JSON.stringify({ c: 'stream', p: source }));
    }
  );
  for (const s of subtitles) own.addSubtitles(s);
}

/** A message from the wrapper (the frame's player) on its way to the screen. */
function fromFrame(data: string) {
  if (playsOwn()) {
    const message = checkAppMessage(data, WRAPPER_BASE_URL);
    if (message?.c === 'subs') {
      subtitles.push(message.p);
      own?.addSubtitles(message.p);
      return;
    }
    // While the own video plays, it alone speaks for the player.
    if (own && message?.c !== 'load') return;
    if (message?.c === 'stream' && !ownFailed) return startOwn(message.p);
  }
  deliver?.(data);
}

function install(): Promise<void> {
  if (!installed) {
    installed = (async () => {
      const token = isTauri() ? await invoke<string>('player_token') : makeToken();
      const f = frame!;
      f.id = 'player';
      f.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture *; fullscreen');
      f.setAttribute('allowfullscreen', '');
      f.setAttribute('referrerpolicy', 'no-referrer');
      Object.assign(f.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', border: '0', background: chrome.black });
      // The wrapper script finds its frame by id when it starts.
      const parking = document.createElement('div');
      parking.style.display = 'none';
      parking.appendChild(f);
      document.body.appendChild(parking);
      window.ReactNativeWebView = { postMessage: fromFrame };
      const script = /<script>([\s\S]*)<\/script>/.exec(wrapperFor(token, '', false))?.[1] ?? '';
      new Function(script)();
      // The screen's commands go to the own video while it plays; a new page ends it.
      const w = window as unknown as Wrapper;
      frameCommand = w.__zpCommand;
      const frameLoad = w.__zpLoad;
      w.__zpCommand = (command) => {
        const checked = checkCommand(command);
        if (own && checked) own.command(checked);
        else frameCommand?.(command);
      };
      w.__zpLoad = (url) => {
        stopOwn();
        ownFailed = false;
        subtitles = [];
        frameLoad?.(url);
      };
    })();
  }
  return installed;
}

const run = (script: string) => void install().then(() => new Function(script)());

export function PlayerSurface({ webRef, initialUrl, autoplay, onMessage }: PlayerSurfaceProps) {
  // On the web a View is a DOM element: the frame goes in it.
  const here = useRef<unknown>(null);
  const handler = useRef(onMessage);
  handler.current = onMessage;
  webRef.current = { injectJavaScript: run };

  useEffect(() => {
    let open = true;
    let mine: HTMLElement | null = null;
    void install().then(() => {
      if (!open || !frame) return;
      mine = box = here.current as HTMLElement | null;
      box?.appendChild(frame);
      // Messages from the wrapper look as they do on the phone (checkAppMessage checks the origin).
      deliver = (data) => handler.current({ nativeEvent: { data, url: WRAPPER_BASE_URL } } as WebViewMessageEvent);
      run(js.load(initialUrl, autoplay));
    });
    return () => {
      open = false;
      // Another player has the frame already: it's no longer this one's to empty.
      if (box !== mine) return;
      deliver = null;
      run(js.load('about:blank', false));
      box = null;
      frame?.parentElement?.removeChild(frame);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return <View ref={here as never} style={styles.box} />;
}

const styles = StyleSheet.create({ box: { flex: 1, backgroundColor: chrome.black } });
