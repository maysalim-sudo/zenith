import { AppState } from 'react-native';
import { fetchManga, uploadLocalManga } from '@zenith/api/data/manga';
import { useSession } from '@zenith/api/store/session';
import { toast } from '@/store/toast';
import { libraryStore } from './library';
import { flush, openOutbox, pending, setSends } from './outbox';
import { progressStore } from './progress';
import { fromAccount, rebase, withGuest, type MangaCopy } from './syncModel';

// Keeps the manga on the phone and on the Zenith account the same (see syncModel.ts). Guests keep
// theirs on the phone; signing in moves it into the account.

let scope: string | null = null;
let chain = Promise.resolve();
let toldMoveFailed = false;
let talks = true;

/**
 * Sends what's waiting, then takes the account's copy with anything still unsent on top. Guest
 * manga not moved into the account yet is moved first, and shown alongside until it is.
 */
export function syncManga() {
  if (!talks) return chain;
  chain = chain.then(async () => {
    const me = scope;
    if (!me || me === 'guest') return;
    const guest = await moveGuestManga();
    await flush();
    let account: MangaCopy | null = null;
    try {
      account = rebase(fromAccount(await fetchManga()), pending());
    } catch {
      // Offline (or a server without manga yet): the phone's copy stays, and the next sync catches up.
    }
    if (scope !== me || (!account && !guest)) return;
    const base = account ?? { library: libraryStore.get(), progress: progressStore.get() };
    const shown = guest ? withGuest(base, guest) : base;
    libraryStore.replace(shown.library);
    progressStore.replace(shown.progress);
  });
  return chain;
}

/** Moves guest manga into the account. Returns what's still waiting to move (null: nothing). */
async function moveGuestManga(): Promise<MangaCopy | null> {
  const [library, progress] = await Promise.all([libraryStore.peek('guest'), progressStore.peek('guest')]);
  if (!library.length && !Object.keys(progress).length) return null;
  try {
    await uploadLocalManga(library, progress);
    await Promise.all([libraryStore.forget('guest'), progressStore.forget('guest')]);
    if (library.length) toast.success(`Moved ${library.length} manga into your account`);
    return null;
  } catch (err) {
    if (!toldMoveFailed) toast.error(`Couldn't move your manga into your account yet: ${(err as Error).message}`);
    toldMoveFailed = true;
    return { library, progress };
  }
}

async function enter(next: string) {
  const prev = scope;
  scope = next;
  await Promise.all([libraryStore.setScope(next), progressStore.setScope(next), openOutbox(next === 'guest' ? null : next)]);
  // Signed out: the account's copy is on the server, so it leaves the phone (unsent changes stay
  // in that account's outbox for the next sign-in).
  if (talks && prev && prev !== 'guest' && next === 'guest') await Promise.all([libraryStore.forget(prev), progressStore.forget(prev)]);
  if (next !== 'guest' && scope === next) await syncManga();
}

let started = false;
/** `sends`: this window talks to the account (in the desktop app only the first one does). */
export function startMangaSync(sends = true) {
  if (started) return;
  started = true;
  talks = sends;
  setSends(sends);
  const apply = () => {
    const s = useSession.getState();
    if (!s.hydrated) return;
    const next = s.user?.id ?? 'guest';
    if (next !== scope) void enter(next);
  };
  useSession.subscribe(apply);
  apply();
  AppState.addEventListener('change', (state) => {
    if (state === 'active') void syncManga();
  });
}
