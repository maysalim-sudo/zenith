import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useDesktop } from '@/ui/desktop';
import { TabBar, useContentBottomInset } from '@/ui/TabBar';
import { useTheme } from '@/ui/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

// The all-in-one app's tabs. Search is a tab, and the + button still opens it too.
const TABS: { name: string; title: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'Home', icon: 'home-outline', iconActive: 'home' },
  { name: 'watch', title: 'Watch', icon: 'tv-outline', iconActive: 'tv' },
  { name: 'read', title: 'Read', icon: 'book-outline', iconActive: 'book' },
  { name: 'find', title: 'Search', icon: 'search-outline', iconActive: 'search' },
  { name: 'profile', title: 'You', icon: 'person-circle-outline', iconActive: 'person-circle' },
];

/** Screens inside Watch: not in the phone's bar, and pages of their own in the desktop's sidebar. */
const HIDDEN = ['library', 'upcoming'];

export default function TabsLayout() {
  const { c, space } = useTheme();
  // Tab screens end just above the floating bar, so nothing hides under it.
  const bottom = useContentBottomInset() - space.lg;
  // The desktop's sidebar (src/desktop/shell) stands outside the screens.
  const desktop = useDesktop();
  return (
    <Tabs
      tabBar={(props) => (desktop ? null : <TabBar {...props} />)}
      screenOptions={{
        headerShown: false,
        // Tabs are peers: switching is instant, never a slide.
        animation: 'none',
        sceneStyle: { backgroundColor: c.page, paddingBottom: desktop ? 0 : bottom },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ focused, color, size }) => <Ionicons name={focused ? t.iconActive : t.icon} size={size} color={typeof color === 'string' ? color : undefined} />,
          }}
        />
      ))}
      {HIDDEN.map((name) => (
        // `href: null` also closes the address itself, and the desktop goes there.
        <Tabs.Screen key={name} name={name} options={desktop ? {} : { href: null }} />
      ))}
    </Tabs>
  );
}
