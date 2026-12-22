import type { KeyAction } from './controls';

/** Phone: no keyboard shortcuts. */
export function usePlayerKeys(_on: boolean, _handle: (action: KeyAction) => void) {}

/** Phone: the player is already fullscreen. */
export function toggleWindowFullscreen() {}
