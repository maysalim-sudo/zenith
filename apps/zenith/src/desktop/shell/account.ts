import { router, type Href } from 'expo-router';
import { invalidateLibrary, queryClient } from '@zenith/api/data/library';
import { signOutQuestion } from '@/features/settings/useSettingRows';
import { syncManga } from '@/read/store/sync';
import { showSnack } from '@/store/snack';
import { ask } from '../parts/ask';

// What can be done from anywhere about the account and Settings.

/** `at`: the setting to show, by its name in lib/settingsIndex.ts. */
export const openSettings = (at?: string) => router.navigate((at ? { pathname: '/settings', params: { at } } : '/settings') as Href);
export const openSignIn = () => router.navigate('/auth');

export async function syncNow() {
  await Promise.all([queryClient.refetchQueries({ queryKey: ['library'] }), syncManga()]);
  const failed = queryClient.getQueryCache().find({ queryKey: ['library'], exact: false })?.state.status === 'error';
  invalidateLibrary();
  showSnack(failed ? { message: 'Couldn’t sync. Check the connection.', tone: 'error', ms: 5000 } : { message: 'Synced' });
}

export function pickAccount(id: string) {
  switch (id) {
    case 'signIn':
      return openSignIn();
    case 'sync':
      return void syncNow();
    case 'signOut':
      return ask(signOutQuestion());
    case 'settings':
      return openSettings();
    default:
      return openSettings(id);
  }
}
