import { X } from 'lucide-react-native';
import { Modal, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { USER_AGENT } from '@/sources/http';
import { siteOf } from '@/sources/sites';
import { IconButton, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { finishPass, usePassRequest } from './passStore';

// A site's Cloudflare check, shown once in a browser inside the app. When the
// site's own page appears, the pass (a cookie Android shares with the app's
// requests) is kept and the app goes back to reading the site itself.

export const CHECK_TITLE = /just a moment|attention required|checking your browser|un instant|один момент/i;

// Reports the page title every second; the app decides when the check is over.
export const WATCH = `(function(){function s(){window.ReactNativeWebView.postMessage(JSON.stringify({title:document.title||''}))}s();setInterval(s,1000)})();true;`;

export function CloudflarePass() {
  const t = useTheme();
  const site = usePassRequest();
  if (!site) return null;
  const { name, base } = siteOf(site);
  const onMessage = (e: WebViewMessageEvent) => {
    let title = '';
    try {
      title = String(JSON.parse(e.nativeEvent.data).title ?? '');
    } catch {
      return;
    }
    if (title && !CHECK_TITLE.test(title)) finishPass(true);
  };
  return (
    <Modal visible animationType="slide" onRequestClose={() => finishPass(false)} statusBarTranslucent>
      <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md, paddingHorizontal: t.space.lg, paddingVertical: t.space.sm }}>
          <View style={{ flex: 1 }}>
            <Txt variant="rowTitle">Checking {name}…</Txt>
            <Txt variant="caption" tone="secondary">
              {name} asks new apps to pass a quick check. If it shows a box, tick it; this closes by itself when the site opens.
            </Txt>
          </View>
          <IconButton icon={X} label="Cancel" onPress={() => finishPass(false)} />
        </View>
        <WebView
          key={site}
          source={{ uri: base + '/' }}
          userAgent={USER_AGENT}
          injectedJavaScript={WATCH}
          onMessage={onMessage}
          javaScriptEnabled
          domStorageEnabled
          thirdPartyCookiesEnabled
          sharedCookiesEnabled
          setSupportMultipleWindows={false}
          javaScriptCanOpenWindowsAutomatically={false}
          style={{ flex: 1, backgroundColor: t.c.page }}
        />
      </SafeAreaView>
    </Modal>
  );
}
