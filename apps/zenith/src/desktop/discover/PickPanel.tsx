import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { INTER, useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { useKeyLayer } from '../keys/useKeys';
import { closePopover } from '../menu/Popover';
import { Icon } from '../parts/Icon';
import { T } from '../parts/T';
import { element, web } from '../parts/web';

export const PANEL_WIDTH = 432;
const COLUMNS = 3;
const ROW = 30;

interface PickPanelProps {
  /** "Find a genre". */
  find: string;
  options: { id: string; label: string }[];
  chosen: string[];
  /** More than one can be chosen: it stays open. */
  many?: boolean;
  onChange: (chosen: string[]) => void;
}

/** Names in columns, A to Z downwards, with a box to find one. */
export function PickPanel({ find, options, chosen, many, onChange }: PickPanelProps) {
  const t = useTheme();
  const [text, setText] = useState('');
  const [picked, setPicked] = useState(chosen);
  const shown = useMemo(() => options.filter((o) => o.label.toLowerCase().includes(text.trim().toLowerCase())), [options, text]);
  const [at, setAt] = useState(() => Math.max(0, options.findIndex((o) => chosen.includes(o.id))));
  const rows = Math.max(1, Math.ceil(shown.length / COLUMNS));
  const list = useRef<ComponentRef<typeof View>>(null);

  const pick = (id: string) => {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : many ? [...picked, id] : [id];
    setPicked(next);
    onChange(next);
    if (!many) closePopover();
  };
  const to = (i: number) => shown[i] && setAt(i);
  useKeyLayer(true, (e) => {
    const does: Record<string, () => void> = {
      ArrowDown: () => to(at + 1),
      ArrowUp: () => to(at - 1),
      Enter: () => shown[at] && pick(shown[at].id),
      Escape: closePopover,
      Tab: closePopover,
    };
    // Sideways only once nothing is typed: then the keys move in the words.
    if (!text) Object.assign(does, { ArrowRight: () => to(Math.min(at + rows, shown.length - 1)), ArrowLeft: () => to(at - rows) });
    const f = does[e.key];
    if (!f) return;
    e.preventDefault();
    f();
  });
  useEffect(() => {
    element(list.current)?.querySelector('[data-at=true]')?.scrollIntoView({ block: 'nearest' });
  }, [at]);

  return (
    <>
      <View style={[styles.find, { backgroundColor: t.c.surface1 }]}>
        <Icon name="search" size={14} color={desk.text2} />
        <TextInput
          autoFocus
          value={text}
          onChangeText={(v) => {
            setText(v);
            setAt(0);
          }}
          placeholder={find}
          placeholderTextColor={desk.text3}
          accessibilityLabel={find}
          style={[desk.type.t13, styles.input, { color: t.c.text, fontFamily: INTER['400'] }]}
        />
      </View>
      {shown.length ? (
        <View ref={list} style={styles.list} {...web({ role: 'listbox', 'aria-multiselectable': !!many })}>
          <View style={[styles.columns, web({ gridTemplateRows: `repeat(${rows}, ${ROW}px)` })]}>
            {shown.map((o, i) => {
              const on = picked.includes(o.id);
              return (
                <View
                  key={o.id}
                  {...web({ role: 'option', 'aria-label': o.label, 'aria-selected': on, onMouseEnter: () => setAt(i), onClick: () => pick(o.id), dataSet: { at: String(i === at) } })}
                  style={[styles.option, i === at && { backgroundColor: desk.sel }]}
                >
                  <T c={on || i === at ? 1 : 2} w={on ? '600' : '400'} numberOfLines={1} style={styles.label}>
                    {o.label}
                  </T>
                  {on ? <Icon name="check" size={14} color={t.c.text} /> : null}
                </View>
              );
            })}
          </View>
        </View>
      ) : (
        <T c={2} style={styles.none}>
          {options.length ? `Nothing called “${text.trim()}”.` : 'These couldn’t be loaded. Try again in a moment.'}
        </T>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  find: { height: 30, margin: 11, marginBottom: 0, paddingHorizontal: 11, borderRadius: desk.radius.row, flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, height: 28, ...web({ outlineStyle: 'none' }) },
  list: { padding: 11, maxHeight: 400, ...web({ overflow: 'auto' }) },
  columns: { ...web({ display: 'grid', gridAutoFlow: 'column', gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))` }) },
  option: { height: 28, paddingHorizontal: 12, borderRadius: desk.radius.poster, flexDirection: 'row', alignItems: 'center', gap: 6, ...web({ cursor: 'default', userSelect: 'none' }) },
  label: { flex: 1, minWidth: 0 },
  none: { padding: 20, textAlign: 'center' },
});
