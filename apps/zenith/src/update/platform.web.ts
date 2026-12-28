import { Channel, invoke } from '@tauri-apps/api/core';
import { isDesktopApp } from '@/ui/desktop';
import type { Checked, Updater } from './updates';

/** The desktop app: Rust looks, downloads, checks the signature and installs (src-tauri/src/update.rs). A browser has nothing to update. */
export const updater: Updater | null = isDesktopApp
  ? {
      check: () => invoke<Checked>('update_check'),
      load: (_, onPart) => {
        const part = new Channel<number | null>();
        part.onmessage = onPart;
        return invoke('update_load', { part });
      },
      install: () => invoke('update_install'),
    }
  : null;

/** Whether an update may download without being asked for: no computer counts its megabytes. */
export const freeToLoad = async () => true;
