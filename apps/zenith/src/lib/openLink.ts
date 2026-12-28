import { invoke } from '@tauri-apps/api/core';
import * as WebBrowser from 'expo-web-browser';
import { showSnack } from '@/store/snack';
import { isDesktopApp } from '@/ui/desktop';

/** A web page outside Zenith. The desktop app has no browser of its own: it opens in yours. */
export function openLink(url: string) {
  if (!isDesktopApp) return void WebBrowser.openBrowserAsync(url);
  invoke('open_link', { url }).catch((e) => showSnack({ message: `Couldn’t open your browser. ${e}`, tone: 'error', ms: 5000 }));
}
export const openTrailer = (key: string) => openLink(`https://www.youtube.com/watch?v=${key}`);
