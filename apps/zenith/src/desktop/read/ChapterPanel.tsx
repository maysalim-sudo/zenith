import { useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { findChapters } from '@/read/features/reader/chapterNav';
import type { ChapterRef } from '@/read/sources/types';
import { INTER, useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { useKeyLayer } from '../keys/useKeys';
import { closePopover, openPopover } from '../menu/Popover';
import { Icon } from '../parts/Icon';
import { T } from '../parts/T';
import { web } from '../parts/web';

const WIDTH = 300;
const ROW = 32;
const SHOWN = 11;

/** A list of chapters under a button, with a box to find one: 700 of them stay quick. */
export const openChapters = (at: { x: number; y: number }, p: PanelProps) => openPopover('Chapters', at, WIDTH, <ChapterPanel {...p} />);

interface PanelProps {
  chapters: ChapterRef[];
  /** The one you're in. */
  here: string | null;
  read: string[];
  onPick: (c: ChapterRef) => void;
}

function ChapterPanel({ chapters, here, read, onPick }: PanelProps) {
  const t = useTheme();
  const [text, setText] = useState('');
  const shown = useMemo(() => findChapters(chapters, text), [chapters, text]);
  const done = useMemo(() => new Set(read), [read]);
  const start = Math.max(0, chapters.findIndex((c) => c.url === here));
  const [at, setAt] = useState(start);
  const list = useRef<FlatList<ChapterRef>>(null);
  const first = useRef(Math.max(0, start - 4) * ROW);

  const to = (i: number) => {
    const n = Math.min(shown.length - 1, Math.max(0, i));
    if (n < 0) return;
    setAt(n);
    const y = n * ROW;
    const room = SHOWN * ROW;
    const next = y < first.current ? y : y + ROW > first.current + room ? y + ROW - room : null;
    if (next !== null) list.current?.scrollToOffset({ offset: next, animated: false });
  };
  const pick = (c: ChapterRef | undefined) => {
    if (!c) return;
    closePopover();
    onPick(c);
  };
  useKeyLayer(true, (e) => {
    const does: Record<string, () => void> = {
      ArrowDown: () => to(at + 1),
      ArrowUp: () => to(at - 1),
      PageDown: () => to(at + SHOWN),
      PageUp: () => to(at - SHOWN),
      Enter: () => pick(shown[at]),
      Escape: closePopover,
      Tab: closePopover,
    };
    const f = does[e.key];
    if (!f) return;
    e.preventDefault();
    f();
  });

  return (
    <>
      <View style={[styles.find, { backgroundColor: t.c.surface1 }]}>
        <Icon name="search" size={14} color={desk.text2} />
        <TextInput
          autoFocus
          value={text}
          onChangeText={(v) => {
            setText(v);
            setAt(v ? 0 : start);
          }}
          placeholder="Number or name"
          placeholderTextColor={desk.text3}
          accessibilityLabel="Find a chapter"
          style={[desk.type.t13, styles.input, { color: t.c.text, fontFamily: INTER['400'] }]}
        />
      </View>
      {shown.length ? (
        <FlatList
          ref={list}
          // Typed something: the list starts at its top again.
          key={text ? 'found' : 'all'}
          data={shown}
          extraData={at}
          keyExtractor={(c) => c.url}
          style={[styles.list, { height: Math.min(SHOWN, shown.length) * ROW }]}
          getItemLayout={(_, index) => ({ length: ROW, offset: ROW * index, index })}
          initialScrollIndex={text ? 0 : Math.min(Math.max(0, start - 4), Math.max(0, shown.length - SHOWN))}
          initialNumToRender={SHOWN + 2}
          onScroll={(e) => void (first.current = e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={16}
          {...web({ role: 'listbox', 'aria-label': 'Chapters', tabIndex: -1 })}
          renderItem={({ item, index }) => {
            const now = item.url === here;
            return (
              <View
                {...web({ role: 'option', 'aria-selected': index === at, 'aria-current': now || undefined, 'aria-label': now ? `${item.name}, you are here` : item.name, onMouseEnter: () => setAt(index), onClick: () => pick(item) })}
                style={[styles.row, index === at && { backgroundColor: desk.sel }]}
              >
                <T w={now ? '600' : '400'} c={now ? t.c.accent : done.has(item.url) ? 2 : 1} numberOfLines={1} style={styles.name}>
                  {item.name}
                </T>
                {done.has(item.url) ? <Icon name="check" size={13} color={desk.text2} /> : null}
              </View>
            );
          }}
        />
      ) : (
        <T c={2} style={styles.none}>
          No chapter matches “{text.trim()}”.
        </T>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  find: { height: 30, margin: 11, marginBottom: 7, paddingHorizontal: 11, borderRadius: desk.radius.row, flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, minWidth: 0, height: 28, ...web({ outlineStyle: 'none' }) },
  list: { flexGrow: 0, marginBottom: 7 },
  row: { height: ROW, marginHorizontal: 7, paddingHorizontal: 12, borderRadius: desk.radius.poster, flexDirection: 'row', alignItems: 'center', gap: 8, ...web({ cursor: 'default', userSelect: 'none' }) },
  name: { flex: 1, minWidth: 0 },
  none: { padding: 20, textAlign: 'center' },
});
