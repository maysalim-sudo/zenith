import type { KeyAction } from './controls';

/** Phone: no keyboard shortcuts. */
export function usePlayerKeys(_on: boolean, _handle: (action: KeyAction) => void) {}

/** Phone: the player is already fullscreen. */
export function toggleWindowFullscreen() {}

/** Phone: no mouse. */
export function useMouseWake(_on: boolean, _wake: () => void, _hideCursor: boolean) {}

/** Phone: no keys. */
export function useOwnKeys(_on: boolean) {}
