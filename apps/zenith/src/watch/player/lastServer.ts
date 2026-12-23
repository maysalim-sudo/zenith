import AsyncStorage from '@react-native-async-storage/async-storage';
import { SERVERS } from './servers';

// The server that last played something is tried first next time.
const KEY = 'zenith-last-server';
let name: string | null = null;
void AsyncStorage.getItem(KEY)
  .then((v) => (name = v))
  .catch(() => {});

export const lastServerIndex = () => Math.max(0, SERVERS.findIndex((s) => s.name === name));

export function rememberServer(index: number) {
  const next = SERVERS[index]?.name;
  if (!next || next === name) return;
  name = next;
  void AsyncStorage.setItem(KEY, next).catch(() => {});
}
