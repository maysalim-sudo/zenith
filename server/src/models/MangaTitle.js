const mongoose = require('mongoose');

/**
 * A manga saved to a shelf in Zenith Reader (and the all-in-one app). Mirrors Reader's
 * `SavedTitle` (apps/reader/src/store/libraryModel.ts), one document per title URL.
 */
const SHELVES = ['reading', 'planned', 'onhold', 'completed', 'dropped'];

const MangaTitleSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  source: { type: String, required: true },
  url: { type: String, required: true },
  name: { type: String, required: true },
  cover: { type: String, default: null },
  genres: { type: [String], default: [] },
  shelf: { type: String, enum: SHELVES, required: true },
  savedAt: { type: Number, required: true },
  /** How many chapters the title had when last looked at; more now means new chapters. */
  knownChapters: { type: Number, required: true },
});

MangaTitleSchema.index({ userId: 1, url: 1 }, { unique: true });
MangaTitleSchema.index({ userId: 1, savedAt: -1 });

module.exports = mongoose.model('MangaTitle', MangaTitleSchema);
module.exports.SHELVES = SHELVES;
