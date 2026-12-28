import { router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useTraktDisconnect, useTraktStatus, useTraktSync } from '@zenith/api/data/account';
import { Button, Icon, Menu, Row, Segmented, StackRow, Switch, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { ThemePicker } from './ThemePicker';
import { syncedWhen, type Setting } from './useSettingRows';

/** One setting as the phone shows it. */
export function SettingRow({ setting: s, onRows }: { setting: Setting; onRows: () => void }) {
  const t = useTheme();
  switch (s.kind) {
    case 'theme':
      return (
        <StackRow title={s.title} subtitle={s.line}>
          <ThemePicker />
        </StackRow>
      );
    case 'choice':
      return (
        <StackRow title={s.title} subtitle={s.line}>
          <Segmented label={s.title} value={s.value as string} onChange={s.onChange} options={s.options as { value: string; label: string }[]} />
        </StackRow>
      );
    case 'menu':
      return (
        <Menu
          items={s.options.map((o) => ({ label: o.label, selected: o.value === s.value, onPress: () => s.onChange(o.value) }))}
          trigger={(open) => (
            <Row
              title={s.title}
              subtitle={s.line}
              onPress={open}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.xs }}>
                  <Txt variant="bodySmall" tone="secondary">
                    {(s.options.find((o) => o.value === s.value) ?? s.options[0]).label}
                  </Txt>
                  <Icon name="chevron-down" size={t.size.icon.sm} color={t.c.textTertiary} />
                </View>
              }
            />
          )}
        />
      );
    case 'switch':
      return <Row title={s.title} subtitle={s.line} right={<Switch label={s.title} value={s.value} disabled={s.disabled} onValueChange={s.onChange} />} />;
    case 'open':
      return <Row icon={s.icon} title={s.title} subtitle={s.line} value={s.value} destructive={s.danger} chevron={!s.danger} onPress={s.onOpen} />;
    case 'do':
      return <Row icon={s.icon} title={s.title} subtitle={s.line} right={s.button ? <Button compact label={s.button} onPress={s.onDo} /> : undefined} />;
    case 'text':
      return <Row icon={s.icon} title={s.title} subtitle={s.line} />;
    case 'rows':
      return <Row icon="reorder-three-outline" title={s.title} subtitle={s.line} onPress={onRows} chevron />;
    case 'trakt':
      return <TraktRow />;
  }
}

function TraktRow() {
  const t = useTheme();
  const status = useTraktStatus();
  const sync = useTraktSync();
  const disconnect = useTraktDisconnect();
  const tk = status.data;

  if (status.isLoading) return <Row icon="sync-outline" title="Trakt" right={<ActivityIndicator color={t.c.accent} />} />;
  if (!tk?.available) return <Row icon="sync-outline" title="Trakt" subtitle="Not configured on the server." />;
  if (!tk.connected) {
    return <Row icon="sync-outline" title="Connect Trakt" subtitle="Two-way sync of your watch history." onPress={() => router.push('/trakt')} chevron />;
  }
  return (
    <>
      <Row
        icon="sync-outline"
        title={`Trakt · ${tk.username ?? 'connected'}`}
        subtitle={tk.lastSyncedAt ? `Last synced ${syncedWhen(tk.lastSyncedAt)}` : 'Not synced yet'}
        right={<Button compact label="Sync now" loading={sync.isPending} onPress={() => sync.mutate()} />}
      />
      <Row
        icon="unlink-outline"
        title="Disconnect Trakt"
        onPress={() => disconnect.mutate()}
        right={disconnect.isPending ? <ActivityIndicator color={t.c.accent} /> : undefined}
      />
    </>
  );
}
