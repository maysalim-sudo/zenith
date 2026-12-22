import { decodeSubtitle } from './ownSubtitles';

/** Desktop: a subtitle file (.srt or .vtt) from the computer; old encodings read by its name. */
export function pickSubtitleFile(): Promise<{ name: string; text: string } | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.srt,.vtt';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      if (!/\.(srt|vtt)$/i.test(file.name)) return reject(new Error('Pick a .srt or .vtt file.'));
      const name = file.name.replace(/\.(srt|vtt)$/i, '');
      file.arrayBuffer().then((b) => resolve({ name, text: decodeSubtitle(new Uint8Array(b), name) }), reject);
    };
    input.click();
  });
}
