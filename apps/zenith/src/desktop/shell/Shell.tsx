import { useGlobalSearchParams, usePathname, useRootNavigationState, useSegments } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { isDesktopApp, useDesktop } from '@/ui/desktop';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { isTyping, useKeys } from '../keys/useKeys';
import { MenuHost } from '../menu/Menu';
import { PopoverHost } from '../menu/Popover';
import { AskHost } from '../parts/ask';
import { MovePlans } from '../calendar/planStore';
import { KeepDays } from '../calendar/store';
import { isMainWindow } from '../windows/label';
import { useLightsOff } from '../watching/lights';
import { Dark } from '../watching/Dark';
import { PaletteHost } from '../palette/Palette';
import { openPalette } from '../palette/store';
import { getDesktopSettings, setDesktopSettings } from '../settings/store';
import { arrived, go, usePage } from './go';
import { activePage, hrefOf, isDialog, isOver, isPassing, PAGES } from './pages';
import { Rail } from './Rail';
import { openSettings } from './account';
import { Sidebar } from './Sidebar';
import { TitleBar } from './TitleBar';
import { useShell } from './useShell';

interface NavState {
  routes: { name: string; state?: NavState }[];
}

/** How many screens are open on top of each other, dialogs left out. */
function openScreens(state: NavState | undefined): number | undefined {
  const stack = state?.routes[0]?.name === '__root' ? state.routes[0].state : state;
  return stack?.routes.filter((r) => !isDialog(`/${r.name}`)).length;
}

/**
 * The desktop's window around every screen: title bar, sidebar or rail, and the screen in its pane.
 * On the phone it draws nothing. Always the same views, so a browser window dragged past 900 px
 * keeps its screens.
 */
export function Shell({ children }: { children: ReactNode }) {
  const t = useTheme();
  const desktop = useDesktop();
  const { side, bar } = useShell();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const segments = useSegments() as string[];
  const depth = openScreens(useRootNavigationState() as NavState | undefined);

  const href = hrefOf(segments, params);
  useEffect(() => {
    if (desktop) arrived(pathname, isDialog(pathname) || isPassing(pathname) ? null : { href, over: isOver(pathname) }, depth);
  }, [desktop, pathname, href, depth]);

  useKeys('app', desktop, (c) => {
    switch (c) {
      case 'back':
        return go.back();
      case 'forward':
        return go.forward();
      case 'palette':
        return openPalette();
      case 'sidebar':
        return setDesktopSettings({ sidebar: !getDesktopSettings().sidebar });
      case 'settings':
        return isDialog(pathname) ? false : openSettings();
      case 'page1':
      case 'page2':
      case 'page3':
      case 'page4':
        return isDialog(pathname) ? false : go.to(PAGES[Number(c[4]) - 1].href);
      default:
        return false;
    }
  });

  useEffect(() => {
    if (!desktop) return;
    // The mouse's side buttons. The page's own history must not move as well.
    const side = (e: MouseEvent) => {
      if (e.button !== 3 && e.button !== 4) return;
      e.preventDefault();
      if (e.type === 'mouseup') (e.button === 3 ? go.back : go.forward)();
    };
    // The app shows no browser menu; text boxes keep theirs (paste).
    const menu = (e: MouseEvent) => isDesktopApp && !isTyping(e.target) && e.preventDefault();
    window.addEventListener('mousedown', side);
    window.addEventListener('mouseup', side);
    window.addEventListener('contextmenu', menu);
    return () => {
      window.removeEventListener('mousedown', side);
      window.removeEventListener('mouseup', side);
      window.removeEventListener('contextmenu', menu);
    };
  }, [desktop]);

  const page = usePage();
  const active = activePage(page.pathname, page.params);
  const dark = useLightsOff();
  return (
    <View style={[styles.fill, desktop && { backgroundColor: t.c.page }]}>
      {bar ? (
        <View>
          <TitleBar />
          <Dark />
        </View>
      ) : null}
      <View style={[styles.fill, desktop && styles.beside]}>
        {side ? (
          <View style={styles.beside}>
            {side === 'sidebar' ? <Sidebar active={active} /> : <Rail active={active} />}
            <Dark />
          </View>
        ) : null}
        <View style={[styles.fill, side !== null && styles.pane, dark && side !== null && { borderColor: desk.dark }]}>{children}</View>
      </View>
      {desktop ? <PaletteHost pathname={pathname} /> : null}
      {desktop ? <AskHost /> : null}
      {desktop ? <PopoverHost /> : null}
      {desktop ? <MenuHost /> : null}
      {desktop && isMainWindow() ? (
        <>
          <KeepDays />
          <MovePlans />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  beside: { flexDirection: 'row' },
  pane: { borderTopWidth: 1, borderLeftWidth: 1, borderColor: desk.line, overflow: 'hidden' },
});
