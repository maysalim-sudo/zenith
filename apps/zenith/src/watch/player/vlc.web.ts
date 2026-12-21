import { invoke, isTauri } from '@tauri-apps/api/core';
import type { StreamSource } from './protocol';

// Linux desktop: a found stream plays in VLC (src-tauri/src/vlc.rs), as WebKitGTK won't start it.
export const vlcAvailable = async (): Promise<boolean> => (isTauri() ? invoke<boolean>('vlc_available').catch(() => false) : false);
export const openInVlc = (s: StreamSource, title: string): Promise<void> => invoke('open_in_vlc', { req: { url: s.url, referer: s.referer, title } });
