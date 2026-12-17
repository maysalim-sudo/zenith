import { Tabs } from 'expo-router';
import { BookOpen, Search, Settings } from 'lucide-react-native';
import { TabBar } from '@/ui/TabBar';
import { useTheme } from '@/ui/theme';

export default function TabsLayout() {
  const { c } = useTheme();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.page } }}>
      <Tabs.Screen name="index" options={{ title: 'Library', tabBarIcon: ({ color, size }) => <BookOpen color={color} size={size} /> }} />
      <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: ({ color, size }) => <Search color={color} size={size} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: ({ color, size }) => <Settings color={color} size={size} /> }} />
    </Tabs>
  );
}
