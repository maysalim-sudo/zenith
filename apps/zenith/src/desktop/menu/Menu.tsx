import { useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { useKeyLayer } from '../keys/useKeys';
import { Icon } from '../parts/Icon';
import { T } from '../parts/T';
import { element, web } from '../parts/web';
import { jump, LINE, menuHeight, PAD, ROW, type MenuItem } from './items';
import { beside, EDGE, place } from './place';
import { closeMenu, useOpenMenu, type OpenMenu } from './store';

const SUB_WIDTH = 200;
/** Long enough to cross other rows on the way to the submenu. */
const HOVER_MS = 140;

/** Every menu on the desktop: right-click, and the ones under buttons. */
export function MenuHost() {
  const menu = useOpenMenu();
  return menu ? <Opened key={menu.id} menu={menu} /> : null;
}

function Opened({ menu }: { menu: OpenMenu }) {
  const win = useWindowDimensions();
  const [at, setAt] = useState(-1);
  const [sub, setSub] = useState<{ row: number; at: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { items, width } = menu;

  // The keys go to the menu, and back to where they were.
  const panel = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    element(panel.current)?.focus({ preventScroll: true });
    return () => {
      clearTimeout(timer.current);
      before?.focus({ preventScroll: true });
    };
  }, []);
  const first = useRef(win);
  useEffect(() => {
    if (first.current.width !== win.width || first.current.height !== win.height) closeMenu();
  }, [win.width, win.height]);

  const pick = (i: MenuItem) => {
    if (i.disabled) return;
    closeMenu();
    menu.onPick(i.id);
  };
  const enter = (row: number, inside: number) => {
    clearTimeout(timer.current);
    setAt(row);
    setSub(items[row]?.sub ? { row, at: inside } : null);
  };

  useKeyLayer(true, (e) => {
    if (!e.ctrlKey && !e.altKey && !e.metaKey) e.preventDefault();
    const inSub = sub !== null && sub.at >= 0;
    const list = inSub ? items[sub.row].sub! : items;
    const now = inSub ? sub.at : at;
    const to = (i: number) => (inSub ? setSub({ row: sub.row, at: i }) : (setAt(i), setSub(null)));
    const walk = (from: number, by: 1 | -1) => {
      for (let n = 1; n <= list.length; n++) {
        const i = (from + by * n + list.length * 2) % list.length;
        if (!list[i].disabled) return to(i);
      }
    };
    switch (e.key) {
      case 'ArrowDown':
        return walk(now, 1);
      case 'ArrowUp':
        return walk(now < 0 ? 0 : now, -1);
      case 'Home':
        return walk(-1, 1);
      case 'End':
        return walk(list.length, -1);
      case 'ArrowRight':
        return !inSub && list[now]?.sub ? enter(now, 0) : undefined;
      case 'ArrowLeft':
        return inSub ? setSub(null) : undefined;
      case 'Escape':
        return inSub ? setSub(null) : closeMenu();
      case 'Tab':
        return closeMenu();
      case 'Enter':
      case ' ':
        if (!list[now]) return;
        return list[now].sub ? enter(now, 0) : pick(list[now]);
      default:
        if (e.key.length === 1) to(jump(list, now, e.key));
    }
  });

  const pos = place(menu.at, { width, height: Math.min(menuHeight(items), win.height - EDGE * 2) }, win);
  const rowTop = (row: number) => pos.y + PAD + items.slice(0, row + 1).reduce((y, i) => y + (i.line ? LINE : 0), row * ROW);
  const subItems = sub ? items[sub.row].sub! : [];
  const subPos = sub ? beside({ x: pos.x, y: rowTop(sub.row), width }, { width: SUB_WIDTH, height: Math.min(menuHeight(subItems), win.height - EDGE * 2) }, win) : null;

  return (
    <View
      style={styles.over}
      {...web({
        onMouseDown: (e: MouseEvent) => e.target === e.currentTarget && closeMenu(),
        onContextMenu: (e: MouseEvent) => {
          e.preventDefault();
          if (e.target === e.currentTarget) closeMenu();
        },
      })}
    >
      <Panel
        view={panel}
        items={items}
        at={at}
        style={{ left: pos.x, top: pos.y, width }}
        onEnter={(row) => {
          clearTimeout(timer.current);
          setAt(row);
          if (sub?.row !== row) timer.current = setTimeout(() => enter(row, -1), HOVER_MS);
        }}
        onPick={(i, row) => (i.sub ? enter(row, -1) : pick(i))}
      />
      {sub && subPos ? (
        <Panel
          items={subItems}
          at={sub.at}
          style={{ left: subPos.x, top: subPos.y, width: SUB_WIDTH }}
          onEnter={(i) => {
            clearTimeout(timer.current);
            setAt(sub.row);
            setSub({ row: sub.row, at: i });
          }}
          onPick={pick}
        />
      ) : null}
    </View>
  );
}

