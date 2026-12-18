import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CloudflarePass } from '@/features/cloudflare/CloudflarePass';
import { HiddenPass } from '@/features/cloudflare/HiddenPass';
import { UndoBar } from '@/ui/kit';
import { useSettingsLoaded } from '@/store/settings';
import { useTheme } from '@/ui/theme';

// Hold the splash until Inter and the saved theme are ready, so the first
// frame is already in the right font and colours.
SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 5 * 60_000 } } });

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const settingsLoaded = useSettingsLoaded();
  const ready = (fontsLoaded || !!fontError) && settingsLoaded;
  const { c } = useTheme();
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.page }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.page } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="title/[source]/[url]" />
            <Stack.Screen name="browse/[source]" />
            <Stack.Screen name="sources" />
            <Stack.Screen name="read/[source]/[chapter]" options={{ animation: 'fade' }} />
          </Stack>
          <HiddenPass />
          <CloudflarePass />
          <UndoBar bottomOffset={72} />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
