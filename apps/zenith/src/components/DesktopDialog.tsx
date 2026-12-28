import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { Dialog } from '@/desktop/parts/Dialog';
import { useDesktop } from '@/ui/desktop';

/** A screen the phone shows as a bottom sheet (status, sort, Trakt): on the desktop a small dialog. */
export function DesktopDialog({ label = 'Zenith', children }: { label?: string; children: ReactNode }) {
  if (!useDesktop()) return <>{children}</>;
  return (
    <Dialog label={label} width={440} onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
      <ScrollView>{children}</ScrollView>
    </Dialog>
  );
}
