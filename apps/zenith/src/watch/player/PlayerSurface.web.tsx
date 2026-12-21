import { invoke, isTauri } from '@tauri-apps/api/core';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { WebViewMessageEvent } from 'react-native-webview';
import { js, makeToken, wrapperFor, WRAPPER_BASE_URL } from './bridge';
import type { PlayerSurfaceProps } from './PlayerSurface';
import { chrome } from './chrome';

// The desktop app's player surface. On the phone the wrapper page (wrapper.html) is the WebView's
// top frame; here Zenith's own page is the top frame, so the wrapper's script runs in it, once per
// session, around one <iframe> kept for the session (moved into whichever player is open).
// frame.js reaches every frame through Tauri (src-tauri/src/lib.rs), with the session's token.

declare global {
  interface Window {
    ReactNativeWebView?: { postMessage(data: string): void };
  }
}

const frame = typeof document !== 'undefined' ? document.createElement('iframe') : null;
let installed: Promise<void> | null = null;
let deliver: ((data: string) => void) | null = null;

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
      window.ReactNativeWebView = { postMessage: (data) => deliver?.(data) };
      const script = /<script>([\s\S]*)<\/script>/.exec(wrapperFor(token, '', false))?.[1] ?? '';
      new Function(script)();
    })();
  }
  return installed;
}

const run = (script: string) => void install().then(() => new Function(script)());

export function PlayerSurface({ webRef, initialUrl, autoplay, onMessage }: PlayerSurfaceProps) {
  // On the web a View is a DOM element: the frame goes in it.
  const box = useRef<unknown>(null);
  const handler = useRef(onMessage);
  handler.current = onMessage;
  webRef.current = { injectJavaScript: run };

  useEffect(() => {
    let open = true;
    void install().then(() => {
      if (!open || !frame) return;
      (box.current as HTMLElement | null)?.appendChild(frame);
      // Messages from the wrapper look as they do on the phone (checkAppMessage checks the origin).
      deliver = (data) => handler.current({ nativeEvent: { data, url: WRAPPER_BASE_URL } } as WebViewMessageEvent);
      run(js.load(initialUrl, autoplay));
    });
    return () => {
      open = false;
      deliver = null;
      run(js.load('about:blank', false));
      frame?.parentElement?.removeChild(frame);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return <View ref={box as never} style={styles.box} />;
}

const styles = StyleSheet.create({ box: { flex: 1, backgroundColor: chrome.black } });