interface PanelProps {
  items: MenuItem[];
  at: number;
  style: { left: number; top: number; width: number };
  onEnter: (row: number) => void;
  onPick: (item: MenuItem, row: number) => void;
  view?: RefObject<ComponentRef<typeof View> | null>;
}

function Panel({ items, at, style, onEnter, onPick, view }: PanelProps) {
  const t = useTheme();
  const own = useRef<ComponentRef<typeof View>>(null);
  const ref = view ?? own;
  useEffect(() => {
    if (at >= 0) element(ref.current)?.querySelectorAll('[role^=menuitem]')[at]?.scrollIntoView({ block: 'nearest' });
  }, [at, ref]);
  return (
    <View ref={ref} {...web({ role: 'menu', tabIndex: -1 })} style={[styles.panel, { backgroundColor: t.c.surface3 }, style]}>
      {items.map((i, row) => {
        const ink = i.destructive ? desk.danger : i.disabled ? desk.text3 : t.c.text;
        const icon = i.icon ?? (i.checked ? 'check' : null);
        return (
          <View key={i.id}>
            {i.line ? <View style={styles.line} /> : null}
            <View
              {...web({
                role: i.checked === undefined ? 'menuitem' : 'menuitemradio',
                'aria-label': i.label,
                'aria-checked': i.checked,
                'aria-disabled': i.disabled,
                'aria-haspopup': i.sub ? 'menu' : undefined,
                onMouseEnter: () => onEnter(row),
                onClick: () => onPick(i, row),
              })}
              style={[styles.row, row === at && !i.disabled && { backgroundColor: desk.sel }]}
            >
              <View style={styles.icon}>{icon ? <Icon name={icon} color={i.destructive ? desk.danger : i.icon ? desk.text2 : t.c.text} /> : null}</View>
              <T c={ink} w={i.checked && i.icon ? '600' : '400'} numberOfLines={1} style={styles.label}>
                {i.label}
              </T>
              {i.sub ? <Icon name="chevron-right" size={14} color={desk.text2} /> : i.keys ? <T s="t12" c={2}>{i.keys}</T> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  over: { position: 'fixed' as 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 100 },
  panel: { position: 'absolute', maxHeight: `calc(100vh - ${EDGE * 2}px)` as unknown as number, overflow: 'auto' as 'scroll', padding: PAD - 1, borderRadius: desk.radius.menu, borderWidth: 1, borderColor: desk.line, boxShadow: desk.shadow, ...web({ outlineStyle: 'none' }) },
  row: { height: ROW, borderRadius: desk.radius.poster, flexDirection: 'row', alignItems: 'center', paddingRight: 10, ...web({ cursor: 'default', userSelect: 'none' }) },
  icon: { width: 34, paddingLeft: 9 },
  label: { flex: 1 },
  line: { height: 1, backgroundColor: desk.line, marginVertical: (LINE - 1) / 2, marginHorizontal: 4 },
});
