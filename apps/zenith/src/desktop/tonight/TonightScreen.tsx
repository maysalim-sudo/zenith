import { usePathname } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { showSnack } from '@/store/snack';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { usePane } from '@/ui/usePane';
import { openTitle, play } from '@/watch/nav';
import { useKeys } from '../keys/useKeys';
import type { MenuItem } from '../menu/items';
import { openMenu } from '../menu/store';
import { openPalette } from '../palette/store';
import { Button } from '../parts/Button';
import { T } from '../parts/T';
import { Aside, useAside } from './Aside';
import { summary, type TonightItem } from './model';
import { tonight, useTonight } from './store';
import { StripView } from './Strip';
import { UpNext } from './UpNext';
import { useMinute } from './useMinute';

const EDGE = 28;
/** Below this pane width the right column gets narrower. */
const TIGHT = 1000;

const start = (i: TonightItem) => play(i.mediaType, i.tmdbId, i.season, i.episode, { from: 'tonight' });

function takeOff(items: TonightItem[], message: string) {
  const before = tonight.now();
  if (items.length === before.length) tonight.clear();
  else items.forEach((i) => tonight.drop(i.id));
  showSnack({ message, undo: () => tonight.put(before) });
}

/** The first page: the evening as a strip of time, and what could go on it. */
export function TonightScreen() {
  const t = useTheme();
  const now = useMinute();
  const list = useTonight();
  const pane = usePane();
  // Without the scrollbar, which on Windows takes room.
  const [inside, setInside] = useState(0);
  const width = inside || pane.width - 1;
  const aside = useAside();
  const asideWidth = width < TIGHT ? 268 : 360;
  const [picked, setPicked] = useState<string | null>(null);
  const pick = picked && list.some((i) => i.id === picked) ? picked : null;
  // More of Up next as you go down.
  const [rows, setRows] = useState(30);

  const move = (id: string, by: number) => {
    const at = list.findIndex((i) => i.id === id) + by;
    if (at >= 0 && at < list.length) tonight.moveTo(id, at);
  };
  const off = (i: TonightItem) => {
    const at = list.indexOf(i);
    // The next one is picked, so Del can be pressed again.
    setPicked((list[at + 1] ?? list[at - 1])?.id ?? null);
    takeOff([i], `Took ${i.title} off Tonight`);
  };
  const menu = (i: TonightItem, at: { x: number; y: number }) => {
    const n = list.indexOf(i);
    const items: MenuItem[] = [
      { id: 'play', label: 'Play', icon: 'play' },
      { id: 'open', label: 'Open', icon: 'rectangle-horizontal' },
      { id: 'earlier', label: 'Move earlier', icon: 'arrow-left', keys: 'Shift ←', disabled: n === 0, line: true },
      { id: 'later', label: 'Move later', icon: 'arrow-right', keys: 'Shift →', disabled: n === list.length - 1 },
      { id: 'off', label: 'Take off Tonight', icon: 'x', keys: 'Del', line: true },
    ];
    openMenu(items, at, (id) => (id === 'play' ? start(i) : id === 'open' ? openTitle(i.mediaType, i.tmdbId) : id === 'off' ? off(i) : move(i.id, id === 'earlier' ? -1 : 1)));
  };

  const here = usePathname() === '/';
  useKeys('tonight', here, (c) => {
    const at = list.findIndex((i) => i.id === pick);
    switch (c) {
      case 'play':
        return list.length ? start(list[0]) : false;
      case 'left':
      case 'right': {
        if (!list.length) return false;
        const to = at < 0 ? (c === 'right' ? 0 : list.length - 1) : at + (c === 'right' ? 1 : -1);
        return list[to] && setPicked(list[to].id);
      }
      case 'earlier':
      case 'later':
        return pick ? move(pick, c === 'later' ? 1 : -1) : false;
      case 'remove':
        return at >= 0 ? off(list[at]) : false;
      case 'close':
        return pick ? setPicked(null) : false;
      default:
        return false;
    }
  });

  return (
    <ScrollView
      style={{ backgroundColor: t.c.surface1 }}
      contentContainerStyle={styles.page}
      onContentSizeChange={(w) => setInside(Math.floor(w))}
      scrollEventThrottle={100}
      onScroll={({ nativeEvent: e }) => e.contentOffset.y + e.layoutMeasurement.height > e.contentSize.height - 400 && setRows((n) => n + 30)}
    >
      <View style={styles.head}>
        <View style={styles.grow}>
          <T s="t26" w="600" accessibilityRole="header">
            Tonight
          </T>
          <T c={2} style={styles.summary}>
            {list.length ? summary(list, now) : 'Nothing planned. Add something, or press T on any title.'}
          </T>
        </View>
        <View style={styles.buttons}>
          {list.length ? <Button label="Clear" kind="quiet" onPress={() => takeOff(list, 'Cleared Tonight')} /> : null}
          <Button label="Add" icon="plus" onPress={() => openPalette('add')} />
          {list.length ? <Button label="Play from the top" icon="play" kind="main" keys="Space" onPress={() => start(list[0])} /> : null}
        </View>
      </View>
      <StripView list={list} now={now} width={width - EDGE * 2} picked={pick} onPick={setPicked} onPlay={start} onOff={off} onMenu={menu} onAdd={() => openPalette('add')} />
      <View style={styles.below}>
        <UpNext width={width - 20 - (aside ? asideWidth + EDGE + 40 : 20)} rows={rows} />
        {aside ? <Aside {...aside} width={asideWidth} /> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 40, flexGrow: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16, height: 98, paddingHorizontal: EDGE, paddingTop: 2 },
  grow: { flex: 1, minWidth: 0 },
  summary: { marginTop: 3 },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // 20: a row's fill under the mouse stands 8 px out on both sides of what's in it.
  below: { flex: 1, flexDirection: 'row', marginTop: 28, paddingLeft: 20, paddingRight: EDGE - 8, justifyContent: 'space-between', borderColor: desk.line },
});
