import NetInfo from '@react-native-community/netinfo';
import { Directory, File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import { Platform } from 'react-native';
import { FEED, readPhoneFeed, type PhoneFound } from './model';
import type { Updater } from './updates';
import { VERSION } from './version';

const READ = 1; // FLAG_GRANT_READ_URI_PERMISSION: Android's installer may read the file.
const folder = () => new Directory(Paths.cache, 'updates');
const fileOf = (version: string) => new File(folder(), `zenith-${version}.apk`);
const isHere = (f: PhoneFound) => fileOf(f.version).exists && fileOf(f.version).size === f.size;

let loaded: File | null = null;

/** Android: the file comes from the release; Android itself checks it's signed like this one, and asks before it installs. */
const android: Updater = {
  async check() {
    if (__DEV__) return { kind: 'off' };
    const res = await fetch(`${FEED}android.json`, { headers: { 'Cache-Control': 'no-cache' } });
    if (!res.ok) throw new Error(`The update feed answered ${res.status}`);
    const found = readPhoneFeed(await res.json(), VERSION);
    if (!found) {
      // The one that was installed isn't needed any more.
      if (folder().exists) folder().delete();
      return { kind: 'none' };
    }
    if (!isHere(found)) return { kind: 'found', found };
    loaded = fileOf(found.version);
    return { kind: 'found', found, ready: { onClose: false } };
  },
  async load(f, onPart) {
    const found = f as PhoneFound;
    if (folder().exists) folder().delete();
    folder().create({ intermediates: true });
    let said = -1;
    await File.createDownloadTask(found.url, fileOf(found.version), {
      onProgress: ({ bytesWritten }) => {
        const percent = Math.floor((bytesWritten / found.size) * 100);
        if (percent !== said) onPart(Math.min(1, (said = percent) / 100));
      },
    }).downloadAsync();
    if (!isHere(found)) throw new Error('The download is not whole');
    loaded = fileOf(found.version);
    return { onClose: false };
  },
  async install() {
    if (!loaded?.exists) throw new Error('The download is gone');
    await startActivityAsync('android.intent.action.VIEW', { data: loaded.contentUri, type: 'application/vnd.android.package-archive', flags: READ });
  },
};

export const updater: Updater | null = Platform.OS === 'android' ? android : null;

/** Whether an update may download without being asked for: not over mobile data. */
export const freeToLoad = async () => {
  const net = await NetInfo.fetch();
  return net.type === 'wifi' && !net.details.isConnectionExpensive;
};
