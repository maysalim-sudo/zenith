import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsOffline } from '@zenith/api/lib/network';
import { useScope, useSession } from '@zenith/api/store/session';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { Icon } from '../parts/Icon';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { openMenu } from '../menu/store';
import { element } from '../parts/web';
import { openSettings, pickAccount } from './account';
import { accountMenu } from './accountMenu';
import { syncedLine } from './synced';

const MENU = 220;

/** The sidebar's foot: who you are, when your library last arrived, and Settings. */
export function Foot() {
  const t = useTheme();
  const user = useSession((s) => s.user);
  const scope = useScope();
  const offline = useIsOffline();
  const client = useQueryClient();
  // "5 min ago" has to move by itself, and a sync shows as soon as it's done.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    const stop = client.getQueryCache().subscribe((e) => {
      if (e.type === 'updated' && e.action.type === 'success' && e.query.queryKey[0] === 'library') setNow(Date.now());
    });
    return () => {
      clearInterval(timer);
      stop();
    };
  }, [client]);
  const at = client.getQueryState(['library', scope])?.dataUpdatedAt ?? 0;
  const name = user?.username || 'On this computer';
  const box = useRef<ComponentRef<typeof View>>(null);
  const open = () => {
    const r = element(box.current)!.getBoundingClientRect();
    // It opens upwards: there's no room under it.
    openMenu(accountMenu({ user: !!user, offline }), { x: r.left + 10, y: r.top + 2 }, pickAccount, MENU);
  };
  return (
    <View ref={box} style={styles.foot}>
      <Tap label={user ? `${name}, your account` : 'On this computer, sign in'} aria-haspopup="menu" onPress={open} style={styles.account}>
        <View style={[styles.avatar, { backgroundColor: t.c.surface4 }]}>{user ? <T w="600">{name.slice(0, 1).toUpperCase()}</T> : <Icon name="user" size={14} color={t.c.text} />}</View>
        <View style={styles.grow}>
          <T w="500" numberOfLines={1}>
            {name}
          </T>
          <T s="t11" c={3} numberOfLines={1}>
            {syncedLine({ guest: !user, offline, at, now })}
          </T>
        </View>
      </Tap>
      <Tap label="Settings" onPress={() => openSettings()} style={styles.gear}>
        <Icon name="settings" color={desk.text2} />
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  foot: { height: 56, borderTopWidth: 1, borderTopColor: desk.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 2 },
  account: { flex: 1, height: 44, borderRadius: desk.radius.row, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 6 },
  avatar: { width: 28, height: 28, borderRadius: desk.radius.dialog, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  gear: { width: 30, height: 30, borderRadius: desk.radius.row, alignItems: 'center', justifyContent: 'center' },
});
