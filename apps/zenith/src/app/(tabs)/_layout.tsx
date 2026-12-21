import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { SIDEBAR_W, TabBar, useContentBottomInset, useSidebar } from '@/ui/TabBar';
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

/** Screens inside Watch, kept as routes but not in the bar. */
const HIDDEN = ['library', 'upcoming'];

export default function TabsLayout() {
  const { c, space } = useTheme();
  // Tab screens end just above the floating bar, so nothing hides under it.
  const bottom = useContentBottomInset() - space.lg;
  // Wide windows (the desktop app): the tabs are a sidebar, and screens sit beside it.
  const sidebar = useSidebar();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        // Tabs are peers: switching is instant, never a slide.
        animation: 'none',
        sceneStyle: { backgroundColor: c.page, paddingBottom: sidebar ? 0 : bottom, paddingLeft: sidebar ? SIDEBAR_W : 0 },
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
        <Tabs.Screen key={name} name={name} options={{ href: null }} />
      ))}
    </Tabs>
  );
}
