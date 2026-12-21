import { getWatchSettings, setWatchSettings, useWatchSettings, type Settings } from '@/watch/store/settings';

// The player's settings are a slice of the app's settings store.

export type PlayerSettings = Settings['player'];

export function getPlayerSettings(): PlayerSettings {
  return getWatchSettings().player;
}

export function setPlayerSettings(patch: Partial<PlayerSettings>) {
  setWatchSettings({ player: patch });
}

export function usePlayerSettings(): PlayerSettings {
  return useWatchSettings().player;
}
