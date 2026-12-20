import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { USER_AGENT } from '@/read/sources/http';
import { siteOf } from '@/read/sources/sites';
import { finishBackground, useBackgroundSite } from './backgroundPass';
import { CHECK_TITLE, WATCH } from './CloudflarePass';

/** How long a check may take to pass by itself before it counts as "needs you". */
const GIVE_UP_MS = 15_000;

/**
 * The hidden browser for background passes: a 1×1, invisible WebView that loads one blocked site.
 * When the site's own page appears the pass is kept (its cookie is shared with the app's requests).
 */
export function HiddenPass() {
  const site = useBackgroundSite();
  const finished = useRef(false);

  useEffect(() => {
    finished.current = false;
    if (!site) return;
    const timer = setTimeout(() => {
      if (finished.current) return;
      finished.current = true;
      finishBackground(false);
    }, GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [site]);

  if (!site) return null;
  const onMessage = (e: WebViewMessageEvent) => {
    let title = '';
    try {
      title = String(JSON.parse(e.nativeEvent.data).title ?? '');
    } catch {
      return;
    }
    if (!finished.current && title && !CHECK_TITLE.test(title)) {
      finished.current = true;
      finishBackground(true);
    }
  };
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView
        key={site}
        source={{ uri: siteOf(site).base + '/' }}
        userAgent={USER_AGENT}
        injectedJavaScript={WATCH}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        thirdPartyCookiesEnabled
        sharedCookiesEnabled
        setSupportMultipleWindows={false}
        javaScriptCanOpenWindowsAutomatically={false}
        mediaPlaybackRequiresUserAction
        style={{ width: 1, height: 1 }}
      />
    </View>
  );
}
