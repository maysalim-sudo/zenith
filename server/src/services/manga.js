const MangaTitle = require('../models/MangaTitle');
const MangaProgress = require('../models/MangaProgress');

// How Reader's local data merges into the account. Uploading the same data twice changes nothing.

const FIELDS = { _id: 0, userId: 0, __v: 0 };

async function listManga(userId) {
  const [titles, progress] = await Promise.all([
    MangaTitle.find({ userId }, FIELDS).sort({ savedAt: -1 }).lean(),
    MangaProgress.find({ userId }, FIELDS).sort({ at: -1 }).lean(),
  ]);
  return { titles, progress };
}

/** A saved progress entry, unless the account already has a newer one (then that one). */
async function saveProgress(userId, entry) {
  const { titleUrl, ...rest } = entry;
  const key = { userId, titleUrl };
  const current = await MangaProgress.findOne(key, FIELDS).lean();
  if (current && current.at > rest.at) return current;
  const doc = { titleUrl, chapterUrl: '', chapterName: '', ...rest };
  const unset = rest.title ? {} : { $unset: { title: 1 } };
  return MangaProgress.findOneAndUpdate(key, { $set: doc, ...unset }, { upsert: true, new: true, projection: FIELDS }).lean();
}

/**
 * Titles not on the account are added; ones already there keep their shelf and save date and take
 * the larger chapter count. Progress: the newer place wins, read chapters from both are kept.
 * Returns how many titles were added and how many progress entries were written.
 */
async function importManga(userId, { titles, progress }) {
  let added = 0;
  const haveTitles = new Map(
    (await MangaTitle.find({ userId, url: { $in: titles.map((t) => t.url) } }, { url: 1, knownChapters: 1 }).lean()).map((t) => [t.url, t])
  );
  for (const t of titles) {
    const have = haveTitles.get(t.url);
    if (!have) {
      const res = await MangaTitle.updateOne({ userId, url: t.url }, { $setOnInsert: { ...t, userId } }, { upsert: true });
      added += res.upsertedCount;
    } else if (t.knownChapters > have.knownChapters) {
      await MangaTitle.updateOne({ _id: have._id }, { $set: { knownChapters: t.knownChapters } });
    }
  }

  const haveProgress = new Map(
    (await MangaProgress.find({ userId, titleUrl: { $in: progress.map((p) => p.titleUrl) } }, FIELDS).lean()).map((p) => [p.titleUrl, p])
  );
  for (const p of progress) {
    const have = haveProgress.get(p.titleUrl);
    const newer = !have || p.at > have.at ? p : have;
    const readChapters = [...new Set([...(have?.readChapters ?? []), ...p.readChapters])];
    const merged = { ...newer, readChapters, title: newer.title ?? have?.title ?? p.title };
    if (!merged.title) delete merged.title;
    await MangaProgress.updateOne({ userId, titleUrl: p.titleUrl }, { $set: { chapterUrl: '', chapterName: '', ...merged } }, { upsert: true });
  }
  return { titles: added, progress: progress.length };
}

async function deleteManga(userId) {
  await MangaTitle.deleteMany({ userId });
  await MangaProgress.deleteMany({ userId });
}

module.exports = { listManga, saveProgress, importManga, deleteManga };
