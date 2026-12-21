import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass, Pill, Press, Txt, hexAlpha } from './kit';
import { useTheme } from './theme';

const BAR_H = 64;
const PAD = 6;
/** From this window width on (the desktop app, tablets), the tabs are a sidebar on the left. */
export const SIDEBAR_FROM = 900;
export const SIDEBAR_W = 220;

/** Whether the tabs are a left sidebar (wide windows) rather than the floating bottom bar. */
export function useSidebar(): boolean {
  return useWindowDimensions().width >= SIDEBAR_FROM;
}

/** Space screens leave at the bottom so the floating bar never covers content (none needed beside a sidebar). */
export function useContentBottomInset(): number {
  const insets = useSafeAreaInsets();
  const t = useTheme();
  const sidebar = useSidebar();
  return sidebar ? insets.bottom + t.space.lg : insets.bottom + t.space.md + BAR_H + t.space.lg;
}

/**
 * The floating glass tab bar: at most 440 wide, centred, with the liquid
 * selection pill in the accent under the current tab.
 */
export function TabBar(props: BottomTabBarProps) {
  return useSidebar() ? <Sidebar {...props} /> : <BottomBar {...props} />;
}

function BottomBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const [w, setW] = useState(0);
  const routes = state.routes;
  const itemW = w > 0 ? (w - PAD * 2) / routes.length : 0;
  const barW = Math.min(t.size.barMaxWidth, screenW - t.space.lg * 2);
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + t.space.md, alignItems: 'center' }}>
      <Glass radius={BAR_H / 2} raised style={{ width: barW, height: BAR_H, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 24, shadowOffset: { width: 0, height: 4 }, elevation: 8 }}>
        <View accessibilityRole="tablist" onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flex: 1, flexDirection: 'row', padding: PAD }}>
          {itemW > 0 ? <Pill x={state.index * itemW} width={itemW} height={BAR_H - PAD * 2} color={hexAlpha(t.c.accent, 0.18)} style={{ top: PAD, left: PAD }} /> : null}
          {routes.map((route, i) => {
            const { options } = descriptors[route.key];
            const focused = state.index === i;
            const color = focused ? t.c.accent : t.c.textSecondary;
            const label = typeof options.title === 'string' ? options.title : route.name;
            return (
              <Press
                key={route.key}
                pressedFill={null}
                hitStyle={{ flex: 1 }}
                style={{ height: BAR_H - PAD * 2, alignItems: 'center', justifyContent: 'center', gap: 2 }}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={label}
                onPress={() => {
                  const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!focused && !event.defaultPrevented) navigateToTab(route.key);
                }}
                onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              >
                {options.tabBarIcon?.({ focused, color, size: t.size.icon.lg - 2 })}
                <Txt variant="badge" color={color} numberOfLines={1}>
                  {label}
                </Txt>
              </Press>
            );
          })}
        </View>
      </Glass>
    </View>
  );
}

/** The tabs as a sidebar on wide windows: the Zenith name, then each tab with its icon and name. */
function Sidebar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: SIDEBAR_W, paddingTop: insets.top + t.space.xl, paddingHorizontal: t.space.md, gap: t.space.xs, backgroundColor: t.c.surface1, borderRightWidth: t.size.hairline, borderRightColor: t.c.outline }}
    >
      <Txt variant="pageTitle" style={{ paddingHorizontal: t.space.md, marginBottom: t.space.lg }}>
        Zenith
      </Txt>
      {state.routes.map((route, i) => {
        const { options } = descriptors[route.key];
        const focused = state.index === i;
        const color = focused ? t.c.accent : t.c.textSecondary;
        const label = typeof options.title === 'string' ? options.title : route.name;
        return (
          <Press
            key={route.key}
            pressedFill={t.c.fillPressed}
            style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md, height: t.size.button, paddingHorizontal: t.space.md, borderRadius: t.radius.pill, backgroundColor: focused ? hexAlpha(t.c.accent, 0.14) : 'transparent' }}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            }}
          >
            {options.tabBarIcon?.({ focused, color, size: t.size.icon.md })}
            <Txt variant="label" color={focused ? t.c.text : t.c.textSecondary}>
              {label}
            </Txt>
          </Press>
        );
      })}
    </View>
  );
}
