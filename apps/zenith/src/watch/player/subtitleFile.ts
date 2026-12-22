import * as DocumentPicker from 'expo-document-picker';

/** Phone: a subtitle file (.srt or .vtt) the viewer picks, read as text (UTF-8); null if none. */
export async function pickSubtitleFile(): Promise<{ name: string; text: string } | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  if (picked.canceled || !picked.assets?.[0]) return null;
  const file = picked.assets[0];
  if (!/\.(srt|vtt)$/i.test(file.name)) throw new Error('Pick a .srt or .vtt file.');
  const text = await (await fetch(file.uri)).text();
  return { name: file.name.replace(/\.(srt|vtt)$/i, ''), text };
}
