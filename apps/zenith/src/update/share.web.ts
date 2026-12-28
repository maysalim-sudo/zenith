import { emit, listen } from '@tauri-apps/api/event';
import { windowLabel } from '@/desktop/windows/label';
import type { Phase } from './model';
import type { createUpdates } from './updates';

/** All windows of the desktop app show the same: what one gets to, it tells the others. */
export function shareUpdates(updates: ReturnType<typeof createUpdates>) {
  let taking = false;
  updates.subscribe(() => {
    if (!taking) void emit('zenith:update', { from: windowLabel, phase: updates.get() });
  });
  void listen<{ from: string; phase: Phase }>('zenith:update', ({ payload: p }) => {
    if (p.from === windowLabel) return;
    taking = true;
    updates.take(p.phase);
    taking = false;
  });
}
