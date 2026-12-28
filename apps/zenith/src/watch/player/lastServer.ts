import AsyncStorage from '@react-native-async-storage/async-storage';
import { reloads } from '@/lib/reloads';
import { SERVERS } from './servers';

// The server that last played something is tried first next time.
const KEY = 'zenith-last-server';
let name: string | null = null;
const saved = reloads(
  () => AsyncStorage.getItem(KEY),
  (v) => (name = v)
);
/** Reads it again: another window of the desktop app changed it. */
export const reloadLastServer = saved.reload;
void saved.reload();

export const lastServerIndex = () => Math.max(0, SERVERS.findIndex((s) => s.name === name));

export function rememberServer(index: number) {
  const next = SERVERS[index]?.name;
  if (!next || next === name) return;
  name = next;
  saved.changed();
  void AsyncStorage.setItem(KEY, next).catch(() => {});
}
