import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { INTER, useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { Button } from '../parts/Button';
import { Icon } from '../parts/Icon';
import { web } from '../parts/web';

/** The words that are searched for: Enter searches, Esc puts them back as they were. */
export function WordsBox({ value, label, onChange }: { value: string; label: string; onChange: (words: string) => void }) {
  const t = useTheme();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <View style={[styles.box, { backgroundColor: t.c.surface2 }]}>
      <Icon name="search" size={14} color={desk.text2} />
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={label}
        placeholderTextColor={desk.text3}
        accessibilityLabel={label}
        style={[desk.type.t13, styles.input, { color: t.c.text, fontFamily: INTER['400'] }]}
        onKeyPress={(e) => e.nativeEvent.key === 'Escape' && setText(value)}
        onSubmitEditing={() => onChange(text.trim())}
      />
      {value ? <Button label="Stop searching" iconOnly icon="x" kind="quiet" onPress={() => onChange('')} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { height: 30, width: 260, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: desk.radius.box, borderWidth: 1, borderColor: desk.line, paddingLeft: 10 },
  input: { flex: 1, minWidth: 0, height: 28, ...web({ outlineStyle: 'none' }) },
});
