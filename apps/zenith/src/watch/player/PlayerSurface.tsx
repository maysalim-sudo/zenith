import { useMemo, type RefObject } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';
import { shimFor, wrapperFor, WRAPPER_BASE_URL, type WebViewRef } from './bridge';
import { chrome } from './chrome';
import { isAllowedPlayerNavigation } from './navigation';

export interface PlayerSurfaceProps {
  webRef: RefObject<WebViewRef | null>;
  /** This player's token (frames and the wrapper page only listen to messages carrying it). */
  token: string;
  /** The first server page; later ones load through `webRef` (js.load). */
  initialUrl: string;
  autoplay: boolean;
  onMessage: (event: WebViewMessageEvent) => void;
}

/**
 * Where the server's page plays (the phone): the wrapper page in the patched WebView, with
 * frame.js at document start in every frame. The desktop app has its own (PlayerSurface.web.tsx).
 */
export function PlayerSurface({ webRef, token, initialUrl, autoplay, onMessage }: PlayerSurfaceProps) {
  // The page is made once per player; servers and episodes change inside it.
  const html = useMemo(() => wrapperFor(token, initialUrl, autoplay), [token]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <WebView
      ref={webRef as never}
      source={{ html, baseUrl: WRAPPER_BASE_URL }}
      originWhitelist={['*']}
      injectedJavaScriptBeforeContentLoaded={shimFor(token, Platform.OS)}
      injectedJavaScriptBeforeContentLoadedForMainFrameOnly={false}
      injectedJavaScriptForMainFrameOnly={false}
      onMessage={onMessage}
      javaScriptEnabled
      domStorageEnabled
      allowsInlineMediaPlayback
      allowsFullscreenVideo={false}
      mediaPlaybackRequiresUserAction={false}
      allowsAirPlayForMediaPlayback
      setSupportMultipleWindows={false}
      javaScriptCanOpenWindowsAutomatically={false}
      mixedContentMode="always"
      thirdPartyCookiesEnabled
      onShouldStartLoadWithRequest={(req: ShouldStartLoadRequest) => isAllowedPlayerNavigation(req.url, req.isTopFrame ?? true, req.navigationType)}
      onFileDownload={() => {}}
      style={styles.web}
      containerStyle={styles.web}
      bounces={false}
      scrollEnabled={false}
      overScrollMode="never"
      webviewDebuggingEnabled={__DEV__}
    />
  );
}

const styles = StyleSheet.create({ web: { flex: 1, backgroundColor: chrome.black } });
