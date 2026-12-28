import { useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Question } from '@/features/settings/useSettingRows';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { T } from './T';

// The one question that can be open: only for what an Undo can't take back.

let question: Question | null = null;
const listeners = new Set<() => void>();
const set = (next: Question | null) => {
  question = next;
  listeners.forEach((l) => l());
};
export const ask = (q: Question) => set(q);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const snapshot = () => question;

export function AskHost() {
  const q = useSyncExternalStore(subscribe, snapshot, snapshot);
  if (!q) return null;
  const answer = (yes: boolean) => {
    set(null);
    if (yes) q.run();
  };
  return (
    <Dialog label={q.title} width={400} onClose={() => answer(false)} first="button">
      <View style={styles.box}>
        <T s="t16" w="600" accessibilityRole="header">
          {q.title}
        </T>
        <T c={2}>{q.body}</T>
        <View style={styles.answers}>
          <Button label="Cancel" onPress={() => answer(false)} />
          <Button label={q.yes} kind={q.danger ? 'plain' : 'main'} danger={q.danger} onPress={() => answer(true)} />
        </View>
      </View>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  box: { padding: 22, gap: 8 },
  answers: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 14 },
});
