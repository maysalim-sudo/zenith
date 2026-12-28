// First: in the desktop app, web requests go through Rust (no-op on the phone).
import '@/lib/desktopFetch';
import { Doto_800ExtraBold } from '@expo-google-fonts/doto';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KeyboardProvider } from '@/components/Keyboard';
import { OfflineBanner } from '@/components/OfflineBanner';
import { BootScreen } from '@/components/BootScreen';
import { CrashScreen } from '@/components/CrashScreen';
import { useMe } from '@zenith/api/data/account';
import { CACHE_MAX_AGE, queryClient } from '@zenith/api/data/library';
import '@zenith/api/lib/network'; // connects React Query to the device's online/offline state
import { useSession } from '@zenith/api/store/session';
import { useSettingsLoaded } from '@/store/settings';
import { CloudflarePass } from '@/read/features/cloudflare/CloudflarePass';
import { HiddenPass } from '@/read/features/cloudflare/HiddenPass';
import { isBare } from '@/desktop/shell/pages';
import { usePage } from '@/desktop/shell/go';
import { useShell } from '@/desktop/shell/useShell';
import { Shell } from '@/desktop/shell/Shell';
import { isMainWindow } from '@/desktop/windows/label';
import { startPip } from '@/desktop/windows/pip';
import { startSync } from '@/desktop/windows/sync';
import { PageUndoBar } from '@/desktop/palette/Palette';
import { useDesktop } from '@/ui/desktop';
import { useTheme } from '@/ui/theme';
import { startIconSync } from '@/ui/theme/iconSync';
import { startMangaSync } from '@/read/store/sync';
import { UpdateWatch } from '@/update';

/** Expo Router shows this when anything below throws while drawing. */
export { CrashScreen as ErrorBoundary };

SplashScreen.preventAutoHideAsync();
startIconSync();
startMangaSync(isMainWindow());
startSync();
startPip();

// The last data each screen loaded is saved on the device, so a bad or missing
// connection still opens straight into your shows instead of a spinner.
const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'zenith-query-cache', throttleTime: 1000 });
const persistOptions = {
  // The desktop's other windows start from the saved pages too, but only the first one saves them.
  persister: isMainWindow() ? persister : { ...persister, persistClient: () => {}, removeClient: () => {} },
  maxAge: CACHE_MAX_AGE,
  buster: 'v3', // bump when cached shapes change (v3: catalog lists became pages)
  dehydrateOptions: {
    // Search results are throwaway, and so are the manga sites' pages (Read): everything else
    // that loaded fine is kept.
    shouldDehydrateQuery: (q: { state: { status: string }; queryKey: readonly unknown[] }) =>
      q.state.status === 'success' && q.queryKey[0] !== 'search' && q.queryKey[0] !== 'read',
  },
};

const sheet = (surface: string) =>
  ({
    presentation: 'formSheet',
    sheetAllowedDetents: 'fitToContents',
    sheetGrabberVisible: true,
    sheetCornerRadius: 28,
    contentStyle: { backgroundColor: surface },
  }) as const;

function SessionRefresher() {
  useMe(); // keeps the stored user (settings, Trakt link) fresh on launch
  return null;
}

export default function RootLayout() {
  const hydrated = useSession((s) => s.hydrated);
  const settingsLoaded = useSettingsLoaded();
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Doto_800ExtraBold });
  const reduced = useReducedMotion();
  const { c } = useTheme();
  const ready = hydrated && settingsLoaded && (fontsLoaded || !!fontError);
  const desktop = useDesktop();
  const { side } = useShell();
  const { pathname } = usePage();
  // The phone's bottom sheets and its own full windows; on the desktop all of them are dialogs over the page.
  const OVER = { presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } } as const;
  const SHEET = desktop ? OVER : sheet(c.surface1);
  const TASK = desktop ? OVER : ({ presentation: 'modal' } as const);

  useEffect(() => {
    if (!ready) return;
    SplashScreen.hideAsync();
  }, [ready]);

  // Only the boot screen until the stored session, the saved theme and Inter are
  // ready, so we never flash the guest UI, the wrong colours or the wrong font.
  // (On the phone the splash covers it, and is lifted if starting gets stuck.)
  if (!ready) return <BootScreen onStuck={() => void SplashScreen.hideAsync()} />;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.page }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
            {isMainWindow() ? <SessionRefresher /> : null}
            {isMainWindow() ? <UpdateWatch /> : null}
            <StatusBar style="light" />
            <Shell>
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: c.page },
                  animation: reduced ? 'fade' : 'default',
                }}
              >
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="title/[type]/[id]" />
                <Stack.Screen name="season/[id]/[season]" />
                {/* A task the user can abandon: search, sign in, settings. */}
                <Stack.Screen name="search" options={{ presentation: 'modal', animation: reduced ? 'fade' : 'slide_from_bottom' }} />
                <Stack.Screen name="auth" options={TASK} />
                <Stack.Screen name="settings" options={TASK} />
                {/* Short interruptions: native sheets sized to their content. */}
                <Stack.Screen name="status/[type]/[id]" options={SHEET} />
                <Stack.Screen name="episode/[id]/[season]/[episode]" options={SHEET} />
                <Stack.Screen name="sort" options={SHEET} />
                <Stack.Screen name="trakt" options={SHEET} />
                <Stack.Screen name="play/[type]/[id]" options={{ animation: 'fade', orientation: 'landscape' }} />
                <Stack.Screen name="browse" />
                <Stack.Screen name="manga/search" />
                <Stack.Screen name="manga/sources" />
                <Stack.Screen name="manga/title/[source]/[url]" />
                <Stack.Screen name="manga/browse/[source]" />
                <Stack.Screen name="manga/chapter/[source]/[chapter]" options={{ animation: 'fade' }} />
              </Stack>
              {/* Read: the Cloudflare check some manga sites show, passed in the background or in view. */}
              <HiddenPass />
              <CloudflarePass />
              {/* On the phone it sits above the tab bar and the + button. */}
              <PageUndoBar bottomOffset={desktop ? 0 : 132} />
              {/* The desktop's sidebar says it at its foot; its reader, where the pages would be. */}
              {side === 'sidebar' || (desktop && isBare(pathname)) ? null : <OfflineBanner />}
            </Shell>
          </PersistQueryClientProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
