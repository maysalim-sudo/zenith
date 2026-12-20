const mongoose = require('mongoose');

/**
 * Where you are in a manga: one per title you've opened (saved or not). Mirrors Reader's
 * `TitleProgress` (apps/reader/src/store/progressModel.ts). `chapterUrl` is '' when chapters were
 * only marked read by hand and the title isn't started.
 */
const TitleRefSchema = new mongoose.Schema(
  {
    source: { type: String, required: true },
    url: { type: String, required: true },
    name: { type: String, required: true },
    cover: { type: String, default: null },
    genres: { type: [String], default: [] },
  },
  { _id: false }
);

const MangaProgressSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  titleUrl: { type: String, required: true },
  chapterUrl: { type: String, default: '' },
  chapterName: { type: String, default: '' },
  page: { type: Number, required: true },
  readChapters: { type: [String], default: [] },
  at: { type: Number, required: true },
  /** The title itself, so Continue reading can show it even when it isn't saved. */
  title: { type: TitleRefSchema, default: undefined },
});

MangaProgressSchema.index({ userId: 1, titleUrl: 1 }, { unique: true });
MangaProgressSchema.index({ userId: 1, at: -1 });

module.exports = mongoose.model('MangaProgress', MangaProgressSchema);
