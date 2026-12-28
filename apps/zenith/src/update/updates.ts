import type { Found, Phase } from './model.ts';

// Looking for an update, downloading it, installing it. No platform code, so tests run it;
// platform.web.ts (the desktop, through Rust) and platform.ts (Android) do the work.

export type Checked =
  /** A development copy: there's nothing to update. */
  | { kind: 'off' }
  | { kind: 'none' }
  /** `ready`: it was downloaded before. */
  | { kind: 'found'; found: Found; ready?: { onClose: boolean } };

export interface Updater {
  check: () => Promise<Checked>;
  load: (found: Found, onPart: (part: number | null) => void) => Promise<{ onClose: boolean }>;
  /** The desktop closes here. Android asks first: it comes back if the answer was no. */
  install: () => Promise<void>;
}

/** `mayLoad`: whether a found update may download by itself. */
export function createUpdates(updater: Updater, { mayLoad }: { mayLoad: () => Promise<boolean> }) {
  let phase: Phase = { at: 'idle' };
  const listeners = new Set<() => void>();
  const set = (next: Phase) => {
    phase = next;
    listeners.forEach((l) => l());
  };

  // One look at a time. Asked by hand while one runs: that one also says what it finds.
  let running: Promise<void> | null = null;
  let asked = false;
  const showChecking = () => asked && phase.at !== 'ready' && phase.at !== 'loading' && set({ at: 'checking' });

  async function go() {
    const before = phase;
    showChecking();
    let checked: Checked;
    try {
      checked = await updater.check();
    } catch {
      if (before.at === 'ready') return;
      return set(asked ? { at: 'failed', doing: 'check' } : before);
    }
    if (checked.kind === 'off') return set({ at: 'off' });
    const ready = before.at === 'ready' ? before : null;
    if (checked.kind === 'none') return ready ? undefined : set({ at: 'current' });
    const { found } = checked;
    if (ready?.found.version === found.version) return;
    if (checked.ready) return set({ at: 'ready', found, onClose: checked.ready.onClose });
    set({ at: 'found', found });
    if (await mayLoad()) await load(found, () => asked);
  }

  async function load(found: Found, tell: () => boolean) {
    set({ at: 'loading', found, part: null });
    try {
      const { onClose } = await updater.load(found, (part) => set({ at: 'loading', found, part }));
      set({ at: 'ready', found, onClose });
    } catch {
      set(tell() ? { at: 'failed', doing: 'load', found } : { at: 'found', found });
    }
  }

  function look(byHand: boolean): Promise<void> {
    if (phase.at === 'off' || phase.at === 'installing') return Promise.resolve();
    asked ||= byHand;
    if (running) {
      if (byHand) showChecking();
      return running;
    }
    if (phase.at === 'loading') return Promise.resolve();
    running = go().finally(() => {
      running = null;
      asked = false;
    });
    return running;
  }

  return {
    get: () => phase,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    /** What another window of the app got to. */
    take: set,
    /** By itself: says nothing unless there is one. */
    look: () => look(false),
    /** Asked for: says how it went. */
    check: () => look(true),
    async load() {
      if (phase.at === 'found' || (phase.at === 'failed' && phase.doing === 'load')) await load(phase.found, () => true);
    },
    async install() {
      if (phase.at !== 'ready' && !(phase.at === 'failed' && phase.doing === 'install')) return;
      const { found, onClose } = phase;
      set({ at: 'installing', found });
      try {
        await updater.install();
        set({ at: 'ready', found, onClose });
      } catch {
        set({ at: 'failed', doing: 'install', found, onClose });
      }
    },
  };
}
