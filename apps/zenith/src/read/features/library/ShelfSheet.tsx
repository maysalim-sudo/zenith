import { useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import type { ChapterRef, TitleRef } from '@/read/sources/types';
import { removeTitle, SHELVES, shelveTitle, useLibrary } from '@/read/store/library';
import { Row, Sheet, Icon } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

/** Which shelf a title sits on: Reading, Plan to read, On hold, Completed or Dropped. */
export function ShelfSheet({ title, chapters, visible, onClose }: { title: TitleRef | null; chapters: number; visible: boolean; onClose: () => void }) {
  const t = useTheme();
  const saved = useLibrary().find((s) => s.url === title?.url);
  const client = useQueryClient();
  // A title shelved from Continue reading: count the chapters already loaded, so none show as "new".
  const known = () => saved?.knownChapters ?? (chapters || client.getQueryData<ChapterRef[]>(['read', 'chapters', title?.url])?.length || 0);
  return (
    <Sheet visible={visible && !!title} onClose={onClose} title={title?.name}>
      <View>
        {SHELVES.map((s) => (
          <Row
            key={s.id}
            title={s.label}
            accessibilityLabel={`Put on ${s.label}`}
            right={saved?.shelf === s.id ? <Icon name="checkmark" size={t.size.icon.md} color={t.c.accent} /> : undefined}
            onPress={() => {
              if (title) shelveTitle(title, s.id, known());
              onClose();
            }}
          />
        ))}
        {saved ? (
          <Row
            title="Remove from library"
            icon="remove-circle-outline"
            destructive
            onPress={() => {
              removeTitle(saved.url);
              onClose();
            }}
          />
        ) : null}
      </View>
    </Sheet>
  );
}
