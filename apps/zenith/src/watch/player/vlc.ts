// The phone plays in Zenith's own player: no VLC. (Linux desktop: vlc.web.ts.)
import type { StreamSource } from './protocol';
export const vlcAvailable = async (): Promise<boolean> => false;
export const openInVlc = async (_s: StreamSource, _title: string): Promise<void> => {};
